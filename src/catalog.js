import { createSplatLoadPlan, getRecommendedRenderer, getSplatAssetProfile } from './assets.js';

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function normalizeId(value, fallback) {
  const id = `${value ?? ''}`.trim();
  return id || fallback;
}

function normalizeTags(tags = []) {
  if (!Array.isArray(tags)) {
    return [];
  }

  return Array.from(new Set(
    tags
      .map((tag) => `${tag ?? ''}`.trim())
      .filter(Boolean)
  ));
}

function getAssetInput(asset) {
  return asset.input ?? asset.url;
}

function createAssetEntry(input, fallbackId) {
  const source = input?.url ?? input?.input;

  if (!source) {
    throw new Error('Viewer asset requires a url or input.');
  }

  const url = `${source}`.trim();

  if (!url) {
    throw new Error('Viewer asset requires a url or input.');
  }

  const id = normalizeId(input.id, fallbackId);
  const name = `${input.name ?? id}`.trim() || id;
  const profile = input.profile ? cloneValue(input.profile) : getSplatAssetProfile(url);
  const renderer = input.renderer ?? getRecommendedRenderer(url);

  return {
    createdAt: input.createdAt ?? new Date().toISOString(),
    description: `${input.description ?? ''}`.trim(),
    id,
    metadata: input.metadata !== undefined ? cloneValue(input.metadata) : null,
    name,
    profile,
    renderer,
    tags: normalizeTags(input.tags),
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    url,
    warnings: Array.isArray(input.warnings) ? cloneValue(input.warnings) : []
  };
}

function matchesAsset(asset, {
  kind,
  renderer,
  streaming,
  tag
} = {}) {
  if (kind && asset.profile.kind !== kind) {
    return false;
  }

  if (renderer !== undefined && asset.renderer !== renderer) {
    return false;
  }

  if (streaming !== undefined && asset.profile.streaming !== streaming) {
    return false;
  }

  const normalizedTag = `${tag ?? ''}`.trim();
  if (normalizedTag && !asset.tags.includes(normalizedTag)) {
    return false;
  }

  return true;
}

export class ViewerAssetCatalog extends EventTarget {
  constructor({ activeId = null, assets = [] } = {}) {
    super();
    this.activeId = activeId;
    this.assets = new Map();
    assets.forEach((asset, index) => {
      this.set(asset, { activate: false, emit: false, fallbackId: `asset-${index + 1}` });
    });

    if (this.activeId && !this.assets.has(this.activeId)) {
      this.activeId = null;
    }
  }

  set(asset, { activate = true, emit = true, fallbackId = `asset-${this.assets.size + 1}` } = {}) {
    const entry = createAssetEntry(asset, fallbackId);
    const previous = this.assets.get(entry.id);

    if (previous?.createdAt) {
      entry.createdAt = previous.createdAt;
    }

    this.assets.set(entry.id, entry);

    if (activate) {
      this.activeId = entry.id;
    }

    if (emit) {
      this.emitChange('set', entry.id);
    }

    return this.get(entry.id);
  }

  delete(id) {
    const deleted = this.assets.delete(id);

    if (deleted) {
      if (this.activeId === id) {
        this.activeId = null;
      }

      this.emitChange('delete', id);
    }

    return deleted;
  }

  clear() {
    this.assets.clear();
    this.activeId = null;
    this.emitChange('clear');
  }

  has(id) {
    return this.assets.has(id);
  }

  get(id) {
    const asset = this.assets.get(id);
    return asset ? cloneValue(asset) : null;
  }

  list(filters) {
    return Array.from(this.assets.values())
      .filter((asset) => matchesAsset(asset, filters))
      .map((asset) => cloneValue(asset));
  }

  setActive(id) {
    if (id !== null && !this.assets.has(id)) {
      throw new Error(`Viewer asset not found: ${id}`);
    }

    this.activeId = id;
    this.emitChange('active', id);
    return this.getActive();
  }

  getActive() {
    return this.activeId ? this.get(this.activeId) : null;
  }

  async createLoadPlan(id = this.activeId, {
    planner = createSplatLoadPlan,
    renderer
  } = {}) {
    const asset = this.get(id);

    if (!asset) {
      throw new Error(`Viewer asset not found: ${id}`);
    }

    return planner(getAssetInput(asset), {
      renderer: renderer ?? asset.renderer ?? 'auto'
    });
  }

  async loadActive(sessionOrEditor, options = {}) {
    const asset = this.getActive();

    if (!asset) {
      throw new Error('Viewer asset catalog requires an active asset.');
    }

    if (typeof sessionOrEditor?.loadInput === 'function') {
      return sessionOrEditor.loadInput(getAssetInput(asset), {
        renderer: options.renderer ?? asset.renderer ?? 'auto',
        ...options
      });
    }

    if (typeof sessionOrEditor?.load === 'function') {
      return sessionOrEditor.load(getAssetInput(asset), {
        renderer: options.renderer ?? asset.renderer ?? 'auto',
        ...options
      });
    }

    throw new Error('ViewerAssetCatalog.loadActive requires a session.load() or editor.loadInput().');
  }

  getState(filters) {
    return {
      activeId: this.activeId,
      assets: this.list(filters),
      length: this.assets.size
    };
  }

  export() {
    return {
      activeId: this.activeId,
      assets: Array.from(this.assets.values(), cloneValue),
      version: 1
    };
  }

  import(data, { replace = false } = {}) {
    const assets = Array.isArray(data?.assets) ? data.assets : data;

    if (!Array.isArray(assets)) {
      throw new Error('ViewerAssetCatalog.import requires an array or { assets } object.');
    }

    if (replace) {
      this.assets.clear();
      this.activeId = null;
    }

    assets.forEach((asset, index) => {
      this.set(asset, { activate: false, emit: false, fallbackId: `asset-${index + 1}` });
    });

    if (data?.activeId !== undefined) {
      this.activeId = data.activeId && this.assets.has(data.activeId) ? data.activeId : null;
    } else if (this.activeId && !this.assets.has(this.activeId)) {
      this.activeId = null;
    }

    this.emitChange('import');
    return this.getState();
  }

  emitChange(action, id = null) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      id,
      state: this.getState()
    }));
  }
}

export function createViewerAssetCatalog(options) {
  return new ViewerAssetCatalog(options);
}

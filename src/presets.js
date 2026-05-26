function cloneState(state) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(state)
    : JSON.parse(JSON.stringify(state));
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

function getSourceUrl(state) {
  return state?.source?.url ?? null;
}

function shouldLoadPreset(currentState, presetState, explicitLoad) {
  if (explicitLoad !== undefined) {
    return explicitLoad;
  }

  const currentUrl = getSourceUrl(currentState);
  const nextUrl = getSourceUrl(presetState);

  return !!nextUrl && currentUrl !== nextUrl;
}

function createPresetEntry(input, fallbackId) {
  if (!input?.state) {
    throw new Error('Viewer preset requires a state object.');
  }

  const id = normalizeId(input.id, fallbackId);
  const name = `${input.name ?? id}`.trim() || id;

  return {
    createdAt: input.createdAt ?? new Date().toISOString(),
    id,
    name,
    state: cloneState(input.state),
    updatedAt: input.updatedAt ?? new Date().toISOString()
  };
}

export class ViewerPresetStore extends EventTarget {
  constructor({ presets = [] } = {}) {
    super();
    this.presets = new Map();
    presets.forEach((preset, index) => this.set(preset, { emit: false, fallbackId: `preset-${index + 1}` }));
  }

  saveFrom(viewer, { id, name } = {}) {
    if (!viewer?.getState) {
      throw new Error('ViewerPresetStore.saveFrom requires a viewer with getState().');
    }

    return this.set({
      id,
      name,
      state: viewer.getState()
    });
  }

  set(preset, { emit = true, fallbackId = `preset-${this.presets.size + 1}` } = {}) {
    const entry = createPresetEntry(preset, fallbackId);
    const previous = this.presets.get(entry.id);

    if (previous?.createdAt) {
      entry.createdAt = previous.createdAt;
    }

    this.presets.set(entry.id, entry);

    if (emit) {
      this.emitChange('set', entry.id);
    }

    return this.get(entry.id);
  }

  delete(id) {
    const deleted = this.presets.delete(id);

    if (deleted) {
      this.emitChange('delete', id);
    }

    return deleted;
  }

  clear() {
    this.presets.clear();
    this.emitChange('clear');
  }

  has(id) {
    return this.presets.has(id);
  }

  get(id) {
    const preset = this.presets.get(id);
    return preset ? cloneState(preset) : null;
  }

  list() {
    return Array.from(this.presets.values(), (preset) => ({
      createdAt: preset.createdAt,
      id: preset.id,
      name: preset.name,
      source: preset.state.source ?? null,
      updatedAt: preset.updatedAt
    }));
  }

  getState() {
    return {
      length: this.presets.size,
      presets: this.list()
    };
  }

  export() {
    return {
      presets: Array.from(this.presets.values(), cloneState),
      version: 1
    };
  }

  import(data, { replace = false } = {}) {
    const presets = Array.isArray(data?.presets) ? data.presets : data;

    if (!Array.isArray(presets)) {
      throw new Error('ViewerPresetStore.import requires an array or { presets } object.');
    }

    if (replace) {
      this.presets.clear();
    }

    presets.forEach((preset, index) => {
      this.set(preset, { emit: false, fallbackId: `preset-${index + 1}` });
    });
    this.emitChange('import');
    return this.getState();
  }

  async applyTo(viewer, id, options = {}) {
    if (!viewer?.applyState || !viewer?.getState) {
      throw new Error('ViewerPresetStore.applyTo requires a viewer with getState() and applyState().');
    }

    const preset = this.get(id);

    if (!preset) {
      throw new Error(`Viewer preset not found: ${id}`);
    }

    const applyOptions = {
      ...options,
      load: shouldLoadPreset(viewer.getState(), preset.state, options.load)
    };

    return viewer.applyState(cloneState(preset.state), applyOptions);
  }

  emitChange(action, id) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      id,
      state: this.getState()
    }));
  }
}

export function createViewerPresetStore(options) {
  return new ViewerPresetStore(options);
}

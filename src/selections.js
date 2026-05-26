import { normalizeBounds } from './bounds.js';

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

function createSelectionEntry(input, fallbackId) {
  if (!input?.bounds) {
    throw new Error('Viewer selection requires bounds.');
  }

  const id = normalizeId(input.id, fallbackId);
  const name = `${input.name ?? id}`.trim() || id;

  return {
    bounds: normalizeBounds(input.bounds),
    createdAt: input.createdAt ?? new Date().toISOString(),
    id,
    metadata: input.metadata !== undefined ? cloneValue(input.metadata) : null,
    name,
    updatedAt: input.updatedAt ?? new Date().toISOString()
  };
}

export class ViewerSelectionStore extends EventTarget {
  constructor({ activeId = null, selections = [] } = {}) {
    super();
    this.activeId = activeId;
    this.selections = new Map();
    selections.forEach((selection, index) => {
      this.set(selection, { emit: false, fallbackId: `selection-${index + 1}` });
    });

    if (this.activeId && !this.selections.has(this.activeId)) {
      this.activeId = null;
    }
  }

  set(selection, { activate = true, emit = true, fallbackId = `selection-${this.selections.size + 1}` } = {}) {
    const entry = createSelectionEntry(selection, fallbackId);
    const previous = this.selections.get(entry.id);

    if (previous?.createdAt) {
      entry.createdAt = previous.createdAt;
    }

    this.selections.set(entry.id, entry);

    if (activate) {
      this.activeId = entry.id;
    }

    if (emit) {
      this.emitChange('set', entry.id);
    }

    return this.get(entry.id);
  }

  delete(id) {
    const deleted = this.selections.delete(id);

    if (deleted) {
      if (this.activeId === id) {
        this.activeId = null;
      }

      this.emitChange('delete', id);
    }

    return deleted;
  }

  clear() {
    this.selections.clear();
    this.activeId = null;
    this.emitChange('clear');
  }

  has(id) {
    return this.selections.has(id);
  }

  get(id) {
    const selection = this.selections.get(id);
    return selection ? cloneValue(selection) : null;
  }

  list() {
    return Array.from(this.selections.values(), (selection) => ({
      bounds: cloneValue(selection.bounds),
      createdAt: selection.createdAt,
      id: selection.id,
      metadata: selection.metadata !== null ? cloneValue(selection.metadata) : null,
      name: selection.name,
      updatedAt: selection.updatedAt
    }));
  }

  setActive(id) {
    if (id !== null && !this.selections.has(id)) {
      throw new Error(`Viewer selection not found: ${id}`);
    }

    this.activeId = id;
    this.emitChange('active', id);
    return this.getActive();
  }

  getActive() {
    return this.activeId ? this.get(this.activeId) : null;
  }

  getActiveBounds() {
    const active = this.getActive();
    return active ? active.bounds : null;
  }

  getState() {
    return {
      activeId: this.activeId,
      length: this.selections.size,
      selections: this.list()
    };
  }

  export() {
    return {
      activeId: this.activeId,
      selections: Array.from(this.selections.values(), cloneValue),
      version: 1
    };
  }

  import(data, { replace = false } = {}) {
    const selections = Array.isArray(data?.selections) ? data.selections : data;

    if (!Array.isArray(selections)) {
      throw new Error('ViewerSelectionStore.import requires an array or { selections } object.');
    }

    if (replace) {
      this.selections.clear();
      this.activeId = null;
    }

    selections.forEach((selection, index) => {
      this.set(selection, { activate: false, emit: false, fallbackId: `selection-${index + 1}` });
    });

    if (data?.activeId !== undefined) {
      this.activeId = data.activeId && this.selections.has(data.activeId) ? data.activeId : null;
    } else if (this.activeId && !this.selections.has(this.activeId)) {
      this.activeId = null;
    }

    this.emitChange('import');
    return this.getState();
  }

  frameActive(editor, options) {
    if (typeof editor?.frameSelection !== 'function') {
      throw new Error('ViewerSelectionStore.frameActive requires an editor with frameSelection().');
    }

    const bounds = this.getActiveBounds();

    if (!bounds) {
      throw new Error('Viewer selection requires an active selection.');
    }

    return editor.frameSelection(bounds, options);
  }

  emitChange(action, id = null) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      id,
      state: this.getState()
    }));
  }
}

export function createViewerSelectionStore(options) {
  return new ViewerSelectionStore(options);
}

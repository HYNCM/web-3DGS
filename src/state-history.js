function cloneState(state) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(state)
    : JSON.parse(JSON.stringify(state));
}

function normalizeLimit(limit) {
  const number = Number(limit);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 50;
}

function defaultStateKey(state) {
  return JSON.stringify(state);
}

export class ViewerStateHistory extends EventTarget {
  constructor({ limit = 50, stateKey = defaultStateKey } = {}) {
    super();
    this.limit = normalizeLimit(limit);
    this.stateKey = stateKey;
    this.entries = [];
    this.index = -1;
  }

  capture(state) {
    if (!state) {
      throw new Error('ViewerStateHistory.capture requires a state object.');
    }

    const entry = cloneState(state);
    const key = this.stateKey(entry);

    if (this.index >= 0 && this.entries[this.index]?.key === key) {
      return this.getCurrent();
    }

    this.entries = this.entries.slice(0, this.index + 1);
    this.entries.push({ key, state: entry });

    if (this.entries.length > this.limit) {
      this.entries.splice(0, this.entries.length - this.limit);
    }

    this.index = this.entries.length - 1;
    this.emitChange();
    return this.getCurrent();
  }

  captureFrom(viewer) {
    if (!viewer?.getState) {
      throw new Error('ViewerStateHistory.captureFrom requires a viewer with getState().');
    }

    return this.capture(viewer.getState());
  }

  async applyCurrent(viewer, options) {
    return this.applyEntry(viewer, this.index, options);
  }

  async undo(viewer, options) {
    if (!this.canUndo()) {
      return null;
    }

    const nextIndex = this.index - 1;
    const result = await this.applyEntry(viewer, nextIndex, options);
    this.index = nextIndex;
    this.emitChange();
    return result;
  }

  async redo(viewer, options) {
    if (!this.canRedo()) {
      return null;
    }

    const nextIndex = this.index + 1;
    const result = await this.applyEntry(viewer, nextIndex, options);
    this.index = nextIndex;
    this.emitChange();
    return result;
  }

  async applyEntry(viewer, index, options) {
    if (!viewer?.applyState) {
      throw new Error('ViewerStateHistory requires a viewer with applyState().');
    }

    const entry = this.entries[index];

    if (!entry) {
      return null;
    }

    return viewer.applyState(cloneState(entry.state), options);
  }

  clear() {
    this.entries = [];
    this.index = -1;
    this.emitChange();
  }

  canUndo() {
    return this.index > 0;
  }

  canRedo() {
    return this.index >= 0 && this.index < this.entries.length - 1;
  }

  getEntry(index) {
    const entry = this.entries[index];
    return entry ? cloneState(entry.state) : null;
  }

  getUndoState() {
    return this.canUndo() ? this.getEntry(this.index - 1) : null;
  }

  getRedoState() {
    return this.canRedo() ? this.getEntry(this.index + 1) : null;
  }

  getCurrent() {
    return this.getEntry(this.index);
  }

  getState() {
    return {
      canRedo: this.canRedo(),
      canUndo: this.canUndo(),
      index: this.index,
      length: this.entries.length,
      limit: this.limit
    };
  }

  emitChange() {
    const detail = this.getState();

    if (typeof CustomEvent === 'function') {
      this.dispatchEvent(new CustomEvent('change', { detail }));
      return;
    }

    const event = new Event('change');
    event.detail = detail;
    this.dispatchEvent(event);
  }
}

export function createViewerStateHistory(options) {
  return new ViewerStateHistory(options);
}

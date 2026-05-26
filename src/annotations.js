import { normalizeBounds, normalizeVector3 } from './bounds.js';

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

function normalizeNullableId(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const id = `${value}`.trim();
  return id || null;
}

function normalizeStatus(value) {
  return `${value ?? 'open'}`.trim() || 'open';
}

function normalizeTags(tags) {
  if (tags === undefined || tags === null) {
    return [];
  }

  if (!Array.isArray(tags)) {
    throw new Error('Viewer annotation tags must be an array.');
  }

  return tags
    .map((tag) => `${tag}`.trim())
    .filter(Boolean);
}

function normalizeAnchor(input) {
  const anchor = input?.anchor ?? input;

  if (anchor?.point !== undefined) {
    return {
      point: normalizeVector3(anchor.point),
      type: 'point'
    };
  }

  if (anchor?.bounds !== undefined) {
    return {
      bounds: normalizeBounds(anchor.bounds),
      type: 'bounds'
    };
  }

  if (anchor?.measurementId !== undefined) {
    const measurementId = normalizeNullableId(anchor.measurementId);

    if (!measurementId) {
      throw new Error('Viewer annotation measurement anchor requires measurementId.');
    }

    return {
      measurementId,
      type: 'measurement'
    };
  }

  throw new Error('Viewer annotation requires an anchor with point, bounds, or measurementId.');
}

function createAnnotationEntry(input, fallbackId) {
  const id = normalizeId(input?.id, fallbackId);
  const now = new Date().toISOString();

  return {
    anchor: normalizeAnchor(input),
    body: `${input?.body ?? ''}`,
    createdAt: input?.createdAt ?? now,
    id,
    metadata: input?.metadata !== undefined ? cloneValue(input.metadata) : null,
    status: normalizeStatus(input?.status),
    tags: normalizeTags(input?.tags),
    title: `${input?.title ?? id}`.trim() || id,
    updatedAt: input?.updatedAt ?? now
  };
}

export class ViewerAnnotationStore extends EventTarget {
  constructor({ activeId = null, annotations = [] } = {}) {
    super();
    this.activeId = activeId;
    this.annotations = new Map();
    annotations.forEach((annotation, index) => {
      this.set(annotation, { activate: false, emit: false, fallbackId: `annotation-${index + 1}` });
    });

    if (this.activeId && !this.annotations.has(this.activeId)) {
      this.activeId = null;
    }
  }

  set(annotation, { activate = true, emit = true, fallbackId = `annotation-${this.annotations.size + 1}` } = {}) {
    const entry = createAnnotationEntry(annotation, fallbackId);
    const previous = this.annotations.get(entry.id);

    if (previous?.createdAt) {
      entry.createdAt = previous.createdAt;
    }

    this.annotations.set(entry.id, entry);

    if (activate) {
      this.activeId = entry.id;
    }

    if (emit) {
      this.emitChange('set', entry.id);
    }

    return this.get(entry.id);
  }

  addPoint(point, options = {}) {
    return this.set({
      ...options,
      anchor: { point }
    });
  }

  addBounds(bounds, options = {}) {
    return this.set({
      ...options,
      anchor: { bounds }
    });
  }

  addMeasurement(measurementId, options = {}) {
    return this.set({
      ...options,
      anchor: { measurementId }
    });
  }

  update(id, patch = {}) {
    const current = this.annotations.get(id);

    if (!current) {
      throw new Error(`Viewer annotation not found: ${id}`);
    }

    const anchor = patch.anchor
      ?? (
        patch.point !== undefined
          || patch.bounds !== undefined
          || patch.measurementId !== undefined
          ? undefined
          : current.anchor
      );
    const next = this.set({
      ...current,
      ...patch,
      anchor,
      id,
      updatedAt: patch.updatedAt ?? new Date().toISOString()
    }, { emit: false });
    this.emitChange('update', id);
    return next;
  }

  setStatus(id, status) {
    return this.update(id, { status });
  }

  delete(id) {
    const deleted = this.annotations.delete(id);

    if (deleted) {
      if (this.activeId === id) {
        this.activeId = null;
      }

      this.emitChange('delete', id);
    }

    return deleted;
  }

  clear() {
    this.annotations.clear();
    this.activeId = null;
    this.emitChange('clear');
  }

  has(id) {
    return this.annotations.has(id);
  }

  get(id) {
    const annotation = this.annotations.get(id);
    return annotation ? cloneValue(annotation) : null;
  }

  list({ status, tag } = {}) {
    return Array.from(this.annotations.values())
      .filter((annotation) => status === undefined || annotation.status === status)
      .filter((annotation) => tag === undefined || annotation.tags.includes(tag))
      .map((annotation) => cloneValue(annotation));
  }

  setActive(id) {
    if (id !== null && !this.annotations.has(id)) {
      throw new Error(`Viewer annotation not found: ${id}`);
    }

    this.activeId = id;
    this.emitChange('active', id);
    return this.getActive();
  }

  getActive() {
    return this.activeId ? this.get(this.activeId) : null;
  }

  getState() {
    return {
      activeId: this.activeId,
      annotations: this.list(),
      length: this.annotations.size
    };
  }

  export() {
    return {
      activeId: this.activeId,
      annotations: this.list(),
      version: 1
    };
  }

  import(data, { replace = false } = {}) {
    const annotations = Array.isArray(data?.annotations) ? data.annotations : data;

    if (!Array.isArray(annotations)) {
      throw new Error('ViewerAnnotationStore.import requires an array or { annotations } object.');
    }

    if (replace) {
      this.annotations.clear();
      this.activeId = null;
    }

    annotations.forEach((annotation, index) => {
      this.set(annotation, { activate: false, emit: false, fallbackId: `annotation-${index + 1}` });
    });

    if (data?.activeId !== undefined) {
      this.activeId = data.activeId && this.annotations.has(data.activeId) ? data.activeId : null;
    } else if (this.activeId && !this.annotations.has(this.activeId)) {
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

export function createViewerAnnotationStore(options) {
  return new ViewerAnnotationStore(options);
}

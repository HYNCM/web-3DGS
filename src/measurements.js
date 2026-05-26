import {
  getDistance,
  getPolylineLength,
  normalizeBounds,
  normalizeVector3
} from './bounds.js';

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

function normalizePoints(points) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new Error('Viewer measurement requires at least two points.');
  }

  return points.map((point) => normalizeVector3(point));
}

function getBoundsDimensions(bounds) {
  const normalized = normalizeBounds(bounds);
  const [width, height, depth] = normalized.size;

  return {
    bounds: normalized,
    depth,
    diagonal: getDistance(normalized.min, normalized.max),
    height,
    width
  };
}

function createMeasurementEntry(input, fallbackId) {
  const id = normalizeId(input?.id, fallbackId);
  const name = `${input?.name ?? id}`.trim() || id;
  const type = input?.type ?? (input?.bounds ? 'bounds' : 'distance');
  const entry = {
    createdAt: input?.createdAt ?? new Date().toISOString(),
    id,
    metadata: input?.metadata !== undefined ? cloneValue(input.metadata) : null,
    name,
    type,
    unit: `${input?.unit ?? 'unit'}`,
    updatedAt: input?.updatedAt ?? new Date().toISOString()
  };

  if (type === 'bounds') {
    const dimensions = getBoundsDimensions(input?.bounds);
    return {
      ...entry,
      ...dimensions,
      points: [dimensions.bounds.min, dimensions.bounds.max],
      value: dimensions.diagonal
    };
  }

  if (type === 'distance' || type === 'polyline') {
    const points = normalizePoints(input?.points);
    return {
      ...entry,
      points,
      value: type === 'distance' ? getDistance(points[0], points[points.length - 1]) : getPolylineLength(points)
    };
  }

  throw new Error(`Unsupported viewer measurement type: ${type}`);
}

export class ViewerMeasurementStore extends EventTarget {
  constructor({ measurements = [] } = {}) {
    super();
    this.measurements = new Map();
    measurements.forEach((measurement, index) => {
      this.set(measurement, { emit: false, fallbackId: `measurement-${index + 1}` });
    });
  }

  set(measurement, { emit = true, fallbackId = `measurement-${this.measurements.size + 1}` } = {}) {
    const entry = createMeasurementEntry(measurement, fallbackId);
    const previous = this.measurements.get(entry.id);

    if (previous?.createdAt) {
      entry.createdAt = previous.createdAt;
    }

    this.measurements.set(entry.id, entry);

    if (emit) {
      this.emitChange('set', entry.id);
    }

    return this.get(entry.id);
  }

  measureDistance(points, options = {}) {
    return this.set({
      ...options,
      points,
      type: 'distance'
    });
  }

  measurePolyline(points, options = {}) {
    return this.set({
      ...options,
      points,
      type: 'polyline'
    });
  }

  measureBounds(bounds, options = {}) {
    return this.set({
      ...options,
      bounds,
      type: 'bounds'
    });
  }

  delete(id) {
    const deleted = this.measurements.delete(id);

    if (deleted) {
      this.emitChange('delete', id);
    }

    return deleted;
  }

  clear() {
    this.measurements.clear();
    this.emitChange('clear');
  }

  has(id) {
    return this.measurements.has(id);
  }

  get(id) {
    const measurement = this.measurements.get(id);
    return measurement ? cloneValue(measurement) : null;
  }

  list() {
    return Array.from(this.measurements.values(), cloneValue);
  }

  getState() {
    return {
      length: this.measurements.size,
      measurements: this.list()
    };
  }

  export() {
    return {
      measurements: this.list(),
      version: 1
    };
  }

  import(data, { replace = false } = {}) {
    const measurements = Array.isArray(data?.measurements) ? data.measurements : data;

    if (!Array.isArray(measurements)) {
      throw new Error('ViewerMeasurementStore.import requires an array or { measurements } object.');
    }

    if (replace) {
      this.measurements.clear();
    }

    measurements.forEach((measurement, index) => {
      this.set(measurement, { emit: false, fallbackId: `measurement-${index + 1}` });
    });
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

export function createViewerMeasurementStore(options) {
  return new ViewerMeasurementStore(options);
}

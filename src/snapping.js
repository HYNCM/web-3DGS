import { normalizeVector3 } from './bounds.js';

export const VIEWER_SNAP_MODES = ['nearest', 'floor', 'ceil'];

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function normalizeMode(mode = 'nearest') {
  const normalized = `${mode ?? 'nearest'}`.trim();

  if (VIEWER_SNAP_MODES.includes(normalized)) {
    return normalized;
  }

  throw new Error(`Unsupported viewer snap mode: ${mode}.`);
}

function normalizeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeStep(step) {
  const number = Number(step);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function normalizePrecision(precision = 10) {
  const number = Number(precision);
  return Number.isFinite(number) && number >= 0 ? Math.min(Math.floor(number), 15) : 10;
}

function roundToPrecision(value, precision = 10) {
  if (!Number.isFinite(value)) {
    return value;
  }

  const factor = 10 ** normalizePrecision(precision);
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function applySnapMode(value, mode) {
  if (mode === 'floor') {
    return Math.floor(value);
  }

  if (mode === 'ceil') {
    return Math.ceil(value);
  }

  return Math.round(value);
}

function normalizeStepVector(step, fallback = [0, 0, 0]) {
  if (Array.isArray(step)) {
    return normalizeVector3(step, fallback).map(normalizeStep);
  }

  const normalized = normalizeStep(step);
  return [normalized, normalized, normalized];
}

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

export function snapNumber(value, {
  enabled = true,
  mode = 'nearest',
  origin = 0,
  precision = 10,
  step = 1
} = {}) {
  const number = normalizeNumber(value);

  if (!enabled) {
    return number;
  }

  const normalizedStep = normalizeStep(step);

  if (normalizedStep === 0) {
    return roundToPrecision(number, precision);
  }

  const normalizedOrigin = normalizeNumber(origin);
  const units = (number - normalizedOrigin) / normalizedStep;
  const snapped = normalizedOrigin + applySnapMode(units, normalizeMode(mode)) * normalizedStep;
  return roundToPrecision(snapped, precision);
}

export function snapVector3(value, {
  enabled = true,
  fallback = [0, 0, 0],
  mode = 'nearest',
  origin = [0, 0, 0],
  precision = 10,
  step = 1
} = {}) {
  const vector = normalizeVector3(value, fallback);

  if (!enabled) {
    return vector;
  }

  const originVector = normalizeVector3(origin);
  const stepVector = normalizeStepVector(step);

  return vector.map((component, index) => snapNumber(component, {
    mode,
    origin: originVector[index],
    precision,
    step: stepVector[index]
  }));
}

export function snapTransform(transform = {}, {
  enabled = true,
  mode = 'nearest',
  origin = [0, 0, 0],
  positionStep = 0,
  precision = 10,
  rotationStep = 0,
  scaleOrigin = [0, 0, 0],
  scaleStep = 0,
  step
} = {}) {
  const next = cloneValue(transform ?? {});

  if (!enabled) {
    return next;
  }

  const resolvedPositionStep = positionStep || step || 0;

  if (transform?.position !== undefined) {
    next.position = snapVector3(transform.position, {
      mode,
      origin,
      precision,
      step: resolvedPositionStep
    });
  }

  if (transform?.euler !== undefined) {
    next.euler = snapVector3(transform.euler, {
      mode,
      origin: [0, 0, 0],
      precision,
      step: rotationStep
    });
  }

  if (transform?.scale !== undefined) {
    next.scale = snapVector3(transform.scale, {
      fallback: [1, 1, 1],
      mode,
      origin: scaleOrigin,
      precision,
      step: scaleStep
    });
  }

  return next;
}

export function snapCamera(camera = {}, {
  cameraStep = 0,
  distanceStep = 0,
  enabled = true,
  fovStep = 0,
  mode = 'nearest',
  origin = [0, 0, 0],
  precision = 10,
  targetStep = 0
} = {}) {
  const next = cloneValue(camera ?? {});

  if (!enabled) {
    return next;
  }

  if (camera?.position !== undefined) {
    next.position = snapVector3(camera.position, {
      mode,
      origin,
      precision,
      step: cameraStep
    });
  }

  if (camera?.target !== undefined) {
    next.target = snapVector3(camera.target, {
      mode,
      origin,
      precision,
      step: targetStep || cameraStep
    });
  }

  if (camera?.distance !== undefined) {
    next.distance = snapNumber(camera.distance, {
      mode,
      precision,
      step: distanceStep
    });
  }

  if (camera?.fov !== undefined) {
    next.fov = snapNumber(camera.fov, {
      mode,
      precision,
      step: fovStep
    });
  }

  return next;
}

export class ViewerSnapController extends EventTarget {
  constructor(settings = {}) {
    super();
    this.settings = {
      cameraStep: 0,
      distanceStep: 0,
      enabled: true,
      fovStep: 0,
      mode: 'nearest',
      origin: [0, 0, 0],
      positionStep: 0,
      precision: 10,
      rotationStep: 0,
      scaleOrigin: [0, 0, 0],
      scaleStep: 0,
      targetStep: 0,
      ...settings
    };
    normalizeMode(this.settings.mode);
  }

  setEnabled(enabled = true) {
    this.settings.enabled = enabled !== false;
    this.emitChange(this.settings.enabled ? 'enable' : 'disable');
    return this.getState();
  }

  setSettings(settings = {}) {
    this.settings = {
      ...this.settings,
      ...settings
    };
    normalizeMode(this.settings.mode);
    this.emitChange('set-settings');
    return this.getState();
  }

  snapNumber(value, options = {}) {
    return snapNumber(value, {
      ...this.settings,
      step: this.settings.step ?? 0,
      ...options
    });
  }

  snapVector3(value, options = {}) {
    return snapVector3(value, {
      ...this.settings,
      step: this.settings.positionStep || this.settings.step || 0,
      ...options
    });
  }

  snapTransform(transform, options) {
    return snapTransform(transform, {
      ...this.settings,
      ...options
    });
  }

  snapCamera(camera, options) {
    return snapCamera(camera, {
      ...this.settings,
      ...options
    });
  }

  getState() {
    return cloneValue(this.settings);
  }

  emitChange(action) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState()
    }));
  }
}

export function createViewerSnapController(settings) {
  return new ViewerSnapController(settings);
}

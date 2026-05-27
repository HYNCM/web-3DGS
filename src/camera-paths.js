import { normalizeVector3 } from './bounds.js';

export const WEB3DGS_CAMERA_EASINGS = [
  'linear',
  'easeIn',
  'easeOut',
  'easeInOut'
];

function cloneValue(value) {
  if (value === undefined) {
    return undefined;
  }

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

function normalizeFiniteNumber(value, fallback = null) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeTime(value, fallback) {
  const time = normalizeFiniteNumber(value, fallback);

  if (time === null || time < 0) {
    throw new Error('Camera path keyframe time must be a finite non-negative number.');
  }

  return time;
}

function normalizeDuration(value, fallback = 1) {
  const duration = normalizeFiniteNumber(value, fallback);
  return duration !== null && duration > 0 ? duration : fallback;
}

function normalizeEasing(value) {
  const easing = `${value ?? 'linear'}`.trim();
  return WEB3DGS_CAMERA_EASINGS.includes(easing) ? easing : 'linear';
}

function isFiniteNumberArray(value) {
  return Array.isArray(value) && value.length > 0 && value.every((item) => Number.isFinite(Number(item)));
}

function normalizeCameraValue(value, key) {
  if (['position', 'target', 'up'].includes(key)) {
    return normalizeVector3(value);
  }

  if (isFiniteNumberArray(value)) {
    return value.map(Number);
  }

  if (typeof value === 'number' || (typeof value === 'string' && value.trim())) {
    const number = normalizeFiniteNumber(value, null);
    return number === null ? cloneValue(value) : number;
  }

  return cloneValue(value);
}

function normalizeCamera(camera) {
  if (!camera || typeof camera !== 'object' || Array.isArray(camera)) {
    throw new Error('Camera path keyframe requires a camera object.');
  }

  return Object.fromEntries(
    Object.entries(camera)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, normalizeCameraValue(value, key)])
  );
}

function normalizeKeyframes(keyframes, defaultSegmentDuration = 1) {
  if (!Array.isArray(keyframes) || keyframes.length === 0) {
    throw new Error('Camera path requires at least one keyframe.');
  }

  let nextGeneratedTime = 0;
  let previousTime = -Infinity;

  return keyframes.map((keyframe, index) => {
    const time = normalizeTime(keyframe?.time, nextGeneratedTime);

    if (time <= previousTime) {
      throw new Error('Camera path keyframe times must increase.');
    }

    const entry = {
      camera: normalizeCamera(keyframe.camera),
      easing: normalizeEasing(keyframe.easing),
      id: normalizeId(keyframe.id, `keyframe-${index + 1}`),
      name: `${keyframe.name ?? keyframe.id ?? `Keyframe ${index + 1}`}`.trim() || `Keyframe ${index + 1}`,
      time
    };

    previousTime = time;
    nextGeneratedTime = time + normalizeDuration(keyframe.duration, defaultSegmentDuration);
    return entry;
  });
}

function getDurationFromKeyframes(keyframes) {
  return keyframes.length > 1 ? keyframes[keyframes.length - 1].time : 0;
}

function normalizeMetadata(metadata) {
  return metadata !== undefined ? cloneValue(metadata) : null;
}

export function normalizeCameraPath(input, {
  defaultSegmentDuration = 1,
  fallbackId = 'camera-path-1'
} = {}) {
  if (!input || typeof input !== 'object') {
    throw new Error('Camera path requires an object.');
  }

  const id = normalizeId(input.id, fallbackId);
  const keyframes = normalizeKeyframes(input.keyframes, defaultSegmentDuration);

  return {
    createdAt: input.createdAt ?? new Date().toISOString(),
    id,
    keyframes,
    loop: input.loop === true,
    metadata: normalizeMetadata(input.metadata),
    name: `${input.name ?? id}`.trim() || id,
    totalDuration: getDurationFromKeyframes(keyframes),
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    version: 1
  };
}

export function getCameraPathDuration(path) {
  return normalizeCameraPath(path).totalDuration;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getLoopedTime(time, duration) {
  if (duration <= 0) {
    return 0;
  }

  return ((time % duration) + duration) % duration;
}

function applyEasing(progress, easing = 'linear') {
  const t = clamp(progress, 0, 1);

  if (easing === 'easeIn') {
    return t * t;
  }

  if (easing === 'easeOut') {
    return 1 - ((1 - t) * (1 - t));
  }

  if (easing === 'easeInOut') {
    return t < 0.5
      ? 2 * t * t
      : 1 - ((-2 * t + 2) ** 2) / 2;
  }

  return t;
}

function interpolateNumber(a, b, progress) {
  return a + ((b - a) * progress);
}

function canInterpolateArray(a, b) {
  return Array.isArray(a)
    && Array.isArray(b)
    && a.length === b.length
    && isFiniteNumberArray(a)
    && isFiniteNumberArray(b);
}

function interpolateValue(a, b, progress) {
  if (Number.isFinite(a) && Number.isFinite(b)) {
    return interpolateNumber(a, b, progress);
  }

  if (canInterpolateArray(a, b)) {
    return a.map((value, index) => interpolateNumber(value, b[index], progress));
  }

  return progress < 1 ? cloneValue(a) : cloneValue(b);
}

export function interpolateCameraState(fromCamera, toCamera, progress) {
  const from = normalizeCamera(fromCamera);
  const to = normalizeCamera(toCamera);
  const keys = new Set([...Object.keys(from), ...Object.keys(to)]);
  const t = clamp(progress, 0, 1);
  const camera = {};

  keys.forEach((key) => {
    if (from[key] === undefined) {
      camera[key] = cloneValue(to[key]);
      return;
    }

    if (to[key] === undefined) {
      camera[key] = cloneValue(from[key]);
      return;
    }

    camera[key] = interpolateValue(from[key], to[key], t);
  });

  return camera;
}

function getSegment(keyframes, time) {
  for (let index = 0; index < keyframes.length - 1; index += 1) {
    const current = keyframes[index];
    const next = keyframes[index + 1];

    if (time >= current.time && time <= next.time) {
      return {
        current,
        next
      };
    }
  }

  return {
    current: keyframes[keyframes.length - 1],
    next: null
  };
}

export function sampleCameraPath(path, time = 0, options = {}) {
  const normalized = normalizeCameraPath(path);
  const duration = normalized.totalDuration;

  if (normalized.keyframes.length === 1 || duration <= 0) {
    return cloneValue(normalized.keyframes[0].camera);
  }

  const shouldLoop = options.loop ?? normalized.loop;
  const rawTime = normalizeFiniteNumber(time, 0) ?? 0;
  const sampleTime = shouldLoop
    ? getLoopedTime(rawTime, duration)
    : clamp(rawTime, 0, duration);

  if (!shouldLoop && sampleTime >= duration) {
    return cloneValue(normalized.keyframes[normalized.keyframes.length - 1].camera);
  }

  const { current, next } = getSegment(normalized.keyframes, sampleTime);

  if (!next) {
    return cloneValue(current.camera);
  }

  const segmentDuration = Math.max(0.000001, next.time - current.time);
  const progress = (sampleTime - current.time) / segmentDuration;
  const easedProgress = applyEasing(progress, current.easing);

  return interpolateCameraState(current.camera, next.camera, easedProgress);
}

function createPathEntry(input, fallbackId, options = {}) {
  return normalizeCameraPath(input, {
    defaultSegmentDuration: options.defaultSegmentDuration,
    fallbackId
  });
}

function normalizePlaybackRate(value, fallback = 1) {
  const rate = Number(value);
  return Number.isFinite(rate) && rate !== 0 ? rate : fallback;
}

function getDefaultClock() {
  if (typeof globalThis.performance?.now === 'function') {
    return () => globalThis.performance.now();
  }

  return () => Date.now();
}

function getDefaultRequestFrame() {
  return typeof globalThis.requestAnimationFrame === 'function'
    ? globalThis.requestAnimationFrame.bind(globalThis)
    : null;
}

function getDefaultCancelFrame() {
  return typeof globalThis.cancelAnimationFrame === 'function'
    ? globalThis.cancelAnimationFrame.bind(globalThis)
    : null;
}

function normalizePlayerTime(time, path, loop) {
  const duration = getCameraPathDuration(path);
  const rawTime = normalizeFiniteNumber(time, 0) ?? 0;
  const shouldLoop = loop ?? path.loop;

  if (shouldLoop && duration > 0) {
    return getLoopedTime(rawTime, duration);
  }

  return clamp(rawTime, 0, duration);
}

export class ViewerCameraPathStore extends EventTarget {
  constructor({ activeId = null, defaultSegmentDuration = 1, paths = [] } = {}) {
    super();
    this.activeId = activeId;
    this.defaultSegmentDuration = normalizeDuration(defaultSegmentDuration, 1);
    this.paths = new Map();
    paths.forEach((path, index) => {
      this.set(path, { emit: false, fallbackId: `camera-path-${index + 1}` });
    });

    if (this.activeId && !this.paths.has(this.activeId)) {
      this.activeId = null;
    }
  }

  saveFrom(viewer, { id, keyframeId, keyframeName, loop, metadata, name } = {}) {
    if (!viewer?.getCamera) {
      throw new Error('ViewerCameraPathStore.saveFrom requires a viewer with getCamera().');
    }

    return this.set({
      id,
      keyframes: [{
        camera: viewer.getCamera(),
        id: keyframeId,
        name: keyframeName,
        time: 0
      }],
      loop,
      metadata,
      name
    });
  }

  appendFrom(viewer, id = this.activeId, {
    duration = this.defaultSegmentDuration,
    easing,
    keyframeId,
    keyframeName,
    time
  } = {}) {
    if (!viewer?.getCamera) {
      throw new Error('ViewerCameraPathStore.appendFrom requires a viewer with getCamera().');
    }

    const path = this.get(id);

    if (!path) {
      throw new Error(`Camera path not found: ${id}`);
    }

    const keyframes = path.keyframes.map(cloneValue);
    const lastTime = path.totalDuration;
    const nextTime = time !== undefined
      ? normalizeTime(time, lastTime + normalizeDuration(duration, this.defaultSegmentDuration))
      : lastTime + normalizeDuration(duration, this.defaultSegmentDuration);

    if (nextTime <= lastTime) {
      throw new Error('Camera path appended keyframe time must be greater than the current duration.');
    }

    if (easing !== undefined && keyframes.length > 0) {
      keyframes[keyframes.length - 1].easing = normalizeEasing(easing);
    }

    keyframes.push({
      camera: viewer.getCamera(),
      id: keyframeId,
      name: keyframeName,
      time: nextTime
    });

    return this.set({
      ...path,
      keyframes,
      updatedAt: new Date().toISOString()
    });
  }

  set(path, {
    activate = true,
    emit = true,
    fallbackId = `camera-path-${this.paths.size + 1}`
  } = {}) {
    const entry = createPathEntry(path, fallbackId, {
      defaultSegmentDuration: this.defaultSegmentDuration
    });
    const previous = this.paths.get(entry.id);

    if (previous?.createdAt) {
      entry.createdAt = previous.createdAt;
    }

    this.paths.set(entry.id, entry);

    if (activate) {
      this.activeId = entry.id;
    }

    if (emit) {
      this.emitChange('set', entry.id);
    }

    return this.get(entry.id);
  }

  delete(id) {
    const deleted = this.paths.delete(id);

    if (deleted) {
      if (this.activeId === id) {
        this.activeId = null;
      }

      this.emitChange('delete', id);
    }

    return deleted;
  }

  clear() {
    this.paths.clear();
    this.activeId = null;
    this.emitChange('clear');
  }

  has(id) {
    return this.paths.has(id);
  }

  get(id) {
    const path = this.paths.get(id);
    return path ? cloneValue(path) : null;
  }

  list() {
    return Array.from(this.paths.values(), (path) => ({
      createdAt: path.createdAt,
      id: path.id,
      length: path.keyframes.length,
      loop: path.loop,
      metadata: path.metadata !== null ? cloneValue(path.metadata) : null,
      name: path.name,
      totalDuration: path.totalDuration,
      updatedAt: path.updatedAt
    }));
  }

  setActive(id) {
    if (id !== null && !this.paths.has(id)) {
      throw new Error(`Camera path not found: ${id}`);
    }

    this.activeId = id;
    this.emitChange('active', id);
    return this.getActive();
  }

  getActive() {
    return this.activeId ? this.get(this.activeId) : null;
  }

  sample(id = this.activeId, time = 0, options) {
    const path = this.get(id);

    if (!path) {
      throw new Error(`Camera path not found: ${id}`);
    }

    return sampleCameraPath(path, time, options);
  }

  applyTo(viewer, id = this.activeId, time = 0, options) {
    if (!viewer?.setCamera) {
      throw new Error('ViewerCameraPathStore.applyTo requires a viewer with setCamera().');
    }

    const camera = this.sample(id, time, options);
    viewer.setCamera(camera);
    return camera;
  }

  getState() {
    return {
      activeId: this.activeId,
      length: this.paths.size,
      paths: this.list()
    };
  }

  export() {
    return {
      activeId: this.activeId,
      paths: Array.from(this.paths.values(), cloneValue),
      version: 1
    };
  }

  import(data, { replace = false } = {}) {
    const paths = Array.isArray(data?.paths) ? data.paths : data;

    if (!Array.isArray(paths)) {
      throw new Error('ViewerCameraPathStore.import requires an array or { paths } object.');
    }

    if (replace) {
      this.paths.clear();
      this.activeId = null;
    }

    paths.forEach((path, index) => {
      this.set(path, { activate: false, emit: false, fallbackId: `camera-path-${index + 1}` });
    });

    if (data?.activeId !== undefined) {
      this.activeId = data.activeId && this.paths.has(data.activeId) ? data.activeId : null;
    } else if (this.activeId && !this.paths.has(this.activeId)) {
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

export class ViewerCameraPathPlayer extends EventTarget {
  constructor(viewer, {
    autoplay = false,
    cancelFrame,
    clock,
    loop,
    path = null,
    pathId = null,
    rate = 1,
    requestFrame,
    store = null
  } = {}) {
    super();

    if (!viewer?.setCamera) {
      throw new Error('ViewerCameraPathPlayer requires a viewer with setCamera().');
    }

    this.cancelFrame = cancelFrame ?? getDefaultCancelFrame();
    this.clock = clock ?? getDefaultClock();
    this.frameId = null;
    this.lastTimestamp = null;
    this.loop = loop;
    this.path = path ? normalizeCameraPath(path) : null;
    this.pathId = pathId ?? this.path?.id ?? null;
    this.playing = false;
    this.rate = normalizePlaybackRate(rate);
    this.requestFrame = requestFrame === false ? null : requestFrame ?? getDefaultRequestFrame();
    this.store = store;
    this.time = 0;
    this.viewer = viewer;

    if (autoplay) {
      this.play();
    }
  }

  setStore(store, { pathId = this.pathId } = {}) {
    this.store = store;
    this.path = null;
    this.pathId = pathId;
    this.time = normalizePlayerTime(this.time, this.resolvePath(true), this.loop);
    this.emitChange('set-store');
    return this.getState();
  }

  setPath(path, { pathId } = {}) {
    this.path = normalizeCameraPath(path);
    this.pathId = pathId ?? this.path.id;
    this.time = normalizePlayerTime(this.time, this.path, this.loop);
    this.emitChange('set-path');
    return this.getState();
  }

  setPathId(pathId) {
    this.path = null;
    this.pathId = pathId;
    this.time = normalizePlayerTime(this.time, this.resolvePath(true), this.loop);
    this.emitChange('set-path-id');
    return this.getState();
  }

  setLoop(loop) {
    this.loop = loop === undefined ? undefined : loop === true;
    this.time = normalizePlayerTime(this.time, this.resolvePath(true), this.loop);
    this.emitChange('set-loop');
    return this.getState();
  }

  setRate(rate) {
    this.rate = normalizePlaybackRate(rate, this.rate);
    this.emitChange('set-rate');
    return this.getState();
  }

  play({
    loop,
    pathId,
    rate,
    startTime,
    time
  } = {}) {
    if (pathId !== undefined) {
      this.path = null;
      this.pathId = pathId;
    }

    if (loop !== undefined) {
      this.loop = loop === true;
    }

    if (rate !== undefined) {
      this.rate = normalizePlaybackRate(rate, this.rate);
    }

    const path = this.resolvePath(true);
    const nextTime = startTime ?? time;

    if (nextTime !== undefined) {
      this.time = normalizePlayerTime(nextTime, path, this.loop);
    } else {
      this.time = normalizePlayerTime(this.time, path, this.loop);
    }

    this.playing = true;
    this.lastTimestamp = this.clock();
    this.apply(path);

    if (getCameraPathDuration(path) <= 0) {
      this.playing = false;
      this.lastTimestamp = null;
      this.emitChange('complete');
      return this.getState();
    }

    this.emitChange('play');
    this.scheduleFrame();
    return this.getState();
  }

  pause() {
    if (!this.playing) {
      return this.getState();
    }

    this.playing = false;
    this.lastTimestamp = null;
    this.cancelScheduledFrame();
    this.emitChange('pause');
    return this.getState();
  }

  stop() {
    const path = this.resolvePath(true);
    this.playing = false;
    this.lastTimestamp = null;
    this.cancelScheduledFrame();
    this.time = 0;
    this.apply(path);
    this.emitChange('stop');
    return this.getState();
  }

  seek(time = 0, { loop, pathId } = {}) {
    if (pathId !== undefined) {
      this.path = null;
      this.pathId = pathId;
    }

    if (loop !== undefined) {
      this.loop = loop === true;
    }

    const path = this.resolvePath(true);
    this.time = normalizePlayerTime(time, path, this.loop);
    this.apply(path);
    this.emitChange('seek');
    return this.getState();
  }

  tick(timestamp = this.clock()) {
    if (!this.playing) {
      return this.getState();
    }

    const path = this.resolvePath(true);
    const duration = getCameraPathDuration(path);

    if (duration <= 0) {
      this.playing = false;
      this.lastTimestamp = null;
      this.cancelScheduledFrame();
      this.apply(path);
      this.emitChange('complete');
      return this.getState();
    }

    if (this.lastTimestamp === null) {
      this.lastTimestamp = timestamp;
    }

    const deltaSeconds = ((timestamp - this.lastTimestamp) / 1000) * this.rate;
    const shouldLoop = this.loop ?? path.loop;
    let completed = false;
    let nextTime = this.time + deltaSeconds;
    this.lastTimestamp = timestamp;

    if (shouldLoop) {
      nextTime = getLoopedTime(nextTime, duration);
    } else if (this.rate >= 0 && nextTime >= duration) {
      nextTime = duration;
      completed = true;
    } else if (this.rate < 0 && nextTime <= 0) {
      nextTime = 0;
      completed = true;
    } else {
      nextTime = clamp(nextTime, 0, duration);
    }

    this.time = nextTime;
    this.apply(path);

    if (completed) {
      this.playing = false;
      this.lastTimestamp = null;
      this.cancelScheduledFrame();
      this.emitChange('complete');
      return this.getState();
    }

    this.emitChange('tick');
    this.scheduleFrame();
    return this.getState();
  }

  dispose() {
    this.playing = false;
    this.lastTimestamp = null;
    this.cancelScheduledFrame();
    this.emitChange('dispose');
  }

  resolvePath(required = false) {
    if (this.path) {
      return this.path;
    }

    const id = this.pathId ?? this.store?.activeId ?? null;
    const path = id ? this.store?.get?.(id) : this.store?.getActive?.();

    if (!path && required) {
      throw new Error(`Camera path not found: ${id ?? 'active'}`);
    }

    return path ?? null;
  }

  apply(path = this.resolvePath(true)) {
    const camera = sampleCameraPath(path, this.time, {
      loop: this.loop
    });
    this.viewer.setCamera(camera);
    return camera;
  }

  scheduleFrame() {
    if (!this.playing || this.frameId !== null || !this.requestFrame) {
      return;
    }

    this.frameId = this.requestFrame((timestamp) => {
      this.frameId = null;
      this.tick(timestamp);
    });
  }

  cancelScheduledFrame() {
    if (this.frameId === null) {
      return;
    }

    if (this.cancelFrame) {
      this.cancelFrame(this.frameId);
    }

    this.frameId = null;
  }

  getState() {
    const path = this.resolvePath(false);
    const duration = path ? getCameraPathDuration(path) : 0;

    return {
      duration,
      hasPath: !!path,
      loop: this.loop ?? path?.loop ?? false,
      pathId: this.pathId ?? path?.id ?? null,
      playing: this.playing,
      progress: duration > 0 ? this.time / duration : 0,
      rate: this.rate,
      time: this.time
    };
  }

  emitChange(action) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState()
    }));
  }
}

export function createViewerCameraPathStore(options) {
  return new ViewerCameraPathStore(options);
}

export function createViewerCameraPathPlayer(viewer, options) {
  return new ViewerCameraPathPlayer(viewer, options);
}

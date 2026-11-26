import {
  Application,
  Asset,
  Color,
  DEVICETYPE_WEBGL2,
  DEVICETYPE_WEBGPU,
  Entity,
  FILLMODE_NONE,
  GSPLAT_RENDERER_AUTO,
  GSPLAT_RENDERER_COMPUTE,
  GSPLAT_RENDERER_RASTER_CPU_SORT,
  GSPLAT_RENDERER_RASTER_GPU_SORT,
  RESOLUTION_AUTO,
  Vec3,
  createGraphicsDevice
} from 'playcanvas';
import {
  createPlayCanvasSourceFromFile,
  createPlayCanvasSourceFromUrl,
  formatBytes
} from './assets.js';
import { getTransformedBounds } from './bounds.js';

export const PLAYCANVAS_RENDERER_MODES = ['auto', 'compute', 'gpu', 'cpu'];

const rendererMap = new Map([
  ['auto', GSPLAT_RENDERER_AUTO],
  ['compute', GSPLAT_RENDERER_COMPUTE],
  ['gpu', GSPLAT_RENDERER_RASTER_GPU_SORT],
  ['cpu', GSPLAT_RENDERER_RASTER_CPU_SORT]
]);

const rendererNames = new Map([
  [GSPLAT_RENDERER_AUTO, 'auto'],
  [GSPLAT_RENDERER_COMPUTE, 'compute'],
  [GSPLAT_RENDERER_RASTER_GPU_SORT, 'gpu'],
  [GSPLAT_RENDERER_RASTER_CPU_SORT, 'cpu']
]);

function getRendererModeName(mode) {
  return rendererNames.get(mode) ?? null;
}

export const PLAYCANVAS_SPLAT_BUDGET_MODES = ['target', 'limit'];

const defaultPlayCanvasOptions = {
  background: [0.04, 0.04, 0.035],
  camera: {
    farClip: 1000,
    fov: 58,
    nearClip: 0.01
  },
  colorizeLod: false,
  deviceTypes: [DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2],
  enableControls: true,
  highQualitySH: true,
  lodBaseDistance: 5,
  lodMultiplier: 3,
  lodRangeMax: 99,
  lodRangeMin: 0,
  minContribution: 0.002,
  minPixelSize: 2,
  rendererMode: 'auto',
  splatBudget: 4000000,
  splatBudgetMode: 'target',
  splatEuler: [0, 0, 180],
  splatPosition: [0, 0, 0],
  splatScale: [1, 1, 1]
};

function normalizeSplatBudgetMode(mode = 'target') {
  const normalized = `${mode ?? 'target'}`.trim().toLowerCase();

  if (!PLAYCANVAS_SPLAT_BUDGET_MODES.includes(normalized)) {
    throw new Error(`Unsupported PlayCanvas splat budget mode: ${mode}.`);
  }

  return normalized;
}

const defaultOrbit = {
  distance: 4.4,
  pitch: -0.24,
  target: [0, 0, 0],
  yaw: 0.55
};

function normalizeNumber(value, fallback, min = -Infinity, max = Infinity) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, number));
}

function normalizeVector3(value, fallback) {
  const source = Array.isArray(value) ? value : fallback;

  return [0, 1, 2].map((index) => {
    const number = Number(source[index]);
    return Number.isFinite(number) ? number : fallback[index];
  });
}

function normalizeCameraOptions(camera = {}, fallback = defaultPlayCanvasOptions.camera) {
  return {
    farClip: normalizeNumber(camera.farClip, fallback.farClip, 0.01),
    fov: normalizeNumber(camera.fov, fallback.fov, 1, 179),
    nearClip: normalizeNumber(camera.nearClip, fallback.nearClip, 0.0001)
  };
}

function mergePlayCanvasOptions(options = {}) {
  const merged = {
    ...defaultPlayCanvasOptions,
    ...options,
    camera: {
      ...defaultPlayCanvasOptions.camera,
      ...(options.camera ?? {})
    }
  };

  const lodRangeMin = Math.max(0, Math.floor(normalizeNumber(merged.lodRangeMin, 0)));

  return {
    ...merged,
    background: normalizeVector3(merged.background, defaultPlayCanvasOptions.background),
    camera: normalizeCameraOptions(merged.camera),
    lodRangeMax: Math.max(lodRangeMin, Math.floor(normalizeNumber(merged.lodRangeMax, 99))),
    lodRangeMin,
    minPixelSize: normalizeNumber(merged.minPixelSize, defaultPlayCanvasOptions.minPixelSize, 0, 64),
    splatBudget: Math.max(0, Math.floor(normalizeNumber(merged.splatBudget, defaultPlayCanvasOptions.splatBudget))),
    splatBudgetMode: normalizeSplatBudgetMode(merged.splatBudgetMode),
    splatEuler: normalizeVector3(merged.splatEuler, defaultPlayCanvasOptions.splatEuler),
    splatPosition: normalizeVector3(merged.splatPosition, defaultPlayCanvasOptions.splatPosition),
    splatScale: normalizeVector3(merged.splatScale, defaultPlayCanvasOptions.splatScale)
  };
}

function cloneSource(source) {
  return {
    blob: source.blob,
    displayName: source.displayName,
    file: source.blob
      ? {
          ...source.file,
          contents: new Response(source.blob)
        }
      : source.file,
    kind: source.kind,
    name: source.name,
    shareable: !!source.shareable,
    url: source.url
  };
}

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function isStreamingResource(resource) {
  return !!resource?.octree;
}

function getSerializableSource(source) {
  const url = source?.url ?? source?.file?.url;

  if (!source?.shareable || !url) {
    return null;
  }

  return {
    displayName: source.displayName,
    kind: source.kind,
    name: source.name,
    url
  };
}

function assertStateRenderer(state, renderer) {
  if (!state || typeof state !== 'object') {
    throw new Error('Viewer state must be an object.');
  }

  if (state.renderer && state.renderer !== renderer) {
    throw new Error(`Cannot apply ${state.renderer} state to ${renderer} viewer.`);
  }
}

function getOrbitPosition(orbit) {
  const cosPitch = Math.cos(orbit.pitch);

  return [
    orbit.target.x + Math.sin(orbit.yaw) * cosPitch * orbit.distance,
    orbit.target.y + Math.sin(orbit.pitch) * orbit.distance,
    orbit.target.z + Math.cos(orbit.yaw) * cosPitch * orbit.distance
  ];
}

function getOrbitState(orbit = {}) {
  const target = orbit.target ?? defaultOrbit.target;

  return {
    distance: normalizeNumber(orbit.distance, defaultOrbit.distance, 0.15, 10000),
    dragging: false,
    lastX: 0,
    lastY: 0,
    mode: 'orbit',
    pitch: normalizeNumber(orbit.pitch, defaultOrbit.pitch, -1.55, 1.55),
    target: new Vec3(...normalizeVector3(target, defaultOrbit.target)),
    yaw: normalizeNumber(orbit.yaw, defaultOrbit.yaw)
  };
}

export class PlayCanvasGsplatViewer extends EventTarget {
  constructor({
    canvas,
    onStatus,
    onMetrics,
    orbit,
    ...options
  }) {
    super();

    if (!canvas) {
      throw new Error('PlayCanvasGsplatViewer requires a canvas.');
    }

    this.canvas = canvas;
    this.options = mergePlayCanvasOptions(options);
    this.onStatus = onStatus;
    this.onMetrics = onMetrics;
    this.app = null;
    this.asset = null;
    this.camera = null;
    this.controlCleanups = [];
    this.currentSource = null;
    this.disposed = false;
    this.loadToken = 0;
    this.metricsTimer = 0;
    this.orbit = getOrbitState(orbit);
    this.resizeObserver = null;
    this.splat = null;
  }

  async boot() {
    this.emitStatus('Starting graphics device', 'loading');

    const graphicsDevice = await createGraphicsDevice(this.canvas, {
      antialias: false,
      depth: true,
      deviceTypes: this.options.deviceTypes,
      powerPreference: 'high-performance'
    });

    if (this.disposed) {
      graphicsDevice.destroy?.();
      return this;
    }

    const app = new Application(this.canvas, { graphicsDevice });
    this.app = app;
    app.setCanvasFillMode(FILLMODE_NONE);
    app.setCanvasResolution(RESOLUTION_AUTO);
    app.start();

    this.createCamera();

    if (this.options.enableControls) {
      this.bindOrbitControls();
    }

    this.applyOptions();
    this.resize();

    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    }

    this.metricsTimer = globalThis.setInterval(() => this.updateMetrics(), 500);
    this.emitStatus(`Backend ${app.graphicsDevice.deviceType}`, 'ready');
    this.updateMetrics();
    return this;
  }

  async loadUrl(url) {
    return this.load(createPlayCanvasSourceFromUrl(url));
  }

  async loadFile(file) {
    return this.load(createPlayCanvasSourceFromFile(file));
  }

  async reload() {
    if (!this.currentSource) {
      this.applyOptions();
      return null;
    }

    return this.load(cloneSource(this.currentSource));
  }

  async load(source) {
    if (this.disposed) {
      throw new Error('PlayCanvasGsplatViewer is disposed.');
    }

    if (!this.app) {
      throw new Error('PlayCanvasGsplatViewer must boot before loading assets.');
    }

    if (!source?.file?.url) {
      throw new Error('PlayCanvasGsplatViewer.load requires a source with file.url.');
    }

    const loadToken = this.loadToken + 1;
    this.loadToken = loadToken;
    this.currentSource = cloneSource(source);
    this.emitStatus(`Loading ${source.displayName}`, 'loading', null, { source });

    try {
      this.clear();

      const asset = new Asset(source.name, 'gsplat', source.file);
      const onProgress = (received, total) => {
        if (loadToken !== this.loadToken) {
          return;
        }

        const progress = {
          loaded: received,
          percent: total > 0 ? Math.min(100, Math.round((received / total) * 100)) : null,
          total
        };

        this.dispatchEvent(createDetailEvent('progress', {
          message: progress.percent !== null
            ? `Loading ${source.displayName}: ${progress.percent}%`
            : `Loading ${source.displayName}: ${formatBytes(received)}`,
          progress,
          source
        }));

        if (total > 0) {
          this.emitStatus(`Loading ${source.displayName}: ${progress.percent}%`, 'loading', null, { progress, source });
        } else if (received > 0) {
          this.emitStatus(`Loading ${source.displayName}: ${formatBytes(received)}`, 'loading', null, { progress, source });
        }
      };

      asset.on('progress', onProgress);
      this.app.assets.add(asset);
      this.asset = asset;

      await new Promise((resolve, reject) => {
        asset.once('load', resolve);
        asset.once('error', reject);
        this.app.assets.load(asset);
      });

      asset.off('progress', onProgress);

      if (loadToken !== this.loadToken || this.asset !== asset) {
        this.unloadAsset(asset);
        return null;
      }

      const streaming = source.kind === 'streaming' || isStreamingResource(asset.resource);
      const splat = new Entity('GSplat');
      splat.addComponent('gsplat', {
        asset,
        highQualitySH: this.options.highQualitySH,
        lodBaseDistance: this.options.lodBaseDistance,
        lodMultiplier: this.options.lodMultiplier,
        lodRangeMax: this.options.lodRangeMax,
        lodRangeMin: this.options.lodRangeMin
      });

      this.app.root.addChild(splat);
      this.splat = splat;
      this.applySplatTransform();
      this.applyOptions();
      this.emitStatus(streaming ? 'LOD metadata loaded' : 'Asset loaded', 'loaded', null, { source });
      this.dispatchEvent(createDetailEvent('load', { asset, source, splat }));
      return splat;
    } catch (error) {
      if (loadToken === this.loadToken) {
        this.clear();
        this.currentSource = null;
        this.emitStatus(error?.message ? `Load failed: ${error.message}` : 'Load failed', 'error', error, { source });
        this.dispatchEvent(createDetailEvent('error', { error, source }));
      }
      throw error;
    } finally {
      if (loadToken === this.loadToken) {
        this.updateMetrics();
      }
    }
  }

  setOptions(options = {}) {
    const { orbit, ...viewerOptions } = options;

    this.options = mergePlayCanvasOptions({
      ...this.options,
      ...viewerOptions,
      camera: {
        ...this.options.camera,
        ...(viewerOptions.camera ?? {})
      }
    });

    if (orbit) {
      this.setCamera(orbit, { skipOptions: true });
      return this;
    }

    this.applyOptions();
    return this;
  }

  setTransform(transform = {}) {
    const options = {};

    if (transform.position !== undefined) {
      options.splatPosition = transform.position;
    }

    if (transform.euler !== undefined) {
      options.splatEuler = transform.euler;
    }

    if (transform.scale !== undefined) {
      options.splatScale = transform.scale;
    }

    return this.setOptions(options);
  }

  getTransform() {
    return {
      euler: [...this.options.splatEuler],
      position: [...this.options.splatPosition],
      scale: [...this.options.splatScale]
    };
  }

  getBounds() {
    const aabb = this.asset?.resource?.aabb ?? this.splat?.gsplat?.instance?.meshInstance?.aabb;

    if (!aabb?.center || !aabb?.halfExtents) {
      return null;
    }

    return getTransformedBounds({
      center: [aabb.center.x, aabb.center.y, aabb.center.z],
      size: [aabb.halfExtents.x * 2, aabb.halfExtents.y * 2, aabb.halfExtents.z * 2]
    }, this.getTransform());
  }

  setCamera(camera = {}, { skipOptions = false } = {}) {
    if (!skipOptions && (
      camera.fov !== undefined ||
      camera.nearClip !== undefined ||
      camera.farClip !== undefined
    )) {
      this.options = mergePlayCanvasOptions({
        ...this.options,
        camera: {
          ...this.options.camera,
          farClip: camera.farClip ?? this.options.camera.farClip,
          fov: camera.fov ?? this.options.camera.fov,
          nearClip: camera.nearClip ?? this.options.camera.nearClip
        }
      });
    }

    if (camera.target !== undefined) {
      this.orbit.target.set(...normalizeVector3(camera.target, this.getCamera().target));
    }

    if (camera.position !== undefined) {
      const position = normalizeVector3(camera.position, this.getCamera().position);
      const dx = position[0] - this.orbit.target.x;
      const dy = position[1] - this.orbit.target.y;
      const dz = position[2] - this.orbit.target.z;
      const distance = Math.max(0.15, Math.hypot(dx, dy, dz));

      this.orbit.distance = distance;
      this.orbit.pitch = Math.asin(Math.max(-1, Math.min(1, dy / distance)));
      this.orbit.yaw = Math.atan2(dx, dz);
    } else {
      if (camera.distance !== undefined) {
        this.orbit.distance = normalizeNumber(camera.distance, this.orbit.distance, 0.15, 10000);
      }

      if (camera.pitch !== undefined) {
        this.orbit.pitch = normalizeNumber(camera.pitch, this.orbit.pitch, -1.55, 1.55);
      }

      if (camera.yaw !== undefined) {
        this.orbit.yaw = normalizeNumber(camera.yaw, this.orbit.yaw);
      }
    }

    this.applyCameraOptions();
    this.updateCamera();
    this.updateMetrics();
    return this;
  }

  getCamera() {
    const [x, y, z] = getOrbitPosition(this.orbit);

    return {
      distance: this.orbit.distance,
      farClip: this.options.camera.farClip,
      fov: this.options.camera.fov,
      nearClip: this.options.camera.nearClip,
      pitch: this.orbit.pitch,
      position: [x, y, z],
      target: [this.orbit.target.x, this.orbit.target.y, this.orbit.target.z],
      yaw: this.orbit.yaw
    };
  }

  getState() {
    return {
      camera: this.getCamera(),
      options: {
        colorizeLod: this.options.colorizeLod,
        highQualitySH: this.options.highQualitySH,
        lodBaseDistance: this.options.lodBaseDistance,
        lodMultiplier: this.options.lodMultiplier,
        lodRangeMax: this.options.lodRangeMax,
        lodRangeMin: this.options.lodRangeMin,
        minContribution: this.options.minContribution,
        minPixelSize: this.options.minPixelSize,
        rendererMode: this.options.rendererMode,
        splatBudget: this.options.splatBudget,
        splatBudgetMode: this.options.splatBudgetMode
      },
      renderer: 'playcanvas',
      source: getSerializableSource(this.currentSource),
      transform: this.getTransform(),
      version: 1
    };
  }

  async applyState(state, { load = false } = {}) {
    assertStateRenderer(state, 'playcanvas');

    if (state.options) {
      this.setOptions(state.options);
    }

    if (state.transform) {
      this.setTransform(state.transform);
    }

    if (state.camera) {
      this.setCamera(state.camera);
    }

    if (load && state.source?.url) {
      return this.loadUrl(state.source.url);
    }

    this.updateMetrics();
    return null;
  }

  applyOptions() {
    this.applySplatTransform();
    this.applyCameraOptions();

    if (!this.app?.scene?.gsplat) {
      this.updateMetrics();
      return;
    }

    const params = this.app.scene.gsplat;

    params.renderer = rendererMap.get(this.options.rendererMode) ?? GSPLAT_RENDERER_AUTO;
    params.minContribution = this.options.minContribution;
    params.minPixelSize = this.options.minPixelSize;
    params.colorizeLod = this.options.colorizeLod;
    params.splatBudget = this.options.splatBudget;
    params.splatBudgetMode = this.options.splatBudgetMode;

    if (this.splat?.gsplat) {
      this.splat.gsplat.highQualitySH = this.options.highQualitySH;
      this.splat.gsplat.lodBaseDistance = this.options.lodBaseDistance;
      this.splat.gsplat.lodMultiplier = this.options.lodMultiplier;
      this.splat.gsplat.lodRangeMax = this.options.lodRangeMax;
      this.splat.gsplat.lodRangeMin = this.options.lodRangeMin;
    }

    this.updateMetrics();
  }

  applySplatTransform() {
    if (!this.splat) {
      return;
    }

    this.splat.setLocalPosition(...this.options.splatPosition);
    this.splat.setLocalEulerAngles(...this.options.splatEuler);
    this.splat.setLocalScale(...this.options.splatScale);
  }

  applyCameraOptions() {
    if (!this.camera?.camera) {
      return;
    }

    this.camera.camera.farClip = this.options.camera.farClip;
    this.camera.camera.fov = this.options.camera.fov;
    this.camera.camera.nearClip = this.options.camera.nearClip;
  }

  createCamera() {
    const camera = new Entity('Camera');
    const [r, g, b] = this.options.background;

    camera.addComponent('camera', {
      clearColor: new Color(r, g, b),
      farClip: this.options.camera.farClip,
      fov: this.options.camera.fov,
      nearClip: this.options.camera.nearClip
    });

    this.app.root.addChild(camera);
    this.camera = camera;
    this.updateCamera();
  }

  bindOrbitControls() {
    const onContextMenu = (event) => event.preventDefault();
    const onPointerDown = (event) => {
      event.preventDefault();
      this.orbit.dragging = true;
      this.orbit.lastX = event.clientX;
      this.orbit.lastY = event.clientY;
      this.orbit.mode = event.button === 2 || event.shiftKey ? 'pan' : 'orbit';
      this.canvas.setPointerCapture?.(event.pointerId);
    };
    const onPointerUp = (event) => {
      this.orbit.dragging = false;
      this.canvas.releasePointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event) => {
      if (!this.orbit.dragging) {
        return;
      }

      event.preventDefault();
      const dx = event.clientX - this.orbit.lastX;
      const dy = event.clientY - this.orbit.lastY;
      this.orbit.lastX = event.clientX;
      this.orbit.lastY = event.clientY;

      if (this.orbit.mode === 'pan') {
        const panScale = this.orbit.distance * 0.0014;
        this.orbit.target.x -= Math.cos(this.orbit.yaw) * dx * panScale;
        this.orbit.target.z += Math.sin(this.orbit.yaw) * dx * panScale;
        this.orbit.target.y += dy * panScale;
      } else {
        this.orbit.yaw -= dx * 0.006;
        this.orbit.pitch = Math.max(-1.35, Math.min(1.35, this.orbit.pitch + dy * 0.006));
      }

      this.updateCamera();
    };
    const onWheel = (event) => {
      event.preventDefault();
      const scale = event.deltaY > 0 ? 1.12 : 0.89;
      this.orbit.distance = Math.max(0.15, Math.min(80, this.orbit.distance * scale));
      this.updateCamera();
    };

    this.canvas.addEventListener('contextmenu', onContextMenu);
    this.canvas.addEventListener('pointerdown', onPointerDown);
    this.canvas.addEventListener('pointerup', onPointerUp);
    this.canvas.addEventListener('pointercancel', onPointerUp);
    this.canvas.addEventListener('pointermove', onPointerMove);
    this.canvas.addEventListener('wheel', onWheel, { passive: false });

    this.controlCleanups.push(
      () => this.canvas.removeEventListener('contextmenu', onContextMenu),
      () => this.canvas.removeEventListener('pointerdown', onPointerDown),
      () => this.canvas.removeEventListener('pointerup', onPointerUp),
      () => this.canvas.removeEventListener('pointercancel', onPointerUp),
      () => this.canvas.removeEventListener('pointermove', onPointerMove),
      () => this.canvas.removeEventListener('wheel', onWheel)
    );
  }

  resize() {
    if (!this.app) {
      return;
    }

    const parent = this.canvas.parentElement ?? this.canvas;
    const width = Math.max(1, Math.floor(parent.clientWidth));
    const height = Math.max(1, Math.floor(parent.clientHeight));
    this.app.resizeCanvas(width, height);
  }

  updateCamera() {
    if (!this.camera) {
      return;
    }

    const { target } = this.orbit;
    const [x, y, z] = getOrbitPosition(this.orbit);

    this.camera.setPosition(x, y, z);
    this.camera.lookAt(target);
  }

  clear() {
    if (this.splat) {
      this.splat.destroy();
      this.splat = null;
    }

    if (this.asset) {
      this.unloadAsset(this.asset);
      this.asset = null;
    }

    this.updateMetrics();
  }

  unloadAsset(asset) {
    this.app?.assets.remove(asset);
    asset.unload();
  }

  isStreaming() {
    return this.currentSource?.kind === 'streaming' || isStreamingResource(this.asset?.resource);
  }

  getMetrics() {
    const octree = this.asset?.resource?.octree;
    const gsplat = this.app?.scene?.gsplat;
    const stats = this.app?.stats?.frame;
    const streaming = this.isStreaming();
    const resolvedMode = getRendererModeName(gsplat?.currentRenderer);
    let stream = streaming ? 'LOD metadata' : 'Single asset';
    let chunks = '-';

    if (octree) {
      const totalFiles = octree.files.length + (octree.environmentUrl ? 1 : 0);
      const loadedFiles = octree.fileResources.size + (octree.environmentResource ? 1 : 0);
      stream = `${octree.lodLevels} LOD / ${octree.nodes.length} nodes`;
      chunks = `${loadedFiles}/${totalFiles} loaded`;
    }

    return {
      asset: this.currentSource?.displayName ?? 'None',
      budget: this.options.splatBudget,
      chunks,
      device: this.app?.graphicsDevice?.deviceType ?? 'Unknown',
      fps: Number.isFinite(stats?.fps) ? Math.round(stats.fps) : null,
      frameMs: Number.isFinite(stats?.ms) ? Math.round(stats.ms * 100) / 100 : null,
      mode: resolvedMode ?? this.options.rendererMode,
      renderer: 'PlayCanvas GSplat',
      rendererMode: this.options.rendererMode,
      splatBudgetMode: this.options.splatBudgetMode,
      stream,
      streaming,
      webgpu: this.app?.graphicsDevice?.isWebGPU
        ? 'Active'
        : (globalThis.navigator?.gpu ? 'Available' : 'Unavailable')
    };
  }

  updateMetrics() {
    if (this.disposed) {
      return;
    }

    const metrics = this.getMetrics();
    this.onMetrics?.(metrics);
    this.dispatchEvent(createDetailEvent('metrics', metrics));
  }

  emitStatus(message, phase, error, detail = {}) {
    const status = { ...detail, error, message, phase };
    this.onStatus?.(status);
    this.dispatchEvent(createDetailEvent('status', status));
  }

  dispose() {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.loadToken += 1;
    this.currentSource = null;
    globalThis.clearInterval(this.metricsTimer);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.controlCleanups.splice(0).forEach((cleanup) => cleanup());
    this.clear();
    this.camera?.destroy();
    this.camera = null;
    this.app?.destroy?.();
    this.app = null;
    this.splat = null;
    this.asset = null;
  }
}

export async function createPlayCanvasGsplatViewer(options) {
  const viewer = new PlayCanvasGsplatViewer(options);
  return viewer.boot();
}

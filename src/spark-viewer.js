import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import { createSparkSourceFromFile, createSparkSourceFromUrl, formatBytes, formatCount, isRadAsset } from './assets.js';

export const SPARK_LOD_MODES = ['auto', 'generated', 'paged', 'off'];
export const SPARK_RENDER_MODES = ['continuous', 'on-demand'];
export const SPARK_LOD_TRAVERSE_MODES = ['dynamic', 'standard'];

const defaultSparkOptions = {
  autoRotate: false,
  background: 0x090908,
  camera: {
    fov: 58,
    position: [0, 0.1, 4.2],
    target: [0, -0.15, -1.8]
  },
  extSplats: false,
  lodMode: 'auto',
  lodScale: 1,
  lodTraverseMode: 'dynamic',
  maxPagedSplats: null,
  numLodFetchers: 3,
  renderMode: 'continuous',
  renderScale: 1,
  splatBudget: 2500000,
  splatPosition: [0, -0.35, -1.8],
  splatQuaternion: [1, 0, 0, 0],
  splatScale: [1, 1, 1]
};

function normalizeEnum(value, fallback, allowed, label) {
  const normalized = `${value ?? fallback}`.trim().toLowerCase();

  if (!allowed.includes(normalized)) {
    throw new Error(`Unsupported Spark ${label}: ${value}.`);
  }

  return normalized;
}

function normalizeSparkOptions(merged) {
  return {
    ...merged,
    camera: normalizeCameraOptions(merged.camera),
    lodMode: normalizeEnum(merged.lodMode, defaultSparkOptions.lodMode, SPARK_LOD_MODES, 'LOD mode'),
    lodScale: normalizeNumber(merged.lodScale, defaultSparkOptions.lodScale, 0.1, 8),
    lodTraverseMode: normalizeEnum(
      merged.lodTraverseMode,
      defaultSparkOptions.lodTraverseMode,
      SPARK_LOD_TRAVERSE_MODES,
      'LOD traverse mode'
    ),
    maxPagedSplats: Number.isFinite(Number(merged.maxPagedSplats)) && Number(merged.maxPagedSplats) > 0
      ? Math.ceil(Number(merged.maxPagedSplats) / 65536) * 65536
      : null,
    numLodFetchers: Math.round(normalizeNumber(merged.numLodFetchers, 3, 1, 4)),
    renderMode: normalizeEnum(
      merged.renderMode,
      defaultSparkOptions.renderMode,
      SPARK_RENDER_MODES,
      'render mode'
    ),
    renderScale: normalizeNumber(merged.renderScale, defaultSparkOptions.renderScale, 0.1, 8),
    splatBudget: Math.max(0, Math.floor(normalizeNumber(merged.splatBudget, defaultSparkOptions.splatBudget))),
    splatPosition: normalizeVector(merged.splatPosition, defaultSparkOptions.splatPosition, 3),
    splatQuaternion: normalizeVector(merged.splatQuaternion, defaultSparkOptions.splatQuaternion, 4),
    splatScale: normalizeVector(merged.splatScale, defaultSparkOptions.splatScale, 3)
  };
}

function mergeSparkOptions(options = {}) {
  const merged = {
    ...defaultSparkOptions,
    ...options,
    camera: {
      ...defaultSparkOptions.camera,
      ...(options.camera ?? {})
    }
  };

  return normalizeSparkOptions(merged);
}

function normalizeNumber(value, fallback, min = -Infinity, max = Infinity) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, number));
}

function normalizeVector(value, fallback, length) {
  const source = Array.isArray(value) ? value : fallback;

  return Array.from({ length }, (_, index) => {
    const number = Number(source[index]);
    return Number.isFinite(number) ? number : fallback[index];
  });
}

function normalizeCameraOptions(camera = {}, fallback = defaultSparkOptions.camera) {
  return {
    fov: normalizeNumber(camera.fov, fallback.fov, 1, 179),
    position: normalizeVector(camera.position, fallback.position, 3),
    target: normalizeVector(camera.target, fallback.target, 3)
  };
}

function getSerializableSource(source) {
  if (!source?.shareable || !source.url) {
    return null;
  }

  return {
    displayName: source.displayName,
    kind: source.kind,
    name: source.name,
    url: source.url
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

function getEffectiveLodMode(source, requestedMode) {
  if (requestedMode !== 'auto') {
    return requestedMode;
  }

  return source.kind === 'paged' || (!source.fileBytes && isRadAsset(source.name ?? source.url))
    ? 'paged'
    : 'generated';
}

function getSourceAssetUrl(source) {
  if (source.url) {
    return source.url;
  }

  return source.fileBytes ? undefined : '';
}

function cloneReloadableSource(source) {
  return {
    displayName: source.displayName,
    fileBytes: source.fileBytes,
    kind: source.kind,
    name: source.name,
    shareable: !!source.shareable,
    url: source.url
  };
}

export class SparkGsplatViewer extends EventTarget {
  constructor({
    canvas,
    onStatus,
    onMetrics,
    ...options
  }) {
    super();

    if (!canvas) {
      throw new Error('SparkGsplatViewer requires a canvas.');
    }

    this.canvas = canvas;
    this.options = mergeSparkOptions(options);
    this.onStatus = onStatus;
    this.onMetrics = onMetrics;
    this.animationFrame = 0;
    this.camera = null;
    this.controls = null;
    this.currentSource = null;
    this.disposed = false;
    this.fps = null;
    this.frameCount = 0;
    this.lastFrameTime = 0;
    this.loadToken = 0;
    this.metricsTimer = 0;
    this.needsRender = true;
    this.renderer = null;
    this.resizeObserver = null;
    this.scene = null;
    this.spark = null;
    this.splat = null;

    this.handleControlsChange = () => this.requestRender();
  }

  async boot() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(this.options.background);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(this.options.camera.fov, 1, 0.01, 1000);
    camera.position.fromArray(this.options.camera.position);
    this.camera = camera;

    const renderer = new THREE.WebGLRenderer({
      alpha: false,
      antialias: false,
      canvas: this.canvas,
      powerPreference: 'high-performance'
    });
    renderer.setClearColor(this.options.background, 1);
    this.renderer = renderer;

    const spark = new SparkRenderer({
      renderer,
      enableLod: this.options.lodMode !== 'off',
      lodRenderScale: this.options.renderScale,
      lodSplatCount: this.options.splatBudget,
      lodSplatScale: this.options.lodScale,
      lodTraverseMode: this.options.lodTraverseMode,
      numLodFetchers: this.options.numLodFetchers,
      onDirty: () => {
        if (this.spark) {
          this.spark.dirty = true;
        }

        this.requestRender();
      },
      pagedExtSplats: this.options.extSplats,
      ...(this.options.maxPagedSplats ? { maxPagedSplats: this.options.maxPagedSplats } : {})
    });
    this.spark = spark;
    scene.add(spark);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.fromArray(this.options.camera.target);
    controls.update();
    controls.addEventListener('change', this.handleControlsChange);
    this.controls = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 0.25));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    this.metricsTimer = globalThis.setInterval(() => this.updateMetrics(), 500);
    this.applyCameraOptions();
    this.resize();
    this.requestRender();
    this.frame();
    this.updateMetrics();
    this.emitStatus('Spark 2.4 ready', 'ready');
    return this;
  }

  async loadUrl(url) {
    return this.load(createSparkSourceFromUrl(url));
  }

  async loadFile(file) {
    this.emitStatus(`Reading ${file.name}`, 'loading');

    let source;

    try {
      source = await createSparkSourceFromFile(file);
    } catch (error) {
      this.emitStatus(error?.message ? `Spark read failed: ${error.message}` : 'Spark read failed', 'error', error, { source: { name: file?.name } });
      this.dispatchEvent(new CustomEvent('error', { detail: { error, source: { name: file?.name } } }));
      throw error;
    }

    return this.load(source);
  }

  async reload() {
    if (!this.currentSource) {
      this.applyOptions();
      return null;
    }

    return this.load(cloneReloadableSource(this.currentSource));
  }

  async load(source) {
    if (this.disposed) {
      throw new Error('SparkGsplatViewer is disposed.');
    }

    if (!source?.url && !source?.fileBytes) {
      throw new Error('SparkGsplatViewer.load requires a url or fileBytes source.');
    }

    const loadToken = this.loadToken + 1;
    this.loadToken = loadToken;
    this.currentSource = cloneReloadableSource(source);
    this.emitStatus(`Loading ${source.displayName}`, 'loading', null, { source });

    let splat = null;

    try {
      this.clear();
      this.applyOptions();

      splat = new SplatMesh(this.buildSplatOptions(source));

      await splat.initialized;

      if (loadToken !== this.loadToken) {
        splat.dispose?.();
        return null;
      }

      this.scene.add(splat);
      this.splat = splat;
      this.applySplatTransform();
      this.applyOptions();
      this.requestRender();
      this.emitStatus('Spark asset loaded', 'loaded', null, { source });
      this.dispatchEvent(new CustomEvent('load', { detail: { source, splat } }));
      return splat;
    } catch (error) {
      if (splat && this.splat !== splat) {
        splat.dispose?.();
      }

      if (loadToken === this.loadToken) {
        this.clear();
        this.currentSource = null;
        this.emitStatus(error?.message ? `Spark load failed: ${error.message}` : 'Spark load failed', 'error', error, { source });
        this.dispatchEvent(new CustomEvent('error', { detail: { error, source } }));
      }

      throw error;
    } finally {
      if (loadToken === this.loadToken) {
        this.updateMetrics();
      }
    }
  }

  setOptions(options = {}) {
    this.options = mergeSparkOptions({
      ...this.options,
      ...options,
      camera: {
        ...this.options.camera,
        ...(options.camera ?? {})
      }
    });
    this.applyOptions();
    this.requestRender();
    return this;
  }

  setTransform(transform = {}) {
    const options = {};

    if (transform.position !== undefined) {
      options.splatPosition = transform.position;
    }

    if (transform.quaternion !== undefined) {
      options.splatQuaternion = transform.quaternion;
    }

    if (transform.scale !== undefined) {
      options.splatScale = transform.scale;
    }

    return this.setOptions(options);
  }

  getTransform() {
    return {
      position: [...this.options.splatPosition],
      quaternion: [...this.options.splatQuaternion],
      scale: [...this.options.splatScale]
    };
  }

  getBounds() {
    if (!this.splat || typeof this.splat.getBoundingBox !== 'function') {
      return null;
    }

    this.splat.updateMatrixWorld?.(true);
    let box = null;

    try {
      box = this.splat.getBoundingBox(false);
    } catch {
      return null;
    }

    if (!box || box.isEmpty()) {
      return null;
    }

    box.applyMatrix4(this.splat.matrixWorld);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    if (![center.x, center.y, center.z, size.x, size.y, size.z].every(Number.isFinite)) {
      return null;
    }

    return {
      center: center.toArray(),
      size: size.toArray()
    };
  }

  setCamera(camera = {}) {
    this.options = mergeSparkOptions({
      ...this.options,
      camera: {
        ...this.options.camera,
        fov: camera.fov ?? this.options.camera.fov,
        position: camera.position ?? this.options.camera.position,
        target: camera.target ?? this.options.camera.target
      }
    });

    this.applyCameraOptions();
    this.requestRender();
    this.updateMetrics();
    return this;
  }

  getCamera() {
    if (this.camera && this.controls) {
      return {
        fov: this.camera.fov,
        position: this.camera.position.toArray(),
        target: this.controls.target.toArray()
      };
    }

    return {
      fov: this.options.camera.fov,
      position: [...this.options.camera.position],
      target: [...this.options.camera.target]
    };
  }

  getState() {
    return {
      camera: this.getCamera(),
      options: {
        autoRotate: this.options.autoRotate,
        extSplats: this.options.extSplats,
        lodMode: this.options.lodMode,
        lodScale: this.options.lodScale,
        lodTraverseMode: this.options.lodTraverseMode,
        maxPagedSplats: this.options.maxPagedSplats,
        numLodFetchers: this.options.numLodFetchers,
        renderMode: this.options.renderMode,
        renderScale: this.options.renderScale,
        splatBudget: this.options.splatBudget
      },
      renderer: 'spark',
      source: getSerializableSource(this.currentSource),
      transform: this.getTransform(),
      version: 1
    };
  }

  async applyState(state, { load = false } = {}) {
    assertStateRenderer(state, 'spark');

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

  applyOptions({ applyCamera = false } = {}) {
    this.applySplatTransform();

    if (applyCamera) {
      this.applyCameraOptions();
    }

    if (this.spark) {
      this.spark.enableLod = this.options.lodMode !== 'off';
      this.spark.lodSplatCount = this.options.splatBudget;
      this.spark.lodSplatScale = this.options.lodScale;
      this.spark.lodRenderScale = this.options.renderScale;
      this.spark.lodTraverseMode = this.options.lodTraverseMode;
      this.spark.numLodFetchers = this.options.numLodFetchers;

      if (this.options.maxPagedSplats) {
        this.spark.maxPagedSplats = this.options.maxPagedSplats;
      }

      this.spark.dirty = true;
    }

    if (this.splat) {
      this.splat.enableLod = this.options.lodMode !== 'off';
      this.splat.lodScale = this.options.lodScale;
    }

    this.updateMetrics();
  }

  applySplatTransform() {
    if (!this.splat) {
      return;
    }

    this.splat.position.set(...this.options.splatPosition);
    this.splat.quaternion.set(...this.options.splatQuaternion);
    this.splat.scale.set(...this.options.splatScale);
  }

  applyCameraOptions() {
    if (this.camera) {
      this.camera.fov = this.options.camera.fov;
      this.camera.position.fromArray(this.options.camera.position);
      this.camera.updateProjectionMatrix();
    }

    if (this.controls) {
      this.controls.target.fromArray(this.options.camera.target);
      this.controls.update();
    }
  }

  buildSplatOptions(source) {
    const loadToken = this.loadToken;
    const lodMode = getEffectiveLodMode(source, this.options.lodMode);

    if (source.fileBytes && isRadAsset(source.name)) {
      throw new Error('Local RAD files require URL loading so Spark can stream paged chunks and range requests.');
    }

    const splatOptions = {
      enableLod: lodMode !== 'off',
      extSplats: this.options.extSplats,
      fileBytes: source.fileBytes,
      fileName: source.name,
      lod: lodMode === 'generated' ? true : undefined,
      lodScale: this.options.lodScale,
      onProgress: (event) => {
        if (loadToken !== this.loadToken) {
          return;
        }

        const progress = {
          loaded: event.loaded,
          percent: event.total > 0 ? Math.min(100, Math.round((event.loaded / event.total) * 100)) : null,
          total: event.total
        };
        const message = progress.percent !== null
          ? `Loading ${source.displayName}: ${progress.percent}%`
          : `Loading ${source.displayName}: ${formatBytes(event.loaded)}`;

        this.dispatchEvent(new CustomEvent('progress', {
          detail: {
            message,
            progress,
            source
          }
        }));

        if (event.total > 0) {
          this.emitStatus(message, 'loading', null, { progress, source });
        } else if (event.loaded > 0) {
          this.emitStatus(message, 'loading', null, { progress, source });
        }
      },
      paged: lodMode === 'paged',
      url: getSourceAssetUrl(source)
    };

    if (!splatOptions.fileBytes) {
      delete splatOptions.fileBytes;
      delete splatOptions.fileName;
    }

    return splatOptions;
  }

  requestRender() {
    this.needsRender = true;
  }

  resize() {
    if (!this.renderer || !this.camera) {
      return;
    }

    const parent = this.canvas.parentElement ?? this.canvas;
    const width = Math.max(1, Math.floor(parent.clientWidth));
    const height = Math.max(1, Math.floor(parent.clientHeight));
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  frame(time) {
    if (this.disposed) {
      return;
    }

    this.animationFrame = globalThis.requestAnimationFrame((nextTime) => this.frame(nextTime));

    if (this.options.autoRotate && this.splat) {
      this.splat.rotation.y += 0.004;
      this.needsRender = true;
    }

    const controlsChanged = this.controls?.update?.();

    if (controlsChanged) {
      this.needsRender = true;
    }

    if (this.options.renderMode === 'continuous' || this.needsRender) {
      const now = Number.isFinite(time) ? time : (globalThis.performance?.now?.() ?? 0);

      this.needsRender = false;
      this.renderer?.render(this.scene, this.camera);

      if (this.lastFrameTime > 0 && now > this.lastFrameTime) {
        const instant = 1000 / (now - this.lastFrameTime);
        this.fps = Number.isFinite(this.fps) ? (this.fps * 0.9) + (instant * 0.1) : instant;
      }

      this.lastFrameTime = now;
      this.frameCount += 1;
    }
  }

  clear() {
    if (this.splat) {
      this.scene.remove(this.splat);
      this.splat.dispose?.();
      this.splat = null;
    }

    this.requestRender();
    this.updateMetrics();
  }

  dispose() {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.loadToken += 1;
    globalThis.cancelAnimationFrame?.(this.animationFrame);
    globalThis.clearInterval(this.metricsTimer);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.controls?.removeEventListener('change', this.handleControlsChange);
    this.clear();
    this.controls?.dispose?.();
    this.spark?.dispose?.();
    this.renderer?.dispose?.();
    this.controls = null;
    this.currentSource = null;
    this.spark = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.splat = null;
  }

  getMetrics() {
    if (!this.renderer) {
      return {
        asset: this.currentSource?.displayName ?? 'None',
        budget: this.options.splatBudget,
        fps: null,
        lod: '-',
        lodTraverseMode: this.options.lodTraverseMode,
        renderMode: this.options.renderMode,
        renderer: '-',
        splats: '-'
      };
    }

    let lod = '-';
    if (this.splat) {
      const paged = !!this.splat.paged;
      const generated = !!this.splat.packedSplats?.lodSplats || !!this.splat.extSplats?.lodSplats;
      const enabled = this.splat.enableLod !== false && (paged || generated);
      const pieces = [enabled ? 'enabled' : 'off'];
      if (paged) {
        pieces.push('paged RAD');
      } else if (generated) {
        pieces.push('generated');
      }
      lod = pieces.join(' / ');
    }

    const idle = this.options.renderMode === 'on-demand'
      && this.lastFrameTime > 0
      && ((globalThis.performance?.now?.() ?? 0) - this.lastFrameTime) > 1500;

    return {
      asset: this.currentSource?.displayName ?? 'None',
      budget: this.options.splatBudget,
      fps: !idle && Number.isFinite(this.fps) ? Math.min(240, Math.round(this.fps)) : null,
      lod,
      lodTraverseMode: this.options.lodTraverseMode,
      renderMode: this.options.renderMode,
      renderer: 'WebGL2 / Spark 2.4',
      splats: formatCount(this.splat?.numSplats)
    };
  }

  updateMetrics() {
    if (this.disposed) {
      return;
    }

    const metrics = this.getMetrics();
    this.onMetrics?.(metrics);
    this.dispatchEvent(new CustomEvent('metrics', { detail: metrics }));
  }

  emitStatus(message, phase, error, detail = {}) {
    const status = { ...detail, error, message, phase };
    this.onStatus?.(status);
    this.dispatchEvent(new CustomEvent('status', { detail: status }));
  }
}

export async function createSparkGsplatViewer(options) {
  const viewer = new SparkGsplatViewer(options);
  return viewer.boot();
}

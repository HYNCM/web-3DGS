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

const demoAssetUrl = 'assets/sample.sog';
const streamingDemoAssetUrl = 'assets/sample-stream/lod-meta.json';
const streamingManifestName = 'lod-meta.json';
const supportedLocalExtensions = ['.sog', '.ply', '.compressed.ply'];

const elements = {
  assetForm: document.querySelector('#assetForm'),
  assetFile: document.querySelector('#assetFile'),
  assetUrl: document.querySelector('#assetUrl'),
  backendState: document.querySelector('#backendState'),
  colorizeLodToggle: document.querySelector('#colorizeLodToggle'),
  demoAsset: document.querySelector('#demoAsset'),
  deviceMetric: document.querySelector('#deviceMetric'),
  dropZone: document.querySelector('#dropZone'),
  fileName: document.querySelector('#fileName'),
  highQualityShToggle: document.querySelector('#highQualityShToggle'),
  chunkMetric: document.querySelector('#chunkMetric'),
  loadState: document.querySelector('#loadState'),
  lodBaseDistance: document.querySelector('#lodBaseDistance'),
  lodBaseDistanceValue: document.querySelector('#lodBaseDistanceValue'),
  lodMultiplier: document.querySelector('#lodMultiplier'),
  lodMultiplierValue: document.querySelector('#lodMultiplierValue'),
  modeMetric: document.querySelector('#modeMetric'),
  assetMetric: document.querySelector('#assetMetric'),
  minContribution: document.querySelector('#minContribution'),
  minContributionValue: document.querySelector('#minContributionValue'),
  rendererSelect: document.querySelector('#rendererSelect'),
  splatBudget: document.querySelector('#splatBudget'),
  splatBudgetValue: document.querySelector('#splatBudgetValue'),
  streamMetric: document.querySelector('#streamMetric'),
  streamingDemoAsset: document.querySelector('#streamingDemoAsset'),
  unifiedToggle: document.querySelector('#unifiedToggle'),
  viewport: document.querySelector('#viewport'),
  webgpuMetric: document.querySelector('#webgpuMetric')
};

const rendererMap = new Map([
  ['auto', GSPLAT_RENDERER_AUTO],
  ['compute', GSPLAT_RENDERER_COMPUTE],
  ['gpu', GSPLAT_RENDERER_RASTER_GPU_SORT],
  ['cpu', GSPLAT_RENDERER_RASTER_CPU_SORT]
]);

const sourceToPlayCanvasEuler = [0, 0, 180];

const state = {
  app: null,
  asset: null,
  activeSource: null,
  camera: null,
  loadToken: 0,
  splat: null,
  orbit: {
    distance: 4.4,
    dragging: false,
    lastX: 0,
    lastY: 0,
    mode: 'orbit',
    pitch: -0.24,
    target: new Vec3(0, 0, 0),
    yaw: 0.55
  }
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / (1024 ** exponent);
  const precision = exponent === 0 || value >= 100 ? 0 : 1;
  return `${value.toFixed(precision)} ${units[exponent]}`;
}

function formatSplatBudget(value) {
  const numberValue = Number.parseInt(value, 10);
  return numberValue >= 1000000
    ? `${(numberValue / 1000000).toFixed(1)}M`
    : `${Math.round(numberValue / 1000)}K`;
}

function setStatus(message, isError = false) {
  elements.loadState.textContent = message;
  elements.loadState.classList.toggle('is-error', isError);
}

function setBackendStatus(message, isError = false) {
  elements.backendState.textContent = message;
  elements.backendState.classList.toggle('is-error', isError);
}

function sanitizeAssetUrl(url) {
  return url.trim();
}

function getAssetUrlFromLocation() {
  const params = new URLSearchParams(window.location.search);
  return sanitizeAssetUrl(params.get('asset') ?? elements.assetUrl.value);
}

function getAssetNameFromUrl(url) {
  try {
    const parsed = new URL(url, window.location.href);
    return decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() ?? 'gsplat');
  } catch {
    return url.split('?')[0].split('/').pop() || 'gsplat';
  }
}

function getAssetUrlPath(url) {
  try {
    return new URL(url, window.location.href).pathname;
  } catch {
    return url.split('?')[0];
  }
}

function isStreamingManifestUrl(url) {
  return getAssetUrlPath(url).split('/').filter(Boolean).pop()?.toLowerCase() === streamingManifestName;
}

function isStreamingResource(resource) {
  return !!resource?.octree;
}

function isCurrentStreamingAsset() {
  return state.activeSource?.kind === 'streaming' || isStreamingResource(state.asset?.resource);
}

function getFileExtension(name) {
  const lowerName = name.toLowerCase();
  const compoundExtension = supportedLocalExtensions.find((extension) => lowerName.endsWith(extension));
  return compoundExtension ?? '';
}

function isSupportedLocalFile(file) {
  return supportedLocalExtensions.includes(getFileExtension(file.name));
}

function createAssetSourceFromUrl(url) {
  const cleanUrl = sanitizeAssetUrl(url);
  const kind = isStreamingManifestUrl(cleanUrl) ? 'streaming' : 'single';

  return {
    displayName: cleanUrl,
    file: {
      filename: getAssetNameFromUrl(cleanUrl),
      url: cleanUrl
    },
    kind,
    name: getAssetNameFromUrl(cleanUrl),
    shareable: true
  };
}

function createAssetSourceFromFile(file) {
  return {
    displayName: `${file.name} (${formatBytes(file.size)})`,
    file: {
      contents: new Response(file),
      filename: file.name,
      url: file.name
    },
    kind: 'local',
    name: file.name,
    shareable: false
  };
}

function updateAssetQuery(url) {
  const nextUrl = new URL(window.location.href);

  if (url === demoAssetUrl) {
    nextUrl.searchParams.delete('asset');
  } else {
    nextUrl.searchParams.set('asset', url);
  }

  window.history.replaceState(null, '', nextUrl);
}

function updateRangeLabels() {
  elements.splatBudgetValue.textContent = formatSplatBudget(elements.splatBudget.value);
  elements.minContributionValue.textContent = Number(elements.minContribution.value).toFixed(4);
  elements.lodBaseDistanceValue.textContent = Number(elements.lodBaseDistance.value).toFixed(1);
  elements.lodMultiplierValue.textContent = Number(elements.lodMultiplier.value).toFixed(1);
}

function updateStreamingControls() {
  const streaming = isCurrentStreamingAsset();

  if (streaming) {
    elements.unifiedToggle.checked = true;
  }

  elements.unifiedToggle.disabled = streaming;
}

function updateMetrics() {
  if (!state.app) {
    return;
  }

  const device = state.app.graphicsDevice;
  const gsplat = state.app.scene?.gsplat;
  const octree = state.asset?.resource?.octree;

  elements.deviceMetric.textContent = device?.deviceType ?? 'Unknown';
  elements.webgpuMetric.textContent = navigator.gpu ? 'Available' : 'Unavailable';
  elements.modeMetric.textContent = gsplat?.currentRenderer?.name ?? elements.rendererSelect.value;

  if (octree) {
    const totalFiles = octree.files.length + (octree.environmentUrl ? 1 : 0);
    const loadedFiles = octree.fileResources.size + (octree.environmentResource ? 1 : 0);
    elements.streamMetric.textContent = `${octree.lodLevels} LOD / ${octree.nodes.length} nodes`;
    elements.chunkMetric.textContent = `${loadedFiles}/${totalFiles} loaded`;
  } else {
    elements.streamMetric.textContent = state.activeSource?.kind === 'streaming' ? 'LOD metadata' : 'Single asset';
    elements.chunkMetric.textContent = '-';
  }
}

function setLoadingControls(isLoading) {
  elements.assetUrl.disabled = isLoading;
  elements.assetFile.disabled = isLoading;
  elements.assetForm.querySelectorAll('button').forEach((button) => {
    button.disabled = isLoading;
  });
}

function clearLoadedAsset() {
  if (state.splat) {
    state.splat.destroy();
    state.splat = null;
  }

  if (state.asset) {
    state.app.assets.remove(state.asset);
    state.asset.unload();
    state.asset = null;
  }

  updateStreamingControls();
}

function configureRenderer() {
  if (!state.app?.scene?.gsplat) {
    return;
  }

  const params = state.app.scene.gsplat;
  const streaming = isCurrentStreamingAsset();
  const useUnified = streaming || elements.unifiedToggle.checked;

  if (streaming) {
    elements.unifiedToggle.checked = true;
  }

  params.renderer = rendererMap.get(elements.rendererSelect.value) ?? GSPLAT_RENDERER_AUTO;
  params.splatBudget = Number.parseInt(elements.splatBudget.value, 10);
  params.minContribution = Number(elements.minContribution.value);
  params.colorizeLod = elements.colorizeLodToggle.checked;

  if (state.splat?.gsplat) {
    state.splat.gsplat.unified = useUnified;
    state.splat.gsplat.highQualitySH = elements.highQualityShToggle.checked;
    state.splat.gsplat.lodBaseDistance = Number(elements.lodBaseDistance.value);
    state.splat.gsplat.lodMultiplier = Number(elements.lodMultiplier.value);
  }

  updateStreamingControls();
  updateMetrics();
}

function resizeCanvas() {
  if (!state.app) {
    return;
  }

  const parent = elements.viewport.parentElement;
  const width = Math.max(1, Math.floor(parent.clientWidth));
  const height = Math.max(1, Math.floor(parent.clientHeight));
  state.app.resizeCanvas(width, height);
}

function updateCamera() {
  if (!state.camera) {
    return;
  }

  const { distance, pitch, target, yaw } = state.orbit;
  const cosPitch = Math.cos(pitch);
  const x = target.x + Math.sin(yaw) * cosPitch * distance;
  const y = target.y + Math.sin(pitch) * distance;
  const z = target.z + Math.cos(yaw) * cosPitch * distance;

  state.camera.setPosition(x, y, z);
  state.camera.lookAt(target);
}

function createCamera(app) {
  const camera = new Entity('Camera');
  camera.addComponent('camera', {
    clearColor: new Color(0.04, 0.04, 0.035),
    farClip: 1000,
    fov: 58,
    nearClip: 0.01
  });
  app.root.addChild(camera);
  state.camera = camera;
  updateCamera();
}

function bindCameraControls() {
  const canvas = elements.viewport;

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    state.orbit.dragging = true;
    state.orbit.lastX = event.clientX;
    state.orbit.lastY = event.clientY;
    state.orbit.mode = event.button === 2 || event.shiftKey ? 'pan' : 'orbit';
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointerup', (event) => {
    state.orbit.dragging = false;
    canvas.releasePointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.orbit.dragging) {
      return;
    }

    event.preventDefault();
    const dx = event.clientX - state.orbit.lastX;
    const dy = event.clientY - state.orbit.lastY;
    state.orbit.lastX = event.clientX;
    state.orbit.lastY = event.clientY;

    if (state.orbit.mode === 'pan') {
      const panScale = state.orbit.distance * 0.0014;
      state.orbit.target.x -= Math.cos(state.orbit.yaw) * dx * panScale;
      state.orbit.target.z += Math.sin(state.orbit.yaw) * dx * panScale;
      state.orbit.target.y += dy * panScale;
    } else {
      state.orbit.yaw -= dx * 0.006;
      state.orbit.pitch = Math.max(-1.35, Math.min(1.35, state.orbit.pitch + dy * 0.006));
    }

    updateCamera();
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const scale = event.deltaY > 0 ? 1.12 : 0.89;
    state.orbit.distance = Math.max(0.15, Math.min(80, state.orbit.distance * scale));
    updateCamera();
  }, { passive: false });
}

async function loadAsset(source) {
  const assetSource = typeof source === 'string' ? createAssetSourceFromUrl(source) : source;

  if (!assetSource?.file?.url) {
    setStatus('Missing asset URL', true);
    return;
  }

  const loadToken = state.loadToken + 1;
  state.loadToken = loadToken;
  state.activeSource = assetSource;
  updateStreamingControls();
  setStatus(`Loading ${assetSource.displayName}`);
  elements.assetMetric.textContent = assetSource.displayName;
  setLoadingControls(true);

  try {
    clearLoadedAsset();

    const asset = new Asset(assetSource.name, 'gsplat', assetSource.file);
    const onProgress = (received, total) => {
      if (total > 0) {
        const percent = Math.min(100, Math.round((received / total) * 100));
        setStatus(`Loading ${assetSource.displayName}: ${percent}%`);
      } else if (received > 0) {
        setStatus(`Loading ${assetSource.displayName}: ${formatBytes(received)}`);
      }
    };

    asset.on('progress', onProgress);
    state.app.assets.add(asset);
    state.asset = asset;

    await new Promise((resolve, reject) => {
      asset.once('load', resolve);
      asset.once('error', reject);
      state.app.assets.load(asset);
    });

    asset.off('progress', onProgress);

    if (loadToken !== state.loadToken || state.asset !== asset) {
      state.app.assets.remove(asset);
      asset.unload();
      return;
    }

    const streaming = assetSource.kind === 'streaming' || isStreamingResource(asset.resource);
    if (streaming) {
      elements.unifiedToggle.checked = true;
    }

    const splat = new Entity('GSplat');
    splat.setLocalEulerAngles(...sourceToPlayCanvasEuler);
    splat.addComponent('gsplat', {
      asset,
      highQualitySH: elements.highQualityShToggle.checked,
      lodBaseDistance: Number(elements.lodBaseDistance.value),
      lodMultiplier: Number(elements.lodMultiplier.value),
      unified: streaming || elements.unifiedToggle.checked
    });

    state.app.root.addChild(splat);
    state.asset = asset;
    state.splat = splat;

    configureRenderer();
    if (assetSource.shareable) {
      updateAssetQuery(assetSource.file.url);
    }
    setStatus(streaming ? 'LOD metadata loaded' : 'Asset loaded');
  } catch (error) {
    console.error(error);
    setStatus(error?.message ? `Load failed: ${error.message}` : 'Load failed', true);
    if (loadToken === state.loadToken) {
      elements.assetMetric.textContent = 'None';
      state.activeSource = null;
      clearLoadedAsset();
    }
  } finally {
    if (loadToken === state.loadToken) {
      setLoadingControls(false);
    }
    updateStreamingControls();
    updateMetrics();
  }
}

async function boot() {
  updateRangeLabels();
  const initialAssetUrl = getAssetUrlFromLocation();
  elements.assetUrl.value = initialAssetUrl;
  elements.webgpuMetric.textContent = navigator.gpu ? 'Available' : 'Unavailable';

  try {
    setBackendStatus('Starting graphics device');

    const graphicsDevice = await createGraphicsDevice(elements.viewport, {
      antialias: false,
      depth: true,
      deviceTypes: [DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2],
      powerPreference: 'high-performance'
    });

    const app = new Application(elements.viewport, { graphicsDevice });
    state.app = app;

    app.setCanvasFillMode(FILLMODE_NONE);
    app.setCanvasResolution(RESOLUTION_AUTO);
    app.start();

    createCamera(app);
    bindCameraControls();
    configureRenderer();
    resizeCanvas();

    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(elements.viewport.parentElement);
    window.setInterval(updateMetrics, 500);

    setBackendStatus(`Backend ${app.graphicsDevice.deviceType}`);
    updateMetrics();
    return true;
  } catch (error) {
    console.error(error);
    setBackendStatus(error?.message ? `Backend failed: ${error.message}` : 'Backend failed', true);
    setStatus('Renderer unavailable', true);
    return false;
  }
}

function loadLocalFile(file) {
  if (!file) {
    return;
  }

  if (!isSupportedLocalFile(file)) {
    setStatus('Unsupported file type. Use .sog, .ply, or .compressed.ply.', true);
    elements.fileName.textContent = file.name;
    return;
  }

  elements.fileName.textContent = `${file.name} · ${formatBytes(file.size)}`;
  loadAsset(createAssetSourceFromFile(file));
}

elements.assetForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadAsset(createAssetSourceFromUrl(elements.assetUrl.value));
});

elements.demoAsset.addEventListener('click', () => {
  elements.assetUrl.value = demoAssetUrl;
  loadAsset(createAssetSourceFromUrl(demoAssetUrl));
});

elements.streamingDemoAsset.addEventListener('click', () => {
  elements.assetUrl.value = streamingDemoAssetUrl;
  loadAsset(createAssetSourceFromUrl(streamingDemoAssetUrl));
});

elements.assetFile.addEventListener('change', (event) => {
  loadLocalFile(event.target.files?.[0]);
});

['dragenter', 'dragover'].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.add('is-dragging');
  });
});

['dragleave', 'drop'].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove('is-dragging');
  });
});

elements.dropZone.addEventListener('drop', (event) => {
  loadLocalFile(event.dataTransfer?.files?.[0]);
});

[
  elements.rendererSelect,
  elements.splatBudget,
  elements.minContribution,
  elements.lodBaseDistance,
  elements.lodMultiplier,
  elements.unifiedToggle,
  elements.highQualityShToggle,
  elements.colorizeLodToggle
].forEach((control) => {
  control.addEventListener('input', () => {
    updateRangeLabels();
    configureRenderer();
  });
});

if (await boot()) {
  await loadAsset(createAssetSourceFromUrl(elements.assetUrl.value));
}

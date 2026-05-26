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

const elements = {
  assetForm: document.querySelector('#assetForm'),
  assetUrl: document.querySelector('#assetUrl'),
  backendState: document.querySelector('#backendState'),
  demoAsset: document.querySelector('#demoAsset'),
  deviceMetric: document.querySelector('#deviceMetric'),
  highQualityShToggle: document.querySelector('#highQualityShToggle'),
  loadState: document.querySelector('#loadState'),
  modeMetric: document.querySelector('#modeMetric'),
  assetMetric: document.querySelector('#assetMetric'),
  minContribution: document.querySelector('#minContribution'),
  minContributionValue: document.querySelector('#minContributionValue'),
  rendererSelect: document.querySelector('#rendererSelect'),
  splatBudget: document.querySelector('#splatBudget'),
  splatBudgetValue: document.querySelector('#splatBudgetValue'),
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
  camera: null,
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
  return params.get('asset') ?? elements.assetUrl.value;
}

function updateRangeLabels() {
  elements.splatBudgetValue.textContent = formatSplatBudget(elements.splatBudget.value);
  elements.minContributionValue.textContent = Number(elements.minContribution.value).toFixed(4);
}

function updateMetrics() {
  if (!state.app) {
    return;
  }

  const device = state.app.graphicsDevice;
  const gsplat = state.app.scene?.gsplat;

  elements.deviceMetric.textContent = device?.deviceType ?? 'Unknown';
  elements.webgpuMetric.textContent = navigator.gpu ? 'Available' : 'Unavailable';
  elements.modeMetric.textContent = gsplat?.currentRenderer?.name ?? elements.rendererSelect.value;
}

function configureRenderer() {
  if (!state.app?.scene?.gsplat) {
    return;
  }

  const params = state.app.scene.gsplat;
  params.renderer = rendererMap.get(elements.rendererSelect.value) ?? GSPLAT_RENDERER_AUTO;
  params.splatBudget = Number.parseInt(elements.splatBudget.value, 10);
  params.minContribution = Number(elements.minContribution.value);

  if (state.splat?.gsplat) {
    state.splat.gsplat.unified = elements.unifiedToggle.checked;
    state.splat.gsplat.highQualitySH = elements.highQualityShToggle.checked;
  }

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

async function loadAsset(url) {
  if (!url) {
    setStatus('Missing asset URL', true);
    return;
  }

  setStatus(`Loading ${url}`);
  elements.assetMetric.textContent = url;
  elements.assetForm.querySelectorAll('button').forEach((button) => {
    button.disabled = true;
  });

  try {
    if (state.splat) {
      state.splat.destroy();
      state.splat = null;
    }

    if (state.asset) {
      state.app.assets.remove(state.asset);
      state.asset.unload();
      state.asset = null;
    }

    const asset = new Asset(url.split('/').pop() || 'gsplat', 'gsplat', { url });
    state.app.assets.add(asset);

    await new Promise((resolve, reject) => {
      asset.once('load', resolve);
      asset.once('error', reject);
      state.app.assets.load(asset);
    });

    const splat = new Entity('GSplat');
    splat.setLocalEulerAngles(...sourceToPlayCanvasEuler);
    splat.addComponent('gsplat', {
      asset,
      highQualitySH: elements.highQualityShToggle.checked,
      unified: elements.unifiedToggle.checked
    });

    state.app.root.addChild(splat);
    state.asset = asset;
    state.splat = splat;

    configureRenderer();
    setStatus('Asset loaded');
  } catch (error) {
    console.error(error);
    setStatus(error?.message ? `Load failed: ${error.message}` : 'Load failed', true);
    elements.assetMetric.textContent = 'None';
  } finally {
    elements.assetForm.querySelectorAll('button').forEach((button) => {
      button.disabled = false;
    });
    updateMetrics();
  }
}

async function boot() {
  updateRangeLabels();
  elements.assetUrl.value = getAssetUrlFromLocation();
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

    setBackendStatus(`Backend ${app.graphicsDevice.deviceType}`);
    updateMetrics();
  } catch (error) {
    console.error(error);
    setBackendStatus(error?.message ? `Backend failed: ${error.message}` : 'Backend failed', true);
    setStatus('Renderer unavailable', true);
  }
}

elements.assetForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadAsset(sanitizeAssetUrl(elements.assetUrl.value));
});

elements.demoAsset.addEventListener('click', () => {
  elements.assetUrl.value = demoAssetUrl;
  loadAsset(demoAssetUrl);
});

[
  elements.rendererSelect,
  elements.splatBudget,
  elements.minContribution,
  elements.unifiedToggle,
  elements.highQualityShToggle
].forEach((control) => {
  control.addEventListener('input', () => {
    updateRangeLabels();
    configureRenderer();
  });
});

await boot();

import {
  createViewerEditor,
  createViewerJsonStorage,
  createViewerPresetStore,
  createPlayCanvasGsplatViewer,
  createSplatLoadPlan,
  formatBytes,
  formatSplatBudget
} from '@web3dgs/core';

const demoAssetUrl = 'assets/sample.sog';
const streamingDemoAssetUrl = 'assets/sample-stream/lod-meta.json';

const elements = {
  assetForm: document.querySelector('#assetForm'),
  assetFile: document.querySelector('#assetFile'),
  assetUrl: document.querySelector('#assetUrl'),
  backendState: document.querySelector('#backendState'),
  colorizeLodToggle: document.querySelector('#colorizeLodToggle'),
  applyState: document.querySelector('#applyState'),
  copyState: document.querySelector('#copyState'),
  demoAsset: document.querySelector('#demoAsset'),
  deviceMetric: document.querySelector('#deviceMetric'),
  dropZone: document.querySelector('#dropZone'),
  fileName: document.querySelector('#fileName'),
  frameModel: document.querySelector('#frameModel'),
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
  resetView: document.querySelector('#resetView'),
  applyPreset: document.querySelector('#applyPreset'),
  savePreset: document.querySelector('#savePreset'),
  splatBudget: document.querySelector('#splatBudget'),
  splatBudgetValue: document.querySelector('#splatBudgetValue'),
  splatPositionY: document.querySelector('#splatPositionY'),
  splatPositionYValue: document.querySelector('#splatPositionYValue'),
  splatScale: document.querySelector('#splatScale'),
  splatScaleValue: document.querySelector('#splatScaleValue'),
  splatYaw: document.querySelector('#splatYaw'),
  splatYawValue: document.querySelector('#splatYawValue'),
  streamMetric: document.querySelector('#streamMetric'),
  streamingDemoAsset: document.querySelector('#streamingDemoAsset'),
  redoState: document.querySelector('#redoState'),
  undoState: document.querySelector('#undoState'),
  unifiedToggle: document.querySelector('#unifiedToggle'),
  viewport: document.querySelector('#viewport'),
  webgpuMetric: document.querySelector('#webgpuMetric')
};

let viewer = null;
let editor = null;
let controlsLoading = false;
const presets = createViewerPresetStore();
const storage = createViewerJsonStorage();
let activePresetId = null;

const defaultModelBounds = {
  center: [0, 0, 0],
  size: [2, 2, 2]
};

function setStatus(message, isError = false) {
  elements.loadState.textContent = message;
  elements.loadState.classList.toggle('is-error', isError);
}

function setBackendStatus(message, isError = false) {
  elements.backendState.textContent = message;
  elements.backendState.classList.toggle('is-error', isError);
}

function getAssetUrlFromLocation() {
  const params = new URLSearchParams(window.location.search);
  return (params.get('asset') ?? elements.assetUrl.value).trim();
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
  elements.splatPositionYValue.textContent = Number(elements.splatPositionY.value).toFixed(2);
  elements.splatScaleValue.textContent = Number(elements.splatScale.value).toFixed(2);
  elements.splatYawValue.textContent = `${Math.round(Number(elements.splatYaw.value))} deg`;
}

function updateHistoryControls() {
  elements.undoState.disabled = controlsLoading || !editor?.canUndo();
  elements.redoState.disabled = controlsLoading || !editor?.canRedo();
}

function updatePresetControls() {
  elements.applyPreset.disabled = controlsLoading || !activePresetId || !presets.has(activePresetId);
}

function updateActionControls() {
  updateHistoryControls();
  updatePresetControls();
}

function getViewerOptions() {
  const scale = Number(elements.splatScale.value);

  return {
    colorizeLod: elements.colorizeLodToggle.checked,
    highQualitySH: elements.highQualityShToggle.checked,
    lodBaseDistance: Number(elements.lodBaseDistance.value),
    lodMultiplier: Number(elements.lodMultiplier.value),
    minContribution: Number(elements.minContribution.value),
    rendererMode: elements.rendererSelect.value,
    splatBudget: Number.parseInt(elements.splatBudget.value, 10),
    splatEuler: [0, Number(elements.splatYaw.value), 180],
    splatPosition: [0, Number(elements.splatPositionY.value), 0],
    splatScale: [scale, scale, scale],
    unified: elements.unifiedToggle.checked
  };
}

function syncControlsFromState(state) {
  const options = state.options ?? {};
  const transform = state.transform ?? {};

  if (state.source?.url) {
    elements.assetUrl.value = state.source.url;
  }

  if (options.rendererMode) {
    elements.rendererSelect.value = options.rendererMode;
  }

  if (options.splatBudget !== undefined) {
    elements.splatBudget.value = `${options.splatBudget}`;
  }

  if (options.minContribution !== undefined) {
    elements.minContribution.value = `${options.minContribution}`;
  }

  if (options.lodBaseDistance !== undefined) {
    elements.lodBaseDistance.value = `${options.lodBaseDistance}`;
  }

  if (options.lodMultiplier !== undefined) {
    elements.lodMultiplier.value = `${options.lodMultiplier}`;
  }

  if (options.unified !== undefined) {
    elements.unifiedToggle.checked = options.unified;
  }

  if (options.highQualitySH !== undefined) {
    elements.highQualityShToggle.checked = options.highQualitySH;
  }

  if (options.colorizeLod !== undefined) {
    elements.colorizeLodToggle.checked = options.colorizeLod;
  }

  if (transform.position?.[1] !== undefined) {
    elements.splatPositionY.value = `${transform.position[1]}`;
  }

  if (transform.euler?.[1] !== undefined) {
    elements.splatYaw.value = `${transform.euler[1]}`;
  }

  if (transform.scale?.[0] !== undefined) {
    elements.splatScale.value = `${transform.scale[0]}`;
  }

  updateRangeLabels();
}

async function readStateFromClipboard() {
  const text = await navigator.clipboard.readText();
  return JSON.parse(text);
}

function setLoadingControls(isLoading) {
  controlsLoading = isLoading;
  elements.assetUrl.disabled = isLoading;
  elements.assetFile.disabled = isLoading;
  elements.assetForm.querySelectorAll('button').forEach((button) => {
    button.disabled = isLoading;
  });
  updateActionControls();
}

function updateMetrics(metrics) {
  elements.deviceMetric.textContent = metrics.device;
  elements.webgpuMetric.textContent = metrics.webgpu;
  elements.modeMetric.textContent = metrics.mode;
  elements.assetMetric.textContent = metrics.asset;
  elements.streamMetric.textContent = metrics.stream;
  elements.chunkMetric.textContent = metrics.chunks;

  if (metrics.streaming) {
    elements.unifiedToggle.checked = true;
  }

  elements.unifiedToggle.disabled = metrics.streaming;
}

function applyLoadPlanOptions(plan) {
  if (plan.viewerOptions.unified !== undefined) {
    elements.unifiedToggle.checked = plan.viewerOptions.unified;
  }
}

async function loadPlayCanvasPlan(plan) {
  if (plan.renderer !== 'playcanvas') {
    setStatus('Open the Spark view for this asset type.', true);
    return;
  }

  setLoadingControls(true);
  applyLoadPlanOptions(plan);
  elements.assetMetric.textContent = plan.source.displayName;

  try {
    await editor.load(plan.source);
    updateActionControls();

    if (plan.shareable && plan.url) {
      updateAssetQuery(plan.url);
    }
  } catch (error) {
    console.error(error);
    elements.assetMetric.textContent = 'None';
    setStatus(error?.message ?? 'Load failed', true);
  } finally {
    setLoadingControls(false);
  }
}

async function loadPlayCanvasInput(input) {
  try {
    await loadPlayCanvasPlan(await createSplatLoadPlan(input, { renderer: 'playcanvas' }));
  } catch (error) {
    console.error(error);
    setStatus(error?.message ?? 'Unsupported asset type.', true);
  }
}

async function loadLocalFile(file) {
  if (!file) {
    return;
  }

  elements.fileName.textContent = `${file.name} · ${formatBytes(file.size)}`;
  await loadPlayCanvasInput(file);
}

async function boot() {
  updateRangeLabels();
  elements.assetUrl.value = getAssetUrlFromLocation();
  elements.webgpuMetric.textContent = navigator.gpu ? 'Available' : 'Unavailable';

  try {
    setBackendStatus('Starting graphics device');
    viewer = await createPlayCanvasGsplatViewer({
      canvas: elements.viewport,
      ...getViewerOptions(),
      onMetrics: updateMetrics,
      onStatus: ({ message, phase }) => {
        setStatus(message, phase === 'error');

        if (phase === 'ready') {
          setBackendStatus(message);
        } else if (phase === 'error') {
          setBackendStatus(message, true);
        }
      }
    });
    editor = createViewerEditor(viewer, { historyLimit: 80 });
    storage.bindPresetStore(presets, 'playcanvas-presets');
    activePresetId = presets.has('current') ? 'current' : null;
    updateActionControls();
    return true;
  } catch (error) {
    console.error(error);
    setBackendStatus(error?.message ? `Backend failed: ${error.message}` : 'Backend failed', true);
    setStatus('Renderer unavailable', true);
    return false;
  }
}

elements.assetForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadPlayCanvasInput(elements.assetUrl.value);
});

elements.demoAsset.addEventListener('click', () => {
  elements.assetUrl.value = demoAssetUrl;
  loadPlayCanvasInput(demoAssetUrl);
});

elements.streamingDemoAsset.addEventListener('click', () => {
  elements.assetUrl.value = streamingDemoAssetUrl;
  loadPlayCanvasInput(streamingDemoAssetUrl);
});

elements.resetView.addEventListener('click', () => {
  editor?.setCamera({
    distance: 4.4,
    pitch: -0.24,
    target: [0, 0, 0],
    yaw: 0.55
  });
  updateActionControls();
});

elements.frameModel.addEventListener('click', () => {
  editor?.frameSelection(defaultModelBounds);
  updateActionControls();
});

elements.copyState.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(JSON.stringify(viewer.getState(), null, 2));
    setStatus('Viewer state copied');
  } catch (error) {
    console.error(error);
    setStatus('Copy state failed', true);
  }
});

elements.applyState.addEventListener('click', async () => {
  try {
    const state = await readStateFromClipboard();
    syncControlsFromState(state);
    await editor.applyState(state, { load: true });
    updateActionControls();

    if (state.source?.url) {
      updateAssetQuery(state.source.url);
    }

    setStatus('Viewer state applied');
  } catch (error) {
    console.error(error);
    setStatus('Apply state failed', true);
  }
});

elements.savePreset.addEventListener('click', () => {
  const preset = presets.saveFrom(viewer, {
    id: 'current',
    name: 'Current view'
  });
  activePresetId = preset.id;
  updatePresetControls();
  setStatus('Preset saved');
});

elements.applyPreset.addEventListener('click', async () => {
  if (!activePresetId) {
    return;
  }

  try {
    await presets.applyTo(viewer, activePresetId);
    editor?.capture('apply-preset');
    syncControlsFromState(viewer.getState());
    updateActionControls();
    setStatus('Preset applied');
  } catch (error) {
    console.error(error);
    setStatus('Apply preset failed', true);
  }
});

elements.undoState.addEventListener('click', async () => {
  await editor?.undo();
  syncControlsFromState(viewer.getState());
  updateActionControls();
});

elements.redoState.addEventListener('click', async () => {
  await editor?.redo();
  syncControlsFromState(viewer.getState());
  updateActionControls();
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
  elements.splatPositionY,
  elements.splatScale,
  elements.unifiedToggle,
  elements.highQualityShToggle,
  elements.colorizeLodToggle
].forEach((control) => {
  control.addEventListener('input', () => {
    updateRangeLabels();
    editor?.setOptions(getViewerOptions());
    updateActionControls();
  });
});

elements.splatYaw.addEventListener('input', () => {
  updateRangeLabels();
  editor?.setRotation({ euler: [0, Number(elements.splatYaw.value), 180] });
  updateActionControls();
});

if (await boot()) {
  await loadPlayCanvasInput(elements.assetUrl.value);
}

import {
  formatBytes,
  formatSplatBudget
} from '@web3dgs/core/assets';
import { createViewerEditor } from '@web3dgs/core/editor';
import {
  eulerDegreesToQuaternion,
  getQuaternionYawDegrees,
  invertQuaternion,
  multiplyQuaternions,
  quaternionToEulerDegrees
} from '@web3dgs/core/rotation';
import { createSparkGsplatViewer } from '@web3dgs/core/spark';
import { createViewerPresetStore } from '@web3dgs/core/presets';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const demoAssetUrl = 'assets/sample.sog';
const baseSplatQuaternion = [1, 0, 0, 0];

const elements = {
  assetFile: document.querySelector('#sparkAssetFile'),
  assetForm: document.querySelector('#sparkAssetForm'),
  assetMetric: document.querySelector('#sparkAssetMetric'),
  assetUrl: document.querySelector('#sparkAssetUrl'),
  applyState: document.querySelector('#sparkApplyState'),
  backendState: document.querySelector('#sparkBackendState'),
  budget: document.querySelector('#sparkBudget'),
  budgetValue: document.querySelector('#sparkBudgetValue'),
  copyState: document.querySelector('#sparkCopyState'),
  demoAsset: document.querySelector('#sparkDemoAsset'),
  dropZone: document.querySelector('#sparkDropZone'),
  extSplatsToggle: document.querySelector('#sparkExtSplatsToggle'),
  fileName: document.querySelector('#sparkFileName'),
  frameModel: document.querySelector('#sparkFrameModel'),
  loadState: document.querySelector('#sparkLoadState'),
  lodMetric: document.querySelector('#sparkLodMetric'),
  lodMode: document.querySelector('#sparkLodMode'),
  lodScale: document.querySelector('#sparkLodScale'),
  lodScaleValue: document.querySelector('#sparkLodScaleValue'),
  rendererMetric: document.querySelector('#sparkRendererMetric'),
  renderScale: document.querySelector('#sparkRenderScale'),
  renderScaleValue: document.querySelector('#sparkRenderScaleValue'),
  redoState: document.querySelector('#sparkRedoState'),
  resetView: document.querySelector('#sparkResetView'),
  applyPreset: document.querySelector('#sparkApplyPreset'),
  savePreset: document.querySelector('#sparkSavePreset'),
  rotateToggle: document.querySelector('#sparkRotateToggle'),
  splatPositionY: document.querySelector('#sparkPositionY'),
  splatPositionYValue: document.querySelector('#sparkPositionYValue'),
  splatScale: document.querySelector('#sparkSplatScale'),
  splatScaleValue: document.querySelector('#sparkSplatScaleValue'),
  splatMetric: document.querySelector('#sparkSplatMetric'),
  splatYaw: document.querySelector('#sparkYaw'),
  splatYawValue: document.querySelector('#sparkYawValue'),
  undoState: document.querySelector('#sparkUndoState'),
  viewport: document.querySelector('#sparkViewport')
};

let viewer = null;
let editor = null;
let controlsLoading = false;
const presets = createViewerPresetStore();
const storage = createViewerJsonStorage();
let activePresetId = null;

const defaultModelBounds = {
  center: [0, -0.35, -1.8],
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
  elements.budgetValue.textContent = formatSplatBudget(elements.budget.value);
  elements.lodScaleValue.textContent = Number(elements.lodScale.value).toFixed(2);
  elements.renderScaleValue.textContent = Number(elements.renderScale.value).toFixed(1);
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
    autoRotate: elements.rotateToggle.checked,
    extSplats: elements.extSplatsToggle.checked,
    lodMode: elements.lodMode.value,
    lodScale: Number(elements.lodScale.value),
    renderMode: 'on-demand',
    renderScale: Number(elements.renderScale.value),
    splatBudget: Number.parseInt(elements.budget.value, 10),
    splatPosition: [0, Number(elements.splatPositionY.value), -1.8],
    splatQuaternion: getSplatQuaternion(Number(elements.splatYaw.value)),
    splatScale: [scale, scale, scale]
  };
}

function getSplatQuaternion(yaw) {
  return multiplyQuaternions(baseSplatQuaternion, eulerDegreesToQuaternion([0, yaw, 0]));
}

function getSplatYaw(quaternion) {
  const userRotation = multiplyQuaternions(invertQuaternion(baseSplatQuaternion), quaternion);
  return getQuaternionYawDegrees(userRotation);
}

function syncControlsFromState(state) {
  const options = state.options ?? {};
  const transform = state.transform ?? {};

  if (state.source?.url) {
    elements.assetUrl.value = state.source.url;
  }

  if (options.lodMode) {
    elements.lodMode.value = options.lodMode;
  }

  if (options.splatBudget !== undefined) {
    elements.budget.value = `${options.splatBudget}`;
  }

  if (options.lodScale !== undefined) {
    elements.lodScale.value = `${options.lodScale}`;
  }

  if (options.renderScale !== undefined) {
    elements.renderScale.value = `${options.renderScale}`;
  }

  if (options.extSplats !== undefined) {
    elements.extSplatsToggle.checked = options.extSplats;
  }

  if (options.autoRotate !== undefined) {
    elements.rotateToggle.checked = options.autoRotate;
  }

  if (transform.position?.[1] !== undefined) {
    elements.splatPositionY.value = `${transform.position[1]}`;
  }

  if (transform.quaternion) {
    elements.splatYaw.value = `${Math.round(getSplatYaw(transform.quaternion))}`;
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

function applyLoadPlanOptions(plan) {
  if (plan.viewerOptions.lodMode) {
    elements.lodMode.value = plan.viewerOptions.lodMode;
  }
}

async function loadSparkInput(input) {
  setLoadingControls(true);

  try {
    const plan = await editor.loadInput(input, { renderer: 'spark' });
    applyLoadPlanOptions(plan);
    updateRangeLabels();
    elements.assetMetric.textContent = plan.source.displayName;
    updateActionControls();

    if (plan.shareable && plan.url) {
      updateAssetQuery(plan.url);
    }
  } catch (error) {
    console.error(error);
    elements.assetMetric.textContent = 'None';
    setStatus(error?.message ?? 'Spark load failed', true);
  } finally {
    setLoadingControls(false);
  }
}

async function loadLocalFile(file) {
  if (!file) {
    return;
  }

  elements.fileName.textContent = `${file.name} · ${formatBytes(file.size)}`;
  await loadSparkInput(file);
}

async function boot() {
  updateRangeLabels();
  elements.assetUrl.value = getAssetUrlFromLocation();

  try {
    setBackendStatus('Starting Spark renderer');
    viewer = await createSparkGsplatViewer({
      canvas: elements.viewport,
      ...getViewerOptions(),
      onMetrics: (metrics) => {
        elements.rendererMetric.textContent = metrics.fps
          ? `${metrics.renderer} / ${metrics.fps} fps`
          : metrics.renderer;
        elements.assetMetric.textContent = metrics.asset;
        elements.splatMetric.textContent = metrics.splats;
        elements.lodMetric.textContent = metrics.lod;
      },
      onStatus: ({ message, phase }) => {
        setStatus(message, phase === 'error');
      }
    });
    editor = createViewerEditor(viewer, { historyLimit: 80 });
    storage.bindPresetStore(presets, 'spark-presets');
    activePresetId = presets.has('current') ? 'current' : null;
    updateActionControls();
    setBackendStatus('Spark 2.4 ready');
    return true;
  } catch (error) {
    console.error(error);
    setBackendStatus(error?.message ? `Spark failed: ${error.message}` : 'Spark failed', true);
    setStatus('Spark renderer unavailable', true);
    return false;
  }
}

elements.assetForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadSparkInput(elements.assetUrl.value);
});

elements.demoAsset.addEventListener('click', () => {
  elements.assetUrl.value = demoAssetUrl;
  loadSparkInput(demoAssetUrl);
});

elements.resetView.addEventListener('click', () => {
  editor?.setCamera({
    fov: 58,
    position: [0, 0.1, 4.2],
    target: [0, -0.15, -1.8]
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
    setStatus('Spark state copied');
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

    setStatus('Spark state applied');
  } catch (error) {
    console.error(error);
    setStatus('Apply state failed', true);
  }
});

elements.savePreset.addEventListener('click', () => {
  const preset = presets.saveFrom(viewer, {
    id: 'current',
    name: 'Current Spark view'
  });
  activePresetId = preset.id;
  updatePresetControls();
  setStatus('Spark preset saved');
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
    setStatus('Spark preset applied');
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
  elements.budget,
  elements.lodScale,
  elements.renderScale,
  elements.splatPositionY,
  elements.splatScale,
  elements.rotateToggle
].forEach((control) => {
  control.addEventListener('input', () => {
    updateRangeLabels();
    editor?.setOptions(getViewerOptions(), { capture: false });
    updateActionControls();
  });

  control.addEventListener('change', () => {
    editor?.capture('ui-options');
    updateActionControls();
  });
});

elements.splatYaw.addEventListener('input', () => {
  updateRangeLabels();
  editor?.setRotation({ quaternion: getSplatQuaternion(Number(elements.splatYaw.value)) }, { capture: false });
  updateActionControls();
});

elements.splatYaw.addEventListener('change', () => {
  editor?.capture('ui-yaw');
  updateActionControls();
});

[
  elements.lodMode,
  elements.extSplatsToggle
].forEach((control) => {
  control.addEventListener('change', async () => {
    editor?.setOptions(getViewerOptions(), { capture: false });
    await editor?.reload({ command: 'reload-options' });
    updateActionControls();
  });
});

if (await boot()) {
  await loadSparkInput(elements.assetUrl.value);
}

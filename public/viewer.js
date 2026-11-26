import {
  PLAYCANVAS_SPLAT_EXTENSIONS,
  SPARK_SPLAT_EXTENSIONS,
  formatBytes,
  getAssetNameFromUrl,
  getFileExtension,
  isPlayCanvasStreamingManifest
} from '@web3dgs/core/assets';

const LOCAL_EXTENSIONS = ['.compressed.ply', '.sog', '.ply', '.spz', '.splat', '.ksplat'];
const URL_EXTENSIONS = Array.from(new Set([
  ...PLAYCANVAS_SPLAT_EXTENSIONS,
  ...SPARK_SPLAT_EXTENSIONS
]));
const LARGE_FILE_BYTES = 512 * 1024 * 1024;

const elements = {
  changeModelButton: document.querySelector('#changeModelButton'),
  dismissErrorButton: document.querySelector('#dismissErrorButton'),
  dropOverlay: document.querySelector('#dropOverlay'),
  emptyState: document.querySelector('#emptyState'),
  errorMessage: document.querySelector('#errorMessage'),
  errorState: document.querySelector('#errorState'),
  errorTitle: document.querySelector('#errorTitle'),
  fileInput: document.querySelector('#fileInput'),
  fpsMetric: document.querySelector('#fpsMetric'),
  loadingDetail: document.querySelector('#loadingDetail'),
  loadingState: document.querySelector('#loadingState'),
  loadingTitle: document.querySelector('#loadingTitle'),
  progressBar: document.querySelector('#progressBar'),
  rendererMetric: document.querySelector('#rendererMetric'),
  resetViewButton: document.querySelector('#resetViewButton'),
  retryButton: document.querySelector('#retryButton'),
  sceneDetail: document.querySelector('#sceneDetail'),
  sceneName: document.querySelector('#sceneName'),
  toast: document.querySelector('#toast'),
  urlForm: document.querySelector('#urlForm'),
  urlInput: document.querySelector('#urlInput'),
  viewerBar: document.querySelector('#viewerBar'),
  viewport: document.querySelector('#viewport'),
  workbenchLink: document.querySelector('#workbenchLink')
};

let dragDepth = 0;
let initialCamera = null;
let loadGeneration = 0;
let runtime = null;
let toastTimer = 0;

function disposeRuntimeObject(target) {
  try {
    target?.session?.dispose?.();
  } catch {
    // The viewer still needs to be released even if a session store fails.
  }

  try {
    target?.viewer?.dispose?.();
  } catch {
    // Disposal is best-effort on page transitions.
  }
}

function disposeRuntime() {
  const previous = runtime;
  runtime = null;
  initialCamera = null;

  if (previous) {
    disposeRuntimeObject(previous);
  }
}

function setLoading(title, detail = '') {
  elements.loadingState.hidden = false;
  elements.errorState.hidden = true;
  elements.emptyState.hidden = true;
  elements.viewerBar.hidden = true;
  elements.loadingTitle.textContent = title;
  elements.loadingDetail.textContent = detail;
  elements.progressBar.style.width = '0%';
}

function setProgress(percent) {
  if (!Number.isFinite(Number(percent))) {
    return;
  }

  const value = Math.min(100, Math.max(0, Number(percent)));
  elements.progressBar.style.width = `${value}%`;
}

function hideLoading() {
  elements.loadingState.hidden = true;
}

function showViewer() {
  elements.emptyState.hidden = true;
  elements.loadingState.hidden = true;
  elements.errorState.hidden = true;
  elements.viewerBar.hidden = false;
}

function showEmpty({ clearLocation = true } = {}) {
  loadGeneration += 1;
  disposeRuntime();
  elements.emptyState.hidden = false;
  elements.loadingState.hidden = true;
  elements.errorState.hidden = true;
  elements.viewerBar.hidden = true;
  elements.fileInput.value = '';
  elements.urlInput.value = '';
  elements.workbenchLink.hidden = true;

  if (clearLocation && location.search) {
    history.replaceState(null, '', location.pathname);
  }
}

function showError(title, message) {
  disposeRuntime();
  elements.dropOverlay.hidden = true;
  elements.errorTitle.textContent = title;
  elements.errorMessage.textContent = message;
  elements.emptyState.hidden = true;
  elements.loadingState.hidden = true;
  elements.viewerBar.hidden = true;
  elements.errorState.hidden = false;
}

function showToast(message) {
  if (!message) {
    return;
  }

  globalThis.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  toastTimer = globalThis.setTimeout(() => {
    elements.toast.hidden = true;
  }, 4200);
}

function updateMetrics(metrics = {}) {
  const renderer = metrics.renderer ?? (runtime?.renderer === 'spark' ? 'Spark' : 'PlayCanvas');
  const mode = metrics.mode ?? metrics.lod ?? '';
  elements.rendererMetric.textContent = [renderer, mode].filter(Boolean).join(' · ') || 'Renderer';

  if (Number.isFinite(metrics.fps) && metrics.fps > 0) {
    elements.fpsMetric.textContent = `${Math.round(metrics.fps)} fps`;
  } else {
    elements.fpsMetric.textContent = '— fps';
  }
}

function updateSceneMeta(label, meta, plan) {
  const details = [];

  if (meta?.size) {
    details.push(formatBytes(meta.size));
  }

  if (plan?.renderer) {
    details.push(plan.renderer === 'spark' ? 'Spark 2.4' : 'PlayCanvas 2.24');
  }

  if (plan?.streaming) {
    details.push('streamed');
  }

  elements.sceneName.textContent = label;
  elements.sceneDetail.textContent = details.join(' · ');
}

function updateWorkbenchLink(url) {
  if (!url || !runtime) {
    elements.workbenchLink.hidden = true;
    return;
  }

  const page = runtime.renderer === 'spark' ? './spark.html' : './workbench.html';
  elements.workbenchLink.href = `${page}?asset=${encodeURIComponent(url)}`;
  elements.workbenchLink.hidden = false;
}

function attachViewerEvents(viewer, generation) {
  viewer.addEventListener('status', (event) => {
    if (generation !== loadGeneration) {
      return;
    }

    const status = event.detail ?? {};

    if (status.phase === 'error') {
      return;
    }

    if (status.message) {
      elements.loadingTitle.textContent = status.message;
    }

    if (status.progress) {
      const percent = status.progress.percent ?? (
        status.progress.total > 0
          ? (status.progress.loaded / status.progress.total) * 100
          : null
      );

      if (percent !== null) {
        setProgress(percent);
        elements.loadingDetail.textContent = `${Math.round(percent)}%`;
      } else if (status.progress.loaded > 0) {
        elements.loadingDetail.textContent = formatBytes(status.progress.loaded);
      }
    }
  });

  viewer.addEventListener('metrics', (event) => {
    if (generation !== loadGeneration) {
      return;
    }

    updateMetrics(event.detail ?? {});
  });
}

function replaceCanvas() {
  const canvas = document.createElement('canvas');
  canvas.id = 'viewport';
  canvas.setAttribute('aria-label', '3D Gaussian splat scene');
  elements.viewport.replaceWith(canvas);
  elements.viewport = canvas;
  return canvas;
}

async function loadInput(input, {
  label,
  meta = {},
  url = null
} = {}) {
  const generation = ++loadGeneration;
  disposeRuntime();
  const canvas = replaceCanvas();
  setLoading('Preparing viewer', label ?? '');
  updateMetrics({});
  elements.workbenchLink.hidden = true;

  let nextRuntime;

  try {
    const { createViewerRuntime } = await import('@web3dgs/core/runtime');

    if (generation !== loadGeneration) {
      return;
    }

    nextRuntime = await createViewerRuntime({
      canvas,
      input,
      load: false,
      quality: 'auto',
      renderer: 'auto',
      session: true,
      spark: {
        renderMode: 'on-demand'
      }
    });

    if (generation !== loadGeneration) {
      disposeRuntimeObject(nextRuntime);
      return;
    }

    runtime = nextRuntime;
    attachViewerEvents(nextRuntime.viewer, generation);

    if (!nextRuntime.plan) {
      throw new Error('The model planner did not return a loadable scene.');
    }

    setLoading('Loading scene', label ?? '');
    await nextRuntime.session.editor.loadPlan(nextRuntime.plan, {
      command: 'initial-load'
    });

    if (generation !== loadGeneration) {
      return;
    }

    try {
      const bounds = nextRuntime.viewer.getBounds?.();

      if (bounds) {
        nextRuntime.session.editor.frameBounds(bounds, {
          camera: { padding: 1.6 },
          capture: false
        });
      }
    } catch {
      // Framing is best-effort; a usable default camera is still available.
    }

    initialCamera = nextRuntime.viewer.getCamera();
    updateSceneMeta(label ?? 'Scene', meta, nextRuntime.plan);
    updateMetrics(nextRuntime.viewer.getMetrics());
    updateWorkbenchLink(url);
    hideLoading();
    showViewer();

    const warnings = [
      ...(nextRuntime.warnings ?? []),
      ...(nextRuntime.plan.warnings ?? [])
    ].filter((warning) => (
      warning
      && !/^Local Spark file loading is intended for single-file assets/.test(warning)
    ));

    if (warnings.length > 0) {
      showToast(warnings[0]);
    }
  } catch (error) {
    if (generation !== loadGeneration) {
      if (nextRuntime) {
        disposeRuntimeObject(nextRuntime);
      }

      return;
    }

    if (nextRuntime) {
      disposeRuntimeObject(nextRuntime);
    }

    runtime = null;
    initialCamera = null;

    const message = error?.message ? `${error.message}` : 'The scene could not be loaded.';
    showError('Loading failed', message);
  }
}

function extensionForUrl(url) {
  return getFileExtension(url, URL_EXTENSIONS);
}

function handleFile(file) {
  if (!file) {
    return;
  }

  if (file.size > LARGE_FILE_BYTES) {
    showToast(`Large model (${formatBytes(file.size)}). Loading may take a while and use significant memory.`);
  }

  const extension = getFileExtension(file.name, LOCAL_EXTENSIONS);

  if (!extension) {
    if (/\.rad$/i.test(file.name)) {
      showError(
        'RAD needs a URL',
        'Paged RAD scenes load their chunks over HTTP range requests. Host the .rad file and use “Load a hosted model by URL”.'
      );
      return;
    }

    if (/\.json$/i.test(file.name)) {
      showError(
        'Manifest needs a URL',
        'Streaming manifests resolve chunk files relative to their URL. Host the manifest and use “Load a hosted model by URL”.'
      );
      return;
    }

    showError(
      'Unsupported file',
      'Choose a .sog, .ply, .compressed.ply, .spz, .splat, or .ksplat file. Hosted .rad and lod-meta.json scenes can be opened by URL.'
    );
    return;
  }

  history.replaceState(null, '', location.pathname);
  loadInput(file, {
    label: file.name,
    meta: { size: file.size }
  });
}

function handleUrl(value) {
  const text = `${value ?? ''}`.trim();

  if (!text) {
    showError('Enter a model URL', 'Paste a hosted .sog, .ply, .spz, .splat, .ksplat, .rad, or lod-meta.json URL.');
    return;
  }

  let parsed;

  try {
    parsed = new URL(text, location.href);
  } catch {
    showError('Invalid URL', 'The model URL could not be parsed.');
    return;
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    showError('Unsupported URL', 'Only http:// and https:// model URLs are supported.');
    return;
  }

  const name = getAssetNameFromUrl(parsed.toString(), '');
  const isManifest = isPlayCanvasStreamingManifest(name);

  if (!extensionForUrl(name) && !isManifest) {
    showError(
      'Unsupported URL',
      'The URL does not point at a supported 3DGS file. Use .sog, .ply, .compressed.ply, .spz, .splat, .ksplat, .rad, or lod-meta.json.'
    );
    return;
  }

  history.replaceState(null, '', `${location.pathname}?asset=${encodeURIComponent(parsed.toString())}`);
  elements.urlInput.value = parsed.toString();
  loadInput(parsed.toString(), {
    label: name || parsed.hostname,
    url: parsed.toString()
  });
}

function hasFiles(event) {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

function bindEvents() {
  elements.fileInput.addEventListener('change', (event) => {
    handleFile(event.target.files?.[0]);
  });

  elements.urlForm.addEventListener('submit', (event) => {
    event.preventDefault();
    handleUrl(elements.urlInput.value);
  });

  elements.retryButton.addEventListener('click', () => {
    elements.fileInput.click();
  });

  elements.dismissErrorButton.addEventListener('click', () => {
    showEmpty();
  });

  elements.changeModelButton.addEventListener('click', () => {
    showEmpty();
  });

  elements.resetViewButton.addEventListener('click', () => {
    if (!runtime || !initialCamera) {
      return;
    }

    try {
      runtime.viewer.setCamera(initialCamera);
      showToast('View reset.');
    } catch (error) {
      showToast(error?.message ?? 'Could not reset the view.');
    }
  });

  globalThis.addEventListener('dragenter', (event) => {
    if (!hasFiles(event)) {
      return;
    }

    event.preventDefault();
    dragDepth += 1;
    elements.dropOverlay.hidden = false;
  });

  globalThis.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) {
      return;
    }

    event.preventDefault();
  });

  globalThis.addEventListener('dragleave', (event) => {
    if (!hasFiles(event)) {
      return;
    }

    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);

    if (dragDepth === 0) {
      elements.dropOverlay.hidden = true;
    }
  });

  globalThis.addEventListener('drop', (event) => {
    if (!hasFiles(event)) {
      return;
    }

    event.preventDefault();
    dragDepth = 0;
    elements.dropOverlay.hidden = true;
    handleFile(event.dataTransfer?.files?.[0]);
  });

  globalThis.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      disposeRuntime();
    }
  });

  const initialAsset = new URLSearchParams(location.search).get('asset');

  if (initialAsset) {
    elements.urlInput.value = initialAsset;
    handleUrl(initialAsset);
  }
}

bindEvents();

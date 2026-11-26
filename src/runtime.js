import { createSplatLoadPlan, WEB3DGS_RENDERERS } from './assets.js';
import { createViewerCapabilityReport } from './capabilities.js';
import { createViewerQualityProfile } from './quality.js';
import { createViewerSession } from './session.js';

function hasInput(input) {
  return input !== undefined && input !== null;
}

function assertCanvas(canvas) {
  if (!canvas) {
    throw new Error('createViewerRuntime requires a canvas.');
  }
}

function normalizeRuntimeRenderer(renderer = 'auto', input) {
  const normalized = `${renderer ?? 'auto'}`.trim().toLowerCase();

  if (normalized === 'auto') {
    if (!hasInput(input)) {
      throw new Error('createViewerRuntime requires input when renderer is auto.');
    }

    return normalized;
  }

  if (WEB3DGS_RENDERERS.includes(normalized)) {
    return normalized;
  }

  throw new Error(`Unsupported runtime renderer: ${renderer}.`);
}

function getPlanViewerOptions(plan) {
  return plan?.viewerOptions && Object.keys(plan.viewerOptions).length > 0
    ? plan.viewerOptions
    : {};
}

function getRendererOptions(renderer, { playcanvas = {}, spark = {} } = {}) {
  return renderer === 'spark' ? spark : playcanvas;
}

function getViewerOptions({ canvas, plan, qualityOptions, renderer, runtimeOptions }) {
  return {
    ...qualityOptions,
    ...getRendererOptions(renderer, runtimeOptions),
    ...getPlanViewerOptions(plan),
    canvas
  };
}

async function createRuntimeViewer(renderer, viewerOptions, {
  createPlayCanvasViewer,
  createSparkViewer
} = {}) {
  if (renderer === 'spark') {
    const create = createSparkViewer
      ?? (await import('./spark-viewer.js')).createSparkGsplatViewer;
    return create(viewerOptions);
  }

  const create = createPlayCanvasViewer
    ?? (await import('./playcanvas-viewer.js')).createPlayCanvasGsplatViewer;
  return create(viewerOptions);
}

async function loadPlanIntoViewer(viewer, plan) {
  if (!plan) {
    return null;
  }

  if (Object.keys(getPlanViewerOptions(plan)).length > 0) {
    if (typeof viewer.setOptions !== 'function') {
      throw new Error('createViewerRuntime requires a viewer with setOptions() to load planned inputs.');
    }

    viewer.setOptions(plan.viewerOptions);
  }

  if (typeof viewer.load !== 'function') {
    throw new Error('createViewerRuntime requires a viewer with load() to load planned inputs.');
  }

  return viewer.load(plan.source);
}

function mergeRuntimeWarnings(plan, quality) {
  return Array.from(new Set([
    ...(plan?.warnings ?? []),
    ...(quality?.warnings ?? [])
  ]));
}

export async function createViewerRuntime({
  canvas,
  input,
  renderer = 'auto',
  load = hasInput(input),
  environment,
  quality: qualityPreference,
  playcanvas,
  spark,
  session = true,
  sessionOptions,
  planner = createSplatLoadPlan,
  createPlayCanvasViewer,
  createSessionController = createViewerSession,
  createSparkViewer
} = {}) {
  assertCanvas(canvas);

  const requestedRenderer = normalizeRuntimeRenderer(renderer, input);
  const capabilities = hasInput(input)
    ? createViewerCapabilityReport(input, {
      environment,
      renderer: requestedRenderer
    })
    : null;
  const plan = hasInput(input)
    ? await planner(input, { renderer: requestedRenderer })
    : null;
  const resolvedRenderer = plan?.renderer ?? requestedRenderer;
  const quality = hasInput(input) && qualityPreference
    ? createViewerQualityProfile(capabilities, {
      preference: qualityPreference,
      renderer: resolvedRenderer
    })
    : null;
  const viewer = await createRuntimeViewer(
    resolvedRenderer,
    getViewerOptions({
      canvas,
      plan,
      qualityOptions: quality?.viewerOptions,
      renderer: resolvedRenderer,
      runtimeOptions: { playcanvas, spark }
    }),
    {
      createPlayCanvasViewer,
      createSparkViewer
    }
  );
  const runtimeSession = session === false
    ? null
    : createSessionController(viewer, {
      viewport: canvas,
      ...sessionOptions
    });

  if (load && plan) {
    if (runtimeSession) {
      await runtimeSession.editor.loadPlan(plan, {
        command: 'initial-load'
      });
    } else {
      await loadPlanIntoViewer(viewer, plan);
    }
  }

  return {
    capabilities,
    editor: runtimeSession?.editor ?? null,
    plan,
    quality,
    renderer: resolvedRenderer,
    session: runtimeSession,
    viewer,
    warnings: mergeRuntimeWarnings(plan, quality)
  };
}

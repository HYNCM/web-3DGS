import {
  WEB3DGS_RENDERERS,
  getRecommendedRenderer,
  getSplatAssetProfile
} from './assets.js';

const DEFAULT_CANVAS_LIMITS = {
  maxHeight: 8192,
  maxPixels: 4096 * 4096,
  maxWidth: 8192
};

function isFileLike(input) {
  return !!input && typeof input === 'object' && typeof input.name === 'string' && typeof input.arrayBuffer === 'function';
}

function normalizeRenderer(value = 'auto') {
  const renderer = `${value ?? 'auto'}`.trim().toLowerCase();

  if (renderer === 'auto' || WEB3DGS_RENDERERS.includes(renderer)) {
    return renderer;
  }

  throw new Error(`Unsupported renderer preference: ${value}.`);
}

function getNavigatorValue(environment = {}) {
  if (environment.navigator !== undefined) {
    return environment.navigator;
  }

  return typeof globalThis.navigator !== 'undefined' ? globalThis.navigator : {};
}

function getDocumentValue(environment = {}) {
  if (environment.document !== undefined) {
    return environment.document;
  }

  return typeof globalThis.document !== 'undefined' ? globalThis.document : null;
}

function getDeviceMemory(navigatorValue, environment = {}) {
  const memory = Number(environment.deviceMemory ?? navigatorValue?.deviceMemory);
  return Number.isFinite(memory) && memory > 0 ? memory : null;
}

function getHardwareConcurrency(navigatorValue, environment = {}) {
  const cores = Number(environment.hardwareConcurrency ?? navigatorValue?.hardwareConcurrency);
  return Number.isFinite(cores) && cores > 0 ? cores : null;
}

function isMobileUserAgent(navigatorValue) {
  const ua = `${navigatorValue?.userAgent ?? ''}`.toLowerCase();
  return /android|iphone|ipad|ipod|mobile/.test(ua);
}

function detectWebGL2(documentValue) {
  if (!documentValue || typeof documentValue.createElement !== 'function') {
    return false;
  }

  try {
    const canvas = documentValue.createElement('canvas');
    return !!canvas?.getContext?.('webgl2');
  } catch {
    return false;
  }
}

function getInputName(input) {
  if (isFileLike(input)) {
    return input.name;
  }

  return `${input ?? ''}`;
}

function getRendererSupport(renderer, profile, features) {
  if (renderer === 'spark') {
    return profile.spark.supported && features.webgl2;
  }

  return profile.playcanvas.supported && (features.webgpu || features.webgl2);
}

function getRendererBlockers(renderer, profile, features, inputType) {
  const blockers = [];

  if (renderer === 'playcanvas') {
    if (!profile.playcanvas.supported) {
      blockers.push('asset-not-supported');
    }

    if (!features.webgpu && !features.webgl2) {
      blockers.push('graphics-backend-unavailable');
    }
  } else if (renderer === 'spark') {
    if (!profile.spark.supported) {
      blockers.push('asset-not-supported');
    }

    if (!features.webgl2) {
      blockers.push('webgl2-unavailable');
    }
  }

  if (inputType === 'file' && profile.kind === 'playcanvas-streaming') {
    blockers.push('local-streaming-manifest');
  }

  if (inputType === 'file' && profile.kind === 'spark-paged') {
    blockers.push('local-rad-streaming');
  }

  return blockers;
}

function getRendererReasons(renderer, profile, features) {
  const reasons = [];

  if (renderer === 'playcanvas') {
    if (profile.kind === 'playcanvas-streaming') {
      reasons.push('playcanvas-streaming-manifest');
    }

    if (features.webgpu) {
      reasons.push('webgpu-preferred');
    } else if (features.webgl2) {
      reasons.push('webgl2-fallback');
    }
  }

  if (renderer === 'spark') {
    if (profile.kind === 'spark-paged') {
      reasons.push('spark-paged-rad');
    } else if (profile.spark.supported) {
      reasons.push('spark-format-support');
    }

    if (features.webgl2) {
      reasons.push('webgl2-available');
    }
  }

  return reasons;
}

function createRendererStatus(renderer, profile, features, inputType) {
  const blockers = getRendererBlockers(renderer, profile, features, inputType);

  return {
    blockers,
    reasons: getRendererReasons(renderer, profile, features),
    renderer,
    supported: blockers.length === 0 && getRendererSupport(renderer, profile, features)
  };
}

function getWarnings({ features, inputType, profile, renderer }) {
  const warnings = [];

  if (features.mobile) {
    warnings.push('Mobile devices may need lower splat budgets and conservative canvas sizes.');
  }

  if (features.deviceMemory !== null && features.deviceMemory <= 4) {
    warnings.push('Low device memory detected; prefer lower splat budgets or LOD-backed assets.');
  }

  if (features.hardwareConcurrency !== null && features.hardwareConcurrency <= 4) {
    warnings.push('Limited CPU concurrency detected; avoid CPU-heavy fallbacks for large splats.');
  }

  if (features.canvasLimits.maxPixels <= 2048 * 2048) {
    warnings.push('Small canvas limits detected; render at a reduced resolution.');
  }

  if (profile.kind === 'spark-paged') {
    warnings.push('Spark RAD assets should be served over HTTP with range request support.');
  }

  if (profile.kind === 'playcanvas-streaming') {
    warnings.push('PlayCanvas streaming manifests must serve referenced chunks with browser CORS access.');
  }

  if (inputType === 'file' && profile.streaming) {
    warnings.push('Streaming 3DGS assets need URL loading so referenced chunks can resolve.');
  }

  if (renderer === 'playcanvas' && !features.webgpu && features.webgl2) {
    warnings.push('WebGPU is unavailable; PlayCanvas will rely on WebGL2 fallback paths.');
  }

  return Array.from(new Set(warnings));
}

function getCanvasLimits(environment = {}) {
  if (environment.canvasLimits) {
    return {
      maxHeight: Number(environment.canvasLimits.maxHeight) || DEFAULT_CANVAS_LIMITS.maxHeight,
      maxPixels: Number(environment.canvasLimits.maxPixels) || DEFAULT_CANVAS_LIMITS.maxPixels,
      maxWidth: Number(environment.canvasLimits.maxWidth) || DEFAULT_CANVAS_LIMITS.maxWidth
    };
  }

  return DEFAULT_CANVAS_LIMITS;
}

export function detectViewerEnvironment(environment = {}) {
  const navigatorValue = getNavigatorValue(environment);
  const documentValue = getDocumentValue(environment);

  return {
    canvasLimits: getCanvasLimits(environment),
    deviceMemory: getDeviceMemory(navigatorValue, environment),
    hardwareConcurrency: getHardwareConcurrency(navigatorValue, environment),
    mobile: environment.mobile ?? isMobileUserAgent(navigatorValue),
    secureContext: environment.secureContext ?? globalThis.isSecureContext === true,
    userAgent: `${environment.userAgent ?? navigatorValue?.userAgent ?? ''}`,
    webgl2: environment.webgl2 ?? detectWebGL2(documentValue),
    webgpu: environment.webgpu ?? !!navigatorValue?.gpu
  };
}

export function createViewerCapabilityReport(input, {
  environment,
  renderer = 'auto'
} = {}) {
  const requestedRenderer = normalizeRenderer(renderer);
  const inputType = isFileLike(input) ? 'file' : 'url';
  const name = getInputName(input);
  const profile = getSplatAssetProfile(name);
  const features = detectViewerEnvironment(environment);
  const renderers = Object.fromEntries(
    WEB3DGS_RENDERERS.map((candidate) => [
      candidate,
      createRendererStatus(candidate, profile, features, inputType)
    ])
  );
  const preferredRenderer = getRecommendedRenderer(name);
  const candidateRenderer = requestedRenderer === 'auto' ? preferredRenderer : requestedRenderer;
  const canUseCandidate = candidateRenderer ? renderers[candidateRenderer]?.supported : false;
  const fallbackRenderer = canUseCandidate
    ? null
    : WEB3DGS_RENDERERS.find((candidate) => renderers[candidate].supported) ?? null;
  const rendererChoice = canUseCandidate ? candidateRenderer : fallbackRenderer;
  const blockers = rendererChoice ? [] : Array.from(new Set(
    Object.values(renderers).flatMap((status) => status.blockers)
  ));

  return {
    blockers,
    features,
    input: {
      inputType,
      name
    },
    profile,
    renderer: rendererChoice,
    renderers,
    requestedRenderer,
    supported: !!rendererChoice,
    warnings: getWarnings({
      features,
      inputType,
      profile,
      renderer: rendererChoice
    })
  };
}

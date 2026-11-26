import { WEB3DGS_RENDERERS } from './assets.js';
import { createViewerCapabilityReport } from './capabilities.js';

export const WEB3DGS_QUALITY_PROFILES = ['performance', 'balanced', 'quality'];

const QUALITY_SETTINGS = {
  performance: {
    playcanvas: {
      highQualitySH: false,
      lodBaseDistance: 3,
      lodMultiplier: 2,
      minContribution: 0.004,
      minPixelSize: 4,
      rendererMode: 'auto',
      splatBudget: 1000000,
      splatBudgetMode: 'limit'
    },
    spark: {
      lodScale: 0.85,
      renderScale: 0.75,
      splatBudget: 1000000
    }
  },
  balanced: {
    playcanvas: {
      highQualitySH: true,
      lodBaseDistance: 5,
      lodMultiplier: 3,
      minContribution: 0.002,
      minPixelSize: 2,
      rendererMode: 'auto',
      splatBudget: 2500000,
      splatBudgetMode: 'target'
    },
    spark: {
      lodScale: 1,
      renderScale: 1,
      splatBudget: 2500000
    }
  },
  quality: {
    playcanvas: {
      highQualitySH: true,
      lodBaseDistance: 6,
      lodMultiplier: 4,
      minContribution: 0.001,
      minPixelSize: 1,
      rendererMode: 'auto',
      splatBudget: 4000000,
      splatBudgetMode: 'target'
    },
    spark: {
      lodScale: 1.25,
      renderScale: 1,
      splatBudget: 4000000
    }
  }
};

function isCapabilityReport(value) {
  return !!value
    && typeof value === 'object'
    && typeof value.supported === 'boolean'
    && value.features
    && value.profile
    && value.renderers;
}

function normalizeQualityPreference(preference = 'auto') {
  const normalized = `${preference ?? 'auto'}`.trim().toLowerCase();

  if (normalized === 'auto' || WEB3DGS_QUALITY_PROFILES.includes(normalized)) {
    return normalized;
  }

  throw new Error(`Unsupported quality preference: ${preference}.`);
}

function normalizeRendererPreference(renderer = 'auto') {
  const normalized = `${renderer ?? 'auto'}`.trim().toLowerCase();

  if (normalized === 'auto' || WEB3DGS_RENDERERS.includes(normalized)) {
    return normalized;
  }

  throw new Error(`Unsupported renderer preference: ${renderer}.`);
}

function getCapabilityReport(inputOrReport, { environment, renderer }) {
  if (isCapabilityReport(inputOrReport)) {
    return inputOrReport;
  }

  return createViewerCapabilityReport(inputOrReport, {
    environment,
    renderer
  });
}

function getConstrainedReasons(features = {}) {
  const reasons = [];

  if (features.mobile) {
    reasons.push('mobile');
  }

  if (features.deviceMemory !== null && features.deviceMemory !== undefined && features.deviceMemory <= 4) {
    reasons.push('low-memory');
  }

  if (features.hardwareConcurrency !== null && features.hardwareConcurrency !== undefined && features.hardwareConcurrency <= 4) {
    reasons.push('limited-cpu');
  }

  if (features.canvasLimits?.maxPixels <= 2048 * 2048) {
    reasons.push('small-canvas');
  }

  return reasons;
}

function resolveQuality(preference, capabilities) {
  if (preference !== 'auto') {
    return {
      quality: preference,
      reasons: getConstrainedReasons(capabilities.features)
    };
  }

  const reasons = getConstrainedReasons(capabilities.features);

  return {
    quality: reasons.length > 0 ? 'performance' : 'balanced',
    reasons
  };
}

function getResolvedRenderer(capabilities, rendererPreference) {
  if (rendererPreference !== 'auto' && capabilities.renderers?.[rendererPreference]?.supported) {
    return rendererPreference;
  }

  return capabilities.renderer;
}

function getSparkLodMode(profile) {
  return profile?.spark?.lodMode && profile.spark.lodMode !== 'off'
    ? profile.spark.lodMode
    : 'auto';
}

function createRendererOptions(settings, capabilities) {
  return {
    playcanvas: {
      ...settings.playcanvas
    },
    spark: {
      ...settings.spark,
      lodMode: getSparkLodMode(capabilities.profile)
    }
  };
}

function getViewerOptions(renderer, options) {
  if (!renderer) {
    return {};
  }

  return renderer === 'spark'
    ? { ...options.spark }
    : { ...options.playcanvas };
}

function createWarnings(capabilities, requestedQuality, resolvedQuality, reasons) {
  const warnings = [...(capabilities.warnings ?? [])];

  if (requestedQuality === 'auto' && resolvedQuality === 'performance') {
    warnings.push(`Auto quality selected performance because of ${reasons.join(', ')} device signals.`);
  }

  if (requestedQuality === 'quality' && reasons.length > 0) {
    warnings.push('Quality profile may exceed constrained device limits; monitor load state and metrics.');
  }

  if (!capabilities.supported) {
    warnings.push(`No supported renderer found for ${capabilities.input?.name || 'input'}.`);
  }

  return Array.from(new Set(warnings));
}

export function createViewerQualityProfile(inputOrReport, {
  environment,
  preference = 'auto',
  renderer = 'auto'
} = {}) {
  const requestedQuality = normalizeQualityPreference(preference);
  const rendererPreference = normalizeRendererPreference(renderer);
  const capabilities = getCapabilityReport(inputOrReport, {
    environment,
    renderer: rendererPreference
  });
  const { quality, reasons } = resolveQuality(requestedQuality, capabilities);
  const rendererChoice = getResolvedRenderer(capabilities, rendererPreference);
  const rendererOptions = createRendererOptions(QUALITY_SETTINGS[quality], capabilities);

  return {
    capabilities,
    playcanvas: rendererOptions.playcanvas,
    quality,
    renderer: rendererChoice,
    requestedQuality,
    spark: rendererOptions.spark,
    viewerOptions: getViewerOptions(rendererChoice, rendererOptions),
    warnings: createWarnings(capabilities, requestedQuality, quality, reasons)
  };
}

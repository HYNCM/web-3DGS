import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WEB3DGS_QUALITY_PROFILES,
  createViewerQualityProfile
} from '../src/quality.js';

function createEnvironment(overrides = {}) {
  return {
    canvasLimits: {
      maxHeight: 4096,
      maxPixels: 4096 * 4096,
      maxWidth: 4096
    },
    deviceMemory: 8,
    hardwareConcurrency: 8,
    mobile: false,
    secureContext: true,
    userAgent: 'Quality test',
    webgl2: true,
    webgpu: true,
    ...overrides
  };
}

test('quality profiles expose stable preference names', () => {
  assert.deepEqual(WEB3DGS_QUALITY_PROFILES, ['performance', 'balanced', 'quality']);
});

test('auto quality selects performance defaults on constrained devices', () => {
  const profile = createViewerQualityProfile('/assets/sample.sog', {
    environment: createEnvironment({
      deviceMemory: 4,
      hardwareConcurrency: 4,
      mobile: true
    }),
    preference: 'auto'
  });

  assert.equal(profile.requestedQuality, 'auto');
  assert.equal(profile.quality, 'performance');
  assert.equal(profile.renderer, 'playcanvas');
  assert.equal(profile.capabilities.supported, true);
  assert.deepEqual(profile.viewerOptions, profile.playcanvas);
  assert.equal(profile.viewerOptions.splatBudget, 1000000);
  assert.equal(profile.viewerOptions.highQualitySH, false);
  assert.equal(profile.viewerOptions.minContribution, 0.004);
  assert.ok(profile.warnings.some((warning) => warning.includes('Auto quality selected performance')));
});

test('auto quality keeps balanced defaults on capable desktops', () => {
  const profile = createViewerQualityProfile('/assets/sample.sog', {
    environment: createEnvironment(),
    preference: 'auto'
  });

  assert.equal(profile.quality, 'balanced');
  assert.equal(profile.viewerOptions.splatBudget, 2500000);
  assert.equal(profile.viewerOptions.highQualitySH, true);
  assert.equal(profile.viewerOptions.minContribution, 0.002);
});

test('quality profile maps Spark RAD assets to paged LOD options', () => {
  const profile = createViewerQualityProfile('/assets/city.rad', {
    environment: createEnvironment(),
    preference: 'quality',
    renderer: 'spark'
  });

  assert.equal(profile.requestedQuality, 'quality');
  assert.equal(profile.quality, 'quality');
  assert.equal(profile.renderer, 'spark');
  assert.deepEqual(profile.viewerOptions, {
    lodMode: 'paged',
    lodScale: 1.25,
    renderScale: 1,
    splatBudget: 4000000
  });
});

test('unsupported inputs return warnings without viewer options', () => {
  const profile = createViewerQualityProfile('/assets/notes.txt', {
    environment: createEnvironment(),
    preference: 'balanced'
  });

  assert.equal(profile.capabilities.supported, false);
  assert.equal(profile.renderer, null);
  assert.deepEqual(profile.viewerOptions, {});
  assert.ok(profile.warnings.some((warning) => warning.includes('No supported renderer')));
});

test('quality profile accepts a precomputed capability report', () => {
  const first = createViewerQualityProfile('/assets/sample.sog', {
    environment: createEnvironment(),
    preference: 'balanced'
  });
  const second = createViewerQualityProfile(first.capabilities, {
    preference: 'performance'
  });

  assert.equal(second.capabilities, first.capabilities);
  assert.equal(second.quality, 'performance');
  assert.equal(second.renderer, 'playcanvas');
  assert.equal(second.viewerOptions.splatBudget, 1000000);
});

test('quality profile rejects unknown preferences and renderers', () => {
  assert.throws(
    () => createViewerQualityProfile('/assets/sample.sog', { preference: 'cinematic' }),
    /Unsupported quality preference/
  );

  assert.throws(
    () => createViewerQualityProfile('/assets/sample.sog', { renderer: 'webgpu' }),
    /Unsupported renderer preference/
  );
});

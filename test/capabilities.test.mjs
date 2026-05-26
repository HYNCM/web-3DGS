import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createViewerCapabilityReport,
  detectViewerEnvironment
} from '../src/capabilities.js';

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
    userAgent: 'Desktop',
    webgl2: true,
    webgpu: true,
    ...overrides
  };
}

test('viewer environment detection accepts explicit capability inputs', () => {
  assert.deepEqual(detectViewerEnvironment(createEnvironment({
    deviceMemory: 4,
    hardwareConcurrency: 2,
    mobile: true,
    webgpu: false
  })), {
    canvasLimits: {
      maxHeight: 4096,
      maxPixels: 16777216,
      maxWidth: 4096
    },
    deviceMemory: 4,
    hardwareConcurrency: 2,
    mobile: true,
    secureContext: true,
    userAgent: 'Desktop',
    webgl2: true,
    webgpu: false
  });
});

test('viewer capability reports recommend PlayCanvas streaming when WebGPU is available', () => {
  const report = createViewerCapabilityReport('/assets/world/lod-meta.json', {
    environment: createEnvironment()
  });

  assert.equal(report.supported, true);
  assert.equal(report.renderer, 'playcanvas');
  assert.equal(report.renderers.playcanvas.supported, true);
  assert.equal(report.renderers.spark.supported, false);
  assert.deepEqual(report.renderers.spark.blockers, ['asset-not-supported']);
  assert.equal(report.profile.kind, 'playcanvas-streaming');
  assert.equal(report.warnings.includes('PlayCanvas streaming manifests must serve referenced chunks with browser CORS access.'), true);
});

test('viewer capability reports choose Spark RAD and expose mobile warnings', () => {
  const report = createViewerCapabilityReport('/assets/city.rad', {
    environment: createEnvironment({
      deviceMemory: 4,
      hardwareConcurrency: 4,
      mobile: true,
      webgpu: false
    })
  });

  assert.equal(report.supported, true);
  assert.equal(report.renderer, 'spark');
  assert.equal(report.renderers.spark.supported, true);
  assert.equal(report.renderers.playcanvas.supported, false);
  assert.deepEqual(report.renderers.playcanvas.blockers, ['asset-not-supported']);
  assert.equal(report.warnings.includes('Mobile devices may need lower splat budgets and conservative canvas sizes.'), true);
  assert.equal(report.warnings.includes('Low device memory detected; prefer lower splat budgets or LOD-backed assets.'), true);
  assert.equal(report.warnings.includes('Limited CPU concurrency detected; avoid CPU-heavy fallbacks for large splats.'), true);
  assert.equal(report.warnings.includes('Spark RAD assets should be served over HTTP with range request support.'), true);
});

test('viewer capability reports fall back from requested Spark to PlayCanvas when possible', () => {
  const report = createViewerCapabilityReport('/assets/sample.sog', {
    environment: createEnvironment({
      webgl2: false,
      webgpu: true
    }),
    renderer: 'spark'
  });

  assert.equal(report.requestedRenderer, 'spark');
  assert.equal(report.renderers.spark.supported, false);
  assert.equal(report.renderers.spark.blockers.includes('webgl2-unavailable'), true);
  assert.equal(report.renderer, 'playcanvas');
});

test('viewer capability reports blockers when no renderer can load the asset', () => {
  const report = createViewerCapabilityReport('/assets/notes.txt', {
    environment: createEnvironment({
      webgl2: false,
      webgpu: false
    })
  });

  assert.equal(report.supported, false);
  assert.equal(report.renderer, null);
  assert.deepEqual(report.blockers.sort(), [
    'asset-not-supported',
    'graphics-backend-unavailable',
    'webgl2-unavailable'
  ]);
});

test('viewer capability reports reject local streaming inputs before runtime load', () => {
  const report = createViewerCapabilityReport(new File(['{}'], 'lod-meta.json'), {
    environment: createEnvironment()
  });

  assert.equal(report.supported, false);
  assert.equal(report.renderer, null);
  assert.equal(report.blockers.includes('local-streaming-manifest'), true);
  assert.equal(report.warnings.includes('Streaming 3DGS assets need URL loading so referenced chunks can resolve.'), true);
});

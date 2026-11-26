import assert from 'node:assert/strict';
import test from 'node:test';

test('PlayCanvas viewer exposes engine 2.24 budget and LOD options', async () => {
  const { PlayCanvasGsplatViewer } = await import('@web3dgs/core/playcanvas');
  const viewer = new PlayCanvasGsplatViewer({
    canvas: {},
    lodRangeMax: 5,
    lodRangeMin: 2,
    minPixelSize: 3,
    splatBudget: 2500000,
    splatBudgetMode: 'limit'
  });

  assert.deepEqual(viewer.getState().options, {
    colorizeLod: false,
    highQualitySH: true,
    lodBaseDistance: 5,
    lodMultiplier: 3,
    lodRangeMax: 5,
    lodRangeMin: 2,
    minContribution: 0.002,
    minPixelSize: 3,
    rendererMode: 'auto',
    splatBudget: 2500000,
    splatBudgetMode: 'limit'
  });
  assert.equal('unified' in viewer.getState().options, false);
  assert.equal(viewer.getBounds(), null);

  const metrics = viewer.getMetrics();
  assert.equal(metrics.budget, 2500000);
  assert.equal(metrics.mode, 'auto');
  assert.equal(metrics.rendererMode, 'auto');
  assert.equal(metrics.splatBudgetMode, 'limit');
  assert.equal(metrics.fps, null);

  viewer.dispose();
  viewer.dispose();
});

test('PlayCanvas viewer clamps LOD ranges and rejects unknown budget modes', async () => {
  const { PlayCanvasGsplatViewer } = await import('@web3dgs/core/playcanvas');
  const viewer = new PlayCanvasGsplatViewer({
    canvas: {},
    lodRangeMax: 1,
    lodRangeMin: 4
  });

  assert.equal(viewer.getState().options.lodRangeMin, 4);
  assert.equal(viewer.getState().options.lodRangeMax, 4);

  assert.throws(
    () => new PlayCanvasGsplatViewer({ canvas: {}, splatBudgetMode: 'nope' }),
    /Unsupported PlayCanvas splat budget mode/
  );
});

test('Spark viewer exposes Spark 2.4 LOD and render-mode options', async () => {
  const { SparkGsplatViewer } = await import('@web3dgs/core/spark');
  const viewer = new SparkGsplatViewer({
    canvas: {},
    lodTraverseMode: 'standard',
    maxPagedSplats: 65537,
    numLodFetchers: 2,
    renderMode: 'on-demand'
  });
  const state = viewer.getState();

  assert.equal(state.options.renderMode, 'on-demand');
  assert.equal(state.options.lodTraverseMode, 'standard');
  assert.equal(state.options.maxPagedSplats, 131072);
  assert.equal(state.options.numLodFetchers, 2);

  const metrics = viewer.getMetrics();
  assert.equal(metrics.budget, state.options.splatBudget);
  assert.equal(metrics.renderMode, 'on-demand');
  assert.equal(metrics.lodTraverseMode, 'standard');
  assert.equal(metrics.fps, null);
  assert.equal(viewer.getBounds(), null);

  assert.equal(viewer.needsRender, true);
  viewer.needsRender = false;
  viewer.requestRender();
  assert.equal(viewer.needsRender, true);

  viewer.dispose();
  viewer.dispose();
});

test('Spark viewer validates render modes and LOD traverse modes', async () => {
  const { SparkGsplatViewer } = await import('@web3dgs/core/spark');

  assert.throws(
    () => new SparkGsplatViewer({ canvas: {}, renderMode: 'always' }),
    /Unsupported Spark render mode/
  );
  assert.throws(
    () => new SparkGsplatViewer({ canvas: {}, lodTraverseMode: 'turbo' }),
    /Unsupported Spark LOD traverse mode/
  );
  assert.throws(
    () => new SparkGsplatViewer({ canvas: {}, lodMode: 'sometimes' }),
    /Unsupported Spark LOD mode/
  );
});

test('quality profiles stay on the post-unified PlayCanvas option surface', async () => {
  const { createViewerQualityProfile } = await import('@web3dgs/core/quality');
  const profile = createViewerQualityProfile('/assets/sample.sog', {
    environment: {
      canvasLimits: { maxHeight: 4096, maxPixels: 4096 * 4096, maxWidth: 4096 },
      deviceMemory: 8,
      hardwareConcurrency: 8,
      mobile: false,
      secureContext: true,
      userAgent: 'Engine options test',
      webgl2: true,
      webgpu: true
    },
    preference: 'performance',
    renderer: 'playcanvas'
  });

  assert.equal('unified' in profile.viewerOptions, false);
  assert.equal(profile.viewerOptions.splatBudgetMode, 'limit');
  assert.equal(profile.viewerOptions.minPixelSize, 4);
  assert.ok(profile.viewerOptions.splatBudget <= 1000000);
});

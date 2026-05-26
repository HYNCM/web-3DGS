import assert from 'node:assert/strict';
import test from 'node:test';

test('package root exposes stable library entry points', async () => {
  const api = await import('@web3dgs/core');

  assert.deepEqual(Object.keys(api).sort(), [
    'PLAYCANVAS_RENDERER_MODES',
    'PLAYCANVAS_SPLAT_EXTENSIONS',
    'PLAYCANVAS_STREAMING_MANIFEST',
    'PlayCanvasGsplatViewer',
    'SPARK_LOD_MODES',
    'SPARK_SPLAT_EXTENSIONS',
    'SparkGsplatViewer',
    'createPlayCanvasGsplatViewer',
    'createPlayCanvasSourceFromFile',
    'createPlayCanvasSourceFromUrl',
    'createSparkGsplatViewer',
    'createSparkSourceFromFile',
    'createSparkSourceFromUrl',
    'formatBytes',
    'formatCount',
    'formatSplatBudget',
    'getAssetNameFromUrl',
    'getFileExtension',
    'isPlayCanvasStreamingManifest',
    'isRadAsset',
    'isSupportedSplatFile',
    'sanitizeAssetUrl'
  ]);
});

test('subpath exports expose focused API surfaces', async () => {
  const playcanvas = await import('@web3dgs/core/playcanvas');
  const spark = await import('@web3dgs/core/spark');
  const assets = await import('@web3dgs/core/assets');

  assert.deepEqual(Object.keys(playcanvas).sort(), [
    'PLAYCANVAS_RENDERER_MODES',
    'PlayCanvasGsplatViewer',
    'createPlayCanvasGsplatViewer'
  ]);

  assert.deepEqual(Object.keys(spark).sort(), [
    'SPARK_LOD_MODES',
    'SparkGsplatViewer',
    'createSparkGsplatViewer'
  ]);

  assert.equal('SparkGsplatViewer' in playcanvas, false);
  assert.equal('PlayCanvasGsplatViewer' in assets, false);
  assert.equal('SparkGsplatViewer' in assets, false);
  assert.equal('SPARK_SPLAT_EXTENSIONS' in assets, true);
  assert.equal('createSparkSourceFromUrl' in assets, true);
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.setTransform, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.getTransform, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.setCamera, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.getCamera, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.setTransform, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.getTransform, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.setCamera, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.getCamera, 'function');
});

test('PlayCanvas viewer tracks transform state before renderer boot', async () => {
  const { PlayCanvasGsplatViewer } = await import('@web3dgs/core/playcanvas');
  const viewer = new PlayCanvasGsplatViewer({
    canvas: {},
    splatEuler: [0, 0, 90],
    splatPosition: [1, 2, 3],
    splatScale: [2, 2, 2]
  });

  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 0, 90],
    position: [1, 2, 3],
    scale: [2, 2, 2]
  });

  viewer.setTransform({
    position: [-1, 0.5, 2],
    scale: [1.25, 1.25, 1.25]
  });

  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 0, 90],
    position: [-1, 0.5, 2],
    scale: [1.25, 1.25, 1.25]
  });
});

test('Spark viewer tracks transform state before renderer boot', async () => {
  const { SparkGsplatViewer } = await import('@web3dgs/core/spark');
  const viewer = new SparkGsplatViewer({
    canvas: {},
    splatPosition: [1, 2, 3],
    splatQuaternion: [0.5, 0.5, 0.5, 0.5],
    splatScale: [2, 2, 2]
  });

  assert.deepEqual(viewer.getTransform(), {
    position: [1, 2, 3],
    quaternion: [0.5, 0.5, 0.5, 0.5],
    scale: [2, 2, 2]
  });

  viewer.setTransform({
    position: [-1, 0.5, 2],
    scale: [0.75, 0.75, 0.75]
  });

  assert.deepEqual(viewer.getTransform(), {
    position: [-1, 0.5, 2],
    quaternion: [0.5, 0.5, 0.5, 0.5],
    scale: [0.75, 0.75, 0.75]
  });
});

test('PlayCanvas viewer tracks camera state before renderer boot', async () => {
  const { PlayCanvasGsplatViewer } = await import('@web3dgs/core/playcanvas');
  const viewer = new PlayCanvasGsplatViewer({
    canvas: {},
    camera: { fov: 50, nearClip: 0.05, farClip: 500 },
    orbit: { distance: 5, pitch: 0.25, target: [1, 2, 3], yaw: 0.75 }
  });

  assert.deepEqual(viewer.getCamera(), {
    distance: 5,
    farClip: 500,
    fov: 50,
    nearClip: 0.05,
    pitch: 0.25,
    position: [
      1 + Math.sin(0.75) * Math.cos(0.25) * 5,
      2 + Math.sin(0.25) * 5,
      3 + Math.cos(0.75) * Math.cos(0.25) * 5
    ],
    target: [1, 2, 3],
    yaw: 0.75
  });

  viewer.setCamera({ distance: 2, target: [0, 0, 0], yaw: 0, pitch: 0, fov: 60 });

  assert.deepEqual(viewer.getCamera(), {
    distance: 2,
    farClip: 500,
    fov: 60,
    nearClip: 0.05,
    pitch: 0,
    position: [0, 0, 2],
    target: [0, 0, 0],
    yaw: 0
  });
});

test('Spark viewer tracks camera state before renderer boot', async () => {
  const { SparkGsplatViewer } = await import('@web3dgs/core/spark');
  const viewer = new SparkGsplatViewer({
    canvas: {},
    camera: {
      fov: 45,
      position: [1, 2, 3],
      target: [0, 0.5, -1]
    }
  });

  assert.deepEqual(viewer.getCamera(), {
    fov: 45,
    position: [1, 2, 3],
    target: [0, 0.5, -1]
  });

  viewer.setCamera({
    fov: 62,
    position: [-2, 1, 4],
    target: [0, 0, 0]
  });

  assert.deepEqual(viewer.getCamera(), {
    fov: 62,
    position: [-2, 1, 4],
    target: [0, 0, 0]
  });
});

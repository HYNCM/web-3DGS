import assert from 'node:assert/strict';
import test from 'node:test';

test('package root exposes stable library entry points', async () => {
  const api = await import('@web3dgs/core');

  assert.deepEqual(Object.keys(api).sort(), [
    'DEFAULT_VIEWER_COMMANDS',
    'DEFAULT_VIEWER_TOOL_ITEMS',
    'DEFAULT_VIEWER_TRANSFORM_HANDLES',
    'PLAYCANVAS_RENDERER_MODES',
    'PLAYCANVAS_SPLAT_BUDGET_MODES',
    'PLAYCANVAS_SPLAT_EXTENSIONS',
    'PLAYCANVAS_STREAMING_MANIFEST',
    'PlayCanvasGsplatViewer',
    'SPARK_LOD_MODES',
    'SPARK_LOD_TRAVERSE_MODES',
    'SPARK_RENDER_MODES',
    'SPARK_SPLAT_EXTENSIONS',
    'SparkGsplatViewer',
    'VIEWER_SHARE_PARAM',
    'VIEWER_SNAP_MODES',
    'ViewerAnnotationStore',
    'ViewerAssetCatalog',
    'ViewerCameraPathPlayer',
    'ViewerCameraPathStore',
    'ViewerCommandController',
    'ViewerCommandInputBinding',
    'ViewerEditorController',
    'ViewerEditorEditSession',
    'ViewerInteractionController',
    'ViewerJsonStorage',
    'ViewerLoadStateController',
    'ViewerMeasurementStore',
    'ViewerOverlayProjector',
    'ViewerPresetStore',
    'ViewerSelectionStore',
    'ViewerSessionController',
    'ViewerSessionEventHub',
    'ViewerSnapController',
    'ViewerStateHistory',
    'ViewerToolController',
    'ViewerToolInputBinding',
    'ViewerToolbarController',
    'ViewerTransformDragController',
    'ViewerTransformDragInputBinding',
    'ViewerTransformGestureInputBinding',
    'ViewerTransformHandleCommandKeyboardBinding',
    'ViewerTransformHandleController',
    'ViewerTransformHandleKeyboardBinding',
    'ViewerTransformRotateDragController',
    'ViewerTransformScaleDragController',
    'ViewerViewSyncController',
    'WEB3DGS_ASSET_PROFILES',
    'WEB3DGS_CAMERA_EASINGS',
    'WEB3DGS_QUALITY_PROFILES',
    'WEB3DGS_RENDERERS',
    'addVector3',
    'createMemoryStorage',
    'createPlayCanvasGsplatViewer',
    'createPlayCanvasSourceFromFile',
    'createPlayCanvasSourceFromUrl',
    'createSparkGsplatViewer',
    'createSparkSourceFromFile',
    'createSparkSourceFromUrl',
    'createSplatLoadPlan',
    'createViewerAnnotationStore',
    'createViewerAssetCatalog',
    'createViewerCameraPathPlayer',
    'createViewerCameraPathStore',
    'createViewerCapabilityReport',
    'createViewerCommandController',
    'createViewerCommandInputBinding',
    'createViewerEditor',
    'createViewerInteractionController',
    'createViewerJsonStorage',
    'createViewerLoadProgress',
    'createViewerLoadStateController',
    'createViewerMeasurementStore',
    'createViewerOverlayProjector',
    'createViewerPresetStore',
    'createViewerQualityProfile',
    'createViewerRuntime',
    'createViewerSelectionStore',
    'createViewerSession',
    'createViewerSessionEventHub',
    'createViewerShareUrl',
    'createViewerSnapController',
    'createViewerStateHistory',
    'createViewerToolController',
    'createViewerToolInputBinding',
    'createViewerToolbarController',
    'createViewerToolbarModel',
    'createViewerTransformDragController',
    'createViewerTransformDragInputBinding',
    'createViewerTransformGestureController',
    'createViewerTransformGestureInputBinding',
    'createViewerTransformHandleCommand',
    'createViewerTransformHandleCommandKeyboardBinding',
    'createViewerTransformHandleCommandModel',
    'createViewerTransformHandleController',
    'createViewerTransformHandleKeyboardBinding',
    'createViewerTransformHandleModel',
    'createViewerTransformHandleProjectionModel',
    'createViewerTransformRotateDragController',
    'createViewerTransformScaleDragController',
    'createViewerViewSyncController',
    'decodeViewerShareState',
    'degreesToRadians',
    'detectViewerEnvironment',
    'encodeViewerShareState',
    'eulerDegreesToQuaternion',
    'findViewerTransformHandleScreenHit',
    'formatBytes',
    'formatCount',
    'formatSplatBudget',
    'getAssetNameFromUrl',
    'getBoundsRadius',
    'getCameraPathDuration',
    'getDistance',
    'getFileExtension',
    'getFrameCamera',
    'getPointerPosition',
    'getPointerRay',
    'getPolylineLength',
    'getQuaternionYawDegrees',
    'getRecommendedRenderer',
    'getSplatAssetProfile',
    'getTransformedBounds',
    'getVectorLength',
    'hasViewerShareState',
    'interpolateCameraState',
    'intersectRayPlane',
    'invertQuaternion',
    'isPlayCanvasStreamingManifest',
    'isRadAsset',
    'isStreamingSplatAsset',
    'isSupportedSplatFile',
    'multiplyQuaternions',
    'multiplyVector3',
    'normalizeBounds',
    'normalizeCameraPath',
    'normalizeEuler',
    'normalizeQuaternion',
    'normalizeVector3',
    'normalizeViewport',
    'projectAnnotationToScreen',
    'projectMeasurementToScreen',
    'projectPointerToPlane',
    'projectWorldToScreen',
    'quaternionToEulerDegrees',
    'readViewerShareState',
    'removeViewerShareState',
    'rotateEuler',
    'rotateQuaternionByEuler',
    'sampleCameraPath',
    'sanitizeAssetUrl',
    'scaleVector3',
    'snapCamera',
    'snapNumber',
    'snapTransform',
    'snapVector3',
    'subtractVector3'
  ]);
});

test('subpath exports expose focused API surfaces', async () => {
  const playcanvas = await import('@web3dgs/core/playcanvas');
  const spark = await import('@web3dgs/core/spark');
  const stateHistory = await import('@web3dgs/core/state-history');
  const snapping = await import('@web3dgs/core/snapping');
  const editor = await import('@web3dgs/core/editor');
  const editGestures = await import('@web3dgs/core/edit-gestures');
  const annotations = await import('@web3dgs/core/annotations');
  const cameraPaths = await import('@web3dgs/core/camera-paths');
  const catalog = await import('@web3dgs/core/catalog');
  const commands = await import('@web3dgs/core/commands');
  const capabilities = await import('@web3dgs/core/capabilities');
  const quality = await import('@web3dgs/core/quality');
  const interactions = await import('@web3dgs/core/interactions');
  const events = await import('@web3dgs/core/events');
  const loadState = await import('@web3dgs/core/load-state');
  const bounds = await import('@web3dgs/core/bounds');
  const measurements = await import('@web3dgs/core/measurements');
  const overlays = await import('@web3dgs/core/overlays');
  const presets = await import('@web3dgs/core/presets');
  const rotation = await import('@web3dgs/core/rotation');
  const selections = await import('@web3dgs/core/selections');
  const session = await import('@web3dgs/core/session');
  const runtime = await import('@web3dgs/core/runtime');
  const share = await import('@web3dgs/core/share');
  const storage = await import('@web3dgs/core/storage');
  const tools = await import('@web3dgs/core/tools');
  const toolBindings = await import('@web3dgs/core/tool-bindings');
  const toolbar = await import('@web3dgs/core/toolbar');
  const viewSync = await import('@web3dgs/core/view-sync');
  const assets = await import('@web3dgs/core/assets');

  assert.deepEqual(Object.keys(playcanvas).sort(), [
    'PLAYCANVAS_RENDERER_MODES',
    'PLAYCANVAS_SPLAT_BUDGET_MODES',
    'PlayCanvasGsplatViewer',
    'createPlayCanvasGsplatViewer'
  ]);

  assert.deepEqual(Object.keys(spark).sort(), [
    'SPARK_LOD_MODES',
    'SPARK_LOD_TRAVERSE_MODES',
    'SPARK_RENDER_MODES',
    'SparkGsplatViewer',
    'createSparkGsplatViewer'
  ]);

  assert.deepEqual(Object.keys(stateHistory).sort(), [
    'ViewerStateHistory',
    'createViewerStateHistory'
  ]);

  assert.deepEqual(Object.keys(snapping).sort(), [
    'VIEWER_SNAP_MODES',
    'ViewerSnapController',
    'createViewerSnapController',
    'snapCamera',
    'snapNumber',
    'snapTransform',
    'snapVector3'
  ]);

  assert.deepEqual(Object.keys(editor).sort(), [
    'ViewerEditorController',
    'ViewerEditorEditSession',
    'createViewerEditor'
  ]);

  assert.deepEqual(Object.keys(editGestures).sort(), [
    'DEFAULT_VIEWER_TRANSFORM_HANDLES',
    'ViewerTransformDragController',
    'ViewerTransformDragInputBinding',
    'ViewerTransformGestureInputBinding',
    'ViewerTransformHandleCommandKeyboardBinding',
    'ViewerTransformHandleController',
    'ViewerTransformHandleKeyboardBinding',
    'ViewerTransformRotateDragController',
    'ViewerTransformScaleDragController',
    'createViewerTransformDragController',
    'createViewerTransformDragInputBinding',
    'createViewerTransformGestureController',
    'createViewerTransformGestureInputBinding',
    'createViewerTransformHandleCommand',
    'createViewerTransformHandleCommandKeyboardBinding',
    'createViewerTransformHandleCommandModel',
    'createViewerTransformHandleController',
    'createViewerTransformHandleKeyboardBinding',
    'createViewerTransformHandleModel',
    'createViewerTransformHandleProjectionModel',
    'createViewerTransformRotateDragController',
    'createViewerTransformScaleDragController',
    'findViewerTransformHandleScreenHit'
  ]);

  assert.deepEqual(Object.keys(annotations).sort(), [
    'ViewerAnnotationStore',
    'createViewerAnnotationStore'
  ]);

  assert.deepEqual(Object.keys(catalog).sort(), [
    'ViewerAssetCatalog',
    'createViewerAssetCatalog'
  ]);

  assert.deepEqual(Object.keys(cameraPaths).sort(), [
    'ViewerCameraPathPlayer',
    'ViewerCameraPathStore',
    'WEB3DGS_CAMERA_EASINGS',
    'createViewerCameraPathPlayer',
    'createViewerCameraPathStore',
    'getCameraPathDuration',
    'interpolateCameraState',
    'normalizeCameraPath',
    'sampleCameraPath'
  ]);

  assert.deepEqual(Object.keys(commands).sort(), [
    'DEFAULT_VIEWER_COMMANDS',
    'ViewerCommandController',
    'ViewerCommandInputBinding',
    'createViewerCommandController',
    'createViewerCommandInputBinding'
  ]);

  assert.deepEqual(Object.keys(capabilities).sort(), [
    'createViewerCapabilityReport',
    'detectViewerEnvironment'
  ]);

  assert.deepEqual(Object.keys(quality).sort(), [
    'WEB3DGS_QUALITY_PROFILES',
    'createViewerQualityProfile'
  ]);

  assert.deepEqual(Object.keys(interactions).sort(), [
    'ViewerInteractionController',
    'createViewerInteractionController',
    'getPointerPosition',
    'getPointerRay',
    'intersectRayPlane',
    'normalizeViewport',
    'projectAnnotationToScreen',
    'projectMeasurementToScreen',
    'projectPointerToPlane',
    'projectWorldToScreen'
  ]);

  assert.deepEqual(Object.keys(events).sort(), [
    'ViewerSessionEventHub',
    'createViewerSessionEventHub'
  ]);

  assert.deepEqual(Object.keys(loadState).sort(), [
    'ViewerLoadStateController',
    'createViewerLoadProgress',
    'createViewerLoadStateController'
  ]);

  assert.deepEqual(Object.keys(bounds).sort(), [
    'addVector3',
    'getBoundsRadius',
    'getDistance',
    'getFrameCamera',
    'getPolylineLength',
    'getTransformedBounds',
    'getVectorLength',
    'multiplyVector3',
    'normalizeBounds',
    'normalizeVector3',
    'scaleVector3',
    'subtractVector3'
  ]);

  assert.deepEqual(Object.keys(measurements).sort(), [
    'ViewerMeasurementStore',
    'createViewerMeasurementStore'
  ]);

  assert.deepEqual(Object.keys(overlays).sort(), [
    'ViewerOverlayProjector',
    'createViewerOverlayProjector'
  ]);

  assert.deepEqual(Object.keys(rotation).sort(), [
    'degreesToRadians',
    'eulerDegreesToQuaternion',
    'getQuaternionYawDegrees',
    'invertQuaternion',
    'multiplyQuaternions',
    'normalizeEuler',
    'normalizeQuaternion',
    'quaternionToEulerDegrees',
    'rotateEuler',
    'rotateQuaternionByEuler'
  ]);

  assert.deepEqual(Object.keys(presets).sort(), [
    'ViewerPresetStore',
    'createViewerPresetStore'
  ]);

  assert.deepEqual(Object.keys(selections).sort(), [
    'ViewerSelectionStore',
    'createViewerSelectionStore'
  ]);

  assert.deepEqual(Object.keys(session).sort(), [
    'ViewerSessionController',
    'createViewerSession'
  ]);

  assert.deepEqual(Object.keys(runtime).sort(), [
    'createViewerRuntime'
  ]);

  assert.deepEqual(Object.keys(share).sort(), [
    'VIEWER_SHARE_PARAM',
    'createViewerShareUrl',
    'decodeViewerShareState',
    'encodeViewerShareState',
    'hasViewerShareState',
    'readViewerShareState',
    'removeViewerShareState'
  ]);

  assert.deepEqual(Object.keys(storage).sort(), [
    'ViewerJsonStorage',
    'createMemoryStorage',
    'createViewerJsonStorage'
  ]);

  assert.deepEqual(Object.keys(tools).sort(), [
    'ViewerToolController',
    'createViewerToolController'
  ]);

  assert.deepEqual(Object.keys(toolBindings).sort(), [
    'ViewerToolInputBinding',
    'createViewerToolInputBinding'
  ]);

  assert.deepEqual(Object.keys(toolbar).sort(), [
    'DEFAULT_VIEWER_TOOL_ITEMS',
    'ViewerToolbarController',
    'createViewerToolbarController',
    'createViewerToolbarModel'
  ]);

  assert.deepEqual(Object.keys(viewSync).sort(), [
    'ViewerViewSyncController',
    'createViewerViewSyncController'
  ]);

  assert.equal('SparkGsplatViewer' in playcanvas, false);
  assert.equal('PlayCanvasGsplatViewer' in assets, false);
  assert.equal('SparkGsplatViewer' in assets, false);
  assert.equal('SPARK_SPLAT_EXTENSIONS' in assets, true);
  assert.equal('createSparkSourceFromUrl' in assets, true);
  assert.equal(typeof assets.createSplatLoadPlan, 'function');
  assert.equal(typeof assets.getSplatAssetProfile, 'function');
  assert.equal(typeof assets.getRecommendedRenderer, 'function');
  assert.equal(typeof assets.isStreamingSplatAsset, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.setTransform, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.getTransform, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.setCamera, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.getCamera, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.getState, 'function');
  assert.equal(typeof playcanvas.PlayCanvasGsplatViewer.prototype.applyState, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.setTransform, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.getTransform, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.setCamera, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.getCamera, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.getState, 'function');
  assert.equal(typeof spark.SparkGsplatViewer.prototype.applyState, 'function');
  assert.equal(typeof stateHistory.createViewerStateHistory, 'function');
  assert.equal(typeof snapping.createViewerSnapController, 'function');
  assert.equal(typeof snapping.snapTransform, 'function');
  assert.equal(typeof editor.createViewerEditor, 'function');
  assert.equal(typeof editor.ViewerEditorController.prototype.transaction, 'function');
  assert.equal(typeof editor.ViewerEditorController.prototype.batch, 'function');
  assert.equal(typeof editor.ViewerEditorController.prototype.beginEditSession, 'function');
  assert.equal(typeof editor.ViewerEditorController.prototype.createEditSession, 'function');
  assert.equal(typeof editor.ViewerEditorController.prototype.getEditSessionState, 'function');
  assert.equal(typeof editor.ViewerEditorEditSession, 'function');
  assert.equal(typeof editor.ViewerEditorController.prototype.setSnapping, 'function');
  assert.equal(typeof editor.ViewerEditorController.prototype.setSnapEnabled, 'function');
  assert.equal(typeof editGestures.createViewerTransformDragController, 'function');
  assert.equal(typeof editGestures.createViewerTransformDragInputBinding, 'function');
  assert.equal(typeof editGestures.createViewerTransformGestureController, 'function');
  assert.equal(typeof editGestures.createViewerTransformGestureInputBinding, 'function');
  assert.equal(typeof editGestures.createViewerTransformHandleCommand, 'function');
  assert.equal(typeof editGestures.createViewerTransformHandleCommandModel, 'function');
  assert.equal(typeof editGestures.createViewerTransformHandleCommandKeyboardBinding, 'function');
  assert.equal(typeof editGestures.createViewerTransformHandleController, 'function');
  assert.equal(typeof editGestures.createViewerTransformHandleKeyboardBinding, 'function');
  assert.equal(typeof editGestures.createViewerTransformHandleModel, 'function');
  assert.equal(typeof editGestures.createViewerTransformHandleProjectionModel, 'function');
  assert.equal(typeof editGestures.createViewerTransformRotateDragController, 'function');
  assert.equal(typeof editGestures.createViewerTransformScaleDragController, 'function');
  assert.equal(typeof editGestures.findViewerTransformHandleScreenHit, 'function');
  assert.equal(Array.isArray(editGestures.DEFAULT_VIEWER_TRANSFORM_HANDLES), true);
  assert.equal(typeof editGestures.ViewerTransformDragInputBinding, 'function');
  assert.equal(typeof editGestures.ViewerTransformGestureInputBinding, 'function');
  assert.equal(typeof editGestures.ViewerTransformHandleCommandKeyboardBinding, 'function');
  assert.equal(typeof editGestures.ViewerTransformHandleController, 'function');
  assert.equal(typeof editGestures.ViewerTransformHandleKeyboardBinding, 'function');
  assert.equal(typeof editGestures.ViewerTransformRotateDragController, 'function');
  assert.equal(typeof editGestures.ViewerTransformScaleDragController, 'function');
  assert.equal(typeof annotations.createViewerAnnotationStore, 'function');
  assert.equal(typeof cameraPaths.createViewerCameraPathPlayer, 'function');
  assert.equal(typeof cameraPaths.createViewerCameraPathStore, 'function');
  assert.equal(typeof cameraPaths.sampleCameraPath, 'function');
  assert.equal(typeof catalog.createViewerAssetCatalog, 'function');
  assert.equal(typeof commands.createViewerCommandController, 'function');
  assert.equal(typeof commands.createViewerCommandInputBinding, 'function');
  assert.equal(typeof capabilities.createViewerCapabilityReport, 'function');
  assert.equal(typeof quality.createViewerQualityProfile, 'function');
  assert.equal(typeof interactions.createViewerInteractionController, 'function');
  assert.equal(typeof events.createViewerSessionEventHub, 'function');
  assert.equal(typeof loadState.createViewerLoadStateController, 'function');
  assert.equal(typeof bounds.getFrameCamera, 'function');
  assert.equal(typeof measurements.createViewerMeasurementStore, 'function');
  assert.equal(typeof overlays.createViewerOverlayProjector, 'function');
  assert.equal(typeof rotation.eulerDegreesToQuaternion, 'function');
  assert.equal(typeof presets.createViewerPresetStore, 'function');
  assert.equal(typeof selections.createViewerSelectionStore, 'function');
  assert.equal(typeof session.createViewerSession, 'function');
  assert.equal(typeof runtime.createViewerRuntime, 'function');
  assert.equal(typeof share.createViewerShareUrl, 'function');
  assert.equal(typeof storage.createViewerJsonStorage, 'function');
  assert.equal(typeof tools.createViewerToolController, 'function');
  assert.equal(typeof toolBindings.createViewerToolInputBinding, 'function');
  assert.equal(typeof toolbar.createViewerToolbarController, 'function');
  assert.equal(typeof toolbar.createViewerToolbarModel, 'function');
  assert.equal(typeof viewSync.createViewerViewSyncController, 'function');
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

test('PlayCanvas viewer serializes and restores shareable state', async () => {
  const { PlayCanvasGsplatViewer } = await import('@web3dgs/core/playcanvas');
  const viewer = new PlayCanvasGsplatViewer({
    canvas: {},
    colorizeLod: true,
    rendererMode: 'gpu',
    splatBudget: 3000000,
    splatPosition: [0, 1, 0],
    splatScale: [1.5, 1.5, 1.5]
  });

  viewer.currentSource = {
    displayName: '/assets/scene/lod-meta.json',
    file: { filename: 'lod-meta.json', url: '/assets/scene/lod-meta.json' },
    kind: 'streaming',
    name: 'lod-meta.json',
    shareable: true,
    url: '/assets/scene/lod-meta.json'
  };
  viewer.setCamera({ distance: 2, target: [0, 0, 0], yaw: 0, pitch: 0 });

  assert.deepEqual(viewer.getState(), {
    camera: {
      distance: 2,
      farClip: 1000,
      fov: 58,
      nearClip: 0.01,
      pitch: 0,
      position: [0, 0, 2],
      target: [0, 0, 0],
      yaw: 0
    },
    options: {
      colorizeLod: true,
      highQualitySH: true,
      lodBaseDistance: 5,
      lodMultiplier: 3,
      lodRangeMax: 99,
      lodRangeMin: 0,
      minContribution: 0.002,
      minPixelSize: 2,
      rendererMode: 'gpu',
      splatBudget: 3000000,
      splatBudgetMode: 'target'
    },
    renderer: 'playcanvas',
    source: {
      displayName: '/assets/scene/lod-meta.json',
      kind: 'streaming',
      name: 'lod-meta.json',
      url: '/assets/scene/lod-meta.json'
    },
    transform: {
      euler: [0, 0, 180],
      position: [0, 1, 0],
      scale: [1.5, 1.5, 1.5]
    },
    version: 1
  });

  await viewer.applyState({
    camera: { distance: 4, target: [1, 1, 1], yaw: 0, pitch: 0 },
    options: { colorizeLod: false, rendererMode: 'cpu', splatBudget: 1000000 },
    renderer: 'playcanvas',
    transform: { position: [2, 0, 0], scale: [0.5, 0.5, 0.5] }
  });

  assert.equal(viewer.getState().options.rendererMode, 'cpu');
  assert.deepEqual(viewer.getTransform().position, [2, 0, 0]);
  assert.deepEqual(viewer.getCamera().position, [1, 1, 5]);
});

test('Spark viewer serializes and restores shareable state', async () => {
  const { SparkGsplatViewer } = await import('@web3dgs/core/spark');
  const viewer = new SparkGsplatViewer({
    autoRotate: true,
    canvas: {},
    lodMode: 'paged',
    splatBudget: 1200000,
    splatPosition: [0, 1, -2],
    splatScale: [1.25, 1.25, 1.25]
  });

  viewer.currentSource = {
    displayName: '/assets/city.rad',
    kind: 'paged',
    name: 'city.rad',
    shareable: true,
    url: '/assets/city.rad'
  };

  assert.deepEqual(viewer.getState(), {
    camera: {
      fov: 58,
      position: [0, 0.1, 4.2],
      target: [0, -0.15, -1.8]
    },
    options: {
      autoRotate: true,
      extSplats: false,
      lodMode: 'paged',
      lodScale: 1,
      lodTraverseMode: 'dynamic',
      maxPagedSplats: null,
      numLodFetchers: 3,
      renderMode: 'continuous',
      renderScale: 1,
      splatBudget: 1200000
    },
    renderer: 'spark',
    source: {
      displayName: '/assets/city.rad',
      kind: 'paged',
      name: 'city.rad',
      url: '/assets/city.rad'
    },
    transform: {
      position: [0, 1, -2],
      quaternion: [1, 0, 0, 0],
      scale: [1.25, 1.25, 1.25]
    },
    version: 1
  });

  await viewer.applyState({
    camera: { fov: 45, position: [1, 2, 3], target: [0, 0, 0] },
    options: { autoRotate: false, lodMode: 'off' },
    renderer: 'spark',
    transform: { position: [2, 0, -1], scale: [0.5, 0.5, 0.5] }
  });

  assert.equal(viewer.getState().options.autoRotate, false);
  assert.equal(viewer.getState().options.lodMode, 'off');
  assert.deepEqual(viewer.getTransform().scale, [0.5, 0.5, 0.5]);
  assert.deepEqual(viewer.getCamera(), {
    fov: 45,
    position: [1, 2, 3],
    target: [0, 0, 0]
  });
});

test('Spark viewer derives paged LOD only for URL-backed RAD sources', async () => {
  const { SparkGsplatViewer } = await import('@web3dgs/core/spark');
  const viewer = new SparkGsplatViewer({
    canvas: {},
    lodMode: 'auto'
  });

  assert.equal(viewer.buildSplatOptions({
    displayName: '/assets/city.rad',
    kind: 'paged',
    name: 'city.rad',
    shareable: true,
    url: '/assets/city.rad'
  }).paged, true);

  const localRadSource = {
    displayName: 'city.rad (8 B)',
    fileBytes: new Uint8Array([82, 65, 68, 48, 0, 0, 0, 0]),
    kind: 'single',
    name: 'city.rad',
    shareable: false
  };

  assert.throws(
    () => viewer.buildSplatOptions(localRadSource),
    /Local RAD files require URL loading/
  );
});

test('viewer state rejects the wrong renderer target', async () => {
  const { PlayCanvasGsplatViewer } = await import('@web3dgs/core/playcanvas');
  const viewer = new PlayCanvasGsplatViewer({ canvas: {} });

  await assert.rejects(
    () => viewer.applyState({ renderer: 'spark' }),
    /Cannot apply spark state to playcanvas viewer/
  );
});

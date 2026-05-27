import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createViewerCameraPathPlayer,
  createViewerCameraPathStore,
  getCameraPathDuration,
  interpolateCameraState,
  normalizeCameraPath,
  sampleCameraPath
} from '../src/camera-paths.js';

function createViewer(camera = {
  distance: 4,
  fov: 60,
  position: [0, 2, 5],
  target: [0, 0, 0]
}) {
  let state = structuredClone(camera);

  return {
    getCamera() {
      return structuredClone(state);
    },
    setCamera(cameraState) {
      state = {
        ...state,
        ...structuredClone(cameraState)
      };
      return this;
    }
  };
}

test('camera paths normalize keyframes, generated timing, and metadata', () => {
  const path = normalizeCameraPath({
    id: 'orbit',
    keyframes: [
      {
        camera: {
          fov: '58',
          position: ['0', '1', '4'],
          target: [0, 0, 0]
        },
        duration: 2,
        easing: 'easeInOut'
      },
      {
        camera: {
          fov: 55,
          position: [4, 1, 0],
          target: [0, 0, 0]
        }
      }
    ],
    metadata: {
      section: 'hero'
    }
  });

  assert.equal(path.id, 'orbit');
  assert.equal(path.keyframes[0].time, 0);
  assert.equal(path.keyframes[1].time, 2);
  assert.equal(path.keyframes[0].easing, 'easeInOut');
  assert.deepEqual(path.keyframes[0].camera.position, [0, 1, 4]);
  assert.equal(path.totalDuration, 2);
  assert.deepEqual(path.metadata, { section: 'hero' });
  assert.equal(getCameraPathDuration(path), 2);
});

test('camera paths interpolate numeric and vector camera fields', () => {
  const camera = interpolateCameraState({
    distance: 4,
    fov: 60,
    locked: false,
    position: [0, 0, 4],
    target: [0, 0, 0],
    tag: 'start'
  }, {
    distance: 2,
    fov: 40,
    locked: true,
    position: [4, 2, 0],
    target: [1, 0, 0],
    tag: 'end'
  }, 0.5);

  assert.deepEqual(camera, {
    distance: 3,
    fov: 50,
    locked: false,
    position: [2, 1, 2],
    target: [0.5, 0, 0],
    tag: 'start'
  });
});

test('camera paths sample clamped and looped camera states', () => {
  const path = normalizeCameraPath({
    keyframes: [
      {
        camera: {
          fov: 60,
          position: [0, 0, 0],
          target: [0, 0, 0]
        },
        easing: 'linear',
        time: 0
      },
      {
        camera: {
          fov: 30,
          position: [10, 0, 0],
          target: [0, 10, 0]
        },
        time: 10
      }
    ],
    loop: true
  });

  assert.deepEqual(sampleCameraPath(path, 5), {
    fov: 45,
    position: [5, 0, 0],
    target: [0, 5, 0]
  });
  assert.deepEqual(sampleCameraPath(path, 15), {
    fov: 45,
    position: [5, 0, 0],
    target: [0, 5, 0]
  });
  assert.deepEqual(sampleCameraPath(path, 15, { loop: false }), {
    fov: 30,
    position: [10, 0, 0],
    target: [0, 10, 0]
  });
});

test('camera path store saves, appends, exports, imports, and applies paths', () => {
  const viewer = createViewer();
  const store = createViewerCameraPathStore({ defaultSegmentDuration: 3 });
  const changes = [];
  store.addEventListener('change', (event) => changes.push(event.detail.action));

  const path = store.saveFrom(viewer, {
    id: 'review',
    name: 'Review path'
  });
  viewer.setCamera({
    fov: 45,
    position: [6, 2, 0],
    target: [0, 0, 0]
  });
  const appended = store.appendFrom(viewer, 'review', {
    easing: 'easeOut'
  });
  const sampled = store.sample('review', 1.5);

  assert.equal(path.id, 'review');
  assert.equal(appended.totalDuration, 3);
  assert.equal(appended.keyframes[0].easing, 'easeOut');
  assert.deepEqual(sampled.target, [0, 0, 0]);
  assert.equal(sampled.fov > 45 && sampled.fov < 60, true);

  store.applyTo(viewer, 'review', 3);
  assert.deepEqual(viewer.getCamera().position, [6, 2, 0]);

  const exported = store.export();
  const restored = createViewerCameraPathStore();
  restored.import(exported);

  assert.equal(restored.getState().activeId, 'review');
  assert.equal(restored.get('review').keyframes.length, 2);
  assert.deepEqual(store.list().map((entry) => entry.id), ['review']);
  assert.deepEqual(changes, ['set', 'set']);
});

test('camera path player seeks, plays, ticks, pauses, and completes paths', () => {
  const viewer = createViewer();
  const store = createViewerCameraPathStore();
  const changes = [];
  let now = 0;
  const requestedFrames = [];
  const player = createViewerCameraPathPlayer(viewer, {
    clock: () => now,
    requestFrame: (callback) => {
      requestedFrames.push(callback);
      return requestedFrames.length;
    },
    store
  });

  player.addEventListener('change', (event) => changes.push(event.detail.action));
  store.set({
    id: 'tour',
    keyframes: [
      {
        camera: {
          fov: 60,
          position: [0, 2, 5],
          target: [0, 0, 0]
        },
        time: 0
      },
      {
        camera: {
          fov: 45,
          position: [6, 2, 0],
          target: [0, 0, 0]
        },
        time: 6
      }
    ]
  });

  player.seek(3);
  assert.deepEqual(viewer.getCamera().position, [3, 2, 2.5]);
  assert.equal(player.getState().progress, 0.5);

  player.play({ startTime: 3, rate: 2 });
  assert.equal(player.getState().playing, true);
  assert.equal(requestedFrames.length, 1);

  now = 4000;
  player.tick(now);
  assert.deepEqual(viewer.getCamera().position, [6, 2, 0]);
  assert.equal(player.getState().playing, false);
  assert.equal(player.getState().time, 6);

  player.play({ startTime: 1 });
  player.pause();
  assert.equal(player.getState().playing, false);
  assert.equal(changes.includes('seek'), true);
  assert.equal(changes.includes('play'), true);
  assert.equal(changes.includes('complete'), true);
  assert.equal(changes.includes('pause'), true);
});

test('camera path player supports looped playback and manual ticking without requestAnimationFrame', () => {
  const viewer = createViewer();
  const store = createViewerCameraPathStore({
    paths: [{
      id: 'loop',
      keyframes: [
        {
          camera: {
            position: [0, 0, 0],
            target: [0, 0, 0]
          },
          time: 0
        },
        {
          camera: {
            position: [4, 0, 0],
            target: [0, 0, 0]
          },
          time: 4
        }
      ],
      loop: true
    }],
    activeId: 'loop'
  });
  const player = createViewerCameraPathPlayer(viewer, {
    clock: () => 0,
    requestFrame: false,
    store
  });

  player.play({ startTime: 3 });
  player.tick(1000);
  assert.equal(player.getState().playing, true);
  assert.equal(player.getState().time, 0);
  player.tick(2000);
  assert.deepEqual(viewer.getCamera().position, [1, 0, 0]);

  player.stop();
  assert.equal(player.getState().playing, false);
  assert.deepEqual(viewer.getCamera().position, [0, 0, 0]);
});

test('camera paths report invalid inputs clearly', () => {
  const store = createViewerCameraPathStore();

  assert.throws(() => normalizeCameraPath(null), /requires an object/);
  assert.throws(() => normalizeCameraPath({ keyframes: [] }), /at least one keyframe/);
  assert.throws(() => normalizeCameraPath({
    keyframes: [
      { camera: {}, time: 1 },
      { camera: {}, time: 1 }
    ]
  }), /times must increase/);
  assert.throws(() => store.saveFrom({}), /requires a viewer with getCamera/);
  assert.throws(() => store.appendFrom(createViewer(), 'missing'), /not found/);
  assert.throws(() => store.applyTo({}, 'missing'), /requires a viewer with setCamera/);
  assert.throws(() => store.import({}), /requires an array/);
  assert.throws(() => createViewerCameraPathPlayer({}, { store }), /requires a viewer with setCamera/);
  assert.throws(() => createViewerCameraPathPlayer(createViewer()).play(), /not found/);
});

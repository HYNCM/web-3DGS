import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VIEWER_SNAP_MODES,
  createViewerSnapController,
  snapCamera,
  snapNumber,
  snapTransform,
  snapVector3
} from '../src/snapping.js';

test('snap number supports nearest, floor, ceil, origin, and disabled steps', () => {
  assert.deepEqual(VIEWER_SNAP_MODES, ['nearest', 'floor', 'ceil']);
  assert.equal(snapNumber(1.24, { step: 0.5 }), 1);
  assert.equal(snapNumber(1.26, { step: 0.5 }), 1.5);
  assert.equal(snapNumber(1.74, { mode: 'floor', step: 0.5 }), 1.5);
  assert.equal(snapNumber(1.26, { mode: 'ceil', step: 0.5 }), 1.5);
  assert.equal(snapNumber(1.2, { origin: 0.2, step: 0.5 }), 1.2);
  assert.equal(snapNumber(1.20000000004, { step: 0 }), 1.2);
  assert.equal(snapNumber(1.20000000004, { enabled: false, step: 0.5 }), 1.20000000004);
  assert.throws(
    () => snapNumber(1, { mode: 'diagonal' }),
    /Unsupported viewer snap mode/
  );
});

test('snap vector supports axis-specific steps and origins', () => {
  assert.deepEqual(
    snapVector3([0.24, 1.26, -0.26], {
      step: [0.5, 0.25, 0.1]
    }),
    [0, 1.25, -0.3]
  );

  assert.deepEqual(
    snapVector3([1.2, 1.44, 1.7], {
      origin: [0.2, 0.2, 0.2],
      step: 0.5
    }),
    [1.2, 1.2, 1.7]
  );
});

test('snap transform handles position, euler rotation, and scale without mutating input', () => {
  const transform = {
    euler: [7, 16, 29],
    metadata: { id: 'model' },
    position: [0.74, 0.1, -0.76],
    quaternion: [0, 0, 0, 1],
    scale: [1.12, 0.88, 2.01]
  };

  const snapped = snapTransform(transform, {
    positionStep: 0.5,
    rotationStep: 15,
    scaleStep: 0.25
  });

  assert.deepEqual(snapped, {
    euler: [0, 15, 30],
    metadata: { id: 'model' },
    position: [0.5, 0, -1],
    quaternion: [0, 0, 0, 1],
    scale: [1, 1, 2]
  });
  assert.deepEqual(transform.position, [0.74, 0.1, -0.76]);
  assert.notEqual(snapped.metadata, transform.metadata);

  assert.deepEqual(snapTransform(transform, { enabled: false }), transform);
});

test('snap camera handles position, target, distance, and fov fields', () => {
  assert.deepEqual(
    snapCamera({
      distance: 4.26,
      fov: 57.6,
      position: [1.24, 2.26, 3.74],
      target: [0.12, -0.12, 0.49]
    }, {
      cameraStep: 0.5,
      distanceStep: 0.25,
      fovStep: 5,
      targetStep: 0.1
    }),
    {
      distance: 4.25,
      fov: 60,
      position: [1, 2.5, 3.5],
      target: [0.1, -0.1, 0.5]
    }
  );
});

test('viewer snap controller stores settings and emits changes', () => {
  const snap = createViewerSnapController({
    positionStep: 0.5,
    rotationStep: 15,
    scaleStep: 0.25
  });
  const changes = [];
  snap.addEventListener('change', (event) => changes.push(event.detail));

  assert.deepEqual(
    snap.snapTransform({
      euler: [7, 16, 29],
      position: [0.74, 0.1, -0.76],
      scale: [1.12, 0.88, 2.01]
    }),
    {
      euler: [0, 15, 30],
      position: [0.5, 0, -1],
      scale: [1, 1, 2]
    }
  );

  snap.setEnabled(false);
  assert.deepEqual(
    snap.snapVector3([0.74000000004, 0.1, -0.76]),
    [0.74000000004, 0.1, -0.76]
  );

  snap.setSettings({ enabled: true, mode: 'floor', positionStep: 0.5 });
  assert.deepEqual(snap.snapVector3([0.74, 0.1, -0.76]), [0.5, 0, -1]);
  assert.deepEqual(changes.map((change) => change.action), ['disable', 'set-settings']);
  assert.equal(snap.getState().mode, 'floor');
});

test('viewer snap controller can reuse a generic step for number and vector helpers', () => {
  const snap = createViewerSnapController({ step: 0.25 });

  assert.equal(snap.snapNumber(1.12), 1);
  assert.deepEqual(snap.snapVector3([0.12, 0.37, 0.62]), [0, 0.25, 0.5]);
});

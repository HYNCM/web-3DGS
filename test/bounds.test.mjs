import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addVector3,
  getBoundsRadius,
  getDistance,
  getFrameCamera,
  getPolylineLength,
  getTransformedBounds,
  getVectorLength,
  multiplyVector3,
  normalizeBounds,
  normalizeVector3,
  scaleVector3,
  subtractVector3
} from '../src/bounds.js';

test('bounds helpers normalize min/max and center/size inputs', () => {
  assert.deepEqual(normalizeBounds({
    max: [2, 4, 6],
    min: [-2, 0, 2]
  }), {
    center: [0, 2, 4],
    max: [2, 4, 6],
    min: [-2, 0, 2],
    size: [4, 4, 4]
  });

  assert.deepEqual(normalizeBounds({
    center: [1, 2, 3],
    size: [2, 4, 6]
  }), {
    center: [1, 2, 3],
    max: [2, 4, 6],
    min: [0, 0, 0],
    size: [2, 4, 6]
  });
});

test('bounds helpers expose stable vector math primitives', () => {
  assert.deepEqual(normalizeVector3(['1', Number.NaN, 3], [0, 2, 0]), [1, 2, 3]);
  assert.deepEqual(addVector3([1, 2, 3], [4, 5, 6]), [5, 7, 9]);
  assert.deepEqual(subtractVector3([4, 5, 6], [1, 2, 3]), [3, 3, 3]);
  assert.deepEqual(multiplyVector3([1, 2, 3], [2, 3, 4]), [2, 6, 12]);
  assert.deepEqual(scaleVector3([1, 2, 3], 2), [2, 4, 6]);
  assert.equal(getVectorLength([2, 3, 6]), 7);
  assert.equal(getDistance([0, 0, 0], [3, 4, 12]), 13);
  assert.equal(getPolylineLength([[0, 0, 0], [3, 4, 0], [3, 4, 12]]), 17);
  assert.equal(getPolylineLength([[0, 0, 0]]), 0);
});

test('bounds helpers transform bounds and derive frame camera state', () => {
  const transformed = getTransformedBounds({
    center: [1, 0, -2],
    size: [2, 4, 6]
  }, {
    position: [0, 1, 2],
    scale: [2, 0.5, 1]
  });

  assert.deepEqual(transformed, {
    center: [2, 1, 0],
    max: [4, 2, 3],
    min: [0, 0, -3],
    size: [4, 2, 6]
  });

  assert.equal(getBoundsRadius({ center: [0, 0, 0], size: [2, 0, 0] }), 1);

  const frame = getFrameCamera({
    center: [0, 0, 0],
    size: [2, 2, 2]
  }, {
    direction: [0, 0, 1],
    fov: 60,
    padding: 1
  });

  assert.deepEqual(frame.target, [0, 0, 0]);
  assert.equal(frame.fov, 60);
  assert.ok(Math.abs(frame.distance - Math.sqrt(12)) < 1e-12);
  assert.deepEqual(frame.position, [0, 0, frame.distance]);
});

test('bounds helpers reject unsupported bounds input', () => {
  assert.throws(() => normalizeBounds({}), /require min\/max or center\/size/);
  assert.throws(() => normalizeBounds(null), /Bounds must be an object/);
});

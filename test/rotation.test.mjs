import assert from 'node:assert/strict';
import test from 'node:test';
import {
  eulerDegreesToQuaternion,
  getQuaternionYawDegrees,
  invertQuaternion,
  multiplyQuaternions,
  normalizeQuaternion,
  quaternionToEulerDegrees,
  rotateEuler,
  rotateQuaternionByEuler
} from '../src/rotation.js';

const epsilon = 1e-10;

function assertVectorClose(actual, expected, tolerance = epsilon) {
  assert.equal(actual.length, expected.length);

  actual.forEach((value, index) => {
    assert.ok(
      Math.abs(value - expected[index]) <= tolerance,
      `Expected ${actual} to be close to ${expected}`
    );
  });
}

test('rotation helpers normalize and compose quaternions', () => {
  assertVectorClose(normalizeQuaternion([0, 0, 0, 2]), [0, 0, 0, 1]);
  assertVectorClose(normalizeQuaternion([0, 0, 0, 0]), [0, 0, 0, 1]);

  const quarterTurn = eulerDegreesToQuaternion([0, 90, 0]);
  assertVectorClose(quarterTurn, [0, Math.SQRT1_2, 0, Math.SQRT1_2]);

  const halfTurn = multiplyQuaternions(quarterTurn, quarterTurn);
  assertVectorClose(halfTurn, [0, 1, 0, 0]);

  const identity = multiplyQuaternions(quarterTurn, invertQuaternion(quarterTurn));
  assertVectorClose(identity, [0, 0, 0, 1]);
});

test('rotation helpers round-trip common editor Euler values', () => {
  const euler = [30, -45, 90];
  const quaternion = eulerDegreesToQuaternion(euler);
  const roundTrip = quaternionToEulerDegrees(quaternion);

  assertVectorClose(roundTrip, euler, 1e-9);
});

test('rotation helpers apply renderer-agnostic Euler deltas', () => {
  assert.deepEqual(rotateEuler([0, 45, 0], [0, 15, 0]), [0, 60, 0]);

  const quaternion = eulerDegreesToQuaternion([0, 45, 0]);
  const rotated = rotateQuaternionByEuler(quaternion, [0, 45, 0]);
  assertVectorClose(quaternionToEulerDegrees(rotated), [0, 90, 0], 1e-9);
});

test('rotation helpers extract yaw from quaternions at slider boundaries', () => {
  [-180, -90, -45, 0, 45, 90, 180].forEach((yaw) => {
    const quaternion = eulerDegreesToQuaternion([0, yaw, 0]);
    assert.ok(Math.abs(getQuaternionYawDegrees(quaternion) - yaw) < 1e-9);
  });
});

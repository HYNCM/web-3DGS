import { addVector3, normalizeVector3 } from './bounds.js';

function normalizeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function radiansToDegrees(radians) {
  return radians * (180 / Math.PI);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function degreesToRadians(degrees) {
  return normalizeNumber(degrees) * (Math.PI / 180);
}

export function normalizeEuler(value, fallback = [0, 0, 0]) {
  return normalizeVector3(value, fallback);
}

export function normalizeQuaternion(value, fallback = [0, 0, 0, 1]) {
  const source = Array.isArray(value) ? value : fallback;
  const quaternion = [0, 1, 2, 3].map((index) => normalizeNumber(source[index], fallback[index]));
  const length = Math.hypot(...quaternion);

  if (length > 0) {
    return quaternion.map((component) => component / length);
  }

  return normalizeQuaternion(fallback, [0, 0, 0, 1]);
}

export function eulerDegreesToQuaternion(euler) {
  const [x, y, z] = normalizeEuler(euler).map((value) => degreesToRadians(value) * 0.5);
  const sx = Math.sin(x);
  const cx = Math.cos(x);
  const sy = Math.sin(y);
  const cy = Math.cos(y);
  const sz = Math.sin(z);
  const cz = Math.cos(z);

  return normalizeQuaternion([
    (sx * cy * cz) + (cx * sy * sz),
    (cx * sy * cz) - (sx * cy * sz),
    (cx * cy * sz) + (sx * sy * cz),
    (cx * cy * cz) - (sx * sy * sz)
  ]);
}

export function quaternionToEulerDegrees(quaternion) {
  const [x, y, z, w] = normalizeQuaternion(quaternion);
  const m11 = 1 - (2 * ((y * y) + (z * z)));
  const m12 = 2 * ((x * y) - (z * w));
  const m13 = 2 * ((x * z) + (y * w));
  const m22 = 1 - (2 * ((x * x) + (z * z)));
  const m23 = 2 * ((y * z) - (x * w));
  const m32 = 2 * ((y * z) + (x * w));
  const m33 = 1 - (2 * ((x * x) + (y * y)));
  const pitch = Math.asin(clamp(m13, -1, 1));

  if (Math.abs(m13) < 0.9999999) {
    return [
      radiansToDegrees(Math.atan2(-m23, m33)),
      radiansToDegrees(pitch),
      radiansToDegrees(Math.atan2(-m12, m11))
    ];
  }

  return [
    radiansToDegrees(Math.atan2(m32, m22)),
    radiansToDegrees(pitch),
    0
  ];
}

export function getQuaternionYawDegrees(quaternion) {
  const [x, y, z, w] = normalizeQuaternion(quaternion);
  return radiansToDegrees(Math.atan2(
    2 * ((w * y) + (x * z)),
    1 - (2 * ((y * y) + (z * z)))
  ));
}

export function multiplyQuaternions(a, b) {
  const [ax, ay, az, aw] = normalizeQuaternion(a);
  const [bx, by, bz, bw] = normalizeQuaternion(b);

  return normalizeQuaternion([
    (ax * bw) + (aw * bx) + (ay * bz) - (az * by),
    (ay * bw) + (aw * by) + (az * bx) - (ax * bz),
    (az * bw) + (aw * bz) + (ax * by) - (ay * bx),
    (aw * bw) - (ax * bx) - (ay * by) - (az * bz)
  ]);
}

export function invertQuaternion(quaternion) {
  const [x, y, z, w] = normalizeQuaternion(quaternion);
  return [-x, -y, -z, w];
}

export function rotateQuaternionByEuler(quaternion, deltaEuler) {
  return multiplyQuaternions(
    normalizeQuaternion(quaternion),
    eulerDegreesToQuaternion(deltaEuler)
  );
}

export function rotateEuler(euler, deltaEuler) {
  return addVector3(normalizeEuler(euler), normalizeEuler(deltaEuler));
}

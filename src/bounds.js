function normalizeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function normalizeVector3(value, fallback = [0, 0, 0]) {
  const source = Array.isArray(value) ? value : fallback;

  return [0, 1, 2].map((index) => normalizeNumber(source[index], fallback[index]));
}

export function addVector3(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function subtractVector3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function multiplyVector3(a, b) {
  return [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
}

export function scaleVector3(vector, scale) {
  return [vector[0] * scale, vector[1] * scale, vector[2] * scale];
}

export function getVectorLength(vector) {
  return Math.hypot(vector[0], vector[1], vector[2]);
}

export function getDistance(a, b) {
  return getVectorLength(subtractVector3(a, b));
}

export function getPolylineLength(points) {
  if (!Array.isArray(points) || points.length < 2) {
    return 0;
  }

  return points.slice(1).reduce((length, point, index) => (
    length + getDistance(normalizeVector3(points[index]), normalizeVector3(point))
  ), 0);
}

export function normalizeBounds(bounds) {
  if (!bounds || typeof bounds !== 'object') {
    throw new Error('Bounds must be an object.');
  }

  if (bounds.min && bounds.max) {
    const min = normalizeVector3(bounds.min);
    const max = normalizeVector3(bounds.max);

    return {
      center: scaleVector3(addVector3(min, max), 0.5),
      max,
      min,
      size: subtractVector3(max, min)
    };
  }

  if (bounds.center && bounds.size) {
    const center = normalizeVector3(bounds.center);
    const size = normalizeVector3(bounds.size).map((value) => Math.max(0, value));
    const halfSize = scaleVector3(size, 0.5);

    return {
      center,
      max: addVector3(center, halfSize),
      min: subtractVector3(center, halfSize),
      size
    };
  }

  throw new Error('Bounds require min/max or center/size vectors.');
}

export function getTransformedBounds(bounds, transform = {}) {
  const normalized = normalizeBounds(bounds);
  const position = normalizeVector3(transform.position);
  const scale = normalizeVector3(transform.scale, [1, 1, 1]).map(Math.abs);
  const scaledSize = multiplyVector3(normalized.size, scale);
  const center = addVector3(multiplyVector3(normalized.center, scale), position);
  const halfSize = scaleVector3(scaledSize, 0.5);

  return {
    center,
    max: addVector3(center, halfSize),
    min: subtractVector3(center, halfSize),
    size: scaledSize
  };
}

export function getBoundsRadius(bounds) {
  return getVectorLength(normalizeBounds(bounds).size) * 0.5;
}

export function getFrameCamera(bounds, {
  direction = [0, 0.2, 1],
  fov = 58,
  maxDistance = 10000,
  minDistance = 0.15,
  padding = 1.25
} = {}) {
  const normalized = normalizeBounds(bounds);
  const radius = Math.max(getBoundsRadius(normalized), 0.001);
  const safeFov = Math.min(179, Math.max(1, normalizeNumber(fov, 58)));
  const safePadding = Math.max(1, normalizeNumber(padding, 1.25));
  const distance = Math.min(
    maxDistance,
    Math.max(minDistance, (radius * safePadding) / Math.sin((safeFov * Math.PI) / 360))
  );
  const lookDirection = normalizeVector3(direction, [0, 0.2, 1]);
  const directionLength = getVectorLength(lookDirection) || 1;
  const unitDirection = scaleVector3(lookDirection, 1 / directionLength);

  return {
    distance,
    fov: safeFov,
    position: addVector3(normalized.center, scaleVector3(unitDirection, distance)),
    target: [...normalized.center]
  };
}

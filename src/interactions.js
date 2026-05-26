import {
  normalizeVector3,
  scaleVector3,
  addVector3,
  subtractVector3
} from './bounds.js';

function normalizeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function dotVector3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function crossVector3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function getVectorLength(vector) {
  return Math.hypot(vector[0], vector[1], vector[2]);
}

function normalizeDirection(value, fallback) {
  const vector = normalizeVector3(value, fallback);
  const length = getVectorLength(vector);

  return length > 0 ? scaleVector3(vector, 1 / length) : normalizeVector3(fallback);
}

function getCameraPosition(camera) {
  if (camera?.position) {
    return normalizeVector3(camera.position);
  }

  const target = normalizeVector3(camera?.target);
  return addVector3(target, [0, 0, normalizeNumber(camera?.distance, 1)]);
}

function getCameraTarget(camera, position) {
  if (camera?.target) {
    return normalizeVector3(camera.target);
  }

  return addVector3(position, [0, 0, -1]);
}

function getBasis(camera, up = [0, 1, 0]) {
  const origin = getCameraPosition(camera);
  const target = getCameraTarget(camera, origin);
  const forward = normalizeDirection(subtractVector3(target, origin), [0, 0, -1]);
  let right = normalizeDirection(crossVector3(forward, normalizeVector3(up, [0, 1, 0])), [1, 0, 0]);

  if (getVectorLength(right) === 0) {
    right = normalizeDirection(crossVector3(forward, [0, 0, 1]), [1, 0, 0]);
  }

  const trueUp = normalizeDirection(crossVector3(right, forward), [0, 1, 0]);

  return {
    forward,
    origin,
    right,
    trueUp
  };
}

function getProjection(camera, viewport, up) {
  const normalizedViewport = normalizeViewport(viewport);
  return {
    aspect: normalizedViewport.width / normalizedViewport.height,
    basis: getBasis(camera, up),
    fov: Math.min(179, Math.max(1, normalizeNumber(camera?.fov, 58))),
    viewport: normalizedViewport
  };
}

function getCanvasRect(viewport) {
  if (typeof viewport?.getBoundingClientRect === 'function') {
    const rect = viewport.getBoundingClientRect();
    const width = normalizeNumber(rect.width, viewport.clientWidth);
    const height = normalizeNumber(rect.height, viewport.clientHeight);

    return {
      height,
      left: normalizeNumber(rect.left),
      top: normalizeNumber(rect.top),
      width
    };
  }

  return {
    height: normalizeNumber(viewport?.height ?? viewport?.clientHeight),
    left: normalizeNumber(viewport?.left),
    top: normalizeNumber(viewport?.top),
    width: normalizeNumber(viewport?.width ?? viewport?.clientWidth)
  };
}

export function normalizeViewport(viewport) {
  const rect = getCanvasRect(viewport);

  if (rect.width <= 0 || rect.height <= 0) {
    throw new Error('Viewer interaction requires a viewport with width and height.');
  }

  return rect;
}

function getPointerCoordinates(pointer, viewport) {
  if (Array.isArray(pointer)) {
    return {
      x: normalizeNumber(pointer[0]),
      y: normalizeNumber(pointer[1])
    };
  }

  if (pointer?.clientX !== undefined || pointer?.clientY !== undefined) {
    return {
      x: normalizeNumber(pointer.clientX) - viewport.left,
      y: normalizeNumber(pointer.clientY) - viewport.top
    };
  }

  if (pointer?.offsetX !== undefined || pointer?.offsetY !== undefined) {
    return {
      x: normalizeNumber(pointer.offsetX),
      y: normalizeNumber(pointer.offsetY)
    };
  }

  return {
    x: normalizeNumber(pointer?.x),
    y: normalizeNumber(pointer?.y)
  };
}

export function getPointerPosition(pointer, viewport) {
  const normalizedViewport = normalizeViewport(viewport);
  const { x, y } = getPointerCoordinates(pointer, normalizedViewport);

  return {
    ndc: [
      (x / normalizedViewport.width) * 2 - 1,
      1 - (y / normalizedViewport.height) * 2
    ],
    viewport: normalizedViewport,
    x,
    y
  };
}

export function getPointerRay(camera, pointer, viewport, { up = [0, 1, 0] } = {}) {
  const pointerPosition = getPointerPosition(pointer, viewport);
  const projection = getProjection(camera, pointerPosition.viewport, up);
  const tanHalfFov = Math.tan((projection.fov * Math.PI) / 360);
  const direction = normalizeDirection(addVector3(
    addVector3(
      projection.basis.forward,
      scaleVector3(projection.basis.right, pointerPosition.ndc[0] * tanHalfFov * projection.aspect)
    ),
    scaleVector3(projection.basis.trueUp, pointerPosition.ndc[1] * tanHalfFov)
  ), projection.basis.forward);

  return {
    direction,
    ndc: pointerPosition.ndc,
    origin: projection.basis.origin,
    viewport: pointerPosition.viewport,
    x: pointerPosition.x,
    y: pointerPosition.y
  };
}

export function projectWorldToScreen(camera, point, viewport, { up = [0, 1, 0] } = {}) {
  const projection = getProjection(camera, viewport, up);
  const worldPoint = normalizeVector3(point);
  const cameraSpace = subtractVector3(worldPoint, projection.basis.origin);
  const depth = dotVector3(cameraSpace, projection.basis.forward);

  if (depth <= 0) {
    return {
      depth,
      inViewport: false,
      ndc: null,
      visible: false,
      viewport: projection.viewport,
      x: null,
      y: null
    };
  }

  const tanHalfFov = Math.tan((projection.fov * Math.PI) / 360);
  const ndcX = dotVector3(cameraSpace, projection.basis.right) / (depth * tanHalfFov * projection.aspect);
  const ndcY = dotVector3(cameraSpace, projection.basis.trueUp) / (depth * tanHalfFov);
  const x = ((ndcX + 1) * 0.5) * projection.viewport.width;
  const y = ((1 - ndcY) * 0.5) * projection.viewport.height;
  const inViewport = ndcX >= -1 && ndcX <= 1 && ndcY >= -1 && ndcY <= 1;

  return {
    depth,
    inViewport,
    ndc: [ndcX, ndcY],
    visible: true,
    viewport: projection.viewport,
    x,
    y
  };
}

export function intersectRayPlane(ray, {
  epsilon = 1e-6,
  minT = 0,
  normal = [0, 1, 0],
  point = [0, 0, 0]
} = {}) {
  const origin = normalizeVector3(ray?.origin);
  const direction = normalizeDirection(ray?.direction, [0, 0, -1]);
  const planePoint = normalizeVector3(point);
  const planeNormal = normalizeDirection(normal, [0, 1, 0]);
  const denominator = dotVector3(direction, planeNormal);

  if (Math.abs(denominator) <= epsilon) {
    return null;
  }

  const t = dotVector3(subtractVector3(planePoint, origin), planeNormal) / denominator;

  if (t < minT) {
    return null;
  }

  return {
    normal: planeNormal,
    point: addVector3(origin, scaleVector3(direction, t)),
    ray: {
      direction,
      origin
    },
    t
  };
}

export function projectPointerToPlane(camera, pointer, viewport, planeOptions) {
  const ray = getPointerRay(camera, pointer, viewport, planeOptions);
  return intersectRayPlane(ray, planeOptions);
}

function getBoundsCenter(bounds) {
  if (!bounds) {
    return null;
  }

  if (bounds.center) {
    return normalizeVector3(bounds.center);
  }

  if (bounds.min && bounds.max) {
    return scaleVector3(addVector3(normalizeVector3(bounds.min), normalizeVector3(bounds.max)), 0.5);
  }

  return null;
}

function getMeasurementAnchorPoint(measurement) {
  if (measurement?.bounds) {
    return getBoundsCenter(measurement.bounds);
  }

  if (Array.isArray(measurement?.points) && measurement.points.length > 0) {
    const points = measurement.points.map((point) => normalizeVector3(point));
    const sum = points.reduce((total, point) => addVector3(total, point), [0, 0, 0]);
    return scaleVector3(sum, 1 / points.length);
  }

  return null;
}

export function projectMeasurementToScreen(camera, measurement, viewport, options) {
  const point = getMeasurementAnchorPoint(measurement);

  if (!point) {
    return null;
  }

  return {
    measurement,
    point,
    screen: projectWorldToScreen(camera, point, viewport, options)
  };
}

export function projectAnnotationToScreen(camera, annotation, viewport, {
  measurementStore,
  ...options
} = {}) {
  const anchor = annotation?.anchor ?? {};
  let point = null;
  let measurement = null;

  if (anchor.point) {
    point = normalizeVector3(anchor.point);
  } else if (anchor.bounds) {
    point = getBoundsCenter(anchor.bounds);
  } else if (anchor.measurementId) {
    measurement = measurementStore?.get?.(anchor.measurementId) ?? null;
    point = getMeasurementAnchorPoint(measurement);
  }

  if (!point) {
    return null;
  }

  return {
    annotation,
    measurement,
    point,
    screen: projectWorldToScreen(camera, point, viewport, options)
  };
}

function assertMethod(target, methodName, label) {
  if (typeof target?.[methodName] !== 'function') {
    throw new Error(`${label} requires ${methodName}().`);
  }
}

function assertStore(store, methodName, label) {
  if (typeof store?.[methodName] !== 'function') {
    throw new Error(`${label} requires a store with ${methodName}().`);
  }
}

function getBoundsFromPoints(points, padding = [0, 0, 0]) {
  const normalizedPoints = points.map((point) => normalizeVector3(point));
  const normalizedPadding = normalizeVector3(padding);
  const min = [0, 1, 2].map((index) => (
    Math.min(...normalizedPoints.map((point) => point[index])) - normalizedPadding[index]
  ));
  const max = [0, 1, 2].map((index) => (
    Math.max(...normalizedPoints.map((point) => point[index])) + normalizedPadding[index]
  ));

  return {
    max,
    min
  };
}

function getPickOptions(options = {}) {
  return {
    camera: options.camera,
    plane: options.plane,
    up: options.up,
    viewport: options.viewport
  };
}

export class ViewerInteractionController extends EventTarget {
  constructor(viewer, {
    annotationStore,
    measurementStore,
    plane = { normal: [0, 1, 0], point: [0, 0, 0] },
    selectionStore,
    viewport
  } = {}) {
    super();
    assertMethod(viewer, 'getCamera', 'ViewerInteractionController');

    this.annotationStore = annotationStore ?? null;
    this.measurementStore = measurementStore ?? null;
    this.plane = cloneValue(plane);
    this.selectionStore = selectionStore ?? null;
    this.viewer = viewer;
    this.viewport = viewport ?? viewer.canvas ?? null;
  }

  getViewport(viewport = this.viewport) {
    return normalizeViewport(viewport);
  }

  getCamera(camera) {
    return camera ?? this.viewer.getCamera();
  }

  getPointerRay(pointer, options = {}) {
    return getPointerRay(
      this.getCamera(options.camera),
      pointer,
      this.getViewport(options.viewport),
      { up: options.up }
    );
  }

  projectPointerToPlane(pointer, options = {}) {
    const plane = options.plane ?? this.plane;
    const ray = this.getPointerRay(pointer, options);
    return intersectRayPlane(ray, plane);
  }

  getPlanePoint(pointer, options = {}) {
    const hit = this.projectPointerToPlane(pointer, options);

    if (!hit) {
      throw new Error('ViewerInteractionController could not intersect pointer ray with plane.');
    }

    return hit.point;
  }

  projectWorldToScreen(point, options = {}) {
    return projectWorldToScreen(
      this.getCamera(options.camera),
      point,
      this.getViewport(options.viewport),
      { up: options.up }
    );
  }

  projectAnnotationToScreen(annotation, options = {}) {
    return projectAnnotationToScreen(
      this.getCamera(options.camera),
      annotation,
      this.getViewport(options.viewport),
      {
        measurementStore: options.measurementStore ?? this.measurementStore,
        up: options.up
      }
    );
  }

  projectMeasurementToScreen(measurement, options = {}) {
    return projectMeasurementToScreen(
      this.getCamera(options.camera),
      measurement,
      this.getViewport(options.viewport),
      { up: options.up }
    );
  }

  annotatePoint(pointer, { annotation = {}, ...options } = {}) {
    assertStore(this.annotationStore, 'addPoint', 'ViewerInteractionController.annotatePoint');

    const point = this.getPlanePoint(pointer, getPickOptions(options));
    const result = this.annotationStore.addPoint(point, annotation);
    this.emitChange('annotate-point', {
      annotation: result,
      point
    });
    return result;
  }

  measureDistance(startPointer, endPointer, { measurement = {}, ...options } = {}) {
    assertStore(this.measurementStore, 'measureDistance', 'ViewerInteractionController.measureDistance');

    const pickOptions = getPickOptions(options);
    const points = [
      this.getPlanePoint(startPointer, pickOptions),
      this.getPlanePoint(endPointer, pickOptions)
    ];
    const result = this.measurementStore.measureDistance(points, measurement);
    this.emitChange('measure-distance', {
      measurement: result,
      points
    });
    return result;
  }

  measurePolyline(pointers, { measurement = {}, ...options } = {}) {
    assertStore(this.measurementStore, 'measurePolyline', 'ViewerInteractionController.measurePolyline');

    if (!Array.isArray(pointers) || pointers.length < 2) {
      throw new Error('ViewerInteractionController.measurePolyline requires at least two pointers.');
    }

    const pickOptions = getPickOptions(options);
    const points = pointers.map((pointer) => this.getPlanePoint(pointer, pickOptions));
    const result = this.measurementStore.measurePolyline(points, measurement);
    this.emitChange('measure-polyline', {
      measurement: result,
      points
    });
    return result;
  }

  selectBounds(startPointer, endPointer, {
    padding = [0, 0, 0],
    selection = {},
    ...options
  } = {}) {
    assertStore(this.selectionStore, 'set', 'ViewerInteractionController.selectBounds');

    const pickOptions = getPickOptions(options);
    const points = [
      this.getPlanePoint(startPointer, pickOptions),
      this.getPlanePoint(endPointer, pickOptions)
    ];
    const bounds = getBoundsFromPoints(points, padding);
    const result = this.selectionStore.set({
      ...selection,
      bounds
    });
    this.emitChange('select-bounds', {
      bounds: result.bounds,
      points,
      selection: result
    });
    return result;
  }

  emitChange(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      ...detail
    }));
  }
}

export function createViewerInteractionController(viewer, options) {
  return new ViewerInteractionController(viewer, options);
}

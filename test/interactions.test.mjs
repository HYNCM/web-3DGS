import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerAnnotationStore } from '../src/annotations.js';
import {
  createViewerInteractionController,
  getPointerPosition,
  getPointerRay,
  intersectRayPlane,
  normalizeViewport,
  projectPointerToPlane
} from '../src/interactions.js';
import { createViewerMeasurementStore } from '../src/measurements.js';
import { createViewerSelectionStore } from '../src/selections.js';

function roundVector(vector) {
  return vector.map((value) => Number(value.toFixed(6)));
}

function createViewer() {
  return {
    canvas: {
      getBoundingClientRect() {
        return {
          height: 100,
          left: 10,
          top: 20,
          width: 200
        };
      }
    },
    getCamera() {
      return {
        fov: 90,
        position: [0, 10, 10],
        target: [0, 0, 0]
      };
    }
  };
}

test('interaction helpers normalize viewport coordinates and pointer rays', () => {
  const viewport = {
    getBoundingClientRect() {
      return {
        height: 100,
        left: 10,
        top: 20,
        width: 200
      };
    }
  };

  assert.deepEqual(normalizeViewport(viewport), {
    height: 100,
    left: 10,
    top: 20,
    width: 200
  });
  assert.deepEqual(getPointerPosition({ clientX: 110, clientY: 70 }, viewport), {
    ndc: [0, 0],
    viewport: {
      height: 100,
      left: 10,
      top: 20,
      width: 200
    },
    x: 100,
    y: 50
  });

  const ray = getPointerRay({
    fov: 90,
    position: [0, 10, 10],
    target: [0, 0, 0]
  }, [100, 50], {
    height: 100,
    width: 200
  });

  assert.deepEqual(roundVector(ray.origin), [0, 10, 10]);
  assert.deepEqual(roundVector(ray.direction), [0, -0.707107, -0.707107]);
});

test('interaction helpers project pointer rays to planes', () => {
  const camera = {
    fov: 90,
    position: [0, 10, 10],
    target: [0, 0, 0]
  };
  const viewport = {
    height: 100,
    width: 200
  };

  const hit = projectPointerToPlane(camera, [100, 50], viewport, {
    normal: [0, 1, 0],
    point: [0, 0, 0]
  });

  assert.deepEqual(roundVector(hit.point), [0, 0, 0]);
  assert.equal(Number(hit.t.toFixed(6)), 14.142136);
  assert.equal(intersectRayPlane({
    direction: [1, 0, 0],
    origin: [0, 1, 0]
  }, {
    normal: [0, 1, 0],
    point: [0, 0, 0]
  }), null);
});

test('viewer interaction controller bridges pointer picks into annotation and measurement stores', () => {
  const annotations = createViewerAnnotationStore();
  const measurements = createViewerMeasurementStore();
  const controller = createViewerInteractionController(createViewer(), {
    annotationStore: annotations,
    measurementStore: measurements
  });
  const changes = [];
  controller.addEventListener('change', (event) => changes.push(event.detail.action));

  const annotation = controller.annotatePoint({ clientX: 110, clientY: 70 }, {
    annotation: {
      id: 'center-note',
      title: 'Center note'
    }
  });
  const measurement = controller.measureDistance(
    { clientX: 110, clientY: 70 },
    { clientX: 210, clientY: 70 },
    {
      measurement: {
        id: 'width',
        unit: 'm'
      }
    }
  );

  assert.deepEqual(roundVector(annotation.anchor.point), [0, 0, 0]);
  assert.equal(annotations.getState().activeId, 'center-note');
  assert.equal(measurement.type, 'distance');
  assert.equal(measurement.unit, 'm');
  assert.deepEqual(roundVector(measurement.points[0]), [0, 0, 0]);
  assert.deepEqual(roundVector(measurement.points[1]), [28.284271, 0, 0]);
  assert.equal(Number(measurement.value.toFixed(6)), 28.284271);
  assert.deepEqual(changes, ['annotate-point', 'measure-distance']);
});

test('viewer interaction controller creates polylines and bounds selections from picks', () => {
  const measurements = createViewerMeasurementStore();
  const selections = createViewerSelectionStore();
  const controller = createViewerInteractionController(createViewer(), {
    measurementStore: measurements,
    selectionStore: selections
  });

  const polyline = controller.measurePolyline([
    { clientX: 110, clientY: 70 },
    { clientX: 160, clientY: 70 },
    { clientX: 210, clientY: 70 }
  ], {
    measurement: {
      id: 'path'
    }
  });
  const selection = controller.selectBounds(
    { clientX: 110, clientY: 70 },
    { clientX: 210, clientY: 70 },
    {
      padding: [1, 0.5, 1],
      selection: {
        id: 'picked-region'
      }
    }
  );

  assert.equal(Number(polyline.value.toFixed(6)), 28.284271);
  assert.deepEqual(roundVector(selection.bounds.min), [-1, -0.5, -1]);
  assert.deepEqual(roundVector(selection.bounds.max), [29.284271, 0.5, 1]);
  assert.equal(selections.getState().activeId, 'picked-region');
});

test('viewer interaction controller reports missing dependencies clearly', () => {
  assert.throws(() => createViewerInteractionController({}, {}), /requires getCamera/);
  assert.throws(() => getPointerPosition([0, 0], { width: 0, height: 10 }), /viewport with width and height/);

  const controller = createViewerInteractionController(createViewer());
  assert.throws(() => controller.annotatePoint([100, 50]), /store with addPoint/);
  assert.throws(() => controller.measureDistance([100, 50], [110, 50]), /store with measureDistance/);
  assert.throws(() => controller.measurePolyline([[100, 50]]), /requires a store/);
  assert.throws(() => createViewerInteractionController(createViewer(), {
    measurementStore: createViewerMeasurementStore()
  }).measurePolyline([[100, 50]]), /at least two pointers/);
  assert.throws(() => controller.selectBounds([100, 50], [110, 50]), /store with set/);
});

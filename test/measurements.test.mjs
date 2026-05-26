import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerMeasurementStore } from '../src/measurements.js';

test('viewer measurement store measures point distances and polylines', () => {
  const store = createViewerMeasurementStore();
  const changes = [];
  store.addEventListener('change', (event) => changes.push(event.detail));

  const distance = store.measureDistance([
    [0, 0, 0],
    [3, 4, 0]
  ], {
    id: 'door-width',
    metadata: false,
    name: 'Door width',
    unit: 'm'
  });
  const polyline = store.measurePolyline([
    [0, 0, 0],
    [3, 4, 0],
    [3, 4, 12]
  ], {
    id: 'path'
  });

  distance.points[0][0] = 99;

  assert.equal(distance.value, 5);
  assert.equal(distance.unit, 'm');
  assert.equal(store.get('door-width').points[0][0], 0);
  assert.equal(store.get('door-width').metadata, false);
  assert.equal(polyline.value, 17);
  assert.deepEqual(changes.map((change) => change.action), ['set', 'set']);
});

test('viewer measurement store measures normalized bounds dimensions', () => {
  const store = createViewerMeasurementStore();
  const measurement = store.measureBounds({
    min: [-1, -2, -3],
    max: [3, 4, 9]
  }, {
    id: 'asset-bounds',
    unit: 'scene'
  });

  assert.equal(measurement.width, 4);
  assert.equal(measurement.height, 6);
  assert.equal(measurement.depth, 12);
  assert.equal(measurement.value, 14);
  assert.equal(measurement.diagonal, 14);
  assert.deepEqual(measurement.bounds.center, [1, 1, 3]);
});

test('viewer measurement store imports, exports, deletes, and clears measurements', () => {
  const store = createViewerMeasurementStore({
    measurements: [{
      id: 'a',
      points: [[0, 0, 0], [1, 0, 0]]
    }]
  });

  store.import({
    measurements: [{
      id: 'b',
      points: [[0, 0, 0], [0, 2, 0]],
      type: 'distance'
    }]
  }, { replace: true });

  assert.deepEqual(store.getState().measurements.map((measurement) => measurement.id), ['b']);
  assert.equal(store.export().version, 1);
  assert.equal(store.delete('b'), true);
  assert.equal(store.delete('missing'), false);
  store.clear();
  assert.equal(store.getState().length, 0);
});

test('viewer measurement store reports invalid inputs clearly', () => {
  const store = createViewerMeasurementStore();

  assert.throws(() => store.measureDistance([[0, 0, 0]]), /at least two points/);
  assert.throws(() => store.set({ type: 'bounds' }), /Bounds must be an object/);
  assert.throws(() => store.set({ type: 'angle', points: [[0, 0, 0], [1, 0, 0]] }), /Unsupported/);
  assert.throws(() => store.import({}), /requires an array/);
});

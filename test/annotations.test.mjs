import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerAnnotationStore } from '../src/annotations.js';

test('viewer annotation store normalizes point, bounds, and measurement anchors', () => {
  const store = createViewerAnnotationStore();
  const changes = [];
  store.addEventListener('change', (event) => changes.push(event.detail));

  const point = store.addPoint([1, 2, 3], {
    body: 'Check the entrance alignment',
    id: 'entrance',
    metadata: {
      severity: 0
    },
    tags: [' review ', '', 'facade'],
    title: 'Entrance'
  });
  point.anchor.point[0] = 99;
  point.metadata.severity = 3;

  const bounds = store.addBounds({
    center: [0, 0, 0],
    size: [2, 4, 6]
  }, {
    id: 'facade-volume',
    status: 'resolved',
    tags: ['facade']
  });

  const measurement = store.addMeasurement('door-width', {
    id: 'door-note',
    title: 'Door note'
  });

  assert.equal(store.getState().activeId, 'door-note');
  assert.deepEqual(store.get('entrance').anchor.point, [1, 2, 3]);
  assert.equal(store.get('entrance').metadata.severity, 0);
  assert.deepEqual(store.get('entrance').tags, ['review', 'facade']);
  assert.deepEqual(bounds.anchor.bounds.size, [2, 4, 6]);
  assert.equal(measurement.anchor.measurementId, 'door-width');
  assert.deepEqual(changes.map((change) => change.action), ['set', 'set', 'set']);
});

test('viewer annotation store updates status and filters by tag or status', () => {
  const store = createViewerAnnotationStore();
  const changes = [];
  store.addEventListener('change', (event) => changes.push(event.detail.action));

  store.addPoint([0, 0, 0], {
    id: 'a',
    status: 'open',
    tags: ['qa']
  });
  store.addPoint([1, 1, 1], {
    id: 'b',
    status: 'resolved',
    tags: ['qa', 'handoff']
  });

  const updated = store.update('a', {
    body: 'Ready for review',
    measurementId: 'qa-distance',
    status: 'resolved'
  });

  assert.equal(updated.status, 'resolved');
  assert.equal(updated.body, 'Ready for review');
  assert.deepEqual(updated.anchor, {
    measurementId: 'qa-distance',
    type: 'measurement'
  });
  assert.deepEqual(store.list({ status: 'resolved' }).map((annotation) => annotation.id), ['a', 'b']);
  assert.deepEqual(store.list({ tag: 'handoff' }).map((annotation) => annotation.id), ['b']);
  assert.deepEqual(changes, ['set', 'set', 'update']);
});

test('viewer annotation store imports, exports, deletes, and clears annotations', () => {
  const store = createViewerAnnotationStore();

  store.import({
    activeId: 'note-b',
    annotations: [
      {
        id: 'note-a',
        point: [0, 0, 0],
        title: 'A'
      },
      {
        bounds: {
          min: [0, 0, 0],
          max: [1, 1, 1]
        },
        id: 'note-b',
        title: 'B'
      }
    ]
  }, { replace: true });

  assert.equal(store.export().version, 1);
  assert.equal(store.getState().activeId, 'note-b');
  assert.deepEqual(store.getActive().anchor.bounds.center, [0.5, 0.5, 0.5]);

  const nextStore = createViewerAnnotationStore();
  nextStore.import(store.export(), { replace: true });
  assert.equal(nextStore.getActive().id, 'note-b');
  assert.equal(nextStore.setStatus('note-b', 'closed').status, 'closed');

  assert.equal(nextStore.delete('note-b'), true);
  assert.equal(nextStore.getState().activeId, null);
  assert.equal(nextStore.delete('missing'), false);
  nextStore.clear();
  assert.equal(nextStore.getState().length, 0);
});

test('viewer annotation store reports invalid inputs clearly', () => {
  const store = createViewerAnnotationStore();

  assert.throws(() => store.set({ id: 'bad' }), /requires an anchor/);
  assert.throws(() => store.set({ id: 'bad-tags', point: [0, 0, 0], tags: 'qa' }), /tags must be an array/);
  assert.throws(() => store.addMeasurement(''), /requires measurementId/);
  assert.throws(() => store.import({}), /requires an array/);
  assert.throws(() => store.update('missing', { status: 'closed' }), /not found/);
  assert.throws(() => store.setActive('missing'), /not found/);
});

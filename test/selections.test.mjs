import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerSelectionStore } from '../src/selections.js';

test('viewer selection store normalizes named bounds and active selection state', () => {
  const store = createViewerSelectionStore();
  const changes = [];
  store.addEventListener('change', (event) => changes.push(event.detail));

  const selection = store.set({
    bounds: {
      center: [1, 2, 3],
      size: [2, 4, 6]
    },
    id: 'focus',
    metadata: {
      color: '#ffcc00'
    },
    name: 'Focus'
  });

  selection.bounds.center[0] = 99;
  selection.metadata.color = '#000000';

  assert.equal(store.has('focus'), true);
  assert.equal(store.getState().activeId, 'focus');
  assert.deepEqual(store.get('focus').bounds, {
    center: [1, 2, 3],
    max: [2, 4, 6],
    min: [0, 0, 0],
    size: [2, 4, 6]
  });
  assert.deepEqual(store.getActive().metadata, { color: '#ffcc00' });
  assert.deepEqual(changes.map((change) => change.action), ['set']);
});

test('viewer selection store preserves falsy metadata values', () => {
  const store = createViewerSelectionStore();

  store.set({
    bounds: {
      center: [0, 0, 0],
      size: [1, 1, 1]
    },
    id: 'flag',
    metadata: false
  });

  assert.equal(store.get('flag').metadata, false);
  assert.equal(store.export().selections[0].metadata, false);
});

test('viewer selection store imports, exports, deletes, and clears selections', () => {
  const store = createViewerSelectionStore();

  store.import([
    {
      bounds: {
        min: [0, 0, 0],
        max: [1, 1, 1]
      },
      id: 'a',
      name: 'A'
    },
    {
      bounds: {
        center: [2, 2, 2],
        size: [2, 2, 2]
      },
      id: 'b',
      name: 'B'
    }
  ], { replace: true });

  assert.deepEqual(store.getState().selections.map((selection) => selection.id), ['a', 'b']);
  assert.equal(store.export().version, 1);
  assert.equal(store.getState().activeId, null);
  assert.deepEqual(store.setActive('b').id, 'b');

  const exported = store.export();
  const nextStore = createViewerSelectionStore();
  nextStore.import(exported, { replace: true });
  assert.equal(nextStore.getState().activeId, 'b');
  assert.deepEqual(nextStore.getActiveBounds().center, [2, 2, 2]);

  assert.equal(nextStore.delete('b'), true);
  assert.equal(nextStore.getState().activeId, null);
  assert.equal(nextStore.delete('missing'), false);
  nextStore.clear();
  assert.equal(nextStore.getState().length, 0);
});

test('viewer selection store frames active bounds through editor adapters', () => {
  const store = createViewerSelectionStore({
    selections: [{
      bounds: {
        center: [0, 0, 0],
        size: [2, 2, 2]
      },
      id: 'target'
    }]
  });
  store.setActive('target');
  const framed = [];

  const result = store.frameActive({
    frameSelection(bounds, options) {
      framed.push({ bounds, options });
      return 'framed';
    }
  }, {
    camera: {
      padding: 1.5
    }
  });

  assert.equal(result, 'framed');
  assert.deepEqual(framed[0].bounds.size, [2, 2, 2]);
  assert.equal(framed[0].options.camera.padding, 1.5);
});

test('viewer selection store reports invalid inputs clearly', () => {
  const store = createViewerSelectionStore();

  assert.throws(() => store.set({ id: 'bad' }), /requires bounds/);
  assert.throws(() => store.import({}), /requires an array/);
  assert.throws(() => store.setActive('missing'), /not found/);
  assert.throws(() => store.frameActive({}), /requires an editor/);
  assert.throws(() => store.frameActive({ frameSelection() {} }), /requires an active selection/);
});

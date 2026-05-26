import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerStateHistory } from '../src/state-history.js';

test('viewer state history captures bounded snapshots and deduplicates current state', () => {
  const history = createViewerStateHistory({ limit: 2 });
  const changes = [];
  history.addEventListener('change', (event) => changes.push(event.detail));

  history.capture({ id: 1, nested: { value: 'a' } });
  history.capture({ id: 1, nested: { value: 'a' } });
  history.capture({ id: 2 });
  history.capture({ id: 3 });

  assert.deepEqual(history.getState(), {
    canRedo: false,
    canUndo: true,
    index: 1,
    length: 2,
    limit: 2
  });
  assert.deepEqual(history.getCurrent(), { id: 3 });
  assert.equal(changes.length, 3);
});

test('viewer state history undo and redo apply cloned states to viewer adapters', async () => {
  const history = createViewerStateHistory();
  const applied = [];
  const viewer = {
    async applyState(state, options) {
      applied.push({ options, state });
      state.marker = 'mutated after apply';
      return state.id;
    }
  };

  history.capture({ id: 'first' });
  history.capture({ id: 'second' });
  history.capture({ id: 'third' });

  assert.deepEqual(history.getEntry(1), { id: 'second' });
  assert.deepEqual(history.getUndoState(), { id: 'second' });
  assert.equal(history.getRedoState(), null);

  assert.equal(await history.undo(viewer, { load: true }), 'second');
  assert.deepEqual(history.getRedoState(), { id: 'third' });
  assert.equal(await history.undo(viewer), 'first');
  assert.equal(await history.undo(viewer), null);
  assert.equal(await history.redo(viewer), 'second');

  assert.deepEqual(applied.map((entry) => entry.state.id), ['second', 'first', 'second']);
  assert.deepEqual(history.getCurrent(), { id: 'second' });
  assert.deepEqual(applied[0].options, { load: true });
});

test('viewer state history truncates redo branch after a new capture', async () => {
  const history = createViewerStateHistory();
  const applied = [];
  const viewer = {
    async applyState(state) {
      applied.push(state);
      return state.id;
    }
  };

  history.capture({ id: 1 });
  history.capture({ id: 2 });
  history.capture({ id: 3 });
  await history.undo(viewer);
  history.capture({ id: 4 });

  assert.equal(history.canRedo(), false);
  assert.deepEqual(history.getState(), {
    canRedo: false,
    canUndo: true,
    index: 2,
    length: 3,
    limit: 50
  });
  assert.deepEqual(history.getCurrent(), { id: 4 });
});

test('viewer state history keeps the current pointer when applyState fails', async () => {
  const history = createViewerStateHistory();
  const viewer = {
    async applyState() {
      throw new Error('apply failed');
    }
  };

  history.capture({ id: 'first' });
  history.capture({ id: 'second' });

  await assert.rejects(() => history.undo(viewer), /apply failed/);
  assert.deepEqual(history.getState(), {
    canRedo: false,
    canUndo: true,
    index: 1,
    length: 2,
    limit: 50
  });
  assert.deepEqual(history.getCurrent(), { id: 'second' });
});

test('viewer state history can capture from viewer objects and clear history', () => {
  const history = createViewerStateHistory();
  const viewer = {
    getState() {
      return { renderer: 'playcanvas', version: 1 };
    }
  };

  assert.deepEqual(history.captureFrom(viewer), { renderer: 'playcanvas', version: 1 });
  history.clear();
  assert.deepEqual(history.getState(), {
    canRedo: false,
    canUndo: false,
    index: -1,
    length: 0,
    limit: 50
  });

  assert.throws(() => history.captureFrom({}), /requires a viewer with getState/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerPresetStore } from '../src/presets.js';

function createViewer(initialState = {}) {
  let state = {
    camera: {
      position: [0, 1, 4],
      target: [0, 0, 0]
    },
    renderer: 'test',
    source: null,
    transform: {
      position: [0, 0, 0],
      scale: [1, 1, 1]
    },
    version: 1,
    ...structuredClone(initialState)
  };

  return {
    applied: [],
    getState() {
      return structuredClone(state);
    },
    async applyState(nextState, options) {
      this.applied.push({ options, state: structuredClone(nextState) });
      state = {
        ...state,
        ...structuredClone(nextState)
      };
      return state.version;
    }
  };
}

test('viewer preset store saves named cloned viewer states', () => {
  const viewer = createViewer({
    source: {
      url: 'assets/a.sog'
    }
  });
  const store = createViewerPresetStore();
  const changes = [];
  store.addEventListener('change', (event) => changes.push(event.detail));

  const preset = store.saveFrom(viewer, {
    id: 'hero',
    name: 'Hero view'
  });

  preset.state.version = 99;

  assert.equal(store.has('hero'), true);
  assert.deepEqual(store.get('hero').state.version, 1);
  assert.deepEqual(store.list(), [{
    createdAt: store.get('hero').createdAt,
    id: 'hero',
    name: 'Hero view',
    source: {
      url: 'assets/a.sog'
    },
    updatedAt: store.get('hero').updatedAt
  }]);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].action, 'set');
});

test('viewer preset store imports, exports, replaces, and deletes presets', () => {
  const store = createViewerPresetStore();
  store.import([
    {
      id: 'a',
      name: 'A',
      state: { version: 1 }
    },
    {
      id: 'b',
      name: 'B',
      state: { version: 2 }
    }
  ]);

  assert.deepEqual(store.getState().presets.map((preset) => preset.id), ['a', 'b']);
  assert.equal(store.export().version, 1);
  assert.equal(store.delete('a'), true);
  assert.equal(store.delete('missing'), false);
  assert.deepEqual(store.getState().presets.map((preset) => preset.id), ['b']);

  store.import({
    presets: [{
      id: 'c',
      name: 'C',
      state: { version: 3 }
    }]
  }, { replace: true });
  assert.deepEqual(store.getState().presets.map((preset) => preset.id), ['c']);

  store.clear();
  assert.equal(store.getState().length, 0);
});

test('viewer preset store applies presets and infers load for URL changes', async () => {
  const viewer = createViewer({
    source: {
      url: 'assets/a.sog'
    }
  });
  const store = createViewerPresetStore();

  store.set({
    id: 'same',
    state: {
      source: {
        url: 'assets/a.sog'
      },
      version: 2
    }
  });
  store.set({
    id: 'next',
    state: {
      source: {
        url: 'assets/b.sog'
      },
      version: 3
    }
  });

  await store.applyTo(viewer, 'same');
  await store.applyTo(viewer, 'next');
  await store.applyTo(viewer, 'same', { load: false });

  assert.deepEqual(viewer.applied.map((entry) => entry.options.load), [
    false,
    true,
    false
  ]);
  assert.equal(viewer.getState().version, 2);
});

test('viewer preset store reports invalid inputs clearly', async () => {
  const store = createViewerPresetStore();

  assert.throws(() => store.set({ id: 'bad' }), /requires a state object/);
  assert.throws(() => store.import({}), /requires an array/);
  assert.throws(() => store.saveFrom({}), /requires a viewer with getState/);
  await assert.rejects(() => store.applyTo(createViewer(), 'missing'), /not found/);
  await assert.rejects(() => store.applyTo({}, 'missing'), /requires a viewer/);
});

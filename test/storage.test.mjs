import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerPresetStore } from '../src/presets.js';
import {
  ViewerJsonStorage,
  createMemoryStorage,
  createViewerJsonStorage
} from '../src/storage.js';

test('viewer json storage saves, loads, and removes namespaced JSON values', () => {
  const memory = createMemoryStorage({
    'test:initial': 1
  });
  const storage = createViewerJsonStorage({
    prefix: 'test:',
    storage: memory
  });

  assert.equal(storage.getKey('presets'), 'test:presets');
  assert.equal(memory.getItem('test:initial'), '1');
  assert.deepEqual(storage.load('missing', { ok: false }), { ok: false });

  storage.save('presets', { ok: true });
  assert.equal(memory.getItem('test:presets'), '{"ok":true}');
  assert.deepEqual(storage.load('presets'), { ok: true });

  storage.remove('presets');
  assert.equal(storage.load('presets'), null);
});

test('viewer json storage supports plain object adapters', () => {
  const backing = {};
  const storage = new ViewerJsonStorage({
    prefix: '',
    storage: backing
  });

  storage.save('state', { version: 1 });
  assert.equal(backing.state, '{"version":1}');
  assert.deepEqual(storage.load('state'), { version: 1 });
  storage.remove('state');
  assert.equal(backing.state, undefined);
});

test('viewer json storage binds preset stores and persists changes', () => {
  const memory = createMemoryStorage();
  const storage = createViewerJsonStorage({
    prefix: 'web3dgs:',
    storage: memory
  });
  const store = createViewerPresetStore();
  const dispose = storage.bindPresetStore(store);

  store.set({
    id: 'hero',
    name: 'Hero',
    state: { version: 1 }
  });

  const saved = JSON.parse(memory.getItem('web3dgs:presets'));
  assert.deepEqual(saved.presets.map((preset) => preset.id), ['hero']);

  const nextStore = createViewerPresetStore();
  storage.bindPresetStore(nextStore);
  assert.equal(nextStore.has('hero'), true);

  dispose();
  store.set({
    id: 'after-dispose',
    state: { version: 2 }
  });
  assert.equal(JSON.parse(memory.getItem('web3dgs:presets')).presets.length, 1);
});

test('viewer json storage requires an adapter outside browser storage', () => {
  const previous = globalThis.localStorage;

  try {
    delete globalThis.localStorage;
    assert.throws(() => createViewerJsonStorage(), /requires a storage adapter/);
  } finally {
    if (previous !== undefined) {
      globalThis.localStorage = previous;
    }
  }
});

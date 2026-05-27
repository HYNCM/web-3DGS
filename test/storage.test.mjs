import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerAnnotationStore } from '../src/annotations.js';
import { createViewerAssetCatalog } from '../src/catalog.js';
import { createViewerCameraPathStore } from '../src/camera-paths.js';
import { createViewerMeasurementStore } from '../src/measurements.js';
import { createViewerPresetStore } from '../src/presets.js';
import { createViewerSelectionStore } from '../src/selections.js';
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

test('viewer json storage binds selection stores and persists active bounds', () => {
  const memory = createMemoryStorage();
  const storage = createViewerJsonStorage({
    prefix: 'web3dgs:',
    storage: memory
  });
  const store = createViewerSelectionStore();
  const dispose = storage.bindSelectionStore(store);

  store.set({
    bounds: {
      center: [0, 0, 0],
      size: [2, 2, 2]
    },
    id: 'model'
  });

  const saved = JSON.parse(memory.getItem('web3dgs:selections'));
  assert.equal(saved.activeId, 'model');
  assert.deepEqual(saved.selections[0].bounds.size, [2, 2, 2]);

  const nextStore = createViewerSelectionStore();
  storage.bindStore(nextStore, 'selections');
  assert.equal(nextStore.getState().activeId, 'model');

  dispose();
  store.clear();
  assert.equal(JSON.parse(memory.getItem('web3dgs:selections')).activeId, 'model');
});

test('viewer json storage binds measurement stores and persists values', () => {
  const memory = createMemoryStorage();
  const storage = createViewerJsonStorage({
    prefix: 'web3dgs:',
    storage: memory
  });
  const store = createViewerMeasurementStore();
  const dispose = storage.bindMeasurementStore(store);

  store.measureDistance([[0, 0, 0], [3, 4, 0]], {
    id: 'distance'
  });

  const saved = JSON.parse(memory.getItem('web3dgs:measurements'));
  assert.equal(saved.measurements[0].value, 5);

  const nextStore = createViewerMeasurementStore();
  storage.bindStore(nextStore, 'measurements');
  assert.equal(nextStore.get('distance').value, 5);

  dispose();
  store.clear();
  assert.equal(JSON.parse(memory.getItem('web3dgs:measurements')).measurements.length, 1);
});

test('viewer json storage binds annotation stores and persists active notes', () => {
  const memory = createMemoryStorage();
  const storage = createViewerJsonStorage({
    prefix: 'web3dgs:',
    storage: memory
  });
  const store = createViewerAnnotationStore();
  const dispose = storage.bindAnnotationStore(store);

  store.addPoint([1, 2, 3], {
    id: 'note',
    title: 'Note'
  });

  const saved = JSON.parse(memory.getItem('web3dgs:annotations'));
  assert.equal(saved.activeId, 'note');
  assert.deepEqual(saved.annotations[0].anchor.point, [1, 2, 3]);

  const nextStore = createViewerAnnotationStore();
  storage.bindStore(nextStore, 'annotations');
  assert.equal(nextStore.getState().activeId, 'note');

  dispose();
  store.clear();
  assert.equal(JSON.parse(memory.getItem('web3dgs:annotations')).activeId, 'note');
});

test('viewer json storage binds asset catalogs and persists active assets', () => {
  const memory = createMemoryStorage();
  const storage = createViewerJsonStorage({
    prefix: 'web3dgs:',
    storage: memory
  });
  const catalog = createViewerAssetCatalog();
  const dispose = storage.bindAssetCatalog(catalog);

  catalog.set({
    id: 'city',
    url: '/assets/city.rad'
  });

  const saved = JSON.parse(memory.getItem('web3dgs:assets'));
  assert.equal(saved.activeId, 'city');
  assert.equal(saved.assets[0].profile.kind, 'spark-paged');

  const nextCatalog = createViewerAssetCatalog();
  storage.bindStore(nextCatalog, 'assets');
  assert.equal(nextCatalog.getActive().id, 'city');

  dispose();
  catalog.clear();
  assert.equal(JSON.parse(memory.getItem('web3dgs:assets')).activeId, 'city');
});

test('viewer json storage binds camera path stores and persists active paths', () => {
  const memory = createMemoryStorage();
  const storage = createViewerJsonStorage({
    prefix: 'web3dgs:',
    storage: memory
  });
  const store = createViewerCameraPathStore();
  const dispose = storage.bindCameraPathStore(store);

  store.set({
    id: 'tour',
    keyframes: [{
      camera: {
        fov: 60,
        position: [0, 2, 5],
        target: [0, 0, 0]
      },
      time: 0
    }]
  });

  const saved = JSON.parse(memory.getItem('web3dgs:camera-paths'));
  assert.equal(saved.activeId, 'tour');
  assert.equal(saved.paths[0].keyframes.length, 1);

  const nextStore = createViewerCameraPathStore();
  storage.bindStore(nextStore, 'camera-paths');
  assert.equal(nextStore.getActive().id, 'tour');

  dispose();
  store.clear();
  assert.equal(JSON.parse(memory.getItem('web3dgs:camera-paths')).activeId, 'tour');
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

import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerAssetCatalog } from '../src/catalog.js';
import { getSplatAssetProfile } from '../src/assets.js';

test('viewer asset catalog normalizes assets and tracks active entries', () => {
  const catalog = createViewerAssetCatalog();
  const changes = [];
  catalog.addEventListener('change', (event) => changes.push(event.detail));

  const sample = catalog.set({
    id: 'sample',
    name: 'Sample SOG',
    tags: ['demo', ' demo ', '', 'playcanvas'],
    url: '/assets/sample.sog'
  });
  const city = catalog.set({
    description: 'Paged city capture',
    id: 'city',
    metadata: {
      owner: 'field-team'
    },
    tags: ['streaming'],
    url: '/assets/city.rad'
  });
  const unknown = catalog.set({
    id: 'notes',
    tags: ['import-review'],
    url: '/assets/notes.txt'
  }, {
    activate: false
  });

  assert.equal(sample.renderer, 'playcanvas');
  assert.equal(sample.profile.kind, 'single-file');
  assert.deepEqual(sample.tags, ['demo', 'playcanvas']);
  assert.equal(city.renderer, 'spark');
  assert.equal(city.profile.kind, 'spark-paged');
  assert.equal(unknown.renderer, null);
  assert.equal(catalog.getActive().id, 'city');
  assert.deepEqual(catalog.list({ renderer: 'spark' }).map((asset) => asset.id), ['city']);
  assert.deepEqual(catalog.list({ renderer: null }).map((asset) => asset.id), ['notes']);
  assert.deepEqual(catalog.list({ streaming: false }).map((asset) => asset.id), ['sample', 'notes']);
  assert.deepEqual(catalog.list({ tag: ' demo ' }).map((asset) => asset.id), ['sample']);
  assert.deepEqual(changes.map((change) => change.action), ['set', 'set', 'set']);

  catalog.setActive('sample');
  assert.equal(catalog.getActive().id, 'sample');
  assert.equal(catalog.delete('sample'), true);
  assert.equal(catalog.getActive(), null);
});

test('viewer asset catalog imports, exports, replaces, and validates assets', () => {
  const catalog = createViewerAssetCatalog({
    activeId: 'city',
    assets: [
      {
        id: 'city',
        url: '/assets/city.rad'
      }
    ]
  });
  const exported = catalog.export();

  assert.equal(exported.version, 1);
  assert.equal(exported.activeId, 'city');
  assert.equal(exported.assets[0].profile.kind, 'spark-paged');

  const restored = createViewerAssetCatalog();
  restored.import(exported, { replace: true });
  assert.equal(restored.getActive().id, 'city');

  restored.import([
    {
      id: 'sample',
      profile: getSplatAssetProfile('/assets/sample.sog'),
      renderer: 'playcanvas',
      url: '/assets/sample.sog'
    }
  ]);
  assert.equal(restored.has('city'), true);
  assert.equal(restored.has('sample'), true);

  assert.throws(() => createViewerAssetCatalog({ assets: [{ id: 'missing' }] }), /requires a url or input/);
  assert.throws(() => createViewerAssetCatalog({ assets: [{ id: 'empty', url: '   ' }] }), /requires a url or input/);
  assert.throws(() => restored.import(null), /requires an array/);
  assert.throws(() => restored.setActive('missing'), /not found/);
});

test('viewer asset catalog creates plans and loads active assets through sessions or editors', async () => {
  const catalog = createViewerAssetCatalog({
    activeId: 'city',
    assets: [
      {
        id: 'city',
        renderer: 'spark',
        url: '/assets/city.rad'
      }
    ]
  });
  const plan = {
    renderer: 'spark',
    source: {
      url: '/assets/city.rad'
    },
    viewerOptions: {}
  };
  const plannerCalls = [];
  const loadCalls = [];

  const planned = await catalog.createLoadPlan('city', {
    planner: async (input, options) => {
      plannerCalls.push({ input, options });
      return plan;
    }
  });

  assert.equal(planned, plan);
  assert.deepEqual(plannerCalls, [
    {
      input: '/assets/city.rad',
      options: {
        renderer: 'spark'
      }
    }
  ]);

  const sessionResult = await catalog.loadActive({
    async load(input, options) {
      loadCalls.push({ input, options, target: 'session' });
      return plan;
    }
  }, {
    capture: false
  });

  const editorResult = await catalog.loadActive({
    async loadInput(input, options) {
      loadCalls.push({ input, options, target: 'editor' });
      return plan;
    }
  }, {
    renderer: 'playcanvas'
  });

  assert.equal(sessionResult, plan);
  assert.equal(editorResult, plan);
  assert.deepEqual(loadCalls, [
    {
      input: '/assets/city.rad',
      options: {
        capture: false,
        renderer: 'spark'
      },
      target: 'session'
    },
    {
      input: '/assets/city.rad',
      options: {
        renderer: 'playcanvas'
      },
      target: 'editor'
    }
  ]);

  catalog.clear();
  await assert.rejects(() => catalog.loadActive({ load() {} }), /requires an active asset/);
  await assert.rejects(
    () => createViewerAssetCatalog({
      activeId: 'city',
      assets: [{ id: 'city', url: '/assets/city.rad' }]
    }).loadActive({}),
    /requires a session.load/
  );
});

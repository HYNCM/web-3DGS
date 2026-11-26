import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerSession } from '../src/session.js';
import { createMemoryStorage, createViewerJsonStorage } from '../src/storage.js';

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function createViewer(initialState = {
  camera: {
    fov: 90,
    position: [0, 10, 10],
    target: [0, 0, 0]
  },
  renderer: 'test',
  source: {
    url: '/assets/a.sog'
  },
  transform: {
    position: [0, 0, 0],
    scale: [1, 1, 1]
  },
  version: 1
}) {
  let state = cloneValue(initialState);
  const applied = [];
  const loadedSources = [];
  const events = new EventTarget();

  return {
    addEventListener: events.addEventListener.bind(events),
    applied,
    canvas: {
      getBoundingClientRect() {
        return {
          height: 100,
          left: 0,
          top: 0,
          width: 200
        };
      }
    },
    dispatchEvent: events.dispatchEvent.bind(events),
    loadedSources,
    async load(source) {
      loadedSources.push(cloneValue(source));
      state.source = cloneValue(source);
      return source;
    },
    applyState(nextState, options) {
      applied.push({ options, state: cloneValue(nextState) });
      state = {
        ...state,
        ...cloneValue(nextState)
      };
      return Promise.resolve(this.getState());
    },
    getCamera() {
      return cloneValue(state.camera);
    },
    getState() {
      return cloneValue(state);
    },
    getTransform() {
      return cloneValue(state.transform);
    },
    setCamera(camera) {
      state.camera = {
        ...state.camera,
        ...cloneValue(camera)
      };
      return this;
    },
    setOptions(options) {
      state.options = {
        ...state.options,
        ...cloneValue(options)
      };
      return this;
    },
    setTransform(transform) {
      state.transform = {
        ...state.transform,
        ...cloneValue(transform)
      };
      return this;
    },
    removeEventListener: events.removeEventListener.bind(events)
  };
}

test('viewer session creates editor, interaction, and portable stores', () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);
  const changes = [];
  const hubChanges = [];
  session.addEventListener('change', (event) => changes.push(event.detail.action));
  session.events.subscribe((detail) => hubChanges.push(`${detail.source}:${detail.action}`));

  const annotation = session.interaction.annotatePoint([100, 50], {
    annotation: {
      id: 'center-note'
    }
  });
  const measurement = session.interaction.measureDistance([100, 50], [200, 50], {
    measurement: {
      id: 'width'
    }
  });
  const asset = session.assets.set({
    id: 'city',
    url: '/assets/city.rad'
  });
  const preset = session.commands.run('save-preset', {
    id: 'hero',
    name: 'Hero'
  });
  session.transformHandles.setHandles([
    {
      axis: 'y',
      id: 'custom-y',
      label: 'Move Custom Y',
      mode: 'translate'
    }
  ]);
  session.transformHandles.setHoveredHandleId('custom-y');
  const exported = session.export();

  assert.equal(annotation.id, 'center-note');
  assert.equal(measurement.id, 'width');
  assert.equal(asset.profile.kind, 'spark-paged');
  assert.equal(preset.id, 'hero');
  assert.equal(exported.version, 1);
  assert.equal(exported.annotations.activeId, 'center-note');
  assert.equal(exported.assets.activeId, 'city');
  assert.equal(exported.cameraPaths.activeId, null);
  assert.equal(exported.measurements.measurements[0].id, 'width');
  assert.equal(exported.presets.presets[0].id, 'hero');
  assert.equal(exported.snapping, null);
  assert.equal(session.getState().editSession, null);
  assert.equal(session.getState().history.canUndo, false);
  assert.equal(session.getState().load.phase, 'idle');
  assert.equal(session.getState().overlays.length, 2);
  assert.equal(session.getState().tools.activeTool, 'inspect');
  assert.equal(session.getState().transformHandles.handles[0].id, 'custom-y');
  assert.equal(session.getState().transformHandles.hoveredHandleId, 'custom-y');
  assert.equal(session.getState().transformHandles.handles[0].hovered, true);
  assert.equal(session.getState().commands.length > 0, true);
  assert.equal(session.getState().cameraPaths.length, 0);
  assert.equal(session.getState().cameraPlayer.hasPath, false);
  assert.equal(session.getState().snapping, null);
  assert.deepEqual(changes, ['save-preset']);
  assert.equal(hubChanges.includes('interaction:annotate-point'), true);
  assert.equal(hubChanges.includes('annotations:set'), true);
  assert.equal(hubChanges.includes('measurements:set'), true);
  assert.equal(hubChanges.includes('assets:set'), true);
  assert.equal(hubChanges.includes('commands:run'), true);
  assert.equal(hubChanges.includes('session:save-preset'), true);
  assert.equal(hubChanges.includes('transformHandles:handles'), true);
  assert.equal(hubChanges.includes('transformHandles:hover'), true);
});

test('viewer session exposes active editor edit session state', async () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);

  const editSession = session.editor.beginEditSession('drag-model');
  editSession.preview((editor) => {
    editor.translate([1, 0, 0]);
  });

  assert.deepEqual(session.getState().editSession, {
    active: true,
    capture: true,
    dirty: true,
    label: 'drag-model'
  });
  assert.equal(session.getState().commands.commands.find((command) => command.id === 'commit-edit-session').enabled, true);

  await editSession.cancel();

  assert.equal(session.getState().editSession, null);
});

test('viewer session exposes load state through snapshots and event hub', () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);
  const changes = [];
  session.events.subscribe((detail) => changes.push(detail));

  viewer.dispatchEvent(new CustomEvent('status', {
    detail: {
      message: 'Loading sample',
      phase: 'loading',
      source: {
        displayName: 'Sample',
        name: 'sample.sog',
        shareable: true,
        url: '/assets/sample.sog'
      }
    }
  }));
  viewer.dispatchEvent(new CustomEvent('progress', {
    detail: {
      progress: {
        loaded: 50,
        total: 100
      }
    }
  }));

  assert.equal(session.getState().load.phase, 'loading');
  assert.equal(session.getState().load.progress.percent, 50);
  assert.equal(changes.some((detail) => detail.source === 'loadState' && detail.action === 'progress'), true);
});

test('viewer session exposes editor snapping state', () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer, {
    editorOptions: {
      snapping: {
        positionStep: 0.5
      }
    }
  });

  assert.equal(session.getState().snapping.positionStep, 0.5);

  session.editor.translate([0.26, 0, 0], { snap: true });
  assert.deepEqual(viewer.getTransform().position, [0.5, 0, 0]);

  session.editor.setSnapEnabled(false);
  assert.equal(session.getState().snapping.enabled, false);
});

test('viewer session exports and imports snapping settings', async () => {
  const source = createViewerSession(createViewer(), {
    editorOptions: {
      snapping: {
        positionStep: 0.25,
        rotationStep: 15,
        scaleStep: 0.1
      }
    }
  });
  source.editor.setSnapEnabled(false);

  const exported = source.export();
  assert.equal(exported.snapping.positionStep, 0.25);
  assert.equal(exported.snapping.enabled, false);

  const target = createViewerSession(createViewer());
  await target.import(exported, {
    applyViewer: false
  });

  assert.equal(target.getState().snapping.positionStep, 0.25);
  assert.equal(target.getState().snapping.rotationStep, 15);
  assert.equal(target.getState().snapping.enabled, false);
});

test('viewer session imports full workspace state and applies viewer snapshot', async () => {
  const sourceViewer = createViewer();
  const source = createViewerSession(sourceViewer);

  source.interaction.annotatePoint([100, 50], {
    annotation: {
      id: 'note'
    }
  });
  source.interaction.measureDistance([100, 50], [200, 50], {
    measurement: {
      id: 'distance'
    }
  });
  source.selections.set({
    bounds: {
      center: [0, 0, 0],
      size: [2, 2, 2]
    },
    id: 'selection'
  });
  source.assets.set({
    id: 'city',
    url: '/assets/city.rad'
  });
  source.saveCameraPath({
    id: 'camera-tour',
    name: 'Camera tour'
  });
  source.savePreset({
    id: 'hero'
  });

  const targetViewer = createViewer({
    camera: {
      fov: 50,
      position: [1, 2, 3],
      target: [0, 0, 0]
    },
    renderer: 'test',
    transform: {
      position: [1, 1, 1],
      scale: [2, 2, 2]
    },
    version: 1
  });
  const target = createViewerSession(targetViewer);

  await target.import(source.export(), {
    load: true,
    replace: true
  });

  assert.equal(target.annotations.getState().activeId, 'note');
  assert.equal(target.measurements.get('distance').id, 'distance');
  assert.equal(target.selections.getState().activeId, 'selection');
  assert.equal(target.assets.getActive().id, 'city');
  assert.equal(target.cameraPaths.getActive().id, 'camera-tour');
  assert.equal(target.presets.has('hero'), true);
  assert.equal(targetViewer.applied.length, 1);
  assert.equal(targetViewer.applied[0].options.load, true);
  assert.deepEqual(target.viewer.getState().source, { url: '/assets/a.sog' });
});

test('viewer session binds storage and can dispose persistence listeners', () => {
  const memory = createMemoryStorage();
  const storage = createViewerJsonStorage({
    prefix: 'session:',
    storage: memory
  });
  const session = createViewerSession(createViewer(), {
    editorOptions: {
      snapping: {
        positionStep: 0.25
      }
    },
    storage,
    storageKeys: {
      annotations: 'notes',
      assets: 'library',
      cameraPaths: 'tours',
      measurements: 'measures'
    }
  });

  session.interaction.annotatePoint([100, 50], {
    annotation: {
      id: 'note'
    }
  });
  session.interaction.measureDistance([100, 50], [200, 50], {
    measurement: {
      id: 'distance'
    }
  });
  session.assets.set({
    id: 'city',
    url: '/assets/city.rad'
  });
  session.saveCameraPath({
    id: 'tour'
  });
  session.editor.setSnapSettings({
    positionStep: 0.5
  });

  assert.equal(JSON.parse(memory.getItem('session:notes')).activeId, 'note');
  assert.equal(JSON.parse(memory.getItem('session:library')).activeId, 'city');
  assert.equal(JSON.parse(memory.getItem('session:tours')).activeId, 'tour');
  assert.equal(JSON.parse(memory.getItem('session:measures')).measurements[0].id, 'distance');
  assert.equal(JSON.parse(memory.getItem('session:snapping')).positionStep, 0.5);

  const restored = createViewerSession(createViewer(), {
    storage,
    storageKeys: {
      annotations: 'notes',
      assets: 'library',
      cameraPaths: 'tours',
      measurements: 'measures'
    }
  });

  assert.equal(restored.annotations.getState().activeId, 'note');
  assert.equal(restored.assets.getActive().id, 'city');
  assert.equal(restored.cameraPaths.getActive().id, 'tour');
  assert.equal(restored.measurements.get('distance').id, 'distance');
  assert.equal(restored.getState().snapping.positionStep, 0.5);

  const dispose = restored.bindStorage(storage, {
    annotations: 'notes'
  });
  dispose();
  restored.annotations.clear();
  restored.editor.setSnapSettings({
    positionStep: 1
  });
  assert.equal(JSON.parse(memory.getItem('session:notes')).activeId, 'note');
  assert.equal(JSON.parse(memory.getItem('session:snapping')).positionStep, 0.5);
});

test('viewer session applies presets through the viewer and captures history', async () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);

  session.savePreset({
    id: 'hero'
  });
  session.editor.setCamera({
    position: [2, 3, 4]
  });
  await session.applyPreset('hero', {
    load: false
  });

  assert.equal(viewer.applied.length, 1);
  assert.equal(viewer.applied[0].options.load, false);
  assert.deepEqual(viewer.getCamera().position, [0, 10, 10]);
  assert.equal(session.getState().history.canUndo, true);
});

test('viewer session saves, appends, and applies camera paths through the editor', () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);
  const changes = [];
  session.addEventListener('change', (event) => changes.push(event.detail.action));

  const path = session.saveCameraPath({
    id: 'tour'
  });
  session.editor.setCamera({
    fov: 45,
    position: [6, 2, 0],
    target: [0, 0, 0]
  });
  session.appendCameraPath('tour', {
    duration: 4
  });
  session.applyCameraPath('tour', 2, {
    capture: false
  });

  assert.equal(path.id, 'tour');
  assert.equal(session.cameraPaths.get('tour').keyframes.length, 2);
  assert.equal(session.cameraPlayer.getState().pathId, 'tour');
  assert.equal(viewer.getCamera().position[0], 3);
  assert.equal(session.getState().history.canUndo, true);
  assert.deepEqual(changes, ['save-camera-path', 'append-camera-path', 'apply-camera-path']);
});

test('viewer session loads planned inputs through the editor', async () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);
  const changes = [];
  const plan = {
    inputType: 'url',
    profile: {
      kind: 'spark-paged'
    },
    renderer: 'spark',
    requestedRenderer: 'spark',
    shareable: true,
    source: {
      displayName: 'City',
      kind: 'paged',
      url: 'assets/city.rad'
    },
    streaming: true,
    url: 'assets/city.rad',
    viewerOptions: {
      lodMode: 'paged'
    },
    warnings: []
  };

  session.addEventListener('change', (event) => changes.push(event.detail));

  const result = await session.load('assets/city.rad', {
    planner: async (input, options) => {
      assert.equal(input, 'assets/city.rad');
      assert.deepEqual(options, { renderer: 'spark' });
      return plan;
    },
    renderer: 'spark'
  });

  assert.equal(result, plan);
  assert.deepEqual(viewer.loadedSources, [plan.source]);
  assert.equal(viewer.getState().options.lodMode, 'paged');
  assert.deepEqual(changes.map((change) => change.action), ['load']);
  assert.equal(changes[0].plan, plan);
  assert.equal(session.getState().history.canUndo, true);
});

test('viewer session loads active catalog assets', async () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);
  const changes = [];
  const plan = {
    inputType: 'url',
    profile: {
      kind: 'single-file'
    },
    renderer: 'playcanvas',
    requestedRenderer: 'playcanvas',
    shareable: true,
    source: {
      displayName: 'Sample',
      url: 'assets/sample.sog'
    },
    streaming: false,
    url: 'assets/sample.sog',
    viewerOptions: {
      splatBudgetMode: 'limit'
    },
    warnings: []
  };

  session.assets.set({
    id: 'sample',
    renderer: 'playcanvas',
    url: 'assets/sample.sog'
  });
  session.addEventListener('change', (event) => changes.push(event.detail));

  const result = await session.loadAsset('sample', {
    planner: async (input, options) => {
      assert.equal(input, 'assets/sample.sog');
      assert.deepEqual(options, { renderer: 'playcanvas' });
      return plan;
    }
  });

  assert.equal(result, plan);
  assert.deepEqual(viewer.loadedSources, [plan.source]);
  assert.equal(viewer.getState().options.splatBudgetMode, 'limit');
  assert.deepEqual(changes.map((change) => change.action), ['load-asset']);
  assert.equal(changes[0].id, 'sample');
  assert.equal(changes[0].plan, plan);
});

test('viewer session reports invalid imports clearly', async () => {
  const session = createViewerSession(createViewer());

  await assert.rejects(() => session.import(null), /requires a session object/);
});

test('viewer session disposes overlay listeners', () => {
  const session = createViewerSession(createViewer());
  const overlayChanges = [];
  const sessionChanges = [];
  const transformBinding = session.transformHandles.bindInput(new EventTarget());
  session.overlays.addEventListener('change', (event) => overlayChanges.push(event.detail.action));
  session.addEventListener('change', (event) => sessionChanges.push(event.detail.action));

  session.dispose();
  session.annotations.addPoint([0, 0, 0], {
    id: 'disposed-note'
  });

  assert.deepEqual(overlayChanges, []);
  assert.equal(transformBinding.getState().connected, false);
  assert.deepEqual(sessionChanges, ['dispose']);
});

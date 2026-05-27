import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerEditor } from '../src/editor.js';
import { quaternionToEulerDegrees } from '../src/rotation.js';

function createViewer({
  transform = {
    euler: [0, 0, 0],
    position: [0, 0, 0],
    scale: [1, 1, 1]
  }
} = {}) {
  const state = {
    camera: {
      fov: 58,
      position: [0, 1, 4],
      target: [0, 0, 0]
    },
    options: {
      splatBudget: 1000
    },
    renderer: 'test',
    transform: structuredClone(transform),
    version: 1
  };

  return {
    appliedStates: [],
    loadedFiles: [],
    loadedSources: [],
    loadedUrls: [],
    getCamera() {
      return structuredClone(state.camera);
    },
    getState() {
      return structuredClone(state);
    },
    getTransform() {
      return structuredClone(state.transform);
    },
    setCamera(camera) {
      state.camera = {
        ...state.camera,
        ...structuredClone(camera)
      };
      return this;
    },
    setOptions(options) {
      state.options = {
        ...state.options,
        ...structuredClone(options)
      };
      return this;
    },
    setTransform(transform) {
      state.transform = {
        ...state.transform,
        ...structuredClone(transform)
      };
      return this;
    },
    async load(source) {
      this.loadedSources.push(structuredClone(source));
      state.source = structuredClone(source);
      return source;
    },
    async loadFile(file) {
      this.loadedFiles.push(file);
      state.source = { name: file.name };
      return file;
    },
    async loadUrl(url) {
      this.loadedUrls.push(url);
      state.source = { url };
      return url;
    },
    async reload() {
      state.version += 1;
      return state.version;
    },
    async applyState(nextState, options) {
      this.appliedStates.push({ options, state: structuredClone(nextState) });
      Object.assign(state, structuredClone(nextState));
      return nextState.version;
    }
  };
}

test('viewer editor captures initial state and emits command changes', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer, { historyLimit: 4 });
  const changes = [];
  editor.addEventListener('change', (event) => changes.push(event.detail));

  editor.translate([1, 2, 3]);
  editor.scaleBy(2);
  editor.setOptions({ splatBudget: 2000 });

  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 0, 0],
    position: [1, 2, 3],
    scale: [2, 2, 2]
  });
  assert.equal(viewer.getState().options.splatBudget, 2000);
  assert.deepEqual(changes.map((change) => change.command), [
    'translate',
    'scale-by',
    'set-options'
  ]);
  assert.deepEqual(editor.getHistoryState(), {
    canRedo: false,
    canUndo: true,
    index: 3,
    length: 4,
    limit: 4
  });
});

test('viewer editor groups sync edits into one transaction history entry', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const changes = [];
  editor.addEventListener('change', (event) => changes.push(event.detail.command));

  const result = editor.transaction('align-model', (transactionEditor) => {
    assert.equal(transactionEditor, editor);
    transactionEditor.translate([1, 2, 3]);
    transactionEditor.rotateEuler([0, 45, 0]);
    transactionEditor.scaleBy(2);
    return 'aligned';
  });

  assert.equal(result, 'aligned');
  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 45, 0],
    position: [1, 2, 3],
    scale: [2, 2, 2]
  });
  assert.deepEqual(changes, [
    'translate',
    'rotate-euler',
    'scale-by',
    'align-model'
  ]);
  assert.deepEqual(editor.getHistoryState(), {
    canRedo: false,
    canUndo: true,
    index: 1,
    length: 2,
    limit: 50
  });

  await editor.undo();
  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 0, 0],
    position: [0, 0, 0],
    scale: [1, 1, 1]
  });
});

test('viewer editor batches async edits and can suppress transaction capture', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);

  const result = await editor.batch('load-and-frame', async (transactionEditor) => {
    await transactionEditor.loadUrl('assets/scene.sog');
    transactionEditor.frameBounds({
      center: [1, 1, 1],
      size: [2, 2, 2]
    });
    return 'loaded';
  });

  assert.equal(result, 'loaded');
  assert.deepEqual(viewer.loadedUrls, ['assets/scene.sog']);
  assert.deepEqual(viewer.getCamera().target, [1, 1, 1]);
  assert.equal(editor.getHistoryState().length, 2);

  editor.batch('preview-only', (transactionEditor) => {
    transactionEditor.translate([4, 0, 0]);
    transactionEditor.setScale(3);
  }, { capture: false });

  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 0, 0],
    position: [4, 0, 0],
    scale: [3, 3, 3]
  });
  assert.equal(editor.getHistoryState().length, 2);
});

test('viewer editor edit sessions preview changes and commit one history entry', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const changes = [];
  editor.addEventListener('change', (event) => changes.push(event.detail.command));

  const editSession = editor.beginEditSession('drag-model');
  assert.equal(editor.getEditSession(), editSession);

  editSession.preview((previewEditor) => {
    previewEditor.translate([1, 0, 0]);
    previewEditor.translate([0, 2, 0]);
  });
  assert.throws(
    () => editor.beginEditSession('nested'),
    /already has an active edit session/
  );

  assert.deepEqual(viewer.getTransform().position, [1, 2, 0]);
  assert.deepEqual(editSession.getState(), {
    active: true,
    capture: true,
    dirty: true,
    label: 'drag-model'
  });
  assert.deepEqual(editor.getHistoryState(), {
    canRedo: false,
    canUndo: false,
    index: 0,
    length: 1,
    limit: 50
  });

  const committed = editSession.commit();

  assert.deepEqual(committed.transform.position, [1, 2, 0]);
  assert.equal(editSession.getState().active, false);
  assert.equal(editor.getEditSessionState(), null);
  assert.equal(editor.getHistoryState().length, 2);
  assert.deepEqual(changes.slice(-2), ['drag-model:preview', 'drag-model']);
  assert.throws(
    () => editSession.preview(() => {}),
    /already finished/
  );

  await editor.undo();
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
});

test('viewer editor edit sessions can cancel previews back to their initial state', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const editSession = editor.createEditSession({
    applyOptions: {
      load: false
    },
    label: 'camera-drag'
  });

  editSession.preview((previewEditor) => {
    previewEditor.moveCamera([2, 0, -1]);
  });

  assert.deepEqual(viewer.getCamera(), {
    fov: 58,
    position: [2, 1, 3],
    target: [2, 0, -1]
  });
  assert.equal(editor.getHistoryState().length, 1);

  await editSession.cancel();

  assert.deepEqual(viewer.getCamera(), {
    fov: 58,
    position: [0, 1, 4],
    target: [0, 0, 0]
  });
  assert.equal(viewer.appliedStates.at(-1).options.load, false);
  assert.equal(editSession.getState().active, false);
  assert.equal(editor.getHistoryState().length, 1);

  assert.throws(
    () => editor.beginEditSession('invalid').preview(null),
    /preview requires an action function/
  );
});

test('viewer editor rotates Euler transform state', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);

  editor.setRotation({ euler: [0, 45, 0] });
  editor.rotateEuler([0, 15, 0]);

  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 60, 0],
    position: [0, 0, 0],
    scale: [1, 1, 1]
  });
  assert.equal(editor.getHistoryState().length, 3);
});

test('viewer editor rotates quaternion transform state', () => {
  const viewer = createViewer({
    transform: {
      position: [0, 0, 0],
      quaternion: [0, 0, 0, 1],
      scale: [1, 1, 1]
    }
  });
  const editor = createViewerEditor(viewer);

  editor.setRotation({ euler: [0, 45, 0] });
  editor.rotateEuler([0, 45, 0]);

  const transform = viewer.getTransform();
  assert.deepEqual(Object.keys(transform).sort(), ['position', 'quaternion', 'scale']);
  assert.deepEqual(quaternionToEulerDegrees(transform.quaternion).map(Math.round), [0, 90, 0]);
});

test('viewer editor moves camera and can suppress capture for transient edits', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);

  editor.moveCamera([1, 0, -1]);
  assert.deepEqual(viewer.getCamera(), {
    fov: 58,
    position: [1, 1, 3],
    target: [1, 0, -1]
  });

  editor.lookAt([0, 0.5, 0], { capture: false });
  assert.deepEqual(viewer.getCamera(), {
    fov: 58,
    position: [1, 1, 3],
    target: [0, 0.5, 0]
  });
  assert.equal(editor.getHistoryState().length, 2);
});

test('viewer editor applies configured snapping to transform and camera commands', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer, {
    snapping: {
      cameraStep: 0.5,
      fovStep: 5,
      positionStep: 0.5,
      rotationStep: 15,
      scaleStep: 0.25,
      targetStep: 0.25
    }
  });
  const changes = [];
  editor.addEventListener('change', (event) => changes.push(event.detail.command));

  editor.translate([0.26, 0.24, -0.26], { snap: true });
  editor.rotateEuler([0, 17, 0], { snap: true });
  editor.setScale([1.12, 0.88, 2.01], { snap: true });
  editor.setCamera({
    fov: 57.6,
    position: [1.24, 2.26, 3.74],
    target: [0.12, -0.12, 0.49]
  }, { snap: true });

  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 15, 0],
    position: [0.5, 0, -0.5],
    scale: [1, 1, 2]
  });
  assert.deepEqual(viewer.getCamera(), {
    fov: 60,
    position: [1, 2.5, 3.5],
    target: [0, 0, 0.5]
  });

  editor.setSnapSettings({ positionStep: 1 });
  editor.setSnapEnabled(false);
  editor.translate([0.26, 0, 0], { snap: true });

  assert.deepEqual(viewer.getTransform().position, [0.76, 0, -0.5]);
  assert.equal(editor.getSnappingState().enabled, false);
  assert.deepEqual(changes.slice(-3), ['snapping', 'snapping', 'translate']);
});

test('viewer editor frames bounds and selections through shared camera math', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);

  editor.frameBounds({
    center: [0, 0, 0],
    size: [2, 2, 2]
  }, {
    camera: {
      direction: [0, 0, 1],
      fov: 60,
      padding: 1
    }
  });

  const framedCamera = viewer.getCamera();
  assert.equal(framedCamera.fov, 60);
  assert.deepEqual(framedCamera.target, [0, 0, 0]);
  assert.ok(Math.abs(framedCamera.distance - Math.sqrt(12)) < 1e-12);
  assert.deepEqual(framedCamera.position, [0, 0, framedCamera.distance]);

  editor.frameSelection({
    center: [1, 2, 3],
    size: [1, 1, 1]
  }, {
    camera: {
      direction: [0, 1, 0],
      padding: 1
    }
  });

  assert.deepEqual(viewer.getCamera().target, [1, 2, 3]);
  assert.equal(editor.getHistoryState().length, 3);
});

test('viewer editor applies async states and delegates undo and redo to history', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);

  await editor.applyState({
    camera: {
      fov: 60,
      position: [2, 2, 6],
      target: [0, 0, 0]
    },
    transform: {
      position: [0, 1, 0],
      scale: [0.5, 0.5, 0.5]
    },
    version: 2
  }, { load: true });

  assert.equal(viewer.appliedStates[0].options.load, true);
  assert.equal(editor.canUndo(), true);

  await editor.undo();
  assert.equal(viewer.getState().version, 1);

  await editor.redo();
  assert.equal(viewer.getState().version, 2);
});

test('viewer editor reloads URL assets when undo or redo crosses source state', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);

  await editor.applyState({
    source: {
      url: 'assets/first.sog'
    },
    version: 2
  });
  await editor.applyState({
    source: {
      url: 'assets/second.sog'
    },
    version: 3
  });

  await editor.undo();
  await editor.redo({ load: false });

  assert.deepEqual(viewer.appliedStates.map((entry) => entry.options?.load), [
    undefined,
    undefined,
    true,
    false
  ]);
});

test('viewer editor wraps load helpers as history-aware commands', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const file = new File(['splat'], 'demo.sog');

  await editor.load({ displayName: 'Demo', url: 'assets/demo.sog' });
  await editor.loadUrl('assets/next.sog');
  await editor.loadFile(file);
  await editor.reload({ command: 'reload-options' });

  assert.deepEqual(viewer.loadedSources, [{ displayName: 'Demo', url: 'assets/demo.sog' }]);
  assert.deepEqual(viewer.loadedUrls, ['assets/next.sog']);
  assert.deepEqual(viewer.loadedFiles, [file]);
  assert.equal(editor.getHistoryState().length, 5);
  assert.equal(viewer.getState().version, 2);
});

test('viewer editor applies splat load plans and planned inputs', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const plan = {
    inputType: 'url',
    profile: {
      kind: 'spark-paged'
    },
    renderer: 'spark',
    requestedRenderer: 'auto',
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

  const result = await editor.loadPlan(plan);

  assert.equal(result, plan);
  assert.deepEqual(viewer.loadedSources, [plan.source]);
  assert.equal(viewer.getState().options.lodMode, 'paged');
  assert.equal(editor.getHistoryState().length, 2);

  const plannedInput = {
    ...plan,
    source: {
      displayName: 'Sample',
      kind: 'single',
      url: 'assets/sample.sog'
    },
    viewerOptions: {
      lodMode: 'generated'
    }
  };

  const returnedPlan = await editor.loadInput('assets/sample.sog', {
    planner: async (input, options) => {
      assert.equal(input, 'assets/sample.sog');
      assert.deepEqual(options, { renderer: 'spark' });
      return plannedInput;
    },
    renderer: 'spark'
  });

  assert.equal(returnedPlan, plannedInput);
  assert.deepEqual(viewer.loadedSources, [plan.source, plannedInput.source]);
  assert.equal(viewer.getState().options.lodMode, 'generated');
  assert.equal(editor.getHistoryState().length, 3);
});

test('viewer editor reports invalid load plans clearly', () => {
  const editor = createViewerEditor(createViewer());

  assert.throws(
    () => editor.loadPlan(null),
    /loadPlan requires a splat load plan/
  );
  assert.throws(
    () => editor.transaction('invalid', null),
    /transaction requires an action function/
  );
});

test('viewer editor throws helpful errors for incomplete viewer adapters', () => {
  assert.throws(
    () => createViewerEditor({ getState() {} }),
    /requires a viewer with applyState/
  );
});

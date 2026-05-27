import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerEditor } from '../src/editor.js';
import { createViewerTransformDragController } from '../src/edit-gestures.js';

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function createViewer({
  transform = {
    position: [0, 0, 0],
    scale: [1, 1, 1]
  }
} = {}) {
  const state = {
    camera: {
      fov: 60,
      position: [0, 2, 5],
      target: [0, 0, 0]
    },
    renderer: 'test',
    transform: cloneValue(transform),
    version: 1
  };

  return {
    appliedStates: [],
    applyState(nextState, options) {
      this.appliedStates.push({
        options: cloneValue(options),
        state: cloneValue(nextState)
      });
      Object.assign(state, cloneValue(nextState));
      return this.getState();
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
    setTransform(transform) {
      state.transform = {
        ...state.transform,
        ...cloneValue(transform)
      };
      return this;
    }
  };
}

function createInteraction() {
  const calls = [];

  return {
    calls,
    getPlanePoint(pointer, options) {
      calls.push({
        options: cloneValue(options),
        pointer: cloneValue(pointer)
      });
      return Array.isArray(pointer) ? pointer : pointer.point;
    }
  };
}

test('viewer transform drag previews model translation and commits one history entry', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const drag = createViewerTransformDragController(editor, interaction, {
    label: 'move-model',
    plane: {
      normal: [0, 1, 0],
      point: [0, 0, 0]
    }
  });
  const changes = [];
  drag.addEventListener('change', (event) => changes.push(event.detail.action));

  drag.start([0, 0, 0]);
  const moveState = drag.move([1, 0, 2]);

  assert.deepEqual(viewer.getTransform().position, [1, 0, 2]);
  assert.equal(editor.getHistoryState().length, 1);
  assert.deepEqual(moveState.drag.delta, [1, 0, 2]);
  assert.deepEqual(moveState.drag.position, [1, 0, 2]);
  assert.equal(interaction.calls[0].options.plane.normal[1], 1);

  const committed = drag.commit();

  assert.equal(committed.transform.position[0], 1);
  assert.deepEqual(changes, ['start', 'move', 'commit']);
  assert.equal(drag.getState().active, false);
  assert.equal(editor.getHistoryState().length, 2);

  await editor.undo();
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
});

test('viewer transform drag supports axis constraints, snapping, and cancellation', async () => {
  const viewer = createViewer({
    transform: {
      position: [1, 2, 3],
      scale: [1, 1, 1]
    }
  });
  const editor = createViewerEditor(viewer, {
    snapping: {
      positionStep: 0.5
    }
  });
  const interaction = createInteraction();
  const drag = createViewerTransformDragController(editor, interaction, {
    axis: 'x',
    snap: true
  });

  drag.start({ point: [1, 1, 1] });
  drag.move({ point: [1.26, 4, -2] });

  assert.deepEqual(viewer.getTransform().position, [1.5, 2, 3]);
  assert.equal(drag.getState().drag.delta[0], 0.26);
  assert.deepEqual(drag.getState().drag.delta.slice(1), [0, 0]);
  assert.equal(editor.getHistoryState().length, 1);

  await drag.cancel({
    applyOptions: {
      load: false
    }
  });

  assert.deepEqual(viewer.getTransform().position, [1, 2, 3]);
  assert.equal(viewer.appliedStates.at(-1).options.load, false);
  assert.equal(drag.getState().active, false);
  assert.equal(editor.getHistoryState().length, 1);
});

test('viewer transform drag reports invalid gesture order clearly', () => {
  const editor = createViewerEditor(createViewer());
  const drag = createViewerTransformDragController(editor, createInteraction());

  assert.throws(
    () => drag.move([1, 0, 0]),
    /move requires an active drag/
  );

  drag.start([0, 0, 0]);

  assert.throws(
    () => drag.start([1, 0, 0]),
    /already has an active drag/
  );

  drag.dispose({ cancel: false });
  assert.equal(drag.getState().active, false);
  assert.equal(editor.getEditSessionState(), null);
});

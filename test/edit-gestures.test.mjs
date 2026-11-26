import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerEditor } from '../src/editor.js';
import {
  DEFAULT_VIEWER_TRANSFORM_HANDLES,
  ViewerTransformDragController,
  ViewerTransformGestureInputBinding,
  ViewerTransformHandleCommandKeyboardBinding,
  ViewerTransformHandleController,
  ViewerTransformHandleKeyboardBinding,
  ViewerTransformRotateDragController,
  ViewerTransformScaleDragController,
  createViewerTransformDragController,
  createViewerTransformDragInputBinding,
  createViewerTransformGestureController,
  createViewerTransformGestureInputBinding,
  createViewerTransformHandleCommand,
  createViewerTransformHandleCommandModel,
  createViewerTransformHandleCommandKeyboardBinding,
  createViewerTransformHandleController,
  createViewerTransformHandleKeyboardBinding,
  createViewerTransformHandleModel,
  createViewerTransformHandleProjectionModel,
  createViewerTransformRotateDragController,
  createViewerTransformScaleDragController,
  findViewerTransformHandleScreenHit
} from '../src/edit-gestures.js';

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

function createProjectionInteraction() {
  return {
    projectWorldToScreen(point) {
      return {
        depth: point[2],
        inViewport: point[0] <= 2,
        ndc: [0, 0],
        visible: point[2] >= 0,
        viewport: {
          height: 100,
          left: 0,
          top: 0,
          width: 100
        },
        x: point[0] * 10,
        y: point[1] * 10
      };
    }
  };
}

class FakeTarget extends EventTarget {
  constructor(tagName = 'canvas') {
    super();
    this.attributes = new Map();
    this.capturedPointers = [];
    this.isContentEditable = false;
    this.parentElement = null;
    this.parentNode = null;
    this.releasedPointers = [];
    this.tagName = tagName.toUpperCase();
  }

  appendChild(child) {
    child.parentElement = this;
    child.parentNode = this;
    return child;
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  releasePointerCapture(pointerId) {
    this.releasedPointers.push(pointerId);
  }

  setAttribute(name, value) {
    this.attributes.set(name, `${value}`);
  }

  setPointerCapture(pointerId) {
    this.capturedPointers.push(pointerId);
  }
}

function createPointerEvent(type, point, options = {}) {
  const { target, ...eventOptions } = options;
  const event = new Event(type, {
    bubbles: true,
    cancelable: true
  });

  Object.assign(event, {
    button: 0,
    pointerId: 1,
    point,
    ...eventOptions
  });

  if (target !== undefined) {
    Object.defineProperty(event, 'target', {
      configurable: true,
      value: target
    });
  }

  return event;
}

function createKeyboardEvent(key, options = {}) {
  const { target, ...eventOptions } = options;
  const event = new Event('keydown', {
    bubbles: true,
    cancelable: true
  });

  Object.assign(event, {
    code: key,
    key,
    ...eventOptions
  });

  if (target !== undefined) {
    Object.defineProperty(event, 'target', {
      configurable: true,
      value: target
    });
  }

  return event;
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

test('viewer transform gesture factory creates controllers from default handles', () => {
  const viewer = createViewer({
    transform: {
      euler: [0, 0, 0],
      position: [0, 0, 0],
      scale: [1, 1, 1]
    }
  });
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();

  assert.deepEqual(DEFAULT_VIEWER_TRANSFORM_HANDLES.map((handle) => handle.id), [
    'translate-x',
    'translate-y',
    'translate-z',
    'scale-uniform',
    'scale-x',
    'scale-y',
    'scale-z',
    'rotate-x',
    'rotate-y',
    'rotate-z'
  ]);

  const translate = createViewerTransformGestureController(editor, interaction, 'translate-x');
  assert.ok(translate instanceof ViewerTransformDragController);
  translate.start([0, 0, 0]);
  translate.move([1, 2, 3]);
  translate.commit();
  assert.deepEqual(viewer.getTransform().position, [1, 0, 0]);

  const scale = createViewerTransformGestureController(editor, interaction, 'scale-uniform', {
    sensitivity: 0.5
  });
  assert.ok(scale instanceof ViewerTransformScaleDragController);
  scale.start([0, 0, 0]);
  scale.move([2, 0, 0]);
  scale.commit();
  assert.deepEqual(viewer.getTransform().scale, [2, 2, 2]);

  const rotate = createViewerTransformGestureController(editor, interaction, 'rotate-y', {
    degreesPerUnit: 45
  });
  assert.ok(rotate instanceof ViewerTransformRotateDragController);
  rotate.start([0, 0, 0]);
  rotate.move([2, 0, 0]);
  rotate.commit();
  assert.deepEqual(viewer.getTransform().euler, [0, 90, 0]);

  const modeLocked = createViewerTransformGestureController(editor, interaction, 'scale-uniform', {
    mode: 'translate'
  });
  assert.ok(modeLocked instanceof ViewerTransformScaleDragController);

  const custom = createViewerTransformGestureController(editor, interaction, {
    axis: 'y',
    id: 'custom-translate',
    label: 'custom-translate',
    mode: 'translate'
  }, {
    axis: 'z'
  });
  assert.ok(custom instanceof ViewerTransformDragController);
  custom.start([0, 0, 0]);
  custom.move([1, 2, 3]);
  custom.commit();
  assert.deepEqual(viewer.getTransform().position, [1, 0, 3]);

  assert.throws(
    () => createViewerTransformGestureController(editor, interaction, 'missing-handle'),
    /Unknown viewer transform gesture handle/
  );
  assert.throws(
    () => createViewerTransformGestureController(editor, interaction, { id: 'bad', mode: 'skew' }),
    /requires mode/
  );
});

test('viewer transform handle command helper maps handles to edit commands', () => {
  assert.deepEqual(createViewerTransformHandleCommand('translate-x', {
    direction: -1,
    snap: true
  }), {
    command: 'nudge-model',
    commandId: 'nudge-model',
    options: {
      axis: 'x',
      direction: -1,
      snap: true
    }
  });
  assert.deepEqual(createViewerTransformHandleCommand('scale-x', {
    command: 'scale-focused-handle',
    direction: 1
  }), {
    command: 'scale-model',
    commandId: 'scale-model',
    options: {
      axis: 'x',
      command: 'scale-focused-handle',
      direction: 1
    }
  });
  assert.deepEqual(createViewerTransformHandleCommand('rotate-y', {
    amount: 15,
    commandId: 'custom-rotate'
  }), {
    command: 'custom-rotate',
    commandId: 'custom-rotate',
    options: {
      amount: 15,
      axis: 'y'
    }
  });
  assert.deepEqual(createViewerTransformHandleCommand({
    axis: 'uniform',
    id: 'custom-scale',
    mode: 'scale',
    snap: false
  }), {
    command: 'scale-model',
    commandId: 'scale-model',
    options: {
      axis: 'uniform',
      snap: false
    }
  });
});

test('viewer transform handle command model combines handles with command state', () => {
  const commands = {
    calls: [],
    get(command, options) {
      this.calls.push({ command, options });

      if (command === 'rotate-model') {
        return {
          disabled: true,
          disabledReason: 'No editor rotation command',
          enabled: false,
          group: 'edit',
          id: command,
          label: 'Rotate Model',
          order: 43,
          shortcut: null,
          visible: true
        };
      }

      if (command === 'scale-model') {
        return {
          disabled: false,
          disabledReason: null,
          enabled: true,
          group: 'edit',
          id: command,
          label: 'Scale Model',
          order: 44,
          shortcut: null,
          visible: true
        };
      }

      return null;
    }
  };
  const model = createViewerTransformHandleModel({
    focusedHandleId: 'scale-x',
    handles: [
      'scale-x',
      {
        axis: 'y',
        disabled: true,
        disabledReason: 'Selection cannot rotate',
        id: 'custom-rotate-y',
        mode: 'rotate'
      },
      {
        axis: 'z',
        id: 'custom-missing-z',
        mode: 'translate'
      }
    ]
  });
  const commandModel = createViewerTransformHandleCommandModel(model, commands, {
    direction: -1,
    snap: true
  });

  assert.equal(commandModel.focusedHandleId, 'scale-x');
  assert.equal(commandModel.length, 3);
  assert.deepEqual(commandModel.handles.map((handle) => handle.commandId), [
    'scale-model',
    'rotate-model',
    'nudge-model'
  ]);
  assert.deepEqual(commandModel.handles[0].commandOptions, {
    axis: 'x',
    direction: -1,
    snap: true
  });
  assert.equal(commandModel.handles[0].commandEnabled, true);
  assert.equal(commandModel.handles[0].commandDisabledReason, null);
  assert.equal(commandModel.handles[0].commandLabel, 'Scale Model');
  assert.equal(commandModel.handles[1].commandEnabled, false);
  assert.equal(commandModel.handles[1].commandDisabledReason, 'Selection cannot rotate');
  assert.equal(commandModel.handles[1].disabled, true);
  assert.equal(commandModel.handles[2].commandEnabled, false);
  assert.equal(commandModel.handles[2].commandDisabledReason, 'Viewer command not found: nudge-model');
  assert.deepEqual(commands.calls.map((call) => call.command), [
    'scale-model',
    'rotate-model',
    'nudge-model'
  ]);

  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const controller = createViewerTransformHandleController(editor, interaction, {
    handles: ['scale-x']
  });
  controller.setFocusedHandleId('scale-x');
  assert.equal(controller.getCommandModel(commands).handles[0].focused, true);
});

test('viewer transform scale drag previews scale and commits one history entry', async () => {
  const viewer = createViewer({
    transform: {
      position: [0, 0, 0],
      scale: [1, 2, 3]
    }
  });
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const scaleDrag = createViewerTransformScaleDragController(editor, interaction, {
    direction: [1, 0, 0],
    label: 'scale-model',
    sensitivity: 0.5
  });
  const changes = [];
  scaleDrag.addEventListener('change', (event) => changes.push(event.detail.action));

  scaleDrag.start([0, 0, 0]);
  const moveState = scaleDrag.move([2, 1, 0]);

  assert.deepEqual(viewer.getTransform().scale, [2, 4, 6]);
  assert.equal(editor.getHistoryState().length, 1);
  assert.equal(moveState.drag.factor, 2);
  assert.deepEqual(moveState.drag.direction, [1, 0, 0]);

  const committed = scaleDrag.commit();

  assert.equal(committed.transform.scale[0], 2);
  assert.deepEqual(changes, ['start', 'move', 'commit']);
  assert.equal(scaleDrag.getState().active, false);
  assert.equal(editor.getHistoryState().length, 2);

  await editor.undo();
  assert.deepEqual(viewer.getTransform().scale, [1, 2, 3]);
});

test('viewer transform scale drag supports axis constraints, snapping, and cancellation', async () => {
  const viewer = createViewer({
    transform: {
      position: [0, 0, 0],
      scale: [2, 3, 4]
    }
  });
  const editor = createViewerEditor(viewer, {
    snapping: {
      scaleStep: 0.25
    }
  });
  const scaleDrag = createViewerTransformScaleDragController(editor, createInteraction(), {
    axis: 'x',
    minFactor: 0.1,
    snap: true
  });

  scaleDrag.start([0, 0, 0]);
  scaleDrag.move([0.6, 10, 10]);

  assert.deepEqual(viewer.getTransform().scale, [3.25, 3, 4]);
  assert.deepEqual(scaleDrag.getState().drag.delta, [0.6, 10, 10]);
  assert.equal(scaleDrag.getState().drag.factor, 1.6);
  assert.equal(editor.getHistoryState().length, 1);

  await scaleDrag.cancel();

  assert.deepEqual(viewer.getTransform().scale, [2, 3, 4]);
  assert.equal(scaleDrag.getState().active, false);
  assert.equal(editor.getHistoryState().length, 1);
});

test('viewer transform rotate drag previews euler rotation and commits one history entry', async () => {
  const viewer = createViewer({
    transform: {
      euler: [0, 10, 0],
      position: [0, 0, 0],
      scale: [1, 1, 1]
    }
  });
  const editor = createViewerEditor(viewer);
  const rotateDrag = createViewerTransformRotateDragController(editor, createInteraction(), {
    axis: 'y',
    degreesPerUnit: 45,
    label: 'rotate-model-y'
  });
  const changes = [];
  rotateDrag.addEventListener('change', (event) => changes.push(event.detail.action));

  rotateDrag.start([0, 0, 0]);
  const moveState = rotateDrag.move([2, 1, 0]);

  assert.deepEqual(viewer.getTransform().euler, [0, 100, 0]);
  assert.equal(editor.getHistoryState().length, 1);
  assert.equal(moveState.drag.angle, 90);
  assert.deepEqual(moveState.drag.eulerDelta, [0, 90, 0]);

  const committed = rotateDrag.commit();

  assert.equal(committed.transform.euler[1], 100);
  assert.deepEqual(changes, ['start', 'move', 'commit']);
  assert.equal(rotateDrag.getState().active, false);
  assert.equal(editor.getHistoryState().length, 2);

  await editor.undo();
  assert.deepEqual(viewer.getTransform().euler, [0, 10, 0]);
});

test('viewer transform rotate drag supports snapping and cancellation', async () => {
  const viewer = createViewer({
    transform: {
      euler: [0, 0, 0],
      position: [0, 0, 0],
      scale: [1, 1, 1]
    }
  });
  const editor = createViewerEditor(viewer, {
    snapping: {
      rotationStep: 15
    }
  });
  const rotateDrag = createViewerTransformRotateDragController(editor, createInteraction(), {
    axis: 'z',
    degreesPerUnit: 20,
    snap: true
  });

  rotateDrag.start([0, 0, 0]);
  rotateDrag.move([1, 0, 0]);

  assert.deepEqual(viewer.getTransform().euler, [0, 0, 15]);
  assert.equal(rotateDrag.getState().drag.angle, 20);
  assert.deepEqual(rotateDrag.getState().drag.eulerDelta, [0, 0, 20]);
  assert.equal(editor.getHistoryState().length, 1);

  await rotateDrag.cancel();

  assert.deepEqual(viewer.getTransform().euler, [0, 0, 0]);
  assert.equal(rotateDrag.getState().active, false);
  assert.equal(editor.getHistoryState().length, 1);
});

test('viewer transform drag input binding wires pointer gestures to commit', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const drag = createViewerTransformDragController(editor, createInteraction(), {
    label: 'bound-drag'
  });
  const target = new FakeTarget();
  const binding = createViewerTransformDragInputBinding(drag, {
    pointerOptions: (_event, action) => action === 'pointer-down'
      ? {
          axis: 'x',
          label: 'bound-drag-x'
        }
      : {
          axis: 'x'
        },
    target
  });
  const changes = [];
  binding.addEventListener('change', (event) => changes.push(event.detail.action));

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0], { pointerId: 7 }));
  target.dispatchEvent(createPointerEvent('pointermove', [1, 2, 3], { pointerId: 7 }));
  target.dispatchEvent(createPointerEvent('pointermove', [9, 9, 9], { pointerId: 8 }));
  target.dispatchEvent(createPointerEvent('pointerup', [2, 5, 6], { pointerId: 7 }));

  assert.deepEqual(viewer.getTransform().position, [2, 0, 0]);
  assert.deepEqual(target.capturedPointers, [7]);
  assert.deepEqual(target.releasedPointers, [7]);
  assert.equal(binding.getState().active, false);
  assert.equal(editor.getHistoryState().length, 2);
  assert.deepEqual(changes, ['pointer-down', 'pointer-move', 'pointer-up']);

  await editor.undo();
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
  binding.dispose();
});

test('viewer transform drag input binding can drive rotate drags', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const rotateDrag = createViewerTransformRotateDragController(editor, createInteraction(), {
    degreesPerUnit: 45,
    label: 'bound-rotate'
  });
  const target = new FakeTarget();
  const binding = createViewerTransformDragInputBinding(rotateDrag, { target });

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0], { pointerId: 13 }));
  target.dispatchEvent(createPointerEvent('pointermove', [1, 0, 0], { pointerId: 13 }));
  target.dispatchEvent(createPointerEvent('pointerup', [2, 0, 0], { pointerId: 13 }));

  assert.deepEqual(viewer.getTransform().euler, [0, 90, 0]);
  assert.deepEqual(target.capturedPointers, [13]);
  assert.deepEqual(target.releasedPointers, [13]);
  assert.equal(binding.getState().active, false);
  assert.equal(editor.getHistoryState().length, 2);

  await editor.undo();
  assert.deepEqual(viewer.getTransform().euler, undefined);
  binding.dispose();
});

test('viewer transform drag input binding can drive scale drags', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const scaleDrag = createViewerTransformScaleDragController(editor, createInteraction(), {
    label: 'bound-scale',
    sensitivity: 0.5
  });
  const target = new FakeTarget();
  const binding = createViewerTransformDragInputBinding(scaleDrag, {
    pointerOptions: (_event, action) => action === 'pointer-down'
      ? {
          label: 'bound-scale-uniform',
          sensitivity: 0.5
        }
      : {
          sensitivity: 0.5
        },
    target
  });

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0], { pointerId: 11 }));
  target.dispatchEvent(createPointerEvent('pointermove', [1, 0, 0], { pointerId: 11 }));
  target.dispatchEvent(createPointerEvent('pointerup', [2, 0, 0], { pointerId: 11 }));

  assert.deepEqual(viewer.getTransform().scale, [2, 2, 2]);
  assert.deepEqual(target.capturedPointers, [11]);
  assert.deepEqual(target.releasedPointers, [11]);
  assert.equal(binding.getState().active, false);
  assert.equal(editor.getHistoryState().length, 2);

  await editor.undo();
  assert.deepEqual(viewer.getTransform().scale, [1, 1, 1]);
  binding.dispose();
});

test('viewer transform drag input binding cancels active drags from keyboard', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const drag = createViewerTransformDragController(editor, createInteraction());
  const target = new FakeTarget();
  const binding = createViewerTransformDragInputBinding(drag, { target });

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0]));
  target.dispatchEvent(createPointerEvent('pointermove', [1, 0, 0]));
  assert.deepEqual(viewer.getTransform().position, [1, 0, 0]);

  const inputTarget = new FakeTarget('input');
  const ignoredEscape = createKeyboardEvent('Escape', { target: inputTarget });
  target.dispatchEvent(ignoredEscape);

  assert.equal(ignoredEscape.defaultPrevented, false);
  assert.equal(binding.getState().active, true);
  assert.deepEqual(viewer.getTransform().position, [1, 0, 0]);

  const escape = createKeyboardEvent('Escape');
  target.dispatchEvent(escape);

  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
  assert.equal(escape.defaultPrevented, true);
  assert.deepEqual(target.releasedPointers, [1]);
  assert.equal(binding.getState().active, false);
  assert.equal(editor.getHistoryState().length, 1);
  binding.dispose();
});

test('viewer transform drag input binding rolls back pointer cancellations', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const drag = createViewerTransformDragController(editor, createInteraction());
  const target = new FakeTarget();
  const binding = createViewerTransformDragInputBinding(drag, { target });
  const changes = [];
  binding.addEventListener('change', (event) => changes.push(event.detail.action));

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0]));
  target.dispatchEvent(createPointerEvent('pointermove', [1, 0, 0]));
  const pointerCancel = createPointerEvent('pointercancel', [1, 0, 0]);
  target.dispatchEvent(pointerCancel);

  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
  assert.equal(pointerCancel.defaultPrevented, true);
  assert.equal(binding.getState().active, false);
  assert.equal(editor.getHistoryState().length, 1);
  assert.deepEqual(target.releasedPointers, [1]);
  assert.deepEqual(changes, ['pointer-down', 'pointer-move', 'pointer-cancel']);
  binding.dispose();
});

test('viewer transform drag input binding can dispose without capturing history', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const drag = createViewerTransformDragController(editor, createInteraction());
  const target = new FakeTarget();
  const binding = createViewerTransformDragInputBinding(drag, { target });

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0]));
  target.dispatchEvent(createPointerEvent('pointermove', [1, 0, 0]));

  const result = binding.dispose({ cancel: false });

  assert.deepEqual(viewer.getTransform().position, [1, 0, 0]);
  assert.equal(result.transform.position[0], 1);
  assert.equal(binding.getState().active, false);
  assert.equal(binding.getState().connected, false);
  assert.equal(editor.getEditSessionState(), null);
  assert.equal(editor.getHistoryState().length, 1);
  assert.deepEqual(target.releasedPointers, [1]);
});

test('viewer transform gesture input binding resolves handle attributes and commits active gestures', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const target = new FakeTarget();
  const handleTarget = target.appendChild(new FakeTarget('button'));
  handleTarget.setAttribute('data-transform-handle', 'translate-z');
  const pointerCalls = [];
  const binding = createViewerTransformGestureInputBinding(editor, interaction, {
    controllerOptions: (_event, handle) => {
      pointerCalls.push(['controller', handle]);
      return {
        label: 'bound-handle'
      };
    },
    pointerOptions: (_event, action, handle) => {
      pointerCalls.push([action, handle]);
      return action === 'pointer-down'
        ? {
            label: 'bound-handle-z'
          }
        : undefined;
    },
    target
  });
  const changes = [];
  binding.addEventListener('change', (event) => changes.push(event.detail.action));

  assert.ok(binding instanceof ViewerTransformGestureInputBinding);

  const noHandle = createPointerEvent('pointerdown', [0, 0, 0], {
    target: new FakeTarget('span')
  });
  target.dispatchEvent(noHandle);
  assert.equal(noHandle.defaultPrevented, false);
  assert.equal(binding.getState().active, false);

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0], {
    pointerId: 17,
    target: handleTarget
  }));
  assert.equal(binding.getState().active, true);
  assert.equal(binding.getState().activeHandleId, 'translate-z');

  target.dispatchEvent(createPointerEvent('pointermove', [1, 2, 3], {
    pointerId: 17,
    target: handleTarget
  }));
  target.dispatchEvent(createPointerEvent('pointerup', [1, 2, 4], {
    pointerId: 17,
    target: handleTarget
  }));

  assert.deepEqual(viewer.getTransform().position, [0, 0, 4]);
  assert.deepEqual(target.capturedPointers, [17]);
  assert.deepEqual(target.releasedPointers, [17]);
  assert.deepEqual(changes, ['pointer-down', 'pointer-move', 'pointer-up']);
  assert.deepEqual(pointerCalls, [
    ['controller', 'translate-z'],
    ['pointer-down', 'translate-z'],
    ['pointer-move', 'translate-z'],
    ['pointer-up', 'translate-z']
  ]);
  assert.equal(binding.getState().active, false);
  assert.equal(binding.getState().activeHandleId, null);
  assert.equal(editor.getHistoryState().length, 2);

  await editor.undo();
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
  binding.dispose();
});

test('viewer transform gesture input binding ignores disabled handle descriptors', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const target = new FakeTarget();
  const binding = createViewerTransformGestureInputBinding(editor, interaction, {
    handle: {
      axis: 'y',
      disabled: true,
      disabledReason: 'Selection is locked',
      id: 'locked-y',
      label: 'Locked Y',
      mode: 'translate'
    },
    target
  });

  const pointerDown = createPointerEvent('pointerdown', [0, 2, 0]);
  target.dispatchEvent(pointerDown);

  assert.equal(pointerDown.defaultPrevented, false);
  assert.equal(binding.getState().active, false);
  assert.equal(binding.getState().activeHandleId, null);
  assert.deepEqual(interaction.calls, []);
  assert.deepEqual(target.capturedPointers, []);
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
  assert.equal(editor.getHistoryState().length, 1);
  binding.dispose();
});

test('viewer transform gesture input binding cancels active resolved gestures', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const target = new FakeTarget();
  const keyboardTarget = new FakeTarget('section');
  const binding = createViewerTransformGestureInputBinding(editor, createInteraction(), {
    controllerOptions: {
      sensitivity: 0.5
    },
    handle: () => 'scale-uniform',
    keyboardTarget,
    target
  });

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0]));
  target.dispatchEvent(createPointerEvent('pointermove', [2, 0, 0]));

  assert.deepEqual(viewer.getTransform().scale, [2, 2, 2]);
  assert.equal(binding.getState().activeHandleId, 'scale-uniform');

  const escape = createKeyboardEvent('Escape');
  keyboardTarget.dispatchEvent(escape);

  assert.equal(escape.defaultPrevented, true);
  assert.deepEqual(viewer.getTransform().scale, [1, 1, 1]);
  assert.deepEqual(target.releasedPointers, [1]);
  assert.equal(binding.getState().active, false);
  assert.equal(binding.getState().activeHandleId, null);
  assert.equal(editor.getHistoryState().length, 1);
  binding.dispose();
});

test('viewer transform handle model normalizes groups and active state', () => {
  const model = createViewerTransformHandleModel({
    activeHandleId: 'custom-scale',
    focusedHandleId: 'custom-y',
    hoveredHandleId: 'custom-y',
    handles: [
      {
        axis: 'y',
        group: 'translate',
        id: 'custom-y',
        label: 'Move Custom Y',
        mode: 'translate',
        order: 20
      },
      {
        axis: 'uniform',
        disabled: true,
        disabledReason: 'Selection is locked',
        group: 'scale',
        id: 'custom-scale',
        label: 'Scale Custom',
        mode: 'scale',
        order: 10
      }
    ]
  });

  assert.deepEqual(model.handles.map((handle) => handle.id), ['custom-scale', 'custom-y']);
  assert.equal(model.activeHandleId, 'custom-scale');
  assert.equal(model.focusedHandleId, 'custom-y');
  assert.equal(model.hoveredHandleId, 'custom-y');
  assert.deepEqual(model.groups, [
    {
      handleIds: ['custom-scale'],
      id: 'scale',
      label: 'scale'
    },
    {
      handleIds: ['custom-y'],
      id: 'translate',
      label: 'translate'
    }
  ]);
  assert.equal(model.handles[0].active, true);
  assert.equal(model.handles[0].ariaDisabled, true);
  assert.equal(model.handles[0].ariaPressed, true);
  assert.equal(model.handles[0].disabled, true);
  assert.equal(model.handles[0].disabledReason, 'Selection is locked');
  assert.equal(model.handles[0].focused, false);
  assert.equal(model.handles[0].hovered, false);
  assert.equal(model.handles[1].active, false);
  assert.equal(model.handles[1].ariaDisabled, false);
  assert.equal(model.handles[1].disabledReason, null);
  assert.equal(model.handles[1].focused, true);
  assert.equal(model.handles[1].hovered, true);

  assert.throws(
    () => createViewerTransformHandleModel({
      handles: [
        { id: 'duplicate', mode: 'translate' },
        { id: 'duplicate', mode: 'scale' }
      ]
    }),
    /Duplicate viewer transform handle id/
  );
});

test('viewer transform handle projection model maps handles to screen points', () => {
  assert.throws(
    () => createViewerTransformHandleProjectionModel({}, {}),
    /requires an interaction controller/
  );

  const model = createViewerTransformHandleModel({
    activeHandleId: 'move-y',
    focusedHandleId: 'scale-uniform',
    hoveredHandleId: 'scale-uniform',
    handles: [
      {
        axis: 'y',
        id: 'move-y',
        mode: 'translate'
      },
      {
        axis: 'uniform',
        direction: [1, 0, 0],
        id: 'scale-uniform',
        mode: 'scale'
      }
    ]
  });
  const projection = createViewerTransformHandleProjectionModel(createProjectionInteraction(), {
    model,
    size: 2,
    transform: {
      position: [1, 2, 3]
    }
  });

  assert.deepEqual(projection.origin, [1, 2, 3]);
  assert.deepEqual(projection.handles.map((handle) => handle.id), ['move-y', 'scale-uniform']);
  assert.deepEqual(projection.handles[0].axisVector, [0, 1, 0]);
  assert.deepEqual(projection.handles[0].point, [1, 4, 3]);
  assert.equal(projection.handles[0].screen.x, 10);
  assert.equal(projection.handles[0].screen.y, 40);
  assert.equal(projection.handles[0].active, true);
  assert.equal(projection.handles[0].ariaDisabled, false);
  assert.equal(projection.handles[0].focused, false);
  assert.equal(projection.handles[0].hovered, false);
  assert.equal(projection.handles[1].focused, true);
  assert.equal(projection.handles[1].hovered, true);
  assert.equal(projection.focusedHandleId, 'scale-uniform');
  assert.equal(projection.hoveredHandleId, 'scale-uniform');
  assert.equal(projection.handles[1].inViewport, false);
  assert.deepEqual(projection.groups.map((group) => group.id), ['translate', 'scale']);

  const visibleProjection = createViewerTransformHandleProjectionModel(createProjectionInteraction(), {
    model,
    size: 2,
    transform: {
      position: [1, 2, 3]
    },
    visibleOnly: true
  });

  assert.deepEqual(visibleProjection.handles.map((handle) => handle.id), ['move-y']);
  assert.deepEqual(visibleProjection.groups, [
    {
      handleIds: ['move-y'],
      id: 'translate',
      label: 'translate'
    }
  ]);

  const directProjection = createViewerTransformHandleProjectionModel(createProjectionInteraction(), {
    handles: [
      {
        axis: 'y',
        id: 'move-y',
        mode: 'translate'
      }
    ],
    hoveredHandleId: 'move-y'
  });

  assert.equal(directProjection.hoveredHandleId, 'move-y');
  assert.equal(directProjection.handles[0].hovered, true);

  const hit = findViewerTransformHandleScreenHit(projection, [12, 42], { radius: 5 });
  assert.equal(hit.handleId, 'move-y');
  assert.equal(hit.handle.id, 'move-y');
  assert.deepEqual(hit.point, [12, 42]);
  assert.equal(Math.round(hit.distance), 3);

  assert.equal(
    findViewerTransformHandleScreenHit(projection, [30, 20], { radius: 1 }),
    null
  );
  assert.equal(
    findViewerTransformHandleScreenHit(projection, [30, 20], { radius: 1, visibleOnly: false }).handleId,
    'scale-uniform'
  );

  const disabledProjection = createViewerTransformHandleProjectionModel(createProjectionInteraction(), {
    handles: [
      {
        axis: 'y',
        disabled: true,
        id: 'disabled-y',
        mode: 'translate'
      }
    ],
    transform: {
      position: [0, 0, 1]
    }
  });

  assert.equal(disabledProjection.handles[0].ariaDisabled, true);
  assert.equal(
    findViewerTransformHandleScreenHit(disabledProjection, [0, 10], { radius: 1 }),
    null
  );
  assert.equal(
    findViewerTransformHandleScreenHit(disabledProjection, { clientX: 0, clientY: 10 }, {
      includeDisabled: true,
      radius: 1
    }).handleId,
    'disabled-y'
  );
});

test('viewer transform handle controller binds custom handle input and exposes active model', async () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = {
    ...createInteraction(),
    ...createProjectionInteraction()
  };
  const controller = createViewerTransformHandleController(editor, interaction, {
    handles: [
      {
        axis: 'y',
        id: 'custom-y',
        label: 'Move Custom Y',
        mode: 'translate'
      }
    ]
  });
  const target = new FakeTarget();
  const handleTarget = target.appendChild(new FakeTarget('button'));
  const changes = [];
  handleTarget.setAttribute('data-transform-handle', 'custom-y');
  controller.addEventListener('change', (event) => changes.push(event.detail.action));

  assert.ok(controller instanceof ViewerTransformHandleController);
  assert.ok(controller.createController('custom-y') instanceof ViewerTransformDragController);
  assert.equal(controller.getModel().handles[0].active, false);
  assert.equal(controller.getModel().handles[0].hovered, false);
  assert.deepEqual(controller.project({ size: 2 }).handles[0].point, [0, 2, 0]);
  assert.equal(controller.hitTest([0, 20], { radius: 1, size: 2 }).handleId, 'custom-y');
  assert.equal(controller.setHoveredHandleId('custom-y').handles[0].hovered, true);
  assert.equal(controller.getModel().hoveredHandleId, 'custom-y');
  assert.equal(controller.project({ size: 2 }).handles[0].hovered, true);
  assert.throws(() => controller.setHoveredHandleId('missing'), /not found/);
  assert.equal(controller.setHoveredHandleId(null).handles[0].hovered, false);
  const hoverHit = controller.updateHoveredHandleFromPointer([0, 20], { radius: 1, size: 2 });
  assert.equal(hoverHit.handleId, 'custom-y');
  assert.equal(controller.getModel().hoveredHandleId, 'custom-y');
  assert.equal(controller.updateHoveredHandleFromPointer([40, 40], { radius: 1, size: 2 }), null);
  assert.equal(controller.getModel().hoveredHandleId, null);
  controller.setHoveredHandleId('custom-y');
  const disabledModel = controller.setHandleDisabled('custom-y', true, 'Selection is locked');
  assert.equal(disabledModel.handles[0].ariaDisabled, true);
  assert.equal(disabledModel.handles[0].disabled, true);
  assert.equal(disabledModel.handles[0].disabledReason, 'Selection is locked');
  assert.equal(disabledModel.hoveredHandleId, null);
  assert.equal(controller.hitTest([0, 20], { radius: 1, size: 2 }), null);
  assert.equal(
    controller.hitTest([0, 20], { includeDisabled: true, radius: 1, size: 2 }).handleId,
    'custom-y'
  );
  assert.equal(
    controller.hitTest([0, 20], { includeDisabled: true, radius: 1, size: 2 }).handle.disabledReason,
    'Selection is locked'
  );
  assert.throws(() => controller.setHandleDisabled('missing'), /not found/);
  const enabledModel = controller.setHandleDisabled('custom-y', false);
  assert.equal(enabledModel.handles[0].ariaDisabled, false);
  assert.equal(enabledModel.handles[0].disabled, false);
  assert.equal(enabledModel.handles[0].disabledReason, null);

  const binding = controller.bindInput(target, {
    pointerOptions: (_event, action) => action === 'pointer-down'
      ? {
          label: 'custom-y-handle'
        }
      : undefined
  });

  target.dispatchEvent(createPointerEvent('pointerdown', [0, 0, 0], {
    pointerId: 23,
    target: handleTarget
  }));

  assert.equal(controller.getModel().activeHandleId, 'custom-y');
  assert.equal(controller.getModel().handles[0].active, true);

  target.dispatchEvent(createPointerEvent('pointermove', [1, 2, 5], {
    pointerId: 23,
    target: handleTarget
  }));
  target.dispatchEvent(createPointerEvent('pointerup', [1, 3, 5], {
    pointerId: 23,
    target: handleTarget
  }));

  assert.deepEqual(viewer.getTransform().position, [0, 3, 0]);
  assert.equal(controller.getModel().activeHandleId, null);
  assert.equal(controller.getModel().handles[0].active, false);
  assert.deepEqual(target.capturedPointers, [23]);
  assert.deepEqual(target.releasedPointers, [23]);
  assert.deepEqual(changes, [
    'hover',
    'hover',
    'hover',
    'hover',
    'hover',
    'handle-disabled',
    'handle-disabled',
    'bind-input',
    'input',
    'input',
    'input'
  ]);
  assert.equal(binding.getState().connected, true);
  assert.equal(editor.getHistoryState().length, 2);

  await editor.undo();
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);

  controller.dispose();
  assert.equal(binding.getState().connected, false);
});

test('viewer transform handle controller tracks focused handle state', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const controller = createViewerTransformHandleController(editor, interaction, {
    handles: [
      {
        axis: 'x',
        id: 'custom-x',
        label: 'Move Custom X',
        mode: 'translate'
      },
      {
        axis: 'y',
        id: 'custom-y',
        label: 'Move Custom Y',
        mode: 'translate'
      }
    ]
  });
  const changes = [];
  const getHandle = (model, id) => model.handles.find((handle) => handle.id === id);
  controller.addEventListener('change', (event) => changes.push(event.detail.action));

  const focusedModel = controller.setFocusedHandleId('custom-y');
  assert.equal(focusedModel.focusedHandleId, 'custom-y');
  assert.equal(controller.getFocusedHandle().id, 'custom-y');
  const commands = {
    canRunCalls: [],
    runCalls: [],
    canRun(command, options) {
      this.canRunCalls.push({ command, options });
      return command === 'nudge-model';
    },
    run(command, options) {
      this.runCalls.push({ command, options });
      return { command, options };
    }
  };
  assert.deepEqual(controller.createFocusedHandleCommand({
    direction: -1,
    snap: true
  }), {
    command: 'nudge-model',
    commandId: 'nudge-model',
    options: {
      axis: 'y',
      direction: -1,
      snap: true
    }
  });
  assert.equal(controller.canRunFocusedHandleCommand(commands, { direction: -1 }), true);
  assert.deepEqual(commands.canRunCalls[0], {
    command: 'nudge-model',
    options: {
      axis: 'y',
      direction: -1
    }
  });
  assert.deepEqual(controller.runFocusedHandleCommand(commands, { direction: 1 }), {
    command: 'nudge-model',
    options: {
      axis: 'y',
      direction: 1
    }
  });
  assert.deepEqual(commands.runCalls[0], {
    command: 'nudge-model',
    options: {
      axis: 'y',
      direction: 1
    }
  });
  assert.equal(getHandle(focusedModel, 'custom-y').focused, true);
  assert.equal(getHandle(focusedModel, 'custom-x').focused, false);
  assert.deepEqual(changes, ['focus']);
  controller.setFocusedHandleId('custom-y');
  assert.deepEqual(changes, ['focus']);
  assert.throws(() => controller.setFocusedHandleId('missing'), /not found/);

  const disabledModel = controller.setHandleDisabled('custom-y', true, 'Selection is locked');
  assert.equal(disabledModel.focusedHandleId, null);
  assert.equal(controller.getFocusedHandle(), null);
  assert.equal(controller.createFocusedHandleCommand(), null);
  assert.equal(controller.canRunFocusedHandleCommand(commands), false);
  assert.equal(controller.runFocusedHandleCommand(commands), null);
  assert.equal(controller.canRunFocusedHandleCommand(null), false);
  assert.equal(controller.runFocusedHandleCommand(null), null);
  assert.equal(getHandle(disabledModel, 'custom-y').focused, false);
  assert.throws(() => controller.setFocusedHandleId('custom-y'), /disabled/);

  controller.setHandleDisabled('custom-y', false);
  controller.setFocusedHandleId('custom-y');
  const batchDisabledModel = controller.setHandlesDisabled({
    'custom-y': true
  });
  assert.equal(batchDisabledModel.focusedHandleId, null);

  controller.setHandles([
    {
      axis: 'x',
      id: 'custom-x',
      label: 'Move Custom X',
      mode: 'translate'
    },
    {
      axis: 'y',
      id: 'custom-y',
      label: 'Move Custom Y',
      mode: 'translate'
    }
  ]);
  controller.setFocusedHandleId('custom-y');
  const removedFocusModel = controller.setHandles([
    {
      axis: 'x',
      id: 'custom-x',
      label: 'Move Custom X',
      mode: 'translate'
    }
  ]);
  assert.equal(removedFocusModel.focusedHandleId, null);
  assert.equal(changes.includes('focus'), true);
  assert.equal(changes.includes('handle-disabled'), true);
  assert.equal(changes.includes('handles-disabled'), true);
  assert.equal(changes.includes('handles'), true);
});

test('viewer transform handle controller focuses adjacent enabled handles', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const controller = createViewerTransformHandleController(editor, interaction, {
    handles: [
      {
        axis: 'x',
        id: 'custom-x',
        label: 'Move Custom X',
        mode: 'translate',
        order: 0
      },
      {
        axis: 'y',
        disabled: true,
        id: 'custom-y',
        label: 'Move Custom Y',
        mode: 'translate',
        order: 1
      },
      {
        axis: 'z',
        id: 'custom-z',
        label: 'Move Custom Z',
        mode: 'translate',
        order: 2
      }
    ]
  });
  const changes = [];
  controller.addEventListener('change', (event) => changes.push(event.detail.action));

  assert.equal(controller.focusAdjacentHandle().focusedHandleId, 'custom-x');
  assert.equal(controller.focusAdjacentHandle().focusedHandleId, 'custom-z');
  assert.equal(controller.focusAdjacentHandle().focusedHandleId, 'custom-x');
  assert.equal(controller.focusAdjacentHandle(-1, { wrap: false }).focusedHandleId, 'custom-x');
  assert.equal(controller.focusAdjacentHandle(-1).focusedHandleId, 'custom-z');
  assert.equal(controller.focusAdjacentHandle(0).focusedHandleId, 'custom-z');
  assert.equal(controller.focusAdjacentHandle(1, { wrap: false }).focusedHandleId, 'custom-z');

  controller.setHandlesDisabled({
    'custom-x': true,
    'custom-z': true
  });

  assert.equal(controller.focusAdjacentHandle().focusedHandleId, null);
  assert.deepEqual(changes.filter((action) => action === 'focus').length, 4);
});

test('viewer transform handle keyboard binding focuses handles from shortcuts', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const target = new FakeTarget();
  const inputTarget = new FakeTarget('input');
  const controller = createViewerTransformHandleController(editor, interaction, {
    handles: [
      {
        axis: 'x',
        id: 'custom-x',
        label: 'Move Custom X',
        mode: 'translate',
        order: 0
      },
      {
        axis: 'y',
        disabled: true,
        id: 'custom-y',
        label: 'Move Custom Y',
        mode: 'translate',
        order: 1
      },
      {
        axis: 'z',
        id: 'custom-z',
        label: 'Move Custom Z',
        mode: 'translate',
        order: 2
      }
    ]
  });
  const binding = createViewerTransformHandleKeyboardBinding(controller, {
    shortcuts: {
      ArrowRight: false,
      KeyP: {
        offset: -1,
        wrap: true
      }
    },
    target,
    wrap: false
  });
  const shortcuts = [];
  binding.addEventListener('change', (event) => {
    if (event.detail.action === 'shortcut') {
      shortcuts.push(event.detail);
    }
  });

  assert.ok(binding instanceof ViewerTransformHandleKeyboardBinding);
  assert.equal(binding.getState().shortcuts.ArrowRight, undefined);
  assert.equal(binding.getState().shortcuts.Tab.shiftOffset, -1);

  target.dispatchEvent(createKeyboardEvent('ArrowRight'));
  assert.equal(controller.getModel().focusedHandleId, null);

  const arrowDown = createKeyboardEvent('ArrowDown');
  target.dispatchEvent(arrowDown);
  assert.equal(controller.getModel().focusedHandleId, 'custom-x');
  assert.equal(arrowDown.defaultPrevented, true);

  target.dispatchEvent(createKeyboardEvent('Tab', { shiftKey: true }));
  assert.equal(controller.getModel().focusedHandleId, 'custom-x');

  target.dispatchEvent(createKeyboardEvent('Tab'));
  assert.equal(controller.getModel().focusedHandleId, 'custom-z');

  target.dispatchEvent(createKeyboardEvent('Tab'));
  assert.equal(controller.getModel().focusedHandleId, 'custom-z');

  target.dispatchEvent(createKeyboardEvent('KeyP'));
  assert.equal(controller.getModel().focusedHandleId, 'custom-x');

  const ignoredInput = createKeyboardEvent('KeyP', { target: inputTarget });
  assert.equal(binding.handleKeyDown(ignoredInput), null);
  assert.equal(ignoredInput.defaultPrevented, false);
  assert.equal(controller.getModel().focusedHandleId, 'custom-x');

  binding.dispose();
  target.dispatchEvent(createKeyboardEvent('Tab'));
  assert.equal(binding.getState().connected, false);
  assert.equal(controller.getModel().focusedHandleId, 'custom-x');
  assert.deepEqual(shortcuts.map((detail) => detail.offset), [1, -1, 1, 1, -1]);
});

test('viewer transform handle command keyboard binding runs focused handle shortcuts', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const target = new FakeTarget();
  const inputTarget = new FakeTarget('input');
  const controller = createViewerTransformHandleController(editor, interaction);
  const commandEvents = new EventTarget();
  const commands = Object.assign(commandEvents, {
    canRunCalls: [],
    enabled: true,
    runCalls: [],
    canRun(command, options) {
      this.canRunCalls.push({ command, options });
      return this.enabled && command === 'scale-model';
    },
    run(command, options) {
      this.runCalls.push({ command, options });
      return { command, options };
    }
  });
  const binding = createViewerTransformHandleCommandKeyboardBinding(controller, commands, {
    shortcuts: {
      Equal: {
        direction: 1,
        snap: true
      },
      KeyX: false,
      Minus: {
        direction: -1
      }
    },
    target
  });
  const changes = [];
  binding.addEventListener('change', (event) => changes.push(event.detail));

  assert.ok(binding instanceof ViewerTransformHandleCommandKeyboardBinding);
  assert.deepEqual(binding.getState().shortcuts.Equal, {
    direction: 1,
    snap: true
  });

  target.dispatchEvent(createKeyboardEvent('KeyX'));
  assert.equal(commands.runCalls.length, 0);

  const noFocus = createKeyboardEvent('Equal');
  target.dispatchEvent(noFocus);
  assert.equal(noFocus.defaultPrevented, false);
  assert.equal(commands.runCalls.length, 0);

  controller.setFocusedHandleId('scale-x');
  const plus = createKeyboardEvent('Equal');
  target.dispatchEvent(plus);
  assert.equal(plus.defaultPrevented, true);
  assert.deepEqual(commands.canRunCalls.at(-1), {
    command: 'scale-model',
    options: {
      axis: 'x',
      direction: 1,
      snap: true
    }
  });
  assert.deepEqual(commands.runCalls.at(-1), {
    command: 'scale-model',
    options: {
      axis: 'x',
      direction: 1,
      snap: true
    }
  });

  const minus = createKeyboardEvent('Minus');
  assert.deepEqual(binding.handleKeyDown(minus), {
    command: 'scale-model',
    options: {
      axis: 'x',
      direction: -1
    }
  });
  assert.equal(minus.defaultPrevented, true);

  const ignoredInput = createKeyboardEvent('Equal', { target: inputTarget });
  assert.equal(binding.handleKeyDown(ignoredInput), null);
  assert.equal(ignoredInput.defaultPrevented, false);

  commands.enabled = false;
  const disabled = createKeyboardEvent('Equal');
  target.dispatchEvent(disabled);
  assert.equal(disabled.defaultPrevented, false);
  assert.equal(commands.runCalls.length, 2);

  assert.equal(binding.setShortcuts({ KeyR: { direction: 1 } }).shortcuts.KeyR.direction, 1);
  commandEvents.dispatchEvent(new Event('change'));
  assert.equal(changes.at(-1).action, 'commands');

  binding.dispose();
  commands.enabled = true;
  target.dispatchEvent(createKeyboardEvent('KeyR'));
  assert.equal(binding.getState().connected, false);
  assert.equal(commands.runCalls.length, 2);
  assert.deepEqual(
    changes.filter((detail) => detail.action === 'shortcut').map((detail) => detail.shortcut),
    ['Equal', 'Minus']
  );
});

test('viewer transform handle controller batches disabled handle updates', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const controller = createViewerTransformHandleController(editor, interaction, {
    handles: [
      {
        axis: 'x',
        id: 'custom-x',
        label: 'Move Custom X',
        mode: 'translate'
      },
      {
        axis: 'y',
        id: 'custom-y',
        label: 'Move Custom Y',
        mode: 'translate'
      },
      {
        axis: 'z',
        id: 'custom-z',
        label: 'Move Custom Z',
        mode: 'translate'
      }
    ]
  });
  const changes = [];
  const getHandle = (model, id) => model.handles.find((handle) => handle.id === id);
  controller.addEventListener('change', (event) => changes.push(event.detail));

  controller.setHoveredHandleId('custom-y');
  changes.length = 0;

  const disabledModel = controller.setHandlesDisabled({
    'custom-x': {
      disabled: true,
      disabledReason: 'Selection is locked'
    },
    'custom-y': {
      disabledReason: 'Mode cannot move Y'
    }
  });

  assert.equal(getHandle(disabledModel, 'custom-x').disabled, true);
  assert.equal(getHandle(disabledModel, 'custom-x').ariaDisabled, true);
  assert.equal(getHandle(disabledModel, 'custom-x').disabledReason, 'Selection is locked');
  assert.equal(getHandle(disabledModel, 'custom-y').disabled, true);
  assert.equal(getHandle(disabledModel, 'custom-y').ariaDisabled, true);
  assert.equal(getHandle(disabledModel, 'custom-y').disabledReason, 'Mode cannot move Y');
  assert.equal(disabledModel.hoveredHandleId, null);
  assert.deepEqual(changes.map((change) => change.action), ['handles-disabled']);
  assert.deepEqual(changes[0].handles, [
    {
      disabled: true,
      disabledReason: 'Selection is locked',
      handleId: 'custom-x'
    },
    {
      disabled: true,
      disabledReason: 'Mode cannot move Y',
      handleId: 'custom-y'
    }
  ]);

  const unchangedModel = controller.setHandlesDisabled({
    'custom-x': {
      disabled: true,
      disabledReason: 'Selection is locked'
    }
  });
  assert.equal(getHandle(unchangedModel, 'custom-x').disabled, true);
  assert.equal(changes.length, 1);

  const enabledModel = controller.setHandlesDisabled({
    'custom-x': false,
    'custom-y': {
      disabled: false,
      disabledReason: 'ignored when enabled'
    }
  });

  assert.equal(getHandle(enabledModel, 'custom-x').disabled, false);
  assert.equal(getHandle(enabledModel, 'custom-x').ariaDisabled, false);
  assert.equal(getHandle(enabledModel, 'custom-x').disabledReason, null);
  assert.equal(getHandle(enabledModel, 'custom-y').disabled, false);
  assert.equal(getHandle(enabledModel, 'custom-y').ariaDisabled, false);
  assert.equal(getHandle(enabledModel, 'custom-y').disabledReason, null);
  assert.equal(changes.length, 2);

  assert.throws(
    () => controller.setHandlesDisabled({
      'custom-z': true,
      missing: true
    }),
    /not found/
  );
  assert.equal(getHandle(controller.getModel(), 'custom-z').disabled, false);
  assert.throws(() => controller.setHandlesDisabled(null), /must be an object/);
});

test('viewer transform handle controller skips disabled handles in bound input', () => {
  const viewer = createViewer();
  const editor = createViewerEditor(viewer);
  const interaction = createInteraction();
  const controller = createViewerTransformHandleController(editor, interaction, {
    handles: [
      {
        axis: 'y',
        disabled: true,
        disabledReason: 'Selection is locked',
        id: 'custom-y',
        label: 'Move Custom Y',
        mode: 'translate'
      }
    ]
  });
  const target = new FakeTarget();
  const handleTarget = target.appendChild(new FakeTarget('button'));
  handleTarget.setAttribute('data-transform-handle', 'custom-y');
  const binding = controller.bindInput(target);

  const disabledDown = createPointerEvent('pointerdown', [0, 0, 0], {
    pointerId: 29,
    target: handleTarget
  });
  target.dispatchEvent(disabledDown);

  assert.equal(disabledDown.defaultPrevented, false);
  assert.equal(binding.getState().active, false);
  assert.equal(binding.getState().activeHandleId, null);
  assert.deepEqual(target.capturedPointers, []);
  assert.deepEqual(interaction.calls, []);
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
  assert.throws(() => controller.createController('custom-y'), /disabled/);

  const enabledModel = controller.setHandleDisabled('custom-y', false);
  assert.equal(enabledModel.handles[0].disabled, false);
  assert.equal(enabledModel.handles[0].disabledReason, null);

  const enabledDown = createPointerEvent('pointerdown', [0, 0, 0], {
    pointerId: 30,
    target: handleTarget
  });
  target.dispatchEvent(enabledDown);

  assert.equal(enabledDown.defaultPrevented, true);
  assert.equal(binding.getState().active, true);
  assert.equal(binding.getState().activeHandleId, 'custom-y');

  target.dispatchEvent(createPointerEvent('pointermove', [0, 1, 0], {
    pointerId: 30,
    target: handleTarget
  }));
  target.dispatchEvent(createPointerEvent('pointerup', [0, 2, 0], {
    pointerId: 30,
    target: handleTarget
  }));

  assert.deepEqual(viewer.getTransform().position, [0, 2, 0]);
  assert.deepEqual(target.capturedPointers, [30]);
  assert.deepEqual(target.releasedPointers, [30]);
  assert.equal(editor.getHistoryState().length, 2);
  binding.dispose();
});

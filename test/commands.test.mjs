import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_VIEWER_COMMANDS,
  createViewerCommandController,
  createViewerCommandInputBinding
} from '../src/commands.js';
import { createViewerSession } from '../src/session.js';

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function createViewer(initialState = {
  camera: {
    fov: 60,
    position: [0, 2, 5],
    target: [0, 0, 0]
  },
  renderer: 'test',
  source: {
    url: '/assets/start.sog'
  },
  transform: {
    position: [0, 0, 0],
    scale: [1, 1, 1]
  },
  version: 1
}) {
  let state = cloneValue(initialState);
  const loadedSources = [];
  const appliedStates = [];

  return {
    appliedStates,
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
    loadedSources,
    async applyState(nextState, options) {
      appliedStates.push({
        options: cloneValue(options),
        state: cloneValue(nextState)
      });
      state = {
        ...state,
        ...cloneValue(nextState)
      };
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
    async load(source) {
      loadedSources.push(cloneValue(source));
      state.source = cloneValue(source);
      return source;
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
    }
  };
}

class FakeKeyboardTarget extends EventTarget {
  constructor(tagName = 'section') {
    super();
    this.isContentEditable = false;
    this.tagName = tagName.toUpperCase();
  }
}

function createKeyboardEvent(key, options = {}) {
  const { target, ...eventOptions } = options;
  const event = new Event('keydown', {
    bubbles: true,
    cancelable: true
  });

  Object.assign(event, {
    altKey: false,
    code: key.length === 1 ? `Key${key.toUpperCase()}` : key,
    ctrlKey: false,
    key,
    metaKey: false,
    shiftKey: false,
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

test('viewer command controller exposes default workspace commands', () => {
  const session = createViewerSession(createViewer());
  const commands = session.commands.list();

  assert.deepEqual(DEFAULT_VIEWER_COMMANDS.map((command) => command.id), [
    'undo',
    'redo',
    'save-preset',
    'frame-active-selection',
    'nudge-model',
    'rotate-model',
    'scale-model',
    'nudge-camera',
    'commit-edit-session',
    'cancel-edit-session',
    'load-active-asset',
    'apply-active-camera-path',
    'play-active-camera-path',
    'pause-camera-path',
    'clear-tool-pointers',
    'export-session'
  ]);
  assert.equal(commands.find((command) => command.id === 'undo').enabled, false);
  assert.equal(commands.find((command) => command.id === 'save-preset').enabled, true);
  assert.equal(commands.find((command) => command.id === 'export-session').group, 'workspace');
  assert.equal(session.getState().commands.length, DEFAULT_VIEWER_COMMANDS.length);
});

test('viewer command controller runs snap-aware edit commands', () => {
  const viewer = createViewer({
    camera: {
      fov: 60,
      position: [0, 2, 5],
      target: [0, 0, 0]
    },
    renderer: 'test',
    transform: {
      euler: [0, 0, 0],
      position: [0, 0, 0],
      scale: [1, 1, 1]
    },
    version: 1
  });
  const session = createViewerSession(viewer, {
    editorOptions: {
      snapping: {
        cameraStep: 0.5,
        positionStep: 0.25,
        rotationStep: 15,
        scaleStep: 0.25
      }
    }
  });

  session.commands.run('nudge-model', { snap: true });
  session.commands.run('rotate-model', { snap: true });
  session.commands.run('scale-model', { snap: true });
  session.commands.run('nudge-camera', { snap: true });

  assert.deepEqual(viewer.getTransform(), {
    euler: [0, 15, 0],
    position: [0.25, 0, 0],
    scale: [1.25, 1.25, 1.25]
  });
  assert.deepEqual(viewer.getCamera(), {
    fov: 60,
    position: [0, 2, 4.5],
    target: [0, 0, -0.5]
  });

  session.commands.run('nudge-model', {
    amount: 0.5,
    axis: 'z',
    direction: -1,
    snap: true
  });

  assert.deepEqual(viewer.getTransform().position, [0.25, 0, -0.5]);
  session.commands.run('scale-model', {
    axis: 'z',
    direction: -1,
    snap: true
  });
  assert.deepEqual(viewer.getTransform().scale, [1.25, 1.25, 1]);
  session.commands.run('scale-model', {
    axis: 'x',
    factor: 2
  });
  assert.deepEqual(viewer.getTransform().scale, [2.5, 1.25, 1]);
  assert.equal(session.commands.canRun('undo'), true);
});

test('viewer command controller commits and cancels active edit sessions', async () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);

  assert.equal(session.commands.canRun('commit-edit-session'), false);
  assert.equal(session.commands.canRun('cancel-edit-session'), false);

  const editSession = session.editor.beginEditSession('drag-model');
  editSession.preview((editor) => {
    editor.translate([1, 0, 0]);
  });

  assert.equal(session.commands.canRun('commit-edit-session'), true);
  assert.equal(session.commands.canRun('cancel-edit-session'), true);
  assert.equal(session.getState().editSession.dirty, true);

  const committed = session.commands.run('commit-edit-session');

  assert.equal(committed.transform.position[0], 1);
  assert.equal(session.getState().editSession, null);
  assert.equal(session.commands.canRun('commit-edit-session'), false);
  assert.equal(session.commands.canRun('undo'), true);

  await session.commands.run('undo');
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);

  session.editor.beginEditSession('camera-drag')
    .preview((editor) => {
      editor.moveCamera([2, 0, 0]);
    });

  await session.commands.run('cancel-edit-session', {
    applyOptions: {
      load: false
    }
  });

  assert.equal(session.getState().editSession, null);
  assert.deepEqual(viewer.getCamera().position, [0, 2, 5]);
  assert.equal(viewer.appliedStates.at(-1).options.load, false);

  session.toolbar.activate('measure-distance');
  session.tools.pointerClick([100, 50]);
  assert.equal(session.tools.getState().pendingCount, 1);

  const keyboardTarget = new FakeKeyboardTarget();
  const binding = createViewerCommandInputBinding(session.commands, { keyboardTarget });
  session.editor.beginEditSession('drag-again')
    .preview((editor) => {
      editor.translate([1, 0, 0]);
    });
  assert.equal(binding.getState().shortcuts.escape, 'cancel-edit-session');

  keyboardTarget.dispatchEvent(createKeyboardEvent('Escape'));

  assert.equal(session.getState().editSession, null);
  assert.equal(session.tools.getState().pendingCount, 1);
  binding.dispose();
});

test('viewer command controller runs built-in commands and updates availability', async () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);
  const changes = [];
  session.commands.addEventListener('change', (event) => changes.push(event.detail.action));

  const preset = session.commands.run('save-preset', {
    id: 'hero',
    name: 'Hero'
  });
  session.editor.translate([1, 0, 0]);

  assert.equal(preset.id, 'hero');
  assert.equal(session.commands.canRun('undo'), true);

  await session.commands.run('undo');

  assert.equal(session.commands.canRun('redo'), true);
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
  assert.equal(changes.includes('before-run'), true);
  assert.equal(changes.includes('run'), true);
});

test('viewer command controller frames selections and loads active catalog assets', async () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);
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
      url: '/assets/sample.sog'
    },
    streaming: false,
    url: '/assets/sample.sog',
    viewerOptions: {
      splatBudgetMode: 'limit'
    },
    warnings: []
  };

  assert.equal(session.commands.canRun('frame-active-selection'), false);
  session.selections.set({
    bounds: {
      center: [0, 0, 0],
      size: [2, 2, 2]
    },
    id: 'box'
  });
  assert.equal(session.commands.canRun('frame-active-selection'), true);

  session.commands.run('frame-active-selection', {
    capture: false
  });
  assert.ok(viewer.getCamera().position[2] > 0);

  session.assets.set({
    id: 'sample',
    renderer: 'playcanvas',
    url: '/assets/sample.sog'
  });

  const loadedPlan = await session.commands.run('load-active-asset', {
    planner: async (input, options) => {
      assert.equal(input, '/assets/sample.sog');
      assert.deepEqual(options, { renderer: 'playcanvas' });
      return plan;
    }
  });

  assert.equal(loadedPlan, plan);
  assert.deepEqual(viewer.loadedSources, [plan.source]);
  assert.equal(viewer.getState().options.splatBudgetMode, 'limit');
});

test('viewer command controller applies active camera paths', () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);

  assert.equal(session.commands.canRun('apply-active-camera-path'), false);
  session.cameraPaths.set({
    id: 'tour',
    keyframes: [
      {
        camera: {
          fov: 60,
          position: [0, 2, 5],
          target: [0, 0, 0]
        },
        time: 0
      },
      {
        camera: {
          fov: 45,
          position: [6, 2, 0],
          target: [0, 0, 0]
        },
        time: 6
      }
    ]
  });

  assert.equal(session.commands.canRun('apply-active-camera-path'), true);
  session.commands.run('apply-active-camera-path', {
    capture: false,
    time: 3
  });
  assert.deepEqual(viewer.getCamera().position, [3, 2, 2.5]);
});

test('viewer command controller plays and pauses active camera paths', () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer, {
    cameraPathPlayerOptions: {
      requestFrame: false
    }
  });

  assert.equal(session.commands.canRun('play-active-camera-path'), false);
  assert.equal(session.commands.canRun('pause-camera-path'), false);
  session.cameraPaths.set({
    id: 'tour',
    keyframes: [
      {
        camera: {
          position: [0, 2, 5],
          target: [0, 0, 0]
        },
        time: 0
      },
      {
        camera: {
          position: [6, 2, 0],
          target: [0, 0, 0]
        },
        time: 6
      }
    ]
  });

  assert.equal(session.commands.canRun('play-active-camera-path'), true);
  const playState = session.commands.run('play-active-camera-path', {
    startTime: 2
  });
  assert.equal(playState.playing, true);
  assert.equal(session.commands.canRun('pause-camera-path'), true);
  assert.deepEqual(viewer.getCamera().position, [2, 2, 10 / 3]);

  const pauseState = session.commands.run('pause-camera-path');
  assert.equal(pauseState.playing, false);
  assert.equal(session.commands.canRun('pause-camera-path'), false);
});

test('viewer command controller cancels pending tool gestures and exports sessions', () => {
  const session = createViewerSession(createViewer());

  session.toolbar.activate('measure-distance');
  session.tools.pointerClick([100, 50]);
  assert.equal(session.commands.canRun('clear-tool-pointers'), true);

  const toolState = session.commands.run('clear-tool-pointers');
  assert.equal(toolState.pendingCount, 0);
  assert.equal(session.commands.canRun('clear-tool-pointers'), false);

  const exported = session.commands.run('export-session');
  assert.equal(exported.version, 1);
  assert.equal(exported.viewer.renderer, 'test');
});

test('viewer command controller supports custom registration and errors', () => {
  const session = createViewerSession(createViewer());
  const commands = createViewerCommandController(session, {
    commands: []
  });
  const changes = [];
  commands.addEventListener('change', (event) => changes.push(event.detail));

  commands.register({
    enabled: false,
    id: 'disabled',
    label: 'Disabled',
    run: () => 'nope'
  });
  commands.register({
    id: 'custom',
    label: 'Custom',
    run: (_session, options) => options.value
  });

  assert.equal(commands.get('disabled').enabled, false);
  assert.throws(() => commands.run('disabled'), /Viewer command is disabled/);
  assert.equal(commands.run('custom', { value: 42 }), 42);
  assert.equal(commands.unregister('custom'), true);
  assert.equal(commands.get('custom'), null);
  assert.equal(changes.some((event) => event.action === 'error' && event.id === 'disabled'), true);

  assert.throws(
    () => createViewerCommandController({}, { commands: [] }),
    /requires a session with getState/
  );
  assert.throws(
    () => commands.register({ id: 'bad' }),
    /requires run/
  );
});

test('viewer command input binding runs enabled shortcuts and refreshes dynamically', () => {
  const viewer = createViewer();
  const session = createViewerSession(viewer);
  const keyboardTarget = new FakeKeyboardTarget();
  const binding = createViewerCommandInputBinding(session.commands, {
    keyboardTarget
  });
  const shortcutEvents = [];
  binding.addEventListener('change', (event) => {
    if (event.detail.action === 'shortcut') {
      shortcutEvents.push(event.detail);
    }
  });

  keyboardTarget.dispatchEvent(createKeyboardEvent('s', {
    metaKey: true
  }));
  assert.equal(session.presets.getState().length, 1);
  assert.equal(shortcutEvents[0].command.id, 'save-preset');
  assert.equal(binding.getState().shortcuts['mod+s'], 'save-preset');

  session.editor.translate([1, 0, 0]);
  assert.equal(binding.getState().shortcuts['mod+z'], 'undo');

  const undoEvent = createKeyboardEvent('z', {
    ctrlKey: true
  });
  keyboardTarget.dispatchEvent(undoEvent);

  assert.equal(undoEvent.defaultPrevented, true);
  assert.deepEqual(viewer.getTransform().position, [0, 0, 0]);
  assert.equal(binding.getState().connected, true);
});

test('viewer command input binding runs custom shortcuts with command options', () => {
  const viewer = createViewer({
    camera: {
      fov: 60,
      position: [0, 2, 5],
      target: [0, 0, 0]
    },
    renderer: 'test',
    transform: {
      euler: [0, 0, 0],
      position: [0, 0, 0],
      scale: [1, 1, 1]
    },
    version: 1
  });
  const session = createViewerSession(viewer, {
    editorOptions: {
      snapping: {
        positionStep: 0.25
      }
    }
  });
  const keyboardTarget = new FakeKeyboardTarget();
  const binding = createViewerCommandInputBinding(session.commands, {
    keyboardTarget,
    shortcuts: {
      ArrowRight: {
        command: 'nudge-model',
        options: {
          axis: 'x',
          snap: true
        }
      },
      'shift+ArrowRight': {
        command: 'nudge-model',
        options: {
          amount: 0.5,
          axis: 'x',
          snap: true
        }
      }
    }
  });
  const shortcutEvents = [];
  binding.addEventListener('change', (event) => {
    if (event.detail.action === 'shortcut') {
      shortcutEvents.push(event.detail);
    }
  });

  const rightEvent = createKeyboardEvent('ArrowRight');
  keyboardTarget.dispatchEvent(rightEvent);
  assert.equal(rightEvent.defaultPrevented, true);
  assert.deepEqual(viewer.getTransform().position, [0.25, 0, 0]);
  assert.equal(binding.getState().shortcuts.ArrowRight, 'nudge-model');
  assert.equal(shortcutEvents[0].options.axis, 'x');

  keyboardTarget.dispatchEvent(createKeyboardEvent('ArrowRight', {
    shiftKey: true
  }));
  assert.deepEqual(viewer.getTransform().position, [0.75, 0, 0]);

  binding.setShortcuts({
    ArrowLeft: {
      command: 'nudge-model',
      options: {
        amount: 0.5,
        axis: 'x',
        direction: -1,
        snap: true
      }
    }
  });
  keyboardTarget.dispatchEvent(createKeyboardEvent('ArrowLeft'));
  assert.deepEqual(viewer.getTransform().position, [0.25, 0, 0]);
});

test('viewer command input binding ignores disabled commands, editable targets, and disconnects', () => {
  const session = createViewerSession(createViewer());
  const keyboardTarget = new FakeKeyboardTarget();
  const binding = createViewerCommandInputBinding(session.commands, {
    keyboardTarget
  });
  const input = new FakeKeyboardTarget('input');

  const disabledUndo = createKeyboardEvent('z', {
    metaKey: true
  });
  keyboardTarget.dispatchEvent(disabledUndo);
  assert.equal(disabledUndo.defaultPrevented, false);

  binding.handleKeyDown(createKeyboardEvent('s', {
    metaKey: true,
    target: input
  }));
  assert.equal(session.presets.getState().length, 0);

  binding.dispose();
  keyboardTarget.dispatchEvent(createKeyboardEvent('s', {
    metaKey: true
  }));
  assert.equal(binding.getState().connected, false);
  assert.equal(session.presets.getState().length, 0);
});

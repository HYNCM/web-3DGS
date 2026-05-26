import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerAnnotationStore } from '../src/annotations.js';
import { createViewerInteractionController } from '../src/interactions.js';
import { createViewerMeasurementStore } from '../src/measurements.js';
import { createViewerSelectionStore } from '../src/selections.js';
import { createViewerToolInputBinding } from '../src/tool-bindings.js';
import { createViewerToolController } from '../src/tools.js';

class FakeElement extends EventTarget {
  constructor(tagName = 'canvas') {
    super();
    this.capturedPointers = [];
    this.clientHeight = 100;
    this.clientWidth = 200;
    this.isContentEditable = false;
    this.releasedPointers = [];
    this.tagName = tagName.toUpperCase();
  }

  getBoundingClientRect() {
    return {
      height: 100,
      left: 0,
      top: 0,
      width: 200
    };
  }

  setPointerCapture(pointerId) {
    this.capturedPointers.push(pointerId);
  }

  releasePointerCapture(pointerId) {
    this.releasedPointers.push(pointerId);
  }
}

function createPointerEvent(type, options = {}) {
  const event = new Event(type, {
    bubbles: true,
    cancelable: true
  });

  Object.assign(event, {
    button: 0,
    clientX: 100,
    clientY: 50,
    pointerId: 1,
    ...options
  });

  return event;
}

function createKeyboardEvent(key, options = {}) {
  const event = new Event('keydown', {
    bubbles: true,
    cancelable: true
  });

  Object.assign(event, {
    code: key,
    key,
    ...options
  });

  return event;
}

function createFixture(toolOptions) {
  const target = new FakeElement();
  const keyboardTarget = new FakeElement('section');
  const annotations = createViewerAnnotationStore();
  const measurements = createViewerMeasurementStore();
  const selections = createViewerSelectionStore();
  const viewer = {
    canvas: target,
    getCamera() {
      return {
        fov: 90,
        position: [0, 10, 10],
        target: [0, 0, 0]
      };
    }
  };
  const interaction = createViewerInteractionController(viewer, {
    annotationStore: annotations,
    measurementStore: measurements,
    selectionStore: selections,
    viewport: target
  });
  const tools = createViewerToolController(interaction, toolOptions);

  return {
    annotations,
    keyboardTarget,
    measurements,
    selections,
    target,
    tools
  };
}

test('viewer tool input binding routes click tools to the controller', () => {
  const { annotations, target, tools } = createFixture({
    activeTool: 'annotate'
  });
  const binding = createViewerToolInputBinding(tools, {
    pointerOptions: () => ({
      annotation: {
        id: 'click-note',
        tags: ['bound']
      }
    }),
    target
  });
  const event = createPointerEvent('click');

  target.dispatchEvent(event);

  assert.equal(event.defaultPrevented, true);
  assert.equal(annotations.get('click-note').id, 'click-note');
  assert.deepEqual(annotations.get('click-note').tags, ['bound']);
  assert.equal(binding.getState().connected, true);
});

test('viewer tool input binding routes drag selections and captures pointers', () => {
  const { selections, target, tools } = createFixture();
  tools.setTool('select-bounds', {
    selection: {
      id: 'drag-region'
    }
  });
  const binding = createViewerToolInputBinding(tools, {
    pointerOptions: (_, action) => action === 'pointer-up' ? { padding: [1, 0, 1] } : undefined,
    target
  });

  target.dispatchEvent(createPointerEvent('pointerdown', {
    clientX: 100,
    clientY: 50,
    pointerId: 7
  }));
  target.dispatchEvent(createPointerEvent('pointerup', {
    clientX: 200,
    clientY: 50,
    pointerId: 7
  }));

  assert.equal(binding.getState().connected, true);
  assert.deepEqual(target.capturedPointers, [7]);
  assert.deepEqual(target.releasedPointers, [7]);
  assert.equal(selections.getState().activeId, 'drag-region');
});

test('viewer tool input binding handles keyboard completion, cancellation, and tool shortcuts', () => {
  const { keyboardTarget, measurements, target, tools } = createFixture();
  const shortcuts = [];
  const binding = createViewerToolInputBinding(tools, {
    keyboardTarget,
    target,
    toolShortcuts: {
      KeyA: {
        options: {
          annotation: {
            tags: ['shortcut']
          }
        },
        tool: 'annotate'
      },
      m: 'measure-polyline'
    }
  });
  binding.addEventListener('change', (event) => {
    if (event.detail.action === 'shortcut') {
      shortcuts.push(event.detail);
    }
  });

  keyboardTarget.dispatchEvent(createKeyboardEvent('KeyA'));
  assert.equal(tools.activeTool, 'annotate');
  assert.deepEqual(tools.getState().toolOptions.annotation.tags, ['shortcut']);

  keyboardTarget.dispatchEvent(createKeyboardEvent('m'));
  tools.pointerClick([100, 50]);
  tools.pointerClick([150, 50]);
  keyboardTarget.dispatchEvent(createKeyboardEvent('Enter'));

  assert.equal(measurements.getState().measurements[0].type, 'polyline');
  assert.equal(tools.getState().pendingCount, 0);

  tools.setTool('measure-distance');
  tools.pointerClick([100, 50]);
  keyboardTarget.dispatchEvent(createKeyboardEvent('Escape'));

  assert.equal(tools.getState().pendingCount, 0);
  assert.deepEqual(shortcuts.map((detail) => detail.shortcutAction), ['tool', 'tool', 'complete-polyline', 'cancel']);
});

test('viewer tool input binding ignores editable keyboard targets', () => {
  const { keyboardTarget, target, tools } = createFixture();
  const input = new FakeElement('input');
  const binding = createViewerToolInputBinding(tools, {
    keyboardTarget,
    target,
    toolShortcuts: {
      m: 'measure-distance'
    }
  });

  binding.handleKeyDown({
    code: 'm',
    key: 'm',
    preventDefault() {},
    stopPropagation() {},
    target: input
  });

  assert.equal(tools.activeTool, 'inspect');
  assert.equal(binding.getState().connected, true);
});

test('viewer tool input binding disconnects cleanly', () => {
  const { annotations, target, tools } = createFixture({
    activeTool: 'annotate'
  });
  const binding = createViewerToolInputBinding(tools, {
    pointerOptions: {
      annotation: {
        id: 'disposed-note'
      }
    },
    target
  });

  binding.dispose();
  target.dispatchEvent(createPointerEvent('click'));

  assert.equal(binding.getState().connected, false);
  assert.equal(annotations.get('disposed-note'), null);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerAnnotationStore } from '../src/annotations.js';
import { createViewerInteractionController } from '../src/interactions.js';
import { createViewerMeasurementStore } from '../src/measurements.js';
import { createViewerSelectionStore } from '../src/selections.js';
import { createViewerToolController } from '../src/tools.js';
import {
  DEFAULT_VIEWER_TOOL_ITEMS,
  createViewerToolbarController,
  createViewerToolbarModel
} from '../src/toolbar.js';

class FakeElement extends EventTarget {
  constructor() {
    super();
    this.clientHeight = 100;
    this.clientWidth = 200;
    this.tagName = 'CANVAS';
  }

  getBoundingClientRect() {
    return {
      height: 100,
      left: 0,
      top: 0,
      width: 200
    };
  }
}

function createKeyboardEvent(key) {
  const event = new Event('keydown', {
    bubbles: true,
    cancelable: true
  });

  Object.assign(event, {
    code: key,
    key
  });

  return event;
}

function createToolController(options) {
  const target = new FakeElement();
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

  return {
    annotations,
    target,
    tools: createViewerToolController(interaction, options)
  };
}

test('viewer toolbar model maps tool state to renderable items', () => {
  const { tools } = createToolController({
    activeTool: 'measure-distance'
  });
  tools.pointerClick([100, 50]);

  const model = createViewerToolbarModel(tools);
  const active = model.items.find((item) => item.id === 'measure-distance');

  assert.equal(DEFAULT_VIEWER_TOOL_ITEMS.length >= 5, true);
  assert.equal(model.activeTool, 'measure-distance');
  assert.equal(model.pendingCount, 1);
  assert.equal(active.active, true);
  assert.equal(active.ariaPressed, true);
  assert.equal(active.pending, true);
  assert.equal(active.pendingCount, 1);
  assert.equal(model.shortcutMap.m.tool, 'measure-distance');
});

test('viewer toolbar controller activates tools and respects disabled items', () => {
  const { tools } = createToolController();
  const toolbar = createViewerToolbarController(tools, {
    items: [
      {
        id: 'annotate',
        options: {
          annotation: {
            tags: ['toolbar']
          }
        },
        shortcut: 'a',
        tool: 'annotate'
      },
      {
        disabled: true,
        id: 'disabled-measure',
        shortcut: 'm',
        tool: 'measure-distance'
      }
    ]
  });
  const changes = [];
  toolbar.addEventListener('change', (event) => changes.push(event.detail.action));

  const activeModel = toolbar.activate('annotate');
  assert.equal(tools.activeTool, 'annotate');
  assert.deepEqual(tools.getState().toolOptions.annotation.tags, ['toolbar']);
  assert.equal(activeModel.items[0].active, true);

  const disabledModel = toolbar.activate('disabled-measure');
  assert.equal(tools.activeTool, 'annotate');
  assert.equal(disabledModel.items[1].disabled, true);

  assert.throws(() => toolbar.activate('missing'), /not found/);
  assert.equal(changes.includes('activate'), true);
});

test('viewer toolbar controller binds input shortcuts from toolbar items', () => {
  const { annotations, target, tools } = createToolController();
  const toolbar = createViewerToolbarController(tools, {
    items: [
      {
        id: 'annotate',
        options: {
          annotation: {
            tags: ['shortcut']
          }
        },
        shortcut: 'a',
        tool: 'annotate'
      },
      {
        disabled: true,
        id: 'measure',
        shortcut: 'm',
        tool: 'measure-distance'
      }
    ]
  });

  const binding = toolbar.bindInput(target);

  target.dispatchEvent(createKeyboardEvent('a'));
  tools.pointerClick([100, 50], {
    annotation: {
      id: 'shortcut-note'
    }
  });
  target.dispatchEvent(createKeyboardEvent('m'));

  assert.equal(binding.getState().connected, true);
  assert.equal(tools.activeTool, 'annotate');
  assert.deepEqual(annotations.get('shortcut-note').tags, ['shortcut']);

  toolbar.dispose();
  assert.equal(binding.getState().connected, false);
});

test('viewer toolbar controller updates item lists and rejects invalid item shapes', () => {
  const { tools } = createToolController();
  const toolbar = createViewerToolbarController(tools);
  const model = toolbar.setItems([
    {
      id: 'select',
      order: 2,
      tool: 'select-bounds'
    },
    {
      id: 'inspect',
      order: 1,
      tool: 'inspect'
    }
  ]);

  assert.deepEqual(model.items.map((item) => item.id), ['inspect', 'select']);
  assert.throws(() => toolbar.setItems([{ label: 'Broken' }]), /requires a tool or id/);
  assert.throws(() => createViewerToolbarModel({}), /requires a viewer tool controller/);
  assert.throws(() => createViewerToolbarController({}), /requires a viewer tool controller/);
});

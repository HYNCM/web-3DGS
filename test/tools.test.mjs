import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerAnnotationStore } from '../src/annotations.js';
import { createViewerInteractionController } from '../src/interactions.js';
import { createViewerMeasurementStore } from '../src/measurements.js';
import { createViewerSelectionStore } from '../src/selections.js';
import { createViewerToolController } from '../src/tools.js';

function createViewer() {
  return {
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
    getCamera() {
      return {
        fov: 90,
        position: [0, 10, 10],
        target: [0, 0, 0]
      };
    }
  };
}

function createToolController(options) {
  const annotations = createViewerAnnotationStore();
  const measurements = createViewerMeasurementStore();
  const selections = createViewerSelectionStore();
  const interaction = createViewerInteractionController(createViewer(), {
    annotationStore: annotations,
    measurementStore: measurements,
    selectionStore: selections
  });

  return {
    annotations,
    measurements,
    selections,
    tools: createViewerToolController(interaction, options)
  };
}

test('viewer tool controller creates point annotations from clicks', () => {
  const { annotations, tools } = createToolController({
    activeTool: 'annotate',
    toolOptions: {
      annotation: {
        tags: ['qa']
      }
    }
  });
  const completed = [];
  tools.addEventListener('complete', (event) => completed.push(event.detail));

  const annotation = tools.pointerClick([100, 50], {
    annotation: {
      id: 'note',
      title: 'Note'
    }
  });

  assert.equal(annotation.id, 'note');
  assert.deepEqual(annotation.tags, ['qa']);
  assert.equal(annotations.getState().activeId, 'note');
  assert.equal(completed[0].action, 'annotate');
});

test('viewer tool controller measures distance after two clicks', () => {
  const { measurements, tools } = createToolController();
  tools.setTool('measure-distance', {
    measurement: {
      id: 'width',
      unit: 'm'
    }
  });

  assert.equal(tools.pointerClick([100, 50]), null);
  assert.equal(tools.getState().pendingCount, 1);

  const measurement = tools.pointerClick([200, 50]);

  assert.equal(measurement.id, 'width');
  assert.equal(measurement.unit, 'm');
  assert.equal(measurements.get('width').value > 0, true);
  assert.equal(tools.getState().pendingCount, 0);
});

test('viewer tool controller completes polylines on demand', () => {
  const { tools } = createToolController({
    activeTool: 'measure-polyline',
    toolOptions: {
      measurement: {
        id: 'path'
      }
    }
  });

  assert.equal(tools.pointerClick([100, 50]), null);
  assert.equal(tools.pointerClick([150, 50]), null);
  assert.equal(tools.pointerClick([200, 50]), null);
  assert.equal(tools.getState().pendingCount, 3);

  const measurement = tools.completePolyline();

  assert.equal(measurement.id, 'path');
  assert.equal(measurement.type, 'polyline');
  assert.equal(tools.getState().pendingCount, 0);
});

test('viewer tool controller creates bounds selections from drag gestures', () => {
  const { selections, tools } = createToolController();
  tools.setTool('select-bounds', {
    selection: {
      id: 'region'
    }
  });

  assert.equal(tools.pointerDown([100, 50]), null);
  const selection = tools.pointerUp([200, 50], {
    padding: [1, 0, 1]
  });

  assert.equal(selection.id, 'region');
  assert.equal(selections.getState().activeId, 'region');
  assert.deepEqual(selection.bounds.size.map((value) => Number(value.toFixed(6))), [30.284271, 0, 2]);
});

test('viewer tool controller supports cancel, inspect, and clear errors', () => {
  const { tools } = createToolController();

  assert.equal(tools.pointerClick([100, 50]), null);
  tools.setTool('measure-distance');
  tools.pointerClick([100, 50]);
  assert.equal(tools.getState().pendingCount, 1);
  tools.cancel();
  assert.equal(tools.getState().pendingCount, 0);

  tools.setTool('measure-polyline');
  tools.pointerClick([100, 50]);
  assert.throws(() => tools.completePolyline(), /at least two pending pointers/);
  tools.setTool('unknown-tool');
  assert.throws(() => tools.pointerClick([100, 50]), /Unsupported viewer tool/);
});

test('viewer tool controller keeps runtime option references safe', () => {
  const { tools } = createToolController();
  const viewport = {
    getBoundingClientRect() {
      return {
        height: 100,
        left: 0,
        top: 0,
        width: 200
      };
    }
  };

  tools.setTool('annotate', {
    annotation: {
      tags: ['runtime']
    },
    viewport
  });
  const state = tools.getState();

  assert.equal(state.toolOptions.viewport, viewport);
  assert.deepEqual(state.toolOptions.annotation.tags, ['runtime']);
  state.toolOptions.annotation.tags.push('mutated');
  assert.deepEqual(tools.getState().toolOptions.annotation.tags, ['runtime']);
});

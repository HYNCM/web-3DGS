import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerAnnotationStore } from '../src/annotations.js';
import { createViewerInteractionController } from '../src/interactions.js';
import { createViewerMeasurementStore } from '../src/measurements.js';
import { createViewerOverlayProjector } from '../src/overlays.js';
import { createViewerSelectionStore } from '../src/selections.js';
import { createViewerSession } from '../src/session.js';

function roundVector(vector) {
  return vector.map((value) => Number(value.toFixed(6)));
}

function createViewer() {
  return {
    canvas: {
      getBoundingClientRect() {
        return {
          height: 100,
          left: 10,
          top: 20,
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
    },
    getState() {
      return {
        renderer: 'test'
      };
    },
    async applyState(state) {
      this.state = state;
      return state;
    },
    getTransform() {
      return {
        position: [0, 0, 0],
        scale: [1, 1, 1]
      };
    },
    setTransform() {},
    getOptions() {
      return {};
    },
    setCamera() {},
    setOptions() {}
  };
}

function createFixture() {
  const annotations = createViewerAnnotationStore();
  const measurements = createViewerMeasurementStore();
  const selections = createViewerSelectionStore();
  const viewer = createViewer();
  const interaction = createViewerInteractionController(viewer, {
    annotationStore: annotations,
    measurementStore: measurements,
    selectionStore: selections
  });
  const overlays = createViewerOverlayProjector(interaction);

  return {
    annotations,
    interaction,
    measurements,
    overlays,
    selections,
    viewer
  };
}

test('viewer overlay projector projects annotations, measurements, and selections', () => {
  const { annotations, measurements, overlays, selections } = createFixture();
  measurements.measureDistance([[0, 0, 0], [28.2842712474619, 0, 0]], {
    id: 'width',
    unit: 'm'
  });
  annotations.addPoint([0, 0, 0], {
    id: 'center-note'
  });
  annotations.addMeasurement('width', {
    id: 'width-note'
  });
  selections.set({
    bounds: {
      center: [0, 0, 0],
      size: [2, 2, 2]
    },
    id: 'region'
  });

  const state = overlays.project();

  assert.equal(state.length, 4);
  assert.deepEqual(state.annotations.map((overlay) => overlay.key), ['annotation:center-note', 'annotation:width-note']);
  assert.deepEqual(roundVector([state.annotations[0].screen.x, state.annotations[0].screen.y]), [100, 50]);
  assert.equal(state.annotations[1].measurement.id, 'width');
  assert.deepEqual(roundVector([state.measurements[0].screen.x, state.measurements[0].screen.y]), [150, 50]);
  assert.equal(state.selections[0].key, 'selection:region');
  assert.equal(state.selections[0].corners.length, 8);
  assert.equal(state.selections[0].screenBounds.width > 0, true);
});

test('viewer overlay projector filters invisible overlays and supports include options', () => {
  const { annotations, measurements, overlays } = createFixture();
  annotations.addPoint([0, 0, 0], {
    id: 'visible-note'
  });
  annotations.addPoint([0, 20, 20], {
    id: 'hidden-note'
  });
  measurements.measureDistance([[0, 0, 0], [1, 0, 0]], {
    id: 'width'
  });

  const visible = overlays.project({
    visibleOnly: true
  });
  const annotationsOnly = overlays.project({
    include: {
      measurements: false,
      selections: false
    }
  });

  assert.deepEqual(visible.annotations.map((overlay) => overlay.id), ['visible-note']);
  assert.equal(visible.measurements.length, 1);
  assert.equal(annotationsOnly.measurements.length, 0);
  assert.equal(annotationsOnly.selections.length, 0);
  assert.deepEqual(annotationsOnly.annotations.map((overlay) => overlay.id), ['visible-note', 'hidden-note']);
});

test('viewer overlay projector emits change events for bound stores', () => {
  const { annotations, overlays } = createFixture();
  const changes = [];
  overlays.addEventListener('change', (event) => changes.push(event.detail));

  annotations.addPoint([0, 0, 0], {
    id: 'event-note'
  });

  assert.deepEqual(changes.map((change) => change.action), ['set']);
  assert.equal(changes[0].state.annotations[0].id, 'event-note');
});

test('viewer overlay projector can dispose store listeners', () => {
  const { annotations, overlays } = createFixture();
  const changes = [];
  overlays.addEventListener('change', (event) => changes.push(event.detail.action));

  overlays.dispose();
  annotations.addPoint([0, 0, 0], {
    id: 'quiet-note'
  });

  assert.deepEqual(changes, []);
});

test('viewer session exposes overlay projections', () => {
  const session = createViewerSession(createViewer());
  session.annotations.addPoint([0, 0, 0], {
    id: 'session-note'
  });

  const state = session.getState();

  assert.equal(session.overlays.project().annotations[0].id, 'session-note');
  assert.equal(state.overlays.annotations[0].id, 'session-note');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createViewerLoadProgress,
  createViewerLoadStateController
} from '../src/load-state.js';

function createDetailEvent(type, detail) {
  const event = new Event(type);
  event.detail = detail;
  return event;
}

class LoadTarget extends EventTarget {
  constructor() {
    super();
    this.currentSource = null;
    this.metrics = {
      renderer: 'Test Renderer',
      splats: '0'
    };
  }

  getMetrics() {
    return this.metrics;
  }

  getState() {
    return {
      source: this.currentSource
    };
  }
}

test('viewer load progress normalizes percent and byte labels', () => {
  assert.deepEqual(createViewerLoadProgress({
    loaded: 50,
    total: 200
  }), {
    label: '25%',
    loaded: 50,
    percent: 25,
    total: 200
  });

  assert.deepEqual(createViewerLoadProgress({
    loaded: 2048,
    total: 0
  }), {
    label: '2.0 KB',
    loaded: 2048,
    percent: null,
    total: 0
  });

  assert.equal(createViewerLoadProgress({ percent: 140 }).percent, 100);
});

test('viewer load state controller folds status, progress, load, metrics, and errors into snapshots', () => {
  const target = new LoadTarget();
  target.currentSource = {
    displayName: 'City',
    kind: 'paged',
    name: 'city.rad',
    shareable: true,
    url: '/assets/city.rad'
  };
  const controller = createViewerLoadStateController(target);
  const changes = [];
  controller.subscribe((detail) => changes.push(detail));

  assert.equal(controller.getState().phase, 'idle');
  assert.deepEqual(controller.getState().metrics, {
    renderer: 'Test Renderer',
    splats: '0'
  });
  assert.equal(controller.getState().source.url, '/assets/city.rad');

  target.dispatchEvent(createDetailEvent('status', {
    message: 'Loading City',
    phase: 'loading',
    source: target.currentSource
  }));
  target.dispatchEvent(createDetailEvent('progress', {
    progress: {
      loaded: 25,
      total: 100
    },
    source: target.currentSource
  }));
  target.metrics = {
    renderer: 'Test Renderer',
    splats: '10k'
  };
  target.dispatchEvent(createDetailEvent('metrics', target.metrics));
  target.dispatchEvent(createDetailEvent('load', {
    source: target.currentSource
  }));

  const state = controller.getState();
  assert.equal(state.phase, 'loaded');
  assert.equal(state.message, 'Asset loaded');
  assert.equal(state.progress.percent, 100);
  assert.equal(state.source.displayName, 'City');
  assert.deepEqual(state.metrics, {
    renderer: 'Test Renderer',
    splats: '10k'
  });
  assert.deepEqual(changes.map((change) => change.action), ['status', 'progress', 'metrics', 'load']);

  const error = new Error('Network failed');
  target.dispatchEvent(createDetailEvent('error', {
    error,
    source: target.currentSource
  }));

  assert.equal(controller.getState().phase, 'error');
  assert.equal(controller.getState().error.message, 'Network failed');
});

test('viewer load state controller can emit snapshots, reset, and dispose bindings', () => {
  const target = new LoadTarget();
  const controller = createViewerLoadStateController(target);
  const changes = [];
  const unsubscribe = controller.subscribe((detail, event) => {
    changes.push({ detail, event });
  }, { emitCurrent: true });

  assert.equal(changes.length, 1);
  assert.equal(changes[0].detail.action, 'snapshot');
  assert.equal(changes[0].event, null);

  target.dispatchEvent(createDetailEvent('status', {
    message: 'Ready',
    phase: 'ready'
  }));
  assert.equal(controller.getState().phase, 'ready');

  controller.reset();
  assert.equal(controller.getState().phase, 'idle');
  assert.equal(controller.getState().message, '');

  unsubscribe();
  controller.dispose();
  target.dispatchEvent(createDetailEvent('status', {
    message: 'Ignored',
    phase: 'loading'
  }));

  assert.equal(controller.getState().phase, 'idle');
});

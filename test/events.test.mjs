import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerSessionEventHub } from '../src/events.js';
import { createViewerSession } from '../src/session.js';

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function createDetailEvent(type, detail) {
  const event = new Event(type);
  event.detail = detail;
  return event;
}

class TestViewer extends EventTarget {
  constructor(initialState = {
    camera: {
      fov: 70,
      position: [0, 1, 4],
      target: [0, 0, 0]
    },
    renderer: 'test',
    source: {
      url: '/assets/sample.sog'
    },
    transform: {
      position: [0, 0, 0],
      scale: [1, 1, 1]
    },
    version: 1
  }) {
    super();
    this.canvas = {
      getBoundingClientRect() {
        return {
          height: 100,
          left: 0,
          top: 0,
          width: 200
        };
      }
    };
    this.state = cloneValue(initialState);
  }

  async load(source) {
    this.state.source = cloneValue(source);
    this.dispatchEvent(createDetailEvent('load', { source }));
    return source;
  }

  applyState(nextState) {
    this.state = {
      ...this.state,
      ...cloneValue(nextState)
    };
    return Promise.resolve(this.getState());
  }

  getCamera() {
    return cloneValue(this.state.camera);
  }

  getState() {
    return cloneValue(this.state);
  }

  getTransform() {
    return cloneValue(this.state.transform);
  }

  setCamera(camera) {
    this.state.camera = {
      ...this.state.camera,
      ...cloneValue(camera)
    };
    return this;
  }

  setOptions(options) {
    this.state.options = {
      ...this.state.options,
      ...cloneValue(options)
    };
    return this;
  }

  setTransform(transform) {
    this.state.transform = {
      ...this.state.transform,
      ...cloneValue(transform)
    };
    return this;
  }
}

function findEvent(events, source, action) {
  return events.find((event) => event.source === source && event.action === action);
}

test('session event hub forwards store, tool, and toolbar changes with session snapshots', () => {
  const viewer = new TestViewer();
  const session = createViewerSession(viewer);
  const events = [];
  const unsubscribe = session.events.subscribe((detail) => events.push(detail));

  session.annotations.addPoint([1, 2, 3], {
    id: 'surface-note',
    title: 'Surface note'
  });
  session.commands.run('save-preset', {
    id: 'surface-view'
  });
  session.saveCameraPath({
    id: 'camera-tour'
  });
  session.cameraPlayer.seek(0);
  session.transformHandles.setHandles([
    {
      axis: 'z',
      id: 'custom-z',
      mode: 'translate'
    }
  ]);
  session.transformHandles.setHoveredHandleId('custom-z');
  session.toolbar.activate('measure-distance', {
    measurement: {
      unit: 'm'
    }
  });

  const annotationEvent = findEvent(events, 'annotations', 'set');
  const cameraPathEvent = findEvent(events, 'cameraPaths', 'set');
  const cameraPlayerEvent = findEvent(events, 'cameraPlayer', 'seek');
  const overlayEvent = findEvent(events, 'overlays', 'set');
  const commandEvent = findEvent(events, 'commands', 'run');
  const toolEvent = findEvent(events, 'tools', 'tool');
  const transformHandlesEvent = findEvent(events, 'transformHandles', 'handles');
  const transformHandleHoverEvent = findEvent(events, 'transformHandles', 'hover');
  const toolbarEvent = findEvent(events, 'toolbar', 'activate');

  assert.equal(annotationEvent.type, 'change');
  assert.equal(annotationEvent.state.activeId, 'surface-note');
  assert.equal(annotationEvent.snapshot.annotations.activeId, 'surface-note');
  assert.equal(cameraPathEvent.state.activeId, 'camera-tour');
  assert.equal(cameraPathEvent.snapshot.cameraPaths.activeId, 'camera-tour');
  assert.equal(cameraPlayerEvent.state.pathId, 'camera-tour');
  assert.equal(cameraPlayerEvent.snapshot.cameraPlayer.hasPath, true);
  assert.equal(overlayEvent.snapshot.overlays.length, 1);
  assert.equal(commandEvent.detail.id, 'save-preset');
  assert.equal(commandEvent.snapshot.presets.length, 1);
  assert.equal(toolEvent.state.activeTool, 'measure-distance');
  assert.equal(transformHandlesEvent.state.handles[0].id, 'custom-z');
  assert.equal(transformHandlesEvent.snapshot.transformHandles.handles[0].id, 'custom-z');
  assert.equal(transformHandleHoverEvent.state.hoveredHandleId, 'custom-z');
  assert.equal(transformHandleHoverEvent.snapshot.transformHandles.handles[0].hovered, true);
  assert.equal(toolbarEvent.state.activeTool, 'measure-distance');
  assert.equal(toolbarEvent.detail.tool, 'measure-distance');

  unsubscribe();
  session.annotations.addPoint([0, 0, 0], {
    id: 'ignored-note'
  });
  assert.equal(events.filter((event) => event.source === 'annotations').length, 1);
});

test('session event hub can emit current snapshot on subscribe', () => {
  const session = createViewerSession(new TestViewer());
  const events = [];

  const unsubscribe = session.events.subscribe((detail, event) => {
    events.push({ detail, event });
  }, { emitCurrent: true });

  assert.equal(events.length, 1);
  assert.equal(events[0].event, null);
  assert.equal(events[0].detail.source, 'session');
  assert.equal(events[0].detail.action, 'snapshot');
  assert.equal(events[0].detail.snapshot.viewer.renderer, 'test');

  unsubscribe();
});

test('session event hub forwards viewer lifecycle events', async () => {
  const viewer = new TestViewer();
  const session = createViewerSession(viewer);
  const events = [];
  session.events.subscribe((detail) => events.push(detail));

  viewer.dispatchEvent(createDetailEvent('status', {
    message: 'Ready',
    phase: 'ready'
  }));
  viewer.dispatchEvent(createDetailEvent('metrics', {
    splats: '10k'
  }));
  await viewer.load({
    kind: 'sog',
    url: '/assets/next.sog'
  });

  const statusEvent = findEvent(events, 'viewer', 'status');
  const metricsEvent = findEvent(events, 'viewer', 'metrics');
  const loadEvent = findEvent(events, 'viewer', 'load');

  assert.equal(statusEvent.type, 'status');
  assert.equal(statusEvent.detail.phase, 'ready');
  assert.equal(statusEvent.state.renderer, 'test');
  assert.equal(metricsEvent.detail.splats, '10k');
  assert.equal(loadEvent.detail.source.url, '/assets/next.sog');
  assert.deepEqual(loadEvent.snapshot.viewer.source, {
    kind: 'sog',
    url: '/assets/next.sog'
  });
});

test('standalone event hub supports custom sources and disposal', () => {
  const session = createViewerSession(new TestViewer(), {
    eventHub: false
  });
  const customTarget = new EventTarget();
  const hub = createViewerSessionEventHub(session, {
    sources: [
      {
        eventTypes: ['progress'],
        getState: () => ({ loaded: 5, total: 10 }),
        name: 'stream',
        target: customTarget
      }
    ]
  });
  const events = [];
  hub.subscribe((detail) => events.push(detail));

  customTarget.dispatchEvent(createDetailEvent('progress', {
    loaded: 5,
    total: 10
  }));
  hub.dispose();
  customTarget.dispatchEvent(createDetailEvent('progress', {
    loaded: 10,
    total: 10
  }));

  assert.equal(events.length, 2);
  assert.equal(events[0].source, 'stream');
  assert.equal(events[0].action, 'progress');
  assert.deepEqual(events[0].state, { loaded: 5, total: 10 });
  assert.equal(events[1].source, 'events');
  assert.equal(events[1].action, 'dispose');
});

test('session event hub validates its inputs', () => {
  assert.throws(
    () => createViewerSessionEventHub({}),
    /requires a session with getState/
  );

  const session = createViewerSession(new TestViewer(), {
    eventHub: false
  });
  assert.equal(session.events, null);
});

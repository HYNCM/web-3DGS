import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ViewerViewSyncController,
  createViewerViewSyncController
} from '@web3dgs/core/view-sync';

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

class CameraViewer extends EventTarget {
  constructor(camera = { position: [0, 0, 1], target: [0, 0, 0] }) {
    super();
    this.camera = cloneValue(camera);
    this.setCount = 0;
  }

  getCamera() {
    return cloneValue(this.camera);
  }

  setCamera(camera) {
    this.camera = cloneValue(camera);
    this.setCount += 1;
    this.dispatchEvent(new Event('camera'));
  }
}

class StateViewer extends EventTarget {
  constructor(state = { camera: { position: [0, 0, 1] }, renderer: 'spark' }) {
    super();
    this.applied = [];
    this.state = cloneValue(state);
  }

  getState() {
    return cloneValue(this.state);
  }

  applyState(state, options) {
    this.applied.push({ options, state: cloneValue(state) });
    this.state = {
      ...this.state,
      ...cloneValue(state)
    };
    this.dispatchEvent(new Event('change'));
  }
}

test('syncs camera from the primary viewer in one-way mode', () => {
  const primary = new CameraViewer({ position: [1, 2, 3], target: [0, 0, 0] });
  const peer = new CameraViewer();
  const sync = createViewerViewSyncController({
    viewers: [
      { id: 'primary', role: 'primary', viewer: primary },
      { id: 'peer', viewer: peer }
    ]
  });

  const [result] = sync.syncPrimary();

  assert.equal(result.id, 'peer');
  assert.deepEqual(peer.getCamera(), { position: [1, 2, 3], target: [0, 0, 0] });

  const primaryCamera = primary.getCamera();
  primaryCamera.position[0] = 99;
  assert.deepEqual(peer.getCamera(), { position: [1, 2, 3], target: [0, 0, 0] });

  peer.setCamera({ position: [9, 9, 9], target: [0, 0, 0] });
  assert.deepEqual(primary.getCamera(), { position: [1, 2, 3], target: [0, 0, 0] });
});

test('binds primary camera events in one-way mode', () => {
  const primary = new CameraViewer();
  const peer = new CameraViewer();
  const sync = createViewerViewSyncController({
    eventTypes: 'camera',
    viewers: [
      { id: 'primary', role: 'primary', viewer: primary },
      { id: 'peer', viewer: peer }
    ]
  });

  primary.setCamera({ position: [4, 5, 6], target: [1, 1, 1] });
  assert.deepEqual(peer.getCamera(), { position: [4, 5, 6], target: [1, 1, 1] });

  sync.dispose();
  primary.setCamera({ position: [7, 8, 9], target: [2, 2, 2] });
  assert.deepEqual(peer.getCamera(), { position: [4, 5, 6], target: [1, 1, 1] });
});

test('syncs camera changes in both directions without feedback loops', () => {
  const left = new CameraViewer();
  const right = new CameraViewer();
  const sync = createViewerViewSyncController({
    direction: 'two-way',
    eventTypes: 'camera',
    viewers: [
      { id: 'left', viewer: left },
      { id: 'right', viewer: right }
    ]
  });

  left.setCamera({ position: [10, 0, 0], target: [0, 0, 0] });
  assert.deepEqual(right.getCamera(), { position: [10, 0, 0], target: [0, 0, 0] });
  assert.equal(left.setCount, 1);
  assert.equal(right.setCount, 1);

  right.setCamera({ position: [0, 10, 0], target: [1, 0, 0] });
  assert.deepEqual(left.getCamera(), { position: [0, 10, 0], target: [1, 0, 0] });
  assert.equal(left.setCount, 2);
  assert.equal(right.setCount, 2);

  sync.dispose();
});

test('state mode applies cloned viewer state with apply options', () => {
  const source = new StateViewer({
    camera: { position: [3, 2, 1] },
    renderer: 'spark',
    transform: { scale: [1, 2, 3] }
  });
  const target = new StateViewer();
  const sync = createViewerViewSyncController({
    applyOptions: { load: false },
    mode: 'state',
    viewers: [
      { id: 'source', role: 'primary', viewer: source },
      { id: 'target', viewer: target }
    ]
  });

  sync.syncPrimary();

  assert.deepEqual(target.applied, [
    {
      options: { load: false },
      state: {
        camera: { position: [3, 2, 1] },
        renderer: 'spark',
        transform: { scale: [1, 2, 3] }
      }
    }
  ]);

  source.state.transform.scale[0] = 99;
  assert.deepEqual(target.state.transform.scale, [1, 2, 3]);
});

test('keeps syncing true until async state applications settle', async () => {
  const source = new StateViewer({ camera: { position: [1, 1, 1] }, renderer: 'spark' });
  let resolveApply;
  const target = new StateViewer();
  target.applyState = (state, options) => {
    target.applied.push({ options, state: cloneValue(state) });
    return new Promise((resolve) => {
      resolveApply = () => {
        target.state = {
          ...target.state,
          ...cloneValue(state)
        };
        target.dispatchEvent(new Event('change'));
        resolve();
      };
    });
  };

  const sync = createViewerViewSyncController({
    mode: 'state',
    viewers: [
      { id: 'source', role: 'primary', viewer: source },
      { id: 'target', viewer: target }
    ]
  });

  sync.syncPrimary();
  assert.equal(sync.getState().syncing, true);

  resolveApply();
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(sync.getState().syncing, false);
  assert.deepEqual(target.getState(), { camera: { position: [1, 1, 1] }, renderer: 'spark' });
});

test('can be disabled and validates viewer contracts', () => {
  const primary = new CameraViewer();
  const peer = new CameraViewer();
  const sync = new ViewerViewSyncController({
    eventTypes: 'camera',
    viewers: [
      { id: 'primary', role: 'primary', viewer: primary },
      { id: 'peer', viewer: peer }
    ]
  });

  sync.setEnabled(false);
  primary.setCamera({ position: [5, 5, 5], target: [0, 0, 0] });
  assert.deepEqual(peer.getCamera(), { position: [0, 0, 1], target: [0, 0, 0] });

  sync.setEnabled(true);
  primary.setCamera({ position: [6, 6, 6], target: [0, 0, 0] });
  assert.deepEqual(peer.getCamera(), { position: [6, 6, 6], target: [0, 0, 0] });

  assert.throws(
    () => createViewerViewSyncController({ direction: 'diagonal' }),
    /Unsupported viewer sync direction/
  );
  assert.throws(
    () => createViewerViewSyncController({ mode: 'pose' }),
    /Unsupported viewer sync mode/
  );
  assert.throws(
    () => createViewerViewSyncController({ viewers: [{}] }),
    /requires viewers with getCamera\(\) and setCamera\(\)/
  );
  assert.throws(
    () => createViewerViewSyncController({ mode: 'state', viewers: [new CameraViewer()] }),
    /requires viewers with getState\(\) and applyState\(\)/
  );
});

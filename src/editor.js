import { createViewerStateHistory } from './state-history.js';
import { createSplatLoadPlan } from './assets.js';
import {
  addVector3,
  getFrameCamera,
  multiplyVector3,
  normalizeVector3
} from './bounds.js';
import {
  eulerDegreesToQuaternion,
  normalizeEuler,
  normalizeQuaternion,
  rotateEuler as rotateEulerValues,
  rotateQuaternionByEuler,
  quaternionToEulerDegrees
} from './rotation.js';
import { createViewerSnapController } from './snapping.js';

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function assertMethod(viewer, methodName) {
  if (typeof viewer?.[methodName] !== 'function') {
    throw new Error(`ViewerEditorController requires a viewer with ${methodName}().`);
  }
}

function normalizeScale(value, fallback = [1, 1, 1]) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? [value, value, value] : fallback;
  }

  return normalizeVector3(value, fallback);
}

function isPromiseLike(value) {
  return value && typeof value.then === 'function';
}

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function getSourceUrl(state) {
  return state?.source?.url ?? null;
}

function shouldLoadHistoryState(currentState, nextState, explicitLoad) {
  if (explicitLoad !== undefined) {
    return explicitLoad;
  }

  const currentUrl = getSourceUrl(currentState);
  const nextUrl = getSourceUrl(nextState);

  return !!nextUrl && currentUrl !== nextUrl;
}

function isViewerSnapController(value) {
  return value
    && typeof value.getState === 'function'
    && typeof value.setEnabled === 'function'
    && typeof value.setSettings === 'function'
    && typeof value.snapCamera === 'function'
    && typeof value.snapTransform === 'function';
}

function createEditorSnapController(snapping) {
  if (!snapping) {
    return null;
  }

  return isViewerSnapController(snapping)
    ? snapping
    : createViewerSnapController(snapping);
}

function normalizeSnapOptions(snap) {
  if (!snap) {
    return null;
  }

  return snap === true ? {} : snap;
}

function normalizeEditSessionLabel(label = 'edit-session') {
  const normalized = `${label ?? 'edit-session'}`.trim();
  return normalized || 'edit-session';
}

function resolveEditSessionOptions(label, options = {}) {
  if (label && typeof label === 'object') {
    return {
      ...label,
      label: normalizeEditSessionLabel(label.label)
    };
  }

  return {
    ...options,
    label: normalizeEditSessionLabel(label ?? options.label)
  };
}

export class ViewerEditorEditSession {
  constructor(editor, {
    applyOptions,
    capture = true,
    label = 'edit-session',
    onFinish,
    state
  } = {}) {
    if (!editor || typeof editor.transaction !== 'function' || typeof editor.capture !== 'function') {
      throw new Error('ViewerEditorEditSession requires a viewer editor controller.');
    }

    assertMethod(editor.viewer, 'getState');

    this.editor = editor;
    this.applyOptions = applyOptions;
    this.capture = capture !== false;
    this.dirty = false;
    this.initialState = cloneValue(state ?? editor.viewer.getState());
    this.label = normalizeEditSessionLabel(label);
    this.onFinish = typeof onFinish === 'function' ? onFinish : null;
    this.active = true;
  }

  assertActive() {
    if (!this.active) {
      throw new Error('ViewerEditorEditSession is already finished.');
    }
  }

  preview(action, { command = `${this.label}:preview` } = {}) {
    if (typeof action !== 'function') {
      throw new Error('ViewerEditorEditSession.preview requires an action function.');
    }

    this.assertActive();

    const finish = (result) => {
      this.dirty = true;
      return result;
    };
    const result = this.editor.transaction(command, action, { capture: false });
    return isPromiseLike(result) ? result.then(finish) : finish(result);
  }

  finish() {
    this.active = false;
    this.onFinish?.(this);
  }

  commit({ capture = this.capture, command = this.label } = {}) {
    this.assertActive();
    this.finish();

    if (capture !== false && this.dirty) {
      return this.editor.capture(command);
    }

    this.editor.emitChange(command);
    return this.editor.viewer.getState();
  }

  cancel({ applyOptions = this.applyOptions, command = `${this.label}:cancel` } = {}) {
    this.assertActive();
    this.finish();
    return this.editor.applyState(cloneValue(this.initialState), applyOptions, { capture: false, command });
  }

  getState() {
    return {
      active: this.active,
      capture: this.capture,
      dirty: this.dirty,
      label: this.label
    };
  }
}

export class ViewerEditorController extends EventTarget {
  constructor(viewer, {
    captureInitial = true,
    history,
    historyLimit = 50,
    snapping
  } = {}) {
    super();
    assertMethod(viewer, 'getState');
    assertMethod(viewer, 'applyState');

    this.viewer = viewer;
    this.history = history ?? createViewerStateHistory({ limit: historyLimit });
    this.editSession = null;
    this.handleSnappingChange = () => this.emitChange('snapping');
    this.snapping = null;
    this.transactionDepth = 0;
    this.transactionDirty = false;

    if (snapping !== undefined && snapping !== false) {
      this.setSnapping(snapping, { emit: false });
    }

    if (captureInitial) {
      this.capture('initial');
    }
  }

  setSnapping(snapping = {}, { emit = true } = {}) {
    this.snapping?.removeEventListener?.('change', this.handleSnappingChange);
    this.snapping = createEditorSnapController(snapping);
    this.snapping?.addEventListener?.('change', this.handleSnappingChange);

    if (emit) {
      this.emitChange('set-snapping');
    }

    return this.getSnappingState();
  }

  ensureSnapping() {
    if (!this.snapping) {
      this.setSnapping({}, { emit: false });
    }

    return this.snapping;
  }

  setSnapEnabled(enabled = true) {
    return this.ensureSnapping().setEnabled(enabled);
  }

  setSnapSettings(settings = {}) {
    return this.ensureSnapping().setSettings(settings);
  }

  getSnappingState() {
    return this.snapping?.getState?.() ?? null;
  }

  snapTransform(transform, options) {
    return this.snapping ? this.snapping.snapTransform(transform, options) : transform;
  }

  snapCamera(camera, options) {
    return this.snapping ? this.snapping.snapCamera(camera, options) : camera;
  }

  capture(label = 'capture') {
    const state = this.history.captureFrom(this.viewer);
    this.emitChange(label);
    return state;
  }

  run(label, action, { capture = true } = {}) {
    const finish = (result) => {
      if (capture) {
        if (this.transactionDepth > 0) {
          this.transactionDirty = true;
          this.emitChange(label);
        } else {
          this.capture(label);
        }
      } else {
        this.emitChange(label);
      }

      return result;
    };

    const result = action(this.viewer);
    return isPromiseLike(result) ? result.then(finish) : finish(result);
  }

  transaction(label, action, { capture = true } = {}) {
    if (typeof action !== 'function') {
      throw new Error('ViewerEditorController.transaction requires an action function.');
    }

    const isRootTransaction = this.transactionDepth === 0;

    if (isRootTransaction) {
      this.transactionDirty = false;
    }

    this.transactionDepth += 1;

    const finish = (result) => {
      this.transactionDepth -= 1;

      if (isRootTransaction) {
        const dirty = this.transactionDirty;
        this.transactionDirty = false;

        if (capture && dirty) {
          this.capture(label);
        } else {
          this.emitChange(label);
        }
      }

      return result;
    };

    const fail = (error) => {
      this.transactionDepth -= 1;

      if (isRootTransaction) {
        this.transactionDirty = false;
      }

      throw error;
    };

    try {
      const result = action(this);
      return isPromiseLike(result) ? result.then(finish, fail) : finish(result);
    } catch (error) {
      return fail(error);
    }
  }

  batch(label, action, options) {
    return this.transaction(label, action, options);
  }

  beginEditSession(label, options) {
    if (this.editSession?.active) {
      throw new Error('ViewerEditorController already has an active edit session.');
    }

    const editSession = new ViewerEditorEditSession(this, {
      ...resolveEditSessionOptions(label, options),
      onFinish: (finishedSession) => {
        if (this.editSession === finishedSession) {
          this.editSession = null;
        }
      }
    });
    this.editSession = editSession;
    this.emitChange('begin-edit-session');
    return editSession;
  }

  createEditSession(label, options) {
    return this.beginEditSession(label, options);
  }

  getEditSession() {
    return this.editSession?.active ? this.editSession : null;
  }

  getEditSessionState() {
    return this.getEditSession()?.getState() ?? null;
  }

  setOptions(options, { capture = true, command = 'set-options' } = {}) {
    assertMethod(this.viewer, 'setOptions');
    return this.run(command, (viewer) => viewer.setOptions(options), { capture });
  }

  load(source, { capture = true, command = 'load' } = {}) {
    assertMethod(this.viewer, 'load');
    return this.run(command, (viewer) => viewer.load(source), { capture });
  }

  loadPlan(plan, { capture = true, command = 'load-plan' } = {}) {
    if (!plan?.source) {
      throw new Error('ViewerEditorController.loadPlan requires a splat load plan.');
    }

    assertMethod(this.viewer, 'load');

    return this.run(command, async (viewer) => {
      if (plan.viewerOptions && Object.keys(plan.viewerOptions).length > 0) {
        assertMethod(viewer, 'setOptions');
        viewer.setOptions(plan.viewerOptions);
      }

      await viewer.load(plan.source);
      return plan;
    }, { capture });
  }

  async loadInput(input, { capture = true, command = 'load-input', planner, renderer = 'auto' } = {}) {
    const createPlan = planner ?? createSplatLoadPlan;
    const plan = await createPlan(input, { renderer });
    await this.loadPlan(plan, { capture, command });
    return plan;
  }

  loadUrl(url, { capture = true, command = 'load-url' } = {}) {
    assertMethod(this.viewer, 'loadUrl');
    return this.run(command, (viewer) => viewer.loadUrl(url), { capture });
  }

  loadFile(file, { capture = true, command = 'load-file' } = {}) {
    assertMethod(this.viewer, 'loadFile');
    return this.run(command, (viewer) => viewer.loadFile(file), { capture });
  }

  reload({ capture = true, command = 'reload' } = {}) {
    assertMethod(this.viewer, 'reload');
    return this.run(command, (viewer) => viewer.reload(), { capture });
  }

  setTransform(transform, { capture = true, command = 'set-transform', snap = false } = {}) {
    assertMethod(this.viewer, 'setTransform');
    const snapOptions = normalizeSnapOptions(snap);
    const nextTransform = snapOptions ? this.snapTransform(transform, snapOptions) : transform;
    return this.run(command, (viewer) => viewer.setTransform(nextTransform), { capture });
  }

  translate(delta, commandOptions) {
    assertMethod(this.viewer, 'getTransform');

    const transform = this.viewer.getTransform();
    const position = normalizeVector3(transform.position);
    const nextPosition = addVector3(position, normalizeVector3(delta));

    return this.setTransform({ position: nextPosition }, {
      ...commandOptions,
      command: commandOptions?.command ?? 'translate'
    });
  }

  setScale(scale, commandOptions) {
    assertMethod(this.viewer, 'getTransform');

    const transform = this.viewer.getTransform();
    const nextScale = normalizeScale(scale, normalizeVector3(transform.scale, [1, 1, 1]));

    return this.setTransform({ scale: nextScale }, {
      ...commandOptions,
      command: commandOptions?.command ?? 'set-scale'
    });
  }

  scaleBy(factor, commandOptions) {
    assertMethod(this.viewer, 'getTransform');

    const transform = this.viewer.getTransform();
    const scale = normalizeVector3(transform.scale, [1, 1, 1]);
    const multiplier = normalizeScale(factor, [1, 1, 1]);

    return this.setTransform({ scale: multiplyVector3(scale, multiplier) }, {
      ...commandOptions,
      command: commandOptions?.command ?? 'scale-by'
    });
  }

  setRotation(rotation, commandOptions) {
    assertMethod(this.viewer, 'getTransform');

    const current = this.viewer.getTransform();
    const transform = {};

    if (rotation?.euler !== undefined) {
      if (current.quaternion && rotation.quaternion === undefined) {
        transform.quaternion = eulerDegreesToQuaternion(rotation.euler);
      } else {
        transform.euler = normalizeEuler(rotation.euler);
      }
    }

    if (rotation?.quaternion !== undefined) {
      if (current.euler && rotation.euler === undefined) {
        transform.euler = quaternionToEulerDegrees(rotation.quaternion);
      } else {
        transform.quaternion = normalizeQuaternion(rotation.quaternion);
      }
    }

    return this.setTransform(transform, {
      ...commandOptions,
      command: commandOptions?.command ?? 'set-rotation'
    });
  }

  rotateEuler(deltaEuler, commandOptions) {
    assertMethod(this.viewer, 'getTransform');

    const transform = this.viewer.getTransform();
    const delta = normalizeEuler(deltaEuler);

    if (transform.quaternion) {
      return this.setRotation({
        quaternion: rotateQuaternionByEuler(transform.quaternion, delta)
      }, {
        ...commandOptions,
        command: commandOptions?.command ?? 'rotate-euler'
      });
    }

    return this.setRotation({
      euler: rotateEulerValues(transform.euler, delta)
    }, {
      ...commandOptions,
      command: commandOptions?.command ?? 'rotate-euler'
    });
  }

  setCamera(camera, { capture = true, command = 'set-camera', snap = false } = {}) {
    assertMethod(this.viewer, 'setCamera');
    const snapOptions = normalizeSnapOptions(snap);
    const nextCamera = snapOptions ? this.snapCamera(camera, snapOptions) : camera;
    return this.run(command, (viewer) => viewer.setCamera(nextCamera), { capture });
  }

  moveCamera(delta, commandOptions) {
    assertMethod(this.viewer, 'getCamera');

    const camera = this.viewer.getCamera();
    const offset = normalizeVector3(delta);
    const nextCamera = {};

    if (camera.position) {
      nextCamera.position = addVector3(normalizeVector3(camera.position), offset);
    }

    if (camera.target) {
      nextCamera.target = addVector3(normalizeVector3(camera.target), offset);
    }

    return this.setCamera(nextCamera, {
      ...commandOptions,
      command: commandOptions?.command ?? 'move-camera'
    });
  }

  lookAt(target, commandOptions) {
    assertMethod(this.viewer, 'getCamera');

    const camera = this.viewer.getCamera();
    return this.setCamera({
      position: camera.position ? normalizeVector3(camera.position) : undefined,
      target: normalizeVector3(target, camera.target ?? [0, 0, 0])
    }, {
      ...commandOptions,
      command: commandOptions?.command ?? 'look-at'
    });
  }

  applyState(state, applyOptions, { capture = true, command = 'apply-state' } = {}) {
    return this.run(command, (viewer) => viewer.applyState(state, applyOptions), { capture });
  }

  frameBounds(bounds, { camera, capture = true, command = 'frame-bounds', snap = false } = {}) {
    const currentCamera = this.viewer.getCamera();
    const frameCamera = getFrameCamera(bounds, {
      fov: currentCamera.fov,
      ...camera
    });

    return this.setCamera(frameCamera, { capture, command, snap });
  }

  frameSelection(bounds, options) {
    return this.frameBounds(bounds, {
      ...options,
      command: options?.command ?? 'frame-selection'
    });
  }

  getHistoryApplyOptions(nextState, options = {}) {
    return {
      ...options,
      load: shouldLoadHistoryState(this.viewer.getState(), nextState, options.load)
    };
  }

  async undo(options) {
    const nextState = this.history.getUndoState();
    const result = await this.history.undo(this.viewer, this.getHistoryApplyOptions(nextState, options));
    this.emitChange('undo');
    return result;
  }

  async redo(options) {
    const nextState = this.history.getRedoState();
    const result = await this.history.redo(this.viewer, this.getHistoryApplyOptions(nextState, options));
    this.emitChange('redo');
    return result;
  }

  canUndo() {
    return this.history.canUndo();
  }

  canRedo() {
    return this.history.canRedo();
  }

  getHistoryState() {
    return this.history.getState();
  }

  emitChange(command) {
    this.dispatchEvent(createDetailEvent('change', {
      command,
      history: this.getHistoryState()
    }));
  }
}

export function createViewerEditor(viewer, options) {
  return new ViewerEditorController(viewer, options);
}

import {
  addVector3,
  normalizeVector3,
  subtractVector3
} from './bounds.js';

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function assertMethod(target, methodName, owner = 'ViewerTransformDragController') {
  if (typeof target?.[methodName] !== 'function') {
    throw new Error(`${owner} requires ${methodName}().`);
  }
}

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function normalizeLabel(label = 'drag-transform') {
  const normalized = `${label ?? 'drag-transform'}`.trim();
  return normalized || 'drag-transform';
}

function normalizeAxisMask(axis) {
  if (Array.isArray(axis)) {
    return normalizeVector3(axis, [1, 1, 1]).map((value) => value === 0 ? 0 : 1);
  }

  const normalized = `${axis ?? ''}`.trim().toLowerCase();

  if (normalized === 'x') {
    return [1, 0, 0];
  }

  if (normalized === 'y') {
    return [0, 1, 0];
  }

  if (normalized === 'z') {
    return [0, 0, 1];
  }

  return [1, 1, 1];
}

function normalizeZero(value) {
  return Object.is(value, -0) ? 0 : value;
}

function applyAxisMask(delta, axis) {
  const mask = normalizeAxisMask(axis);
  return [
    normalizeZero(delta[0] * mask[0]),
    normalizeZero(delta[1] * mask[1]),
    normalizeZero(delta[2] * mask[2])
  ];
}

function getTransformPosition(editor, fallback = [0, 0, 0]) {
  assertMethod(editor.viewer, 'getTransform');
  return normalizeVector3(editor.viewer.getTransform()?.position, fallback);
}

export class ViewerTransformDragController extends EventTarget {
  constructor(editor, interaction, {
    axis,
    capture = true,
    label = 'drag-transform',
    plane,
    snap = false
  } = {}) {
    super();

    assertMethod(editor, 'beginEditSession');
    assertMethod(editor, 'setTransform');
    assertMethod(interaction, 'getPlanePoint');

    this.axis = axis;
    this.capture = capture !== false;
    this.drag = null;
    this.editor = editor;
    this.interaction = interaction;
    this.label = normalizeLabel(label);
    this.plane = plane;
    this.snap = snap;
  }

  get active() {
    return !!this.drag;
  }

  getPlanePoint(pointer, options = {}) {
    return normalizeVector3(this.interaction.getPlanePoint(pointer, {
      ...options,
      plane: options.plane ?? this.plane
    }));
  }

  start(pointer, options = {}) {
    if (this.drag) {
      throw new Error('ViewerTransformDragController already has an active drag.');
    }

    const label = normalizeLabel(options.label ?? this.label);
    const startPoint = this.getPlanePoint(pointer, options);
    const startPosition = normalizeVector3(
      options.position,
      getTransformPosition(this.editor)
    );
    const editSession = this.editor.beginEditSession(label, {
      applyOptions: options.applyOptions,
      capture: options.capture ?? this.capture,
      state: options.state
    });

    this.drag = {
      axis: options.axis ?? this.axis,
      currentPoint: startPoint,
      delta: [0, 0, 0],
      editSession,
      label,
      plane: options.plane ?? this.plane,
      position: startPosition,
      snap: options.snap ?? this.snap,
      startPoint,
      startPosition
    };
    this.emitChange('start');
    return this.getState();
  }

  move(pointer, options = {}) {
    if (!this.drag) {
      throw new Error('ViewerTransformDragController.move requires an active drag.');
    }

    const currentPoint = this.getPlanePoint(pointer, {
      ...options,
      plane: options.plane ?? this.drag.plane
    });
    const rawDelta = subtractVector3(currentPoint, this.drag.startPoint);
    const delta = applyAxisMask(rawDelta, options.axis ?? this.drag.axis);
    const position = addVector3(this.drag.startPosition, delta);
    const command = options.command ?? `${this.drag.label}:preview`;
    const snap = options.snap ?? this.drag.snap;

    this.drag.currentPoint = currentPoint;
    this.drag.delta = delta;
    this.drag.position = position;

    this.drag.editSession.preview((editor) => {
      editor.setTransform({ position }, { capture: false, command, snap });
    }, { command });

    this.emitChange('move');
    return this.getState();
  }

  commit(options = {}) {
    if (!this.drag) {
      throw new Error('ViewerTransformDragController.commit requires an active drag.');
    }

    const drag = this.drag;
    this.drag = null;
    const result = drag.editSession.commit({
      capture: options.capture,
      command: options.command ?? drag.label
    });
    this.emitChange('commit', { result });
    return result;
  }

  cancel(options = {}) {
    if (!this.drag) {
      throw new Error('ViewerTransformDragController.cancel requires an active drag.');
    }

    const drag = this.drag;
    this.drag = null;
    const result = drag.editSession.cancel({
      applyOptions: options.applyOptions,
      command: options.command ?? `${drag.label}:cancel`
    });
    this.emitChange('cancel', { result });
    return result;
  }

  dispose({ cancel = true } = {}) {
    if (this.drag && cancel) {
      return this.cancel();
    }

    if (this.drag) {
      const drag = this.drag;
      this.drag = null;
      const result = drag.editSession.commit({
        capture: false,
        command: `${drag.label}:dispose`
      });
      this.emitChange('dispose', { result });
      return result;
    }

    this.drag = null;
    this.emitChange('dispose');
    return null;
  }

  getState() {
    if (!this.drag) {
      return {
        active: false,
        drag: null
      };
    }

    return {
      active: true,
      drag: {
        axis: cloneValue(this.drag.axis ?? null),
        currentPoint: cloneValue(this.drag.currentPoint),
        delta: cloneValue(this.drag.delta),
        editSession: this.drag.editSession.getState(),
        label: this.drag.label,
        position: cloneValue(this.drag.position),
        startPoint: cloneValue(this.drag.startPoint),
        startPosition: cloneValue(this.drag.startPosition)
      }
    };
  }

  emitChange(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState(),
      ...detail
    }));
  }
}

export function createViewerTransformDragController(editor, interaction, options) {
  return new ViewerTransformDragController(editor, interaction, options);
}

import {
  addVector3,
  getVectorLength,
  normalizeVector3,
  scaleVector3,
  subtractVector3
} from './bounds.js';
import {
  normalizeEuler,
  quaternionToEulerDegrees,
  rotateEuler as rotateEulerValues
} from './rotation.js';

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

function normalizeKeyList(value) {
  if (value === false || value === null || value === undefined) {
    return [];
  }

  return (Array.isArray(value) ? value : [value])
    .map((key) => `${key}`.trim())
    .filter(Boolean);
}

function matchesKey(event, keys) {
  return keys.some((key) => key === event.key || key === event.code);
}

const DEFAULT_TRANSFORM_HANDLE_FOCUS_SHORTCUTS = Object.freeze({
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -1,
  Tab: Object.freeze({
    offset: 1,
    shiftOffset: -1
  })
});

function normalizeTransformHandleFocusShortcut(shortcut, fallbackWrap) {
  if (shortcut === false || shortcut === null || shortcut === undefined) {
    return null;
  }

  if (typeof shortcut === 'object') {
    const offset = Math.trunc(normalizeNumber(shortcut.offset, 1));
    const hasShiftOffset = shortcut.shiftOffset !== undefined;
    const shiftOffset = hasShiftOffset
      ? Math.trunc(normalizeNumber(shortcut.shiftOffset, offset))
      : null;

    return {
      offset,
      shiftOffset,
      wrap: shortcut.wrap === undefined ? fallbackWrap : !!shortcut.wrap
    };
  }

  return {
    offset: Math.trunc(normalizeNumber(shortcut, 1)),
    shiftOffset: null,
    wrap: fallbackWrap
  };
}

function normalizeTransformHandleFocusShortcuts(shortcuts, {
  includeDefaultShortcuts = true,
  wrap = true
} = {}) {
  if (!shortcuts || typeof shortcuts !== 'object' || Array.isArray(shortcuts)) {
    if (shortcuts === undefined || shortcuts === null) {
      shortcuts = {};
    } else {
      throw new Error('Viewer transform handle focus shortcuts must be an object.');
    }
  }

  const mergedShortcuts = {
    ...(includeDefaultShortcuts ? DEFAULT_TRANSFORM_HANDLE_FOCUS_SHORTCUTS : {}),
    ...shortcuts
  };

  return Object.entries(mergedShortcuts)
    .map(([key, shortcut]) => {
      const normalizedKey = `${key}`.trim();
      const normalizedShortcut = normalizeTransformHandleFocusShortcut(shortcut, wrap);

      if (!normalizedKey || !normalizedShortcut) {
        return null;
      }

      return {
        key: normalizedKey,
        ...normalizedShortcut
      };
    })
    .filter(Boolean);
}

function normalizeTransformHandleCommandShortcuts(shortcuts = {}) {
  if (!shortcuts || typeof shortcuts !== 'object' || Array.isArray(shortcuts)) {
    if (shortcuts === undefined || shortcuts === null) {
      shortcuts = {};
    } else {
      throw new Error('Viewer transform handle command shortcuts must be an object.');
    }
  }

  return Object.entries(shortcuts)
    .map(([key, options]) => {
      const normalizedKey = `${key}`.trim();

      if (!normalizedKey || options === false || options === null || options === undefined) {
        return null;
      }

      if (!options || typeof options !== 'object' || Array.isArray(options)) {
        throw new Error('Viewer transform handle command shortcut options must be an object.');
      }

      return {
        key: normalizedKey,
        options: Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined))
      };
    })
    .filter(Boolean);
}

function isEditableTarget(target) {
  const tagName = `${target?.tagName ?? ''}`.toLowerCase();
  return tagName === 'input'
    || tagName === 'select'
    || tagName === 'textarea'
    || target?.isContentEditable === true;
}

function isPrimaryPointer(event, primaryButtonOnly) {
  return !primaryButtonOnly || event.button === undefined || event.button === 0;
}

function isPointerCaptureTarget(target) {
  return typeof target?.setPointerCapture === 'function'
    && typeof target?.releasePointerCapture === 'function';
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

function dotVector3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function normalizeNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeNonNegativeNumber(value, fallback) {
  return Math.max(0, normalizeNumber(value, fallback));
}

function applyAxisMask(delta, axis) {
  const mask = normalizeAxisMask(axis);
  return [
    normalizeZero(delta[0] * mask[0]),
    normalizeZero(delta[1] * mask[1]),
    normalizeZero(delta[2] * mask[2])
  ];
}

function isUniformScaleAxis(axis) {
  const normalized = `${axis ?? ''}`.trim().toLowerCase();
  return normalized === 'uniform' || normalized === 'all';
}

function normalizeScaleAxisMask(axis) {
  return isUniformScaleAxis(axis)
    ? [1, 1, 1]
    : normalizeAxisMask(axis);
}

function normalizeDragDirection(direction, axis, fallback = [1, 0, 0]) {
  let source = fallback;

  if (direction !== undefined) {
    source = normalizeVector3(direction, fallback);
  } else if (axis !== undefined && !isUniformScaleAxis(axis)) {
    source = normalizeScaleAxisMask(axis);
  }

  const length = getVectorLength(source);
  return length > 0 ? scaleVector3(source, 1 / length) : fallback;
}

function getTransformPosition(editor, fallback = [0, 0, 0]) {
  assertMethod(editor.viewer, 'getTransform');
  return normalizeVector3(editor.viewer.getTransform()?.position, fallback);
}

function getTransformScale(editor, fallback = [1, 1, 1]) {
  assertMethod(editor.viewer, 'getTransform');
  return normalizeVector3(editor.viewer.getTransform()?.scale, fallback);
}

function getTransformEuler(editor, fallback = [0, 0, 0]) {
  assertMethod(editor.viewer, 'getTransform');
  const transform = editor.viewer.getTransform();
  return transform?.quaternion
    ? quaternionToEulerDegrees(transform.quaternion)
    : normalizeEuler(transform?.euler, fallback);
}

function freezeTransformHandle(handle) {
  const next = { ...handle };

  if (Array.isArray(next.axis)) {
    next.axis = Object.freeze([...next.axis]);
  }

  if (Array.isArray(next.direction)) {
    next.direction = Object.freeze([...next.direction]);
  }

  return Object.freeze(next);
}

export const DEFAULT_VIEWER_TRANSFORM_HANDLES = Object.freeze([
  freezeTransformHandle({
    axis: 'x',
    id: 'translate-x',
    label: 'Move X',
    mode: 'translate'
  }),
  freezeTransformHandle({
    axis: 'y',
    id: 'translate-y',
    label: 'Move Y',
    mode: 'translate'
  }),
  freezeTransformHandle({
    axis: 'z',
    id: 'translate-z',
    label: 'Move Z',
    mode: 'translate'
  }),
  freezeTransformHandle({
    axis: 'uniform',
    direction: [1, 0, 0],
    id: 'scale-uniform',
    label: 'Scale',
    mode: 'scale'
  }),
  freezeTransformHandle({
    axis: 'x',
    id: 'scale-x',
    label: 'Scale X',
    mode: 'scale'
  }),
  freezeTransformHandle({
    axis: 'y',
    id: 'scale-y',
    label: 'Scale Y',
    mode: 'scale'
  }),
  freezeTransformHandle({
    axis: 'z',
    id: 'scale-z',
    label: 'Scale Z',
    mode: 'scale'
  }),
  freezeTransformHandle({
    axis: 'x',
    degreesPerUnit: 90,
    direction: [1, 0, 0],
    id: 'rotate-x',
    label: 'Rotate X',
    mode: 'rotate'
  }),
  freezeTransformHandle({
    axis: 'y',
    degreesPerUnit: 90,
    direction: [1, 0, 0],
    id: 'rotate-y',
    label: 'Rotate Y',
    mode: 'rotate'
  }),
  freezeTransformHandle({
    axis: 'z',
    degreesPerUnit: 90,
    direction: [1, 0, 0],
    id: 'rotate-z',
    label: 'Rotate Z',
    mode: 'rotate'
  })
]);

function getDefaultTransformHandle(id) {
  return DEFAULT_VIEWER_TRANSFORM_HANDLES.find((handle) => handle.id === id) ?? null;
}

function resolveTransformHandle(handle) {
  const resolved = typeof handle === 'string' ? getDefaultTransformHandle(handle) : handle;

  if (!resolved || typeof resolved !== 'object') {
    throw new Error(`Unknown viewer transform gesture handle: ${handle}`);
  }

  const mode = `${resolved.mode ?? ''}`.trim().toLowerCase();

  if (mode !== 'translate' && mode !== 'scale' && mode !== 'rotate') {
    throw new Error('Viewer transform gesture handle requires mode "translate", "scale", or "rotate".');
  }

  return {
    ...resolved,
    mode
  };
}

const TRANSFORM_HANDLE_COMMANDS = Object.freeze({
  rotate: 'rotate-model',
  scale: 'scale-model',
  translate: 'nudge-model'
});

function normalizeTransformHandleCommandAxis(axis, mode) {
  if (typeof axis !== 'string') {
    return null;
  }

  const normalized = axis.trim().toLowerCase();
  const validAxes = mode === 'scale'
    ? ['x', 'y', 'z', 'uniform', 'all']
    : ['x', 'y', 'z'];
  return validAxes.includes(normalized) ? normalized : null;
}

function normalizeTransformHandleCommandOptions(handle, options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new Error('Viewer transform handle command options must be an object.');
  }

  const { commandId: _commandId, ...commandOptions } = options;
  const axis = normalizeTransformHandleCommandAxis(handle.axis, handle.mode);
  const resolved = {};

  if (axis) {
    resolved.axis = axis;
  }

  if (handle.snap !== undefined) {
    resolved.snap = handle.snap;
  }

  return {
    ...resolved,
    ...Object.fromEntries(Object.entries(commandOptions).filter(([, value]) => value !== undefined))
  };
}

function resolveTransformHandleCommandModelSource(source) {
  if (source && typeof source === 'object' && Array.isArray(source.handles)) {
    return source;
  }

  return createViewerTransformHandleModel({
    handles: source ?? DEFAULT_VIEWER_TRANSFORM_HANDLES
  });
}

function pickOptions(source, keys) {
  return Object.fromEntries(keys
    .filter((key) => source[key] !== undefined)
    .map((key) => [key, source[key]]));
}

function getTransformHandleId(handle) {
  if (typeof handle === 'string') {
    return handle;
  }

  const id = `${handle?.id ?? ''}`.trim();
  return id || null;
}

function isTransformHandleDisabled(handle) {
  return !!(handle && typeof handle === 'object' && handle.disabled);
}

function normalizeOptionalHandleId(id) {
  return id === undefined || id === null
    ? null
    : `${id}`.trim() || null;
}

function normalizeOptionalText(value) {
  if (value === undefined || value === null) {
    return null;
  }

  const text = `${value}`.trim();
  return text || null;
}

function normalizeHandleDisabledUpdate(value) {
  if (value && typeof value === 'object') {
    const disabled = value.disabled === undefined ? true : !!value.disabled;
    return {
      disabled,
      disabledReason: disabled ? normalizeOptionalText(value.disabledReason) : null
    };
  }

  return {
    disabled: !!value,
    disabledReason: null
  };
}

function findTargetAttribute(target, attribute, boundary) {
  if (!attribute) {
    return null;
  }

  let node = target;

  while (node) {
    if (typeof node.getAttribute === 'function') {
      const value = node.getAttribute(attribute);

      if (value !== null && value !== undefined && `${value}`.trim()) {
        return `${value}`.trim();
      }
    }

    if (node === boundary) {
      break;
    }

    node = node.parentElement ?? node.parentNode ?? null;
  }

  return null;
}

function cloneTransformHandle(handle) {
  const next = { ...handle };

  if (Array.isArray(next.axis)) {
    next.axis = [...next.axis];
  }

  if (Array.isArray(next.direction)) {
    next.direction = [...next.direction];
  }

  if (next.plane !== undefined) {
    next.plane = cloneValue(next.plane);
  }

  if (next.snap && typeof next.snap === 'object') {
    next.snap = cloneValue(next.snap);
  }

  return next;
}

function normalizeTransformHandleItem(handle, index) {
  const resolved = resolveTransformHandle(handle);
  const id = getTransformHandleId(resolved);

  if (!id) {
    throw new Error('Viewer transform handle requires an id.');
  }

  return freezeTransformHandle({
    ...resolved,
    disabled: !!resolved.disabled,
    disabledReason: resolved.disabled ? normalizeOptionalText(resolved.disabledReason) : null,
    group: `${resolved.group ?? resolved.mode}`.trim() || resolved.mode,
    id,
    label: `${resolved.label ?? id}`.trim() || id,
    order: Number.isFinite(Number(resolved.order)) ? Number(resolved.order) : index
  });
}

function normalizeTransformHandleList(handles = DEFAULT_VIEWER_TRANSFORM_HANDLES) {
  const seen = new Set();

  return handles
    .map(normalizeTransformHandleItem)
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
    .map((handle) => {
      if (seen.has(handle.id)) {
        throw new Error(`Duplicate viewer transform handle id: ${handle.id}`);
      }

      seen.add(handle.id);
      return handle;
    });
}

function getTransformHandleAxisVector(handle) {
  if (Array.isArray(handle.axis)) {
    const axis = normalizeVector3(handle.axis, [0, 0, 0]);
    const length = getVectorLength(axis);
    return length > 0 ? scaleVector3(axis, 1 / length) : [0, 0, 0];
  }

  const axis = `${handle.axis ?? ''}`.trim().toLowerCase();

  if (axis === 'x') {
    return [1, 0, 0];
  }

  if (axis === 'y') {
    return [0, 1, 0];
  }

  if (axis === 'z') {
    return [0, 0, 1];
  }

  if (Array.isArray(handle.direction)) {
    const direction = normalizeVector3(handle.direction, [0, 0, 0]);
    const length = getVectorLength(direction);
    return length > 0 ? scaleVector3(direction, 1 / length) : [0, 0, 0];
  }

  return [0, 0, 0];
}

function getTransformHandleGroups(handles) {
  const groups = new Map();

  handles.forEach((handle) => {
    if (!groups.has(handle.group)) {
      groups.set(handle.group, {
        handleIds: [],
        id: handle.group,
        label: handle.group
      });
    }

    groups.get(handle.group).handleIds.push(handle.id);
  });

  return [...groups.values()];
}

function getProjectionModelViewport(model) {
  return model?.handles?.find((handle) => handle?.screen?.viewport)?.screen.viewport ?? null;
}

function getScreenHitPoint(pointer, viewport) {
  if (Array.isArray(pointer)) {
    return [
      normalizeNumber(pointer[0], 0),
      normalizeNumber(pointer[1], 0)
    ];
  }

  if (pointer?.clientX !== undefined || pointer?.clientY !== undefined) {
    return [
      normalizeNumber(pointer.clientX, 0) - normalizeNumber(viewport?.left, 0),
      normalizeNumber(pointer.clientY, 0) - normalizeNumber(viewport?.top, 0)
    ];
  }

  if (pointer?.offsetX !== undefined || pointer?.offsetY !== undefined) {
    return [
      normalizeNumber(pointer.offsetX, 0),
      normalizeNumber(pointer.offsetY, 0)
    ];
  }

  return [
    normalizeNumber(pointer?.x, 0),
    normalizeNumber(pointer?.y, 0)
  ];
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

export class ViewerTransformScaleDragController extends EventTarget {
  constructor(editor, interaction, {
    axis = 'uniform',
    capture = true,
    direction,
    label = 'scale-transform',
    minFactor = 0.0001,
    plane,
    sensitivity = 1,
    snap = false
  } = {}) {
    super();

    assertMethod(editor, 'beginEditSession', 'ViewerTransformScaleDragController');
    assertMethod(editor, 'setTransform', 'ViewerTransformScaleDragController');
    assertMethod(interaction, 'getPlanePoint', 'ViewerTransformScaleDragController');

    this.axis = axis;
    this.capture = capture !== false;
    this.direction = direction;
    this.drag = null;
    this.editor = editor;
    this.interaction = interaction;
    this.label = normalizeLabel(label);
    this.minFactor = normalizeNonNegativeNumber(minFactor, 0.0001);
    this.plane = plane;
    this.sensitivity = normalizeNumber(sensitivity, 1);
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
      throw new Error('ViewerTransformScaleDragController already has an active drag.');
    }

    const axis = options.axis ?? this.axis;
    const direction = normalizeDragDirection(options.direction ?? this.direction, axis);
    const label = normalizeLabel(options.label ?? this.label);
    const startPoint = this.getPlanePoint(pointer, options);
    const startScale = normalizeVector3(
      options.scale,
      getTransformScale(this.editor)
    );
    const editSession = this.editor.beginEditSession(label, {
      applyOptions: options.applyOptions,
      capture: options.capture ?? this.capture,
      state: options.state
    });

    this.drag = {
      axis,
      currentPoint: startPoint,
      delta: [0, 0, 0],
      direction,
      editSession,
      factor: 1,
      label,
      minFactor: normalizeNonNegativeNumber(options.minFactor, this.minFactor),
      plane: options.plane ?? this.plane,
      scale: startScale,
      sensitivity: normalizeNumber(options.sensitivity, this.sensitivity),
      snap: options.snap ?? this.snap,
      startPoint,
      startScale
    };
    this.emitChange('start');
    return this.getState();
  }

  move(pointer, options = {}) {
    if (!this.drag) {
      throw new Error('ViewerTransformScaleDragController.move requires an active drag.');
    }

    const axis = options.axis ?? this.drag.axis;
    const direction = normalizeDragDirection(options.direction ?? this.drag.direction, axis);
    const currentPoint = this.getPlanePoint(pointer, {
      ...options,
      plane: options.plane ?? this.drag.plane
    });
    const delta = subtractVector3(currentPoint, this.drag.startPoint);
    const sensitivity = normalizeNumber(options.sensitivity, this.drag.sensitivity);
    const minFactor = normalizeNonNegativeNumber(options.minFactor, this.drag.minFactor);
    const factor = Math.max(minFactor, 1 + dotVector3(delta, direction) * sensitivity);
    const axisMask = normalizeScaleAxisMask(axis);
    const scale = this.drag.startScale.map((value, index) => (
      normalizeZero(axisMask[index] ? value * factor : value)
    ));
    const command = options.command ?? `${this.drag.label}:preview`;
    const snap = options.snap ?? this.drag.snap;

    this.drag.axis = axis;
    this.drag.currentPoint = currentPoint;
    this.drag.delta = delta;
    this.drag.direction = direction;
    this.drag.factor = factor;
    this.drag.scale = scale;

    this.drag.editSession.preview((editor) => {
      editor.setTransform({ scale }, { capture: false, command, snap });
    }, { command });

    this.emitChange('move');
    return this.getState();
  }

  commit(options = {}) {
    if (!this.drag) {
      throw new Error('ViewerTransformScaleDragController.commit requires an active drag.');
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
      throw new Error('ViewerTransformScaleDragController.cancel requires an active drag.');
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
        direction: cloneValue(this.drag.direction),
        editSession: this.drag.editSession.getState(),
        factor: this.drag.factor,
        label: this.drag.label,
        scale: cloneValue(this.drag.scale),
        startPoint: cloneValue(this.drag.startPoint),
        startScale: cloneValue(this.drag.startScale)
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

export class ViewerTransformRotateDragController extends EventTarget {
  constructor(editor, interaction, {
    axis = 'y',
    capture = true,
    degreesPerUnit = 90,
    direction,
    label = 'rotate-transform',
    plane,
    snap = false
  } = {}) {
    super();

    assertMethod(editor, 'beginEditSession', 'ViewerTransformRotateDragController');
    assertMethod(editor, 'setRotation', 'ViewerTransformRotateDragController');
    assertMethod(interaction, 'getPlanePoint', 'ViewerTransformRotateDragController');

    this.axis = axis;
    this.capture = capture !== false;
    this.degreesPerUnit = normalizeNumber(degreesPerUnit, 90);
    this.direction = direction;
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
      throw new Error('ViewerTransformRotateDragController already has an active drag.');
    }

    const axis = options.axis ?? this.axis;
    const direction = normalizeDragDirection(options.direction ?? this.direction, undefined);
    const label = normalizeLabel(options.label ?? this.label);
    const startPoint = this.getPlanePoint(pointer, options);
    const startEuler = normalizeEuler(
      options.euler,
      getTransformEuler(this.editor)
    );
    const editSession = this.editor.beginEditSession(label, {
      applyOptions: options.applyOptions,
      capture: options.capture ?? this.capture,
      state: options.state
    });

    this.drag = {
      angle: 0,
      axis,
      currentPoint: startPoint,
      degreesPerUnit: normalizeNumber(options.degreesPerUnit, this.degreesPerUnit),
      delta: [0, 0, 0],
      direction,
      editSession,
      euler: startEuler,
      eulerDelta: [0, 0, 0],
      label,
      plane: options.plane ?? this.plane,
      snap: options.snap ?? this.snap,
      startEuler,
      startPoint
    };
    this.emitChange('start');
    return this.getState();
  }

  move(pointer, options = {}) {
    if (!this.drag) {
      throw new Error('ViewerTransformRotateDragController.move requires an active drag.');
    }

    const axis = options.axis ?? this.drag.axis;
    const direction = normalizeDragDirection(options.direction ?? this.drag.direction, undefined);
    const currentPoint = this.getPlanePoint(pointer, {
      ...options,
      plane: options.plane ?? this.drag.plane
    });
    const delta = subtractVector3(currentPoint, this.drag.startPoint);
    const degreesPerUnit = normalizeNumber(options.degreesPerUnit, this.drag.degreesPerUnit);
    const angle = dotVector3(delta, direction) * degreesPerUnit;
    const axisMask = normalizeAxisMask(axis);
    const eulerDelta = axisMask.map((value) => normalizeZero(value * angle));
    const euler = rotateEulerValues(this.drag.startEuler, eulerDelta);
    const command = options.command ?? `${this.drag.label}:preview`;
    const snap = options.snap ?? this.drag.snap;

    this.drag.angle = angle;
    this.drag.axis = axis;
    this.drag.currentPoint = currentPoint;
    this.drag.degreesPerUnit = degreesPerUnit;
    this.drag.delta = delta;
    this.drag.direction = direction;
    this.drag.euler = euler;
    this.drag.eulerDelta = eulerDelta;

    this.drag.editSession.preview((editor) => {
      editor.setRotation({ euler }, { capture: false, command, snap });
    }, { command });

    this.emitChange('move');
    return this.getState();
  }

  commit(options = {}) {
    if (!this.drag) {
      throw new Error('ViewerTransformRotateDragController.commit requires an active drag.');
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
      throw new Error('ViewerTransformRotateDragController.cancel requires an active drag.');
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
        angle: this.drag.angle,
        axis: cloneValue(this.drag.axis ?? null),
        currentPoint: cloneValue(this.drag.currentPoint),
        degreesPerUnit: this.drag.degreesPerUnit,
        delta: cloneValue(this.drag.delta),
        direction: cloneValue(this.drag.direction),
        editSession: this.drag.editSession.getState(),
        euler: cloneValue(this.drag.euler),
        eulerDelta: cloneValue(this.drag.eulerDelta),
        label: this.drag.label,
        startEuler: cloneValue(this.drag.startEuler),
        startPoint: cloneValue(this.drag.startPoint)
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

export class ViewerTransformDragInputBinding extends EventTarget {
  constructor(transformDrag, {
    cancelKey = 'Escape',
    capturePointer = true,
    ignoreEditableTargets = true,
    keyboardTarget,
    pointerOptions,
    preventDefault = true,
    primaryButtonOnly = true,
    stopPropagation = false,
    target
  } = {}) {
    super();

    if (!target || typeof target.addEventListener !== 'function') {
      throw new Error('ViewerTransformDragInputBinding requires a target with addEventListener().');
    }

    assertMethod(transformDrag, 'start', 'ViewerTransformDragInputBinding');
    assertMethod(transformDrag, 'move', 'ViewerTransformDragInputBinding');
    assertMethod(transformDrag, 'commit', 'ViewerTransformDragInputBinding');
    assertMethod(transformDrag, 'cancel', 'ViewerTransformDragInputBinding');

    this.activePointerId = null;
    this.cancelKeys = normalizeKeyList(cancelKey);
    this.capturePointer = capturePointer;
    this.connected = false;
    this.ignoreEditableTargets = ignoreEditableTargets;
    this.keyboardTarget = keyboardTarget === undefined ? target : keyboardTarget;
    this.pointerCaptureTarget = null;
    this.pointerOptions = pointerOptions;
    this.preventDefault = preventDefault;
    this.primaryButtonOnly = primaryButtonOnly;
    this.stopPropagation = stopPropagation;
    this.target = target;
    this.transformDrag = transformDrag;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);

    this.connect();
  }

  connect() {
    if (this.connected) {
      return () => this.disconnect();
    }

    this.target.addEventListener('pointerdown', this.handlePointerDown);
    this.target.addEventListener('pointermove', this.handlePointerMove);
    this.target.addEventListener('pointercancel', this.handlePointerCancel);
    this.target.addEventListener('pointerup', this.handlePointerUp);

    if (this.keyboardTarget?.addEventListener) {
      this.keyboardTarget.addEventListener('keydown', this.handleKeyDown);
    }

    this.connected = true;
    this.emit('connect');
    return () => this.disconnect();
  }

  disconnect() {
    if (!this.connected) {
      return;
    }

    this.target.removeEventListener('pointerdown', this.handlePointerDown);
    this.target.removeEventListener('pointermove', this.handlePointerMove);
    this.target.removeEventListener('pointercancel', this.handlePointerCancel);
    this.target.removeEventListener('pointerup', this.handlePointerUp);

    if (this.keyboardTarget?.removeEventListener) {
      this.keyboardTarget.removeEventListener('keydown', this.handleKeyDown);
    }

    this.connected = false;
    this.emit('disconnect');
  }

  dispose({ cancel = true } = {}) {
    const result = this.closeActiveDrag(cancel ? 'cancel' : 'dispose');
    this.disconnect();
    return result;
  }

  getState() {
    return {
      active: this.transformDrag.active,
      activePointerId: this.activePointerId,
      cancelKeys: [...this.cancelKeys],
      connected: this.connected
    };
  }

  getPointerOptions(event, action) {
    return typeof this.pointerOptions === 'function'
      ? this.pointerOptions(event, action)
      : this.pointerOptions;
  }

  isActivePointer(event) {
    return this.activePointerId === null
      || event.pointerId === undefined
      || event.pointerId === this.activePointerId;
  }

  captureActivePointer(event) {
    this.activePointerId = event.pointerId ?? null;
    this.pointerCaptureTarget = null;

    const captureTarget = event.currentTarget ?? this.target;

    if (
      this.capturePointer
      && event.pointerId !== undefined
      && isPointerCaptureTarget(captureTarget)
    ) {
      try {
        captureTarget.setPointerCapture(event.pointerId);
        this.pointerCaptureTarget = captureTarget;
      } catch {
        this.pointerCaptureTarget = null;
      }
    }
  }

  releaseActivePointer() {
    const pointerId = this.activePointerId;
    const captureTarget = this.pointerCaptureTarget;

    this.activePointerId = null;
    this.pointerCaptureTarget = null;

    if (pointerId !== null && isPointerCaptureTarget(captureTarget)) {
      try {
        captureTarget.releasePointerCapture(pointerId);
      } catch {
        // Pointer capture may already be released after pointerup or pointercancel.
      }
    }
  }

  closeActiveDrag(action) {
    if (!this.transformDrag.active) {
      this.releaseActivePointer();
      return null;
    }

    try {
      if (action === 'dispose' && typeof this.transformDrag.dispose === 'function') {
        return this.transformDrag.dispose({ cancel: false });
      }

      return this.transformDrag.cancel();
    } finally {
      this.releaseActivePointer();
    }
  }

  handlePointerDown(event) {
    if (!isPrimaryPointer(event, this.primaryButtonOnly) || this.transformDrag.active) {
      return null;
    }

    const result = this.transformDrag.start(event, this.getPointerOptions(event, 'pointer-down'));
    this.captureActivePointer(event);

    this.consume(event);
    this.emit('pointer-down', { event, result });
    return result;
  }

  handlePointerMove(event) {
    if (!this.transformDrag.active || !this.isActivePointer(event)) {
      return null;
    }

    const result = this.transformDrag.move(event, this.getPointerOptions(event, 'pointer-move'));
    this.consume(event);
    this.emit('pointer-move', { event, result });
    return result;
  }

  handlePointerUp(event) {
    if (
      !isPrimaryPointer(event, this.primaryButtonOnly)
      || !this.transformDrag.active
      || !this.isActivePointer(event)
    ) {
      return null;
    }

    let result;

    try {
      this.transformDrag.move(event, this.getPointerOptions(event, 'pointer-up'));
      result = this.transformDrag.commit();
    } finally {
      this.releaseActivePointer();
    }

    this.consume(event);
    this.emit('pointer-up', { event, result });
    return result;
  }

  handlePointerCancel(event) {
    if (!this.transformDrag.active || !this.isActivePointer(event)) {
      return null;
    }

    const result = this.closeActiveDrag('cancel');
    this.consume(event);
    this.emit('pointer-cancel', { event, result });
    return result;
  }

  handleKeyDown(event) {
    if (this.ignoreEditableTargets && isEditableTarget(event.target)) {
      return null;
    }

    if (!this.transformDrag.active || !matchesKey(event, this.cancelKeys)) {
      return null;
    }

    const result = this.closeActiveDrag('cancel');
    this.consume(event);
    this.emit('shortcut', { event, result, shortcutAction: 'cancel' });
    return result;
  }

  consume(event) {
    if (this.preventDefault && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    if (this.stopPropagation && typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
  }

  emit(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState(),
      ...detail
    }));
  }
}

export class ViewerTransformGestureInputBinding extends EventTarget {
  constructor(editor, interaction, {
    cancelKey = 'Escape',
    capturePointer = true,
    controllerOptions,
    handle,
    handleAttribute = 'data-transform-handle',
    ignoreEditableTargets = true,
    keyboardTarget,
    pointerOptions,
    preventDefault = true,
    primaryButtonOnly = true,
    stopPropagation = false,
    target
  } = {}) {
    super();

    if (!target || typeof target.addEventListener !== 'function') {
      throw new Error('ViewerTransformGestureInputBinding requires a target with addEventListener().');
    }

    this.activeController = null;
    this.activeHandle = null;
    this.activeHandleId = null;
    this.activePointerId = null;
    this.cancelKeys = normalizeKeyList(cancelKey);
    this.capturePointer = capturePointer;
    this.connected = false;
    this.controllerOptions = controllerOptions;
    this.editor = editor;
    this.handle = handle;
    this.handleAttribute = handleAttribute;
    this.ignoreEditableTargets = ignoreEditableTargets;
    this.interaction = interaction;
    this.keyboardTarget = keyboardTarget === undefined ? target : keyboardTarget;
    this.pointerCaptureTarget = null;
    this.pointerOptions = pointerOptions;
    this.preventDefault = preventDefault;
    this.primaryButtonOnly = primaryButtonOnly;
    this.stopPropagation = stopPropagation;
    this.target = target;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);

    this.connect();
  }

  connect() {
    if (this.connected) {
      return () => this.disconnect();
    }

    this.target.addEventListener('pointerdown', this.handlePointerDown);
    this.target.addEventListener('pointermove', this.handlePointerMove);
    this.target.addEventListener('pointercancel', this.handlePointerCancel);
    this.target.addEventListener('pointerup', this.handlePointerUp);

    if (this.keyboardTarget?.addEventListener) {
      this.keyboardTarget.addEventListener('keydown', this.handleKeyDown);
    }

    this.connected = true;
    this.emit('connect');
    return () => this.disconnect();
  }

  disconnect() {
    if (!this.connected) {
      return;
    }

    this.target.removeEventListener('pointerdown', this.handlePointerDown);
    this.target.removeEventListener('pointermove', this.handlePointerMove);
    this.target.removeEventListener('pointercancel', this.handlePointerCancel);
    this.target.removeEventListener('pointerup', this.handlePointerUp);

    if (this.keyboardTarget?.removeEventListener) {
      this.keyboardTarget.removeEventListener('keydown', this.handleKeyDown);
    }

    this.connected = false;
    this.emit('disconnect');
  }

  dispose({ cancel = true } = {}) {
    const result = this.closeActiveDrag(cancel ? 'cancel' : 'dispose');
    this.disconnect();
    return result;
  }

  getState() {
    return {
      active: !!this.activeController?.active,
      activeHandleId: this.activeHandleId,
      activePointerId: this.activePointerId,
      cancelKeys: [...this.cancelKeys],
      connected: this.connected
    };
  }

  resolveHandle(event) {
    if (typeof this.handle === 'function') {
      return this.handle(event) ?? null;
    }

    if (this.handle !== undefined) {
      return this.handle ?? null;
    }

    return findTargetAttribute(
      event.target ?? event.currentTarget ?? this.target,
      this.handleAttribute,
      this.target
    );
  }

  getControllerOptions(event, handle) {
    return typeof this.controllerOptions === 'function'
      ? this.controllerOptions(event, handle)
      : this.controllerOptions;
  }

  getPointerOptions(event, action, handle = this.activeHandle) {
    return typeof this.pointerOptions === 'function'
      ? this.pointerOptions(event, action, handle)
      : this.pointerOptions;
  }

  createController(handle, event) {
    return createViewerTransformGestureController(
      this.editor,
      this.interaction,
      handle,
      this.getControllerOptions(event, handle)
    );
  }

  isActivePointer(event) {
    return this.activePointerId === null
      || event.pointerId === undefined
      || event.pointerId === this.activePointerId;
  }

  captureActivePointer(event) {
    this.activePointerId = event.pointerId ?? null;
    this.pointerCaptureTarget = null;

    const captureTarget = event.currentTarget ?? this.target;

    if (
      this.capturePointer
      && event.pointerId !== undefined
      && isPointerCaptureTarget(captureTarget)
    ) {
      try {
        captureTarget.setPointerCapture(event.pointerId);
        this.pointerCaptureTarget = captureTarget;
      } catch {
        this.pointerCaptureTarget = null;
      }
    }
  }

  releaseActivePointer() {
    const pointerId = this.activePointerId;
    const captureTarget = this.pointerCaptureTarget;

    this.activePointerId = null;
    this.pointerCaptureTarget = null;

    if (pointerId !== null && isPointerCaptureTarget(captureTarget)) {
      try {
        captureTarget.releasePointerCapture(pointerId);
      } catch {
        // Pointer capture may already be released after pointerup or pointercancel.
      }
    }
  }

  clearActiveController() {
    this.activeController = null;
    this.activeHandle = null;
    this.activeHandleId = null;
  }

  closeActiveDrag(action) {
    const controller = this.activeController;

    if (!controller?.active) {
      this.clearActiveController();
      this.releaseActivePointer();
      return null;
    }

    try {
      if (action === 'dispose' && typeof controller.dispose === 'function') {
        return controller.dispose({ cancel: false });
      }

      return controller.cancel();
    } finally {
      this.clearActiveController();
      this.releaseActivePointer();
    }
  }

  handlePointerDown(event) {
    if (!isPrimaryPointer(event, this.primaryButtonOnly) || this.activeController?.active) {
      return null;
    }

    const handle = this.resolveHandle(event);

    if (!handle) {
      return null;
    }

    if (isTransformHandleDisabled(handle)) {
      return null;
    }

    const controller = this.createController(handle, event);
    const result = controller.start(event, this.getPointerOptions(event, 'pointer-down', handle));

    this.activeController = controller;
    this.activeHandle = handle;
    this.activeHandleId = getTransformHandleId(handle);
    this.captureActivePointer(event);

    this.consume(event);
    this.emit('pointer-down', {
      controller,
      event,
      handle,
      handleId: this.activeHandleId,
      result
    });
    return result;
  }

  handlePointerMove(event) {
    if (!this.activeController?.active || !this.isActivePointer(event)) {
      return null;
    }

    const result = this.activeController.move(
      event,
      this.getPointerOptions(event, 'pointer-move')
    );
    this.consume(event);
    this.emit('pointer-move', {
      controller: this.activeController,
      event,
      handle: this.activeHandle,
      handleId: this.activeHandleId,
      result
    });
    return result;
  }

  handlePointerUp(event) {
    if (
      !isPrimaryPointer(event, this.primaryButtonOnly)
      || !this.activeController?.active
      || !this.isActivePointer(event)
    ) {
      return null;
    }

    const controller = this.activeController;
    const handle = this.activeHandle;
    const handleId = this.activeHandleId;
    let result;
    let committed = false;

    try {
      controller.move(event, this.getPointerOptions(event, 'pointer-up'));
      result = controller.commit();
      committed = true;
    } finally {
      if (committed || !controller.active) {
        this.clearActiveController();
      }

      this.releaseActivePointer();
    }

    this.consume(event);
    this.emit('pointer-up', {
      controller,
      event,
      handle,
      handleId,
      result
    });
    return result;
  }

  handlePointerCancel(event) {
    if (!this.activeController?.active || !this.isActivePointer(event)) {
      return null;
    }

    const handle = this.activeHandle;
    const handleId = this.activeHandleId;
    const result = this.closeActiveDrag('cancel');
    this.consume(event);
    this.emit('pointer-cancel', {
      event,
      handle,
      handleId,
      result
    });
    return result;
  }

  handleKeyDown(event) {
    if (this.ignoreEditableTargets && isEditableTarget(event.target)) {
      return null;
    }

    if (!this.activeController?.active || !matchesKey(event, this.cancelKeys)) {
      return null;
    }

    const handle = this.activeHandle;
    const handleId = this.activeHandleId;
    const result = this.closeActiveDrag('cancel');
    this.consume(event);
    this.emit('shortcut', {
      event,
      handle,
      handleId,
      result,
      shortcutAction: 'cancel'
    });
    return result;
  }

  consume(event) {
    if (this.preventDefault && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    if (this.stopPropagation && typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
  }

  emit(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState(),
      ...detail
    }));
  }
}

export class ViewerTransformHandleKeyboardBinding extends EventTarget {
  constructor(controller, {
    ignoreEditableTargets = true,
    includeDefaultShortcuts = true,
    keyboardTarget,
    preventDefault = true,
    shortcuts = {},
    stopPropagation = false,
    target,
    wrap = true
  } = {}) {
    super();

    assertMethod(controller, 'focusAdjacentHandle', 'ViewerTransformHandleKeyboardBinding');
    assertMethod(controller, 'getModel', 'ViewerTransformHandleKeyboardBinding');

    const resolvedTarget = keyboardTarget === undefined ? target : keyboardTarget;

    if (!resolvedTarget || typeof resolvedTarget.addEventListener !== 'function') {
      throw new Error('ViewerTransformHandleKeyboardBinding requires a keyboard target with addEventListener().');
    }

    this.connected = false;
    this.controller = controller;
    this.ignoreEditableTargets = ignoreEditableTargets;
    this.keyboardTarget = resolvedTarget;
    this.preventDefault = preventDefault;
    this.shortcutEntries = normalizeTransformHandleFocusShortcuts(shortcuts, {
      includeDefaultShortcuts,
      wrap
    });
    this.stopPropagation = stopPropagation;
    this.target = resolvedTarget;

    this.handleKeyDown = this.handleKeyDown.bind(this);

    this.connect();
  }

  connect() {
    if (this.connected) {
      return () => this.disconnect();
    }

    this.keyboardTarget.addEventListener('keydown', this.handleKeyDown);
    this.connected = true;
    this.emit('connect');
    return () => this.disconnect();
  }

  disconnect() {
    if (!this.connected) {
      return;
    }

    this.keyboardTarget.removeEventListener('keydown', this.handleKeyDown);
    this.connected = false;
    this.emit('disconnect');
  }

  dispose() {
    this.disconnect();
  }

  getState() {
    return {
      connected: this.connected,
      focusedHandleId: this.controller.getModel().focusedHandleId,
      shortcuts: this.getShortcutMap()
    };
  }

  getShortcutMap() {
    return Object.fromEntries(this.shortcutEntries.map((shortcut) => [
      shortcut.key,
      {
        offset: shortcut.offset,
        ...(shortcut.shiftOffset === null ? {} : { shiftOffset: shortcut.shiftOffset }),
        wrap: shortcut.wrap
      }
    ]));
  }

  getShortcutForEvent(event) {
    return this.shortcutEntries.find((shortcut) => (
      shortcut.key === event.key || shortcut.key === event.code
    )) ?? null;
  }

  handleKeyDown(event) {
    if (this.ignoreEditableTargets && isEditableTarget(event.target)) {
      return null;
    }

    const shortcut = this.getShortcutForEvent(event);

    if (!shortcut) {
      return null;
    }

    const offset = event.shiftKey && shortcut.shiftOffset !== null
      ? shortcut.shiftOffset
      : shortcut.offset;
    const model = this.controller.focusAdjacentHandle(offset, { wrap: shortcut.wrap });

    this.consume(event);
    this.emit('shortcut', {
      event,
      model,
      offset,
      shortcut: shortcut.key,
      shortcutAction: 'focus-adjacent'
    });
    return model;
  }

  consume(event) {
    if (this.preventDefault && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    if (this.stopPropagation && typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
  }

  emit(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState(),
      ...detail
    }));
  }
}

export class ViewerTransformHandleCommandKeyboardBinding extends EventTarget {
  constructor(controller, commands, {
    ignoreEditableTargets = true,
    keyboardTarget,
    preventDefault = true,
    shortcuts = {},
    stopPropagation = false,
    target
  } = {}) {
    super();

    assertMethod(controller, 'createFocusedHandleCommand', 'ViewerTransformHandleCommandKeyboardBinding');
    assertMethod(controller, 'getModel', 'ViewerTransformHandleCommandKeyboardBinding');
    assertMethod(commands, 'canRun', 'ViewerTransformHandleCommandKeyboardBinding');
    assertMethod(commands, 'run', 'ViewerTransformHandleCommandKeyboardBinding');

    const resolvedTarget = keyboardTarget === undefined ? target : keyboardTarget;

    if (!resolvedTarget || typeof resolvedTarget.addEventListener !== 'function') {
      throw new Error('ViewerTransformHandleCommandKeyboardBinding requires a keyboard target with addEventListener().');
    }

    this.commands = commands;
    this.connected = false;
    this.controller = controller;
    this.ignoreEditableTargets = ignoreEditableTargets;
    this.keyboardTarget = resolvedTarget;
    this.preventDefault = preventDefault;
    this.shortcutEntries = [];
    this.stopPropagation = stopPropagation;
    this.target = resolvedTarget;

    this.handleCommandsChange = this.handleCommandsChange.bind(this);
    this.handleControllerChange = this.handleControllerChange.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);

    this.setShortcuts(shortcuts, { emit: false });
    this.commands.addEventListener?.('change', this.handleCommandsChange);
    this.controller.addEventListener?.('change', this.handleControllerChange);
    this.connect();
  }

  setShortcuts(shortcuts = {}, { emit = true } = {}) {
    this.shortcutEntries = normalizeTransformHandleCommandShortcuts(shortcuts);

    if (emit) {
      this.emit('set-shortcuts');
    }

    return this.getState();
  }

  connect() {
    if (this.connected) {
      return () => this.disconnect();
    }

    this.keyboardTarget.addEventListener('keydown', this.handleKeyDown);
    this.connected = true;
    this.emit('connect');
    return () => this.disconnect();
  }

  disconnect() {
    if (!this.connected) {
      return;
    }

    this.keyboardTarget.removeEventListener('keydown', this.handleKeyDown);
    this.connected = false;
    this.emit('disconnect');
  }

  dispose() {
    this.disconnect();
    this.commands.removeEventListener?.('change', this.handleCommandsChange);
    this.controller.removeEventListener?.('change', this.handleControllerChange);
  }

  getState() {
    return {
      connected: this.connected,
      focusedHandleId: this.controller.getModel().focusedHandleId,
      shortcuts: this.getShortcutMap()
    };
  }

  getShortcutMap() {
    return Object.fromEntries(this.shortcutEntries.map((shortcut) => [
      shortcut.key,
      { ...shortcut.options }
    ]));
  }

  getShortcutForEvent(event) {
    return this.shortcutEntries.find((shortcut) => (
      shortcut.key === event.key || shortcut.key === event.code
    )) ?? null;
  }

  handleCommandsChange() {
    this.emit('commands');
  }

  handleControllerChange() {
    this.emit('controller');
  }

  handleKeyDown(event) {
    if (this.ignoreEditableTargets && isEditableTarget(event.target)) {
      return null;
    }

    const shortcut = this.getShortcutForEvent(event);

    if (!shortcut) {
      return null;
    }

    const command = this.controller.createFocusedHandleCommand(shortcut.options);

    if (!command || !this.commands.canRun(command.command, command.options)) {
      return null;
    }

    const result = this.commands.run(command.command, command.options);

    this.consume(event);
    this.emit('shortcut', {
      command,
      event,
      options: shortcut.options,
      result,
      shortcut: shortcut.key,
      shortcutAction: 'run-focused-command'
    });
    return result;
  }

  consume(event) {
    if (this.preventDefault && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    if (this.stopPropagation && typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
  }

  emit(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState(),
      ...detail
    }));
  }
}

export function createViewerTransformHandleModel({
  activeHandleId = null,
  focusedHandleId = null,
  hoveredHandleId = null,
  handles = DEFAULT_VIEWER_TRANSFORM_HANDLES
} = {}) {
  const normalizedHandles = normalizeTransformHandleList(handles);
  const activeId = normalizeOptionalHandleId(activeHandleId);
  const focusedId = normalizeOptionalHandleId(focusedHandleId);
  const hoveredId = normalizeOptionalHandleId(hoveredHandleId);

  const modelHandles = normalizedHandles.map((handle) => {
    const active = handle.id === activeId;
    const disabled = !!handle.disabled;
    const focused = handle.id === focusedId;
    const hovered = handle.id === hoveredId;
    return {
      ...cloneTransformHandle(handle),
      active,
      ariaDisabled: disabled,
      ariaPressed: active,
      disabled,
      disabledReason: disabled ? normalizeOptionalText(handle.disabledReason) : null,
      focused,
      hovered
    };
  });

  return {
    activeHandleId: activeId,
    focusedHandleId: focusedId,
    groups: getTransformHandleGroups(modelHandles),
    hoveredHandleId: hoveredId,
    handles: modelHandles
  };
}

export function createViewerTransformHandleCommandModel(source, commands, options = {}) {
  assertMethod(commands, 'get', 'createViewerTransformHandleCommandModel');

  const sourceModel = resolveTransformHandleCommandModelSource(source);
  const handles = sourceModel.handles.map((handle) => {
    const command = createViewerTransformHandleCommand(handle, options);
    const commandModel = commands.get(command.command, command.options);
    const missingReason = `Viewer command not found: ${command.command}`;
    const commandEnabled = !handle.disabled && commandModel?.enabled === true;
    const commandDisabledReason = commandEnabled
      ? null
      : (handle.disabled && handle.disabledReason) || commandModel?.disabledReason || (commandModel ? null : missingReason);

    return {
      ...handle,
      command: command.command,
      commandDisabled: !commandEnabled,
      commandDisabledReason,
      commandEnabled,
      commandGroup: commandModel?.group ?? null,
      commandId: command.commandId,
      commandLabel: commandModel?.label ?? command.commandId,
      commandOptions: command.options,
      commandOrder: commandModel?.order ?? null,
      commandShortcut: commandModel?.shortcut ?? null,
      commandVisible: commandModel?.visible === true
    };
  });

  return {
    activeHandleId: sourceModel.activeHandleId ?? null,
    focusedHandleId: sourceModel.focusedHandleId ?? null,
    groups: sourceModel.groups ?? getTransformHandleGroups(handles),
    handles,
    hoveredHandleId: sourceModel.hoveredHandleId ?? null,
    length: handles.length
  };
}

export function createViewerTransformHandleProjectionModel(interaction, {
  activeHandleId,
  focusedHandleId,
  handles,
  hoveredHandleId,
  model,
  origin,
  size = 1,
  transform,
  visibleOnly = false,
  ...projectionOptions
} = {}) {
  if (!interaction || typeof interaction.projectWorldToScreen !== 'function') {
    throw new Error('createViewerTransformHandleProjectionModel requires an interaction controller.');
  }

  const sourceModel = model ?? createViewerTransformHandleModel({
    activeHandleId,
    focusedHandleId,
    handles,
    hoveredHandleId
  });
  const transformOrigin = normalizeVector3(origin, normalizeVector3(transform?.position, [0, 0, 0]));
  const handleSize = normalizeNumber(size, 1);
  const projectedHandles = sourceModel.handles
    .map((handle) => {
      const axisVector = getTransformHandleAxisVector(handle);
      const disabled = !!handle.disabled;
      const point = addVector3(transformOrigin, scaleVector3(axisVector, handleSize));
      const screen = interaction.projectWorldToScreen(point, projectionOptions);

      return {
        ...cloneTransformHandle(handle),
        active: !!handle.active,
        ariaDisabled: disabled,
        ariaPressed: !!handle.ariaPressed,
        axisVector,
        disabled,
        focused: !!handle.focused,
        inViewport: screen.inViewport,
        point,
        screen,
        visible: screen.visible
      };
    })
    .filter((handle) => !visibleOnly || (handle.visible && handle.inViewport));

  return {
    activeHandleId: sourceModel.activeHandleId ?? null,
    focusedHandleId: sourceModel.focusedHandleId ?? null,
    groups: getTransformHandleGroups(projectedHandles),
    handles: projectedHandles,
    hoveredHandleId: sourceModel.hoveredHandleId ?? null,
    length: projectedHandles.length,
    origin: transformOrigin
  };
}

export function findViewerTransformHandleScreenHit(model, pointer, {
  includeDisabled = false,
  radius = 12,
  visibleOnly = true
} = {}) {
  const handles = Array.isArray(model?.handles) ? model.handles : [];
  const hitRadius = Math.max(0, normalizeNumber(radius, 12));
  const point = getScreenHitPoint(pointer, getProjectionModelViewport(model));
  let bestHit = null;

  handles.forEach((handle) => {
    if (!includeDisabled && handle.disabled) {
      return;
    }

    if (visibleOnly && (!handle.visible || !handle.inViewport)) {
      return;
    }

    const screenX = handle.screen?.x;
    const screenY = handle.screen?.y;

    if (!Number.isFinite(screenX) || !Number.isFinite(screenY)) {
      return;
    }

    const distance = Math.hypot(screenX - point[0], screenY - point[1]);

    if (distance > hitRadius) {
      return;
    }

    if (!bestHit || distance < bestHit.distance) {
      bestHit = {
        distance,
        handle,
        handleId: handle.id,
        point
      };
    }
  });

  return bestHit;
}

export class ViewerTransformHandleController extends EventTarget {
  constructor(editor, interaction, {
    handles = DEFAULT_VIEWER_TRANSFORM_HANDLES
  } = {}) {
    super();

    this.binding = null;
    this.editor = editor;
    this.focusedHandleId = null;
    this.handles = normalizeTransformHandleList(handles);
    this.hoveredHandleId = null;
    this.interaction = interaction;

    this.handleBindingChange = this.handleBindingChange.bind(this);
  }

  getModel() {
    return createViewerTransformHandleModel({
      activeHandleId: this.binding?.getState?.().activeHandleId ?? null,
      focusedHandleId: this.focusedHandleId,
      hoveredHandleId: this.hoveredHandleId,
      handles: this.handles
    });
  }

  getCommandModel(commands, options = {}) {
    return createViewerTransformHandleCommandModel(this.getModel(), commands, options);
  }

  hitTest(pointer, options = {}) {
    const {
      includeDisabled,
      radius,
      ...projectionOptions
    } = options;
    const projection = this.project(projectionOptions);

    return findViewerTransformHandleScreenHit(projection, pointer, {
      includeDisabled,
      radius,
      visibleOnly: options.visibleOnly
    });
  }

  project(options = {}) {
    return createViewerTransformHandleProjectionModel(this.interaction, {
      ...options,
      model: this.getModel(),
      transform: options.transform ?? this.editor.viewer?.getTransform?.()
    });
  }

  getHandles() {
    return this.handles.map(cloneTransformHandle);
  }

  getHandle(id) {
    const normalizedId = `${id ?? ''}`.trim();
    return this.handles.find((handle) => handle.id === normalizedId) ?? null;
  }

  getFocusedHandle() {
    return this.focusedHandleId ? this.getHandle(this.focusedHandleId) : null;
  }

  createFocusedHandleCommand(options = {}) {
    const handle = this.getFocusedHandle();
    return handle ? createViewerTransformHandleCommand(handle, options) : null;
  }

  canRunFocusedHandleCommand(commands, options = {}) {
    const command = this.createFocusedHandleCommand(options);
    if (!command) {
      return false;
    }

    assertMethod(commands, 'canRun', 'ViewerTransformHandleController');
    return commands.canRun(command.command, command.options);
  }

  runFocusedHandleCommand(commands, options = {}) {
    const command = this.createFocusedHandleCommand(options);
    if (!command) {
      return null;
    }

    assertMethod(commands, 'run', 'ViewerTransformHandleController');
    return commands.run(command.command, command.options);
  }

  setHandleDisabled(handleId, disabled = true, reason = null) {
    const normalizedId = normalizeOptionalHandleId(handleId);

    if (!normalizedId) {
      throw new Error('Viewer transform handle id is required.');
    }

    const handle = this.getHandle(normalizedId);

    if (!handle) {
      throw new Error(`Viewer transform handle not found: ${normalizedId}`);
    }

    const nextDisabled = !!disabled;
    const disabledReason = nextDisabled ? normalizeOptionalText(reason) : null;
    const shouldClearFocus = nextDisabled && this.focusedHandleId === normalizedId;
    const shouldClearHover = nextDisabled && this.hoveredHandleId === normalizedId;

    if (
      handle.disabled === nextDisabled
      && normalizeOptionalText(handle.disabledReason) === disabledReason
      && !shouldClearFocus
      && !shouldClearHover
    ) {
      return this.getModel();
    }

    this.handles = normalizeTransformHandleList(this.handles.map((item) => (
      item.id === normalizedId
        ? {
            ...cloneTransformHandle(item),
            disabled: nextDisabled,
            disabledReason
          }
        : item
    )));

    if (shouldClearHover) {
      this.hoveredHandleId = null;
    }

    if (shouldClearFocus) {
      this.focusedHandleId = null;
    }

    this.emitChange('handle-disabled', {
      disabled: nextDisabled,
      disabledReason,
      handleId: normalizedId
    });
    return this.getModel();
  }

  setHandlesDisabled(updates) {
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      throw new Error('Viewer transform handle disabled updates must be an object.');
    }

    const entries = Object.entries(updates);

    if (!entries.length) {
      return this.getModel();
    }

    const normalizedUpdates = entries.map(([handleId, update]) => {
      const normalizedId = normalizeOptionalHandleId(handleId);

      if (!normalizedId) {
        throw new Error('Viewer transform handle id is required.');
      }

      const handle = this.getHandle(normalizedId);

      if (!handle) {
        throw new Error(`Viewer transform handle not found: ${normalizedId}`);
      }

      return {
        handleId: normalizedId,
        ...normalizeHandleDisabledUpdate(update)
      };
    });
    const updateById = new Map();

    normalizedUpdates.forEach((update) => {
      if (updateById.has(update.handleId)) {
        throw new Error(`Duplicate viewer transform handle id: ${update.handleId}`);
      }

      updateById.set(update.handleId, update);
    });

    let changed = false;
    let shouldClearFocus = false;
    let shouldClearHover = false;
    const nextHandles = this.handles.map((item) => {
      const update = updateById.get(item.id);

      if (!update) {
        return item;
      }

      if (update.disabled && this.hoveredHandleId === item.id) {
        shouldClearHover = true;
      }

      if (update.disabled && this.focusedHandleId === item.id) {
        shouldClearFocus = true;
      }

      if (
        item.disabled === update.disabled
        && normalizeOptionalText(item.disabledReason) === update.disabledReason
      ) {
        return item;
      }

      changed = true;
      return {
        ...cloneTransformHandle(item),
        disabled: update.disabled,
        disabledReason: update.disabledReason
      };
    });

    if (!changed && !shouldClearFocus && !shouldClearHover) {
      return this.getModel();
    }

    if (changed) {
      this.handles = normalizeTransformHandleList(nextHandles);
    }

    if (shouldClearHover) {
      this.hoveredHandleId = null;
    }

    if (shouldClearFocus) {
      this.focusedHandleId = null;
    }

    this.emitChange('handles-disabled', {
      handles: normalizedUpdates.map(({ disabled, disabledReason, handleId }) => ({
        disabled,
        disabledReason,
        handleId
      }))
    });
    return this.getModel();
  }

  setFocusedHandleId(handleId) {
    const focusedId = normalizeOptionalHandleId(handleId);

    if (focusedId) {
      const handle = this.getHandle(focusedId);

      if (!handle) {
        throw new Error(`Viewer transform handle not found: ${focusedId}`);
      }

      if (handle.disabled) {
        throw new Error(`Viewer transform handle is disabled: ${focusedId}`);
      }
    }

    if (this.focusedHandleId === focusedId) {
      return this.getModel();
    }

    this.focusedHandleId = focusedId;
    this.emitChange('focus');
    return this.getModel();
  }

  focusAdjacentHandle(offset = 1, { wrap = true } = {}) {
    const step = Math.trunc(normalizeNumber(offset, 1));

    if (step === 0) {
      return this.getModel();
    }

    const focusableHandles = this.handles.filter((handle) => !handle.disabled);

    if (!focusableHandles.length) {
      return this.setFocusedHandleId(null);
    }

    const currentIndex = focusableHandles.findIndex((handle) => handle.id === this.focusedHandleId);
    let nextIndex = currentIndex === -1
      ? (step < 0 ? focusableHandles.length - 1 : 0)
      : currentIndex + step;

    if (wrap) {
      nextIndex = ((nextIndex % focusableHandles.length) + focusableHandles.length) % focusableHandles.length;
    } else {
      nextIndex = Math.max(0, Math.min(focusableHandles.length - 1, nextIndex));
    }

    return this.setFocusedHandleId(focusableHandles[nextIndex].id);
  }

  setHoveredHandleId(handleId) {
    const hoveredId = normalizeOptionalHandleId(handleId);

    if (hoveredId && !this.getHandle(hoveredId)) {
      throw new Error(`Viewer transform handle not found: ${hoveredId}`);
    }

    if (this.hoveredHandleId === hoveredId) {
      return this.getModel();
    }

    this.hoveredHandleId = hoveredId;
    this.emitChange('hover');
    return this.getModel();
  }

  updateHoveredHandleFromPointer(pointer, options = {}) {
    const hit = this.hitTest(pointer, options);
    this.setHoveredHandleId(hit?.handleId ?? null);
    return hit;
  }

  setHandles(handles) {
    this.handles = normalizeTransformHandleList(handles);

    if (this.hoveredHandleId && !this.getHandle(this.hoveredHandleId)) {
      this.hoveredHandleId = null;
    }

    const focusedHandle = this.focusedHandleId ? this.getHandle(this.focusedHandleId) : null;

    if (this.focusedHandleId && (!focusedHandle || focusedHandle.disabled)) {
      this.focusedHandleId = null;
    }

    this.emitChange('handles');
    return this.getModel();
  }

  resolveHandle(handle, { includeDisabled = false } = {}) {
    const resolved = typeof handle === 'string'
      ? this.getHandle(handle) ?? handle
      : handle ?? null;

    if (!includeDisabled && isTransformHandleDisabled(resolved)) {
      return null;
    }

    return resolved;
  }

  resolveEventHandle(event, handle, handleAttribute, target) {
    if (typeof handle === 'function') {
      return this.resolveHandle(handle(event));
    }

    if (handle !== undefined) {
      return this.resolveHandle(handle);
    }

    const id = findTargetAttribute(
      event.target ?? event.currentTarget ?? target,
      handleAttribute,
      target
    );

    return id ? this.resolveHandle(id) : null;
  }

  createController(handleOrId, options) {
    const handle = this.resolveHandle(handleOrId, { includeDisabled: true });

    if (!handle) {
      throw new Error(`Viewer transform handle not found: ${handleOrId}`);
    }

    if (isTransformHandleDisabled(handle)) {
      throw new Error(`Viewer transform handle is disabled: ${getTransformHandleId(handle)}`);
    }

    return createViewerTransformGestureController(this.editor, this.interaction, handle, options);
  }

  bindInput(target, options = {}) {
    const {
      handle,
      handleAttribute = 'data-transform-handle',
      ...bindingOptions
    } = options;

    this.binding?.removeEventListener?.('change', this.handleBindingChange);
    this.binding?.dispose?.();
    this.binding = createViewerTransformGestureInputBinding(this.editor, this.interaction, {
      ...bindingOptions,
      handle: (event) => this.resolveEventHandle(event, handle, handleAttribute, target),
      handleAttribute: false,
      target
    });
    this.binding.addEventListener('change', this.handleBindingChange);
    this.emitChange('bind-input', { binding: this.binding });
    return this.binding;
  }

  dispose() {
    this.binding?.removeEventListener?.('change', this.handleBindingChange);
    this.binding?.dispose?.();
    this.binding = null;
    this.focusedHandleId = null;
    this.hoveredHandleId = null;
    this.emitChange('dispose');
  }

  handleBindingChange(event) {
    this.emitChange('input', {
      inputEvent: event?.detail
    });
  }

  emitChange(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      model: this.getModel(),
      ...detail
    }));
  }
}

export function createViewerTransformDragController(editor, interaction, options) {
  return new ViewerTransformDragController(editor, interaction, options);
}

export function createViewerTransformScaleDragController(editor, interaction, options) {
  return new ViewerTransformScaleDragController(editor, interaction, options);
}

export function createViewerTransformRotateDragController(editor, interaction, options) {
  return new ViewerTransformRotateDragController(editor, interaction, options);
}

export function createViewerTransformGestureController(editor, interaction, handle, options = {}) {
  const descriptor = resolveTransformHandle(handle);
  const resolved = {
    ...descriptor,
    ...options,
    mode: descriptor.mode
  };

  if (resolved.mode === 'translate') {
    return createViewerTransformDragController(editor, interaction, pickOptions(resolved, [
      'axis',
      'capture',
      'label',
      'plane',
      'snap'
    ]));
  }

  if (resolved.mode === 'scale') {
    return createViewerTransformScaleDragController(editor, interaction, pickOptions(resolved, [
      'axis',
      'capture',
      'direction',
      'label',
      'minFactor',
      'plane',
      'sensitivity',
      'snap'
    ]));
  }

  return createViewerTransformRotateDragController(editor, interaction, pickOptions(resolved, [
    'axis',
    'capture',
    'degreesPerUnit',
    'direction',
    'label',
    'plane',
    'snap'
  ]));
}

export function createViewerTransformHandleCommand(handle, options = {}) {
  const descriptor = resolveTransformHandle(handle);
  const commandId = normalizeOptionalText(options?.commandId) ?? TRANSFORM_HANDLE_COMMANDS[descriptor.mode];

  return {
    command: commandId,
    commandId,
    options: normalizeTransformHandleCommandOptions(descriptor, options)
  };
}

export function createViewerTransformDragInputBinding(transformDrag, options) {
  return new ViewerTransformDragInputBinding(transformDrag, options);
}

export function createViewerTransformGestureInputBinding(editor, interaction, options) {
  return new ViewerTransformGestureInputBinding(editor, interaction, options);
}

export function createViewerTransformHandleCommandKeyboardBinding(controller, commands, options) {
  return new ViewerTransformHandleCommandKeyboardBinding(controller, commands, options);
}

export function createViewerTransformHandleKeyboardBinding(controller, options) {
  return new ViewerTransformHandleKeyboardBinding(controller, options);
}

export function createViewerTransformHandleController(editor, interaction, options) {
  return new ViewerTransformHandleController(editor, interaction, options);
}

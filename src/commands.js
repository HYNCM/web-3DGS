function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function normalizeId(value) {
  return `${value ?? ''}`.trim();
}

function normalizeShortcut(shortcut) {
  if (shortcut === false || shortcut === null || shortcut === undefined) {
    return null;
  }

  const text = `${shortcut}`.trim();
  return text || null;
}

function normalizeShortcutBinding(shortcut, binding) {
  if (binding === false || binding === null || binding === undefined) {
    return null;
  }

  const normalizedShortcut = normalizeShortcut(shortcut);

  if (!normalizedShortcut) {
    return null;
  }

  const commandId = normalizeId(typeof binding === 'string' ? binding : binding.command ?? binding.id);

  if (!commandId) {
    throw new Error(`Viewer command shortcut requires a command id: ${shortcut}`);
  }

  return {
    commandId,
    options: typeof binding === 'string' ? {} : binding.options ?? {},
    shortcut: normalizedShortcut
  };
}

function normalizeShortcutBindings(shortcuts = {}) {
  if (!shortcuts || typeof shortcuts !== 'object') {
    return [];
  }

  return Object.entries(shortcuts)
    .map(([shortcut, binding]) => normalizeShortcutBinding(shortcut, binding))
    .filter(Boolean);
}

function normalizeShortcutParts(shortcut) {
  return `${shortcut ?? ''}`
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean);
}

function getShortcutDescriptor(shortcut) {
  const parts = normalizeShortcutParts(shortcut);
  const key = parts.find((part) => !['alt', 'cmd', 'command', 'control', 'ctrl', 'meta', 'mod', 'option', 'shift'].includes(part));

  if (!key) {
    return null;
  }

  return {
    alt: parts.includes('alt') || parts.includes('option'),
    ctrl: parts.includes('ctrl') || parts.includes('control'),
    key,
    meta: parts.includes('cmd') || parts.includes('command') || parts.includes('meta'),
    mod: parts.includes('mod'),
    shift: parts.includes('shift')
  };
}

function normalizeEventKey(event) {
  const key = `${event?.key ?? ''}`.toLowerCase();
  const code = `${event?.code ?? ''}`.toLowerCase();

  if (key === ' ') {
    return 'space';
  }

  if (key) {
    return key;
  }

  if (code.startsWith('key')) {
    return code.slice(3);
  }

  if (code.startsWith('digit')) {
    return code.slice(5);
  }

  return code;
}

function shortcutMatchesEvent(shortcut, event) {
  const descriptor = getShortcutDescriptor(shortcut);

  if (!descriptor) {
    return false;
  }

  const key = normalizeEventKey(event);
  const code = `${event?.code ?? ''}`.toLowerCase();
  const eventKeys = new Set([key, code].filter(Boolean));
  const modPressed = event?.metaKey === true || event?.ctrlKey === true;

  return eventKeys.has(descriptor.key)
    && event?.altKey === descriptor.alt
    && event?.shiftKey === descriptor.shift
    && (descriptor.mod ? modPressed : event?.ctrlKey === descriptor.ctrl && event?.metaKey === descriptor.meta);
}

function isEditableTarget(target) {
  const tagName = `${target?.tagName ?? ''}`.toLowerCase();
  return tagName === 'input'
    || tagName === 'select'
    || tagName === 'textarea'
    || target?.isContentEditable === true;
}

function isPromiseLike(value) {
  return value && typeof value.then === 'function';
}

function readCommandValue(value, session, options, fallback) {
  if (typeof value === 'function') {
    return value(session, options);
  }

  return value === undefined ? fallback : value;
}

function getPendingToolCount(session) {
  return Number(session.tools?.getState?.().pendingCount ?? 0);
}

function hasActiveSelection(session) {
  return !!session.selections?.getActiveBounds?.();
}

function hasActiveAsset(session) {
  return !!session.assets?.activeId;
}

function hasActiveCameraPath(session) {
  return !!session.cameraPaths?.activeId;
}

function hasEditorMethod(methodName) {
  return (session) => typeof session.editor?.[methodName] === 'function';
}

function assertSession(session) {
  if (!session || typeof session.getState !== 'function') {
    throw new Error('ViewerCommandController requires a session with getState().');
  }
}

function normalizeCommand(command, index = 0) {
  const id = normalizeId(command?.id);

  if (!id) {
    throw new Error('Viewer command requires an id.');
  }

  if (typeof command.run !== 'function') {
    throw new Error(`Viewer command requires run(): ${id}`);
  }

  return {
    disabledReason: command.disabledReason,
    enabled: command.enabled,
    group: `${command.group ?? 'workspace'}`.trim() || 'workspace',
    id,
    label: `${command.label ?? id}`.trim() || id,
    order: Number.isFinite(Number(command.order)) ? Number(command.order) : index,
    run: command.run,
    shortcut: normalizeShortcut(command.shortcut),
    visible: command.visible
  };
}

function createCommandModel(command, session, options = {}) {
  const visible = !!readCommandValue(command.visible, session, options, true);
  const enabled = visible && !!readCommandValue(command.enabled, session, options, true);
  const disabledReason = enabled
    ? null
    : readCommandValue(command.disabledReason, session, options, null);

  return {
    disabled: !enabled,
    disabledReason,
    enabled,
    group: command.group,
    id: command.id,
    label: command.label,
    order: command.order,
    shortcut: command.shortcut,
    visible
  };
}

function normalizeCommands(commands) {
  return commands.map(normalizeCommand)
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

function getLoadAssetOptions(options = {}) {
  const { id, ...loadOptions } = options ?? {};
  return {
    id,
    loadOptions
  };
}

function getEditorCommandOptions(options = {}, command) {
  return {
    capture: options.capture,
    command: options.command ?? command,
    snap: options.snap
  };
}

function normalizeNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeDirection(direction = 1) {
  return normalizeNumber(direction, 1) < 0 ? -1 : 1;
}

function normalizeAxis(axis = 'x') {
  const normalized = `${axis ?? 'x'}`.trim().toLowerCase();
  return ['x', 'y', 'z'].includes(normalized) ? normalized : 'x';
}

function normalizeScaleAxis(axis = 'uniform') {
  const normalized = `${axis ?? 'uniform'}`.trim().toLowerCase();
  return ['x', 'y', 'z', 'uniform', 'all'].includes(normalized) ? normalized : 'uniform';
}

function getAxisIndex(axis) {
  return { x: 0, y: 1, z: 2 }[normalizeAxis(axis)];
}

function getAxisVector(axis, amount) {
  const vector = [0, 0, 0];
  vector[getAxisIndex(axis)] = amount;
  return vector;
}

function getAxisScaleVector(axis, factor) {
  const vector = [1, 1, 1];
  vector[getAxisIndex(axis)] = factor;
  return vector;
}

function getPositiveStep(step, axis, fallback) {
  if (Array.isArray(step)) {
    return getPositiveStep(step[getAxisIndex(axis)], axis, fallback);
  }

  const number = Number(step);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function getSnappingState(session) {
  return session.editor?.getSnappingState?.() ?? session.getState?.().snapping ?? null;
}

function getActiveEditSession(session) {
  return session.editor?.getEditSession?.() ?? null;
}

function hasActiveEditSession(session) {
  return !!getActiveEditSession(session);
}

function hasDirtyEditSession(session) {
  return getActiveEditSession(session)?.getState?.().dirty === true;
}

function getNudgeDelta(session, options = {}, {
  axis = 'x',
  direction = 1,
  stepKey = 'positionStep',
  fallback = 0.1
} = {}) {
  if (Array.isArray(options.delta)) {
    return options.delta;
  }

  const resolvedAxis = normalizeAxis(options.axis ?? axis);
  const snapping = getSnappingState(session);
  const defaultAmount = getPositiveStep(snapping?.[stepKey] ?? snapping?.step, resolvedAxis, fallback);
  const amount = normalizeNumber(options.amount, defaultAmount) * normalizeDirection(options.direction ?? direction);
  return getAxisVector(resolvedAxis, amount);
}

function getRotationDelta(session, options = {}) {
  if (Array.isArray(options.deltaEuler)) {
    return options.deltaEuler;
  }

  const axis = normalizeAxis(options.axis ?? 'y');
  const snapping = getSnappingState(session);
  const defaultAmount = getPositiveStep(snapping?.rotationStep, axis, 5);
  const amount = normalizeNumber(options.amount, defaultAmount) * normalizeDirection(options.direction);
  return getAxisVector(axis, amount);
}

function getScaleFactor(session, options = {}) {
  const axis = normalizeScaleAxis(options.axis);
  const axisSpecific = ['x', 'y', 'z'].includes(axis);

  if (Array.isArray(options.factor)) {
    return options.factor;
  }

  if (options.factor !== undefined) {
    const factor = normalizeNumber(options.factor, 1);
    return axisSpecific ? getAxisScaleVector(axis, factor) : factor;
  }

  const snapping = getSnappingState(session);
  const amount = getPositiveStep(snapping?.scaleStep, axisSpecific ? axis : 'x', 0.1);
  const factor = 1 + amount;
  const resolvedFactor = normalizeDirection(options.direction) < 0 ? 1 / factor : factor;
  return axisSpecific ? getAxisScaleVector(axis, resolvedFactor) : resolvedFactor;
}

function normalizeError(error) {
  return {
    message: error?.message ?? `${error}`,
    name: error?.name ?? 'Error'
  };
}

export const DEFAULT_VIEWER_COMMANDS = [
  {
    disabledReason: 'Nothing to undo',
    enabled: (session) => !!session.editor?.canUndo?.(),
    group: 'history',
    id: 'undo',
    label: 'Undo',
    order: 10,
    run: (session, options) => session.editor.undo(options),
    shortcut: 'mod+z'
  },
  {
    disabledReason: 'Nothing to redo',
    enabled: (session) => !!session.editor?.canRedo?.(),
    group: 'history',
    id: 'redo',
    label: 'Redo',
    order: 20,
    run: (session, options) => session.editor.redo(options),
    shortcut: 'mod+shift+z'
  },
  {
    group: 'workspace',
    id: 'save-preset',
    label: 'Save View',
    order: 30,
    run: (session, options) => session.savePreset(options),
    shortcut: 'mod+s'
  },
  {
    disabledReason: 'No active selection',
    enabled: hasActiveSelection,
    group: 'camera',
    id: 'frame-active-selection',
    label: 'Frame Selection',
    order: 40,
    run: (session, options) => session.selections.frameActive(session.editor, options),
    shortcut: 'f'
  },
  {
    disabledReason: 'No editor translate command',
    enabled: hasEditorMethod('translate'),
    group: 'edit',
    id: 'nudge-model',
    label: 'Nudge Model',
    order: 42,
    run: (session, options = {}) => session.editor.translate(
      getNudgeDelta(session, options),
      getEditorCommandOptions(options, 'nudge-model')
    )
  },
  {
    disabledReason: 'No editor rotation command',
    enabled: hasEditorMethod('rotateEuler'),
    group: 'edit',
    id: 'rotate-model',
    label: 'Rotate Model',
    order: 43,
    run: (session, options = {}) => session.editor.rotateEuler(
      getRotationDelta(session, options),
      getEditorCommandOptions(options, 'rotate-model')
    )
  },
  {
    disabledReason: 'No editor scale command',
    enabled: hasEditorMethod('scaleBy'),
    group: 'edit',
    id: 'scale-model',
    label: 'Scale Model',
    order: 44,
    run: (session, options = {}) => session.editor.scaleBy(
      getScaleFactor(session, options),
      getEditorCommandOptions(options, 'scale-model')
    )
  },
  {
    disabledReason: 'No editor camera command',
    enabled: hasEditorMethod('moveCamera'),
    group: 'camera',
    id: 'nudge-camera',
    label: 'Nudge Camera',
    order: 45,
    run: (session, options = {}) => session.editor.moveCamera(
      getNudgeDelta(session, options, {
        axis: 'z',
        direction: -1,
        stepKey: 'cameraStep',
        fallback: 0.25
      }),
      getEditorCommandOptions(options, 'nudge-camera')
    )
  },
  {
    disabledReason: (session) => hasActiveEditSession(session)
      ? 'Edit session has no changes'
      : 'No active edit session',
    enabled: hasDirtyEditSession,
    group: 'edit',
    id: 'commit-edit-session',
    label: 'Commit Edit',
    order: 46,
    run: (session, options = {}) => getActiveEditSession(session).commit(options)
  },
  {
    disabledReason: 'No active edit session',
    enabled: hasActiveEditSession,
    group: 'edit',
    id: 'cancel-edit-session',
    label: 'Cancel Edit',
    order: 47,
    run: (session, options = {}) => getActiveEditSession(session).cancel(options),
    shortcut: 'escape'
  },
  {
    disabledReason: 'No active asset',
    enabled: hasActiveAsset,
    group: 'assets',
    id: 'load-active-asset',
    label: 'Load Active Asset',
    order: 50,
    run: (session, options = {}) => {
      const { id, loadOptions } = getLoadAssetOptions(options);
      return session.loadAsset(id ?? session.assets.activeId, loadOptions);
    }
  },
  {
    disabledReason: 'No active camera path',
    enabled: hasActiveCameraPath,
    group: 'camera',
    id: 'apply-active-camera-path',
    label: 'Apply Camera Path',
    order: 55,
    run: (session, options = {}) => session.applyCameraPath(
      options.id ?? session.cameraPaths.activeId,
      options.time ?? 0,
      options
    )
  },
  {
    disabledReason: 'No active camera path',
    enabled: hasActiveCameraPath,
    group: 'camera',
    id: 'play-active-camera-path',
    label: 'Play Camera Path',
    order: 56,
    run: (session, options = {}) => session.cameraPlayer.play({
      pathId: options.id ?? session.cameraPaths.activeId,
      ...options
    })
  },
  {
    disabledReason: 'Camera path is not playing',
    enabled: (session) => session.cameraPlayer?.getState?.().playing === true,
    group: 'camera',
    id: 'pause-camera-path',
    label: 'Pause Camera Path',
    order: 57,
    run: (session) => session.cameraPlayer.pause()
  },
  {
    disabledReason: 'No pending tool gesture',
    enabled: (session) => getPendingToolCount(session) > 0,
    group: 'tools',
    id: 'clear-tool-pointers',
    label: 'Cancel Tool Gesture',
    order: 60,
    run: (session) => {
      session.tools.cancel();
      return session.tools.getState();
    },
    shortcut: 'escape'
  },
  {
    group: 'workspace',
    id: 'export-session',
    label: 'Export Session',
    order: 70,
    run: (session) => session.export()
  }
];

export class ViewerCommandController extends EventTarget {
  constructor(session, {
    commands = DEFAULT_VIEWER_COMMANDS
  } = {}) {
    super();
    assertSession(session);
    this.commands = new Map();
    this.disposed = false;
    this.session = session;
    this.setCommands(commands, { emit: false });
  }

  setCommands(commands = DEFAULT_VIEWER_COMMANDS, { emit = true } = {}) {
    this.commands.clear();
    normalizeCommands(commands).forEach((command) => {
      this.commands.set(command.id, command);
    });

    if (emit) {
      this.emitChange('set-commands');
    }

    return this.getState();
  }

  register(command) {
    const normalized = normalizeCommand(command, this.commands.size);
    this.commands.set(normalized.id, normalized);
    this.emitChange('register', { id: normalized.id });
    return this.get(normalized.id);
  }

  unregister(id) {
    const commandId = normalizeId(id);
    const deleted = this.commands.delete(commandId);

    if (deleted) {
      this.emitChange('unregister', { id: commandId });
    }

    return deleted;
  }

  get(id, options) {
    const command = this.commands.get(normalizeId(id));
    return command ? createCommandModel(command, this.session, options) : null;
  }

  list(options = {}) {
    const includeHidden = !!options.includeHidden;
    return Array.from(this.commands.values())
      .map((command) => createCommandModel(command, this.session, options))
      .filter((command) => includeHidden || command.visible);
  }

  canRun(id, options) {
    return !!this.get(id, options)?.enabled;
  }

  run(id, options = {}) {
    const commandId = normalizeId(id);
    const command = this.commands.get(commandId);

    if (!command) {
      throw new Error(`Viewer command not found: ${id}`);
    }

    const model = createCommandModel(command, this.session, options);

    if (!model.enabled) {
      return this.failRun(commandId, new Error(model.disabledReason
        ? `Viewer command is disabled: ${commandId} (${model.disabledReason}).`
        : `Viewer command is disabled: ${commandId}.`));
    }

    this.emitChange('before-run', {
      command: model,
      id: commandId
    });

    try {
      const result = command.run(this.session, options, this);
      return isPromiseLike(result)
        ? result.then((value) => this.finishRun(commandId, value), (error) => this.failRun(commandId, error))
        : this.finishRun(commandId, result);
    } catch (error) {
      return this.failRun(commandId, error);
    }
  }

  finishRun(id, result) {
    this.emitChange('run', {
      command: this.get(id),
      id,
      result
    });
    return result;
  }

  failRun(id, error) {
    this.emitChange('error', {
      command: this.get(id),
      error: normalizeError(error),
      id
    });
    throw error;
  }

  getState() {
    return {
      commands: this.list(),
      length: this.commands.size
    };
  }

  dispose() {
    if (this.disposed) {
      return;
    }

    this.emitChange('dispose');
    this.disposed = true;
  }

  emitChange(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState(),
      ...detail
    }));
  }
}

export class ViewerCommandInputBinding extends EventTarget {
  constructor(commands, {
    ignoreEditableTargets = true,
    keyboardTarget,
    preventDefault = true,
    shortcuts = {},
    stopPropagation = false
  } = {}) {
    super();

    if (!commands || typeof commands.run !== 'function' || typeof commands.list !== 'function') {
      throw new Error('ViewerCommandInputBinding requires a viewer command controller.');
    }

    if (!keyboardTarget || typeof keyboardTarget.addEventListener !== 'function') {
      throw new Error('ViewerCommandInputBinding requires a keyboard target with addEventListener().');
    }

    this.commands = commands;
    this.connected = false;
    this.ignoreEditableTargets = ignoreEditableTargets;
    this.keyboardTarget = keyboardTarget;
    this.preventDefault = preventDefault;
    this.shortcutBindings = [];
    this.stopPropagation = stopPropagation;

    this.handleCommandsChange = this.handleCommandsChange.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);

    this.setShortcuts(shortcuts, { emit: false });
    commands.addEventListener?.('change', this.handleCommandsChange);
    this.connect();
  }

  setShortcuts(shortcuts = {}, { emit = true } = {}) {
    this.shortcutBindings = normalizeShortcutBindings(shortcuts);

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
  }

  getShortcutMap() {
    const shortcuts = {};

    this.getShortcutEntries().forEach((entry) => {
      if (shortcuts[entry.shortcut] === undefined) {
        shortcuts[entry.shortcut] = entry.commandId;
      }
    });

    return shortcuts;
  }

  getCommandShortcutEntries() {
    return this.commands.list()
      .filter((command) => command.shortcut && command.enabled)
      .map((command) => ({
        command,
        commandId: command.id,
        options: {},
        shortcut: command.shortcut
      }));
  }

  getCustomShortcutEntries() {
    return this.shortcutBindings
      .map((binding) => ({
        ...binding,
        command: this.commands.get(binding.commandId, binding.options)
      }))
      .filter((binding) => binding.command?.enabled);
  }

  getShortcutEntries() {
    return [
      ...this.getCustomShortcutEntries(),
      ...this.getCommandShortcutEntries()
    ];
  }

  getState() {
    return {
      connected: this.connected,
      shortcuts: this.getShortcutMap()
    };
  }

  handleCommandsChange() {
    this.emit('commands');
  }

  handleKeyDown(event) {
    if (this.ignoreEditableTargets && isEditableTarget(event.target)) {
      return null;
    }

    for (const binding of this.getShortcutEntries()) {
      if (!shortcutMatchesEvent(binding.shortcut, event)) {
        continue;
      }

      const result = this.commands.run(binding.commandId, binding.options);
      this.consume(event);
      this.emit('shortcut', {
        command: binding.command,
        event,
        options: binding.options,
        result,
        shortcut: binding.shortcut
      });
      return result;
    }

    return null;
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

export function createViewerCommandController(session, options) {
  return new ViewerCommandController(session, options);
}

export function createViewerCommandInputBinding(commands, options) {
  return new ViewerCommandInputBinding(commands, options);
}

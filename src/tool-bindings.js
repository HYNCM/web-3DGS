function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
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

function normalizeShortcut(value) {
  if (typeof value === 'string') {
    return {
      options: undefined,
      tool: value
    };
  }

  return {
    options: value?.options,
    tool: value?.tool
  };
}

function normalizeShortcuts(shortcuts = {}) {
  return Object.fromEntries(Object.entries(shortcuts)
    .map(([key, value]) => [key, normalizeShortcut(value)])
    .filter(([, shortcut]) => shortcut.tool));
}

export class ViewerToolInputBinding extends EventTarget {
  constructor(tools, {
    cancelKey = 'Escape',
    capturePointer = true,
    completePolylineKey = 'Enter',
    ignoreEditableTargets = true,
    keyboardTarget,
    pointerOptions,
    preventDefault = true,
    primaryButtonOnly = true,
    stopPropagation = false,
    target,
    toolShortcuts = {}
  } = {}) {
    super();

    if (!target || typeof target.addEventListener !== 'function') {
      throw new Error('ViewerToolInputBinding requires a target with addEventListener().');
    }

    if (!tools || typeof tools.pointerClick !== 'function') {
      throw new Error('ViewerToolInputBinding requires a viewer tool controller.');
    }

    this.cancelKeys = normalizeKeyList(cancelKey);
    this.capturePointer = capturePointer;
    this.completePolylineKeys = normalizeKeyList(completePolylineKey);
    this.connected = false;
    this.ignoreEditableTargets = ignoreEditableTargets;
    this.keyboardTarget = keyboardTarget === undefined ? target : keyboardTarget;
    this.pointerOptions = pointerOptions;
    this.preventDefault = preventDefault;
    this.primaryButtonOnly = primaryButtonOnly;
    this.stopPropagation = stopPropagation;
    this.target = target;
    this.tools = tools;
    this.toolShortcuts = normalizeShortcuts(toolShortcuts);

    this.handleClick = this.handleClick.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);

    this.connect();
  }

  connect() {
    if (this.connected) {
      return () => this.disconnect();
    }

    this.target.addEventListener('click', this.handleClick);
    this.target.addEventListener('pointerdown', this.handlePointerDown);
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

    this.target.removeEventListener('click', this.handleClick);
    this.target.removeEventListener('pointerdown', this.handlePointerDown);
    this.target.removeEventListener('pointerup', this.handlePointerUp);

    if (this.keyboardTarget?.removeEventListener) {
      this.keyboardTarget.removeEventListener('keydown', this.handleKeyDown);
    }

    this.connected = false;
    this.emit('disconnect');
  }

  dispose() {
    this.disconnect();
  }

  getState() {
    return {
      cancelKeys: [...this.cancelKeys],
      completePolylineKeys: [...this.completePolylineKeys],
      connected: this.connected,
      toolShortcuts: Object.fromEntries(Object.entries(this.toolShortcuts)
        .map(([key, shortcut]) => [key, shortcut.tool]))
    };
  }

  handleClick(event) {
    if (
      !isPrimaryPointer(event, this.primaryButtonOnly)
      || this.tools.activeTool === 'inspect'
      || this.tools.activeTool === 'select-bounds'
    ) {
      return null;
    }

    const result = this.tools.pointerClick(event, this.getPointerOptions(event, 'click'));
    this.consume(event);
    this.emit('pointer-click', { event, result });
    return result;
  }

  handlePointerDown(event) {
    if (!isPrimaryPointer(event, this.primaryButtonOnly) || this.tools.activeTool !== 'select-bounds') {
      return null;
    }

    if (this.capturePointer && event.pointerId !== undefined && typeof event.currentTarget?.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    const result = this.tools.pointerDown(event, this.getPointerOptions(event, 'pointer-down'));
    this.consume(event);
    this.emit('pointer-down', { event, result });
    return result;
  }

  handlePointerUp(event) {
    if (!isPrimaryPointer(event, this.primaryButtonOnly) || this.tools.activeTool !== 'select-bounds') {
      return null;
    }

    const result = this.tools.pointerUp(event, this.getPointerOptions(event, 'pointer-up'));

    if (this.capturePointer && event.pointerId !== undefined && typeof event.currentTarget?.releasePointerCapture === 'function') {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    this.consume(event);
    this.emit('pointer-up', { event, result });
    return result;
  }

  handleKeyDown(event) {
    if (this.ignoreEditableTargets && isEditableTarget(event.target)) {
      return null;
    }

    if (matchesKey(event, this.cancelKeys)) {
      this.tools.cancel();
      this.consume(event);
      this.emit('shortcut', { event, shortcutAction: 'cancel' });
      return null;
    }

    if (matchesKey(event, this.completePolylineKeys) && this.tools.activeTool === 'measure-polyline') {
      const state = this.tools.getState();

      if (state.pendingCount >= 2) {
        const result = this.tools.completePolyline();
        this.consume(event);
        this.emit('shortcut', { event, result, shortcutAction: 'complete-polyline' });
        return result;
      }
    }

    for (const [key, shortcut] of Object.entries(this.toolShortcuts)) {
      if (matchesKey(event, [key])) {
        const state = this.tools.setTool(shortcut.tool, shortcut.options);
        this.consume(event);
        this.emit('shortcut', {
          event,
          shortcutAction: 'tool',
          state,
          tool: shortcut.tool
        });
        return state;
      }
    }

    return null;
  }

  getPointerOptions(event, action) {
    return typeof this.pointerOptions === 'function'
      ? this.pointerOptions(event, action)
      : this.pointerOptions;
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

export function createViewerToolInputBinding(tools, options) {
  return new ViewerToolInputBinding(tools, options);
}

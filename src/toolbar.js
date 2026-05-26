import { createViewerToolInputBinding } from './tool-bindings.js';

export const DEFAULT_VIEWER_TOOL_ITEMS = [
  {
    id: 'inspect',
    label: 'Inspect',
    shortcut: 'i',
    tool: 'inspect'
  },
  {
    id: 'annotate',
    label: 'Annotate',
    shortcut: 'a',
    tool: 'annotate'
  },
  {
    id: 'measure-distance',
    label: 'Distance',
    shortcut: 'm',
    tool: 'measure-distance'
  },
  {
    id: 'measure-polyline',
    label: 'Path',
    shortcut: 'p',
    tool: 'measure-polyline'
  },
  {
    id: 'select-bounds',
    label: 'Select',
    shortcut: 'r',
    tool: 'select-bounds'
  }
];

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function cloneIfDefined(value) {
  return value === undefined ? undefined : cloneValue(value);
}

function normalizeShortcut(shortcut) {
  if (shortcut === false || shortcut === null || shortcut === undefined) {
    return null;
  }

  const text = `${shortcut}`.trim();
  return text || null;
}

function normalizeItem(item, index) {
  const tool = `${item?.tool ?? item?.id ?? ''}`.trim();

  if (!tool) {
    throw new Error('Viewer toolbar item requires a tool or id.');
  }

  const id = `${item.id ?? tool}`.trim() || tool;

  return {
    disabled: !!item.disabled,
    group: item.group ? `${item.group}` : 'tools',
    id,
    label: `${item.label ?? id}`.trim() || id,
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : index,
    options: cloneIfDefined(item.options),
    shortcut: normalizeShortcut(item.shortcut),
    tool
  };
}

function normalizeItems(items = DEFAULT_VIEWER_TOOL_ITEMS) {
  return items
    .map(normalizeItem)
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

function getShortcutMap(items) {
  return Object.fromEntries(items
    .filter((item) => item.shortcut && !item.disabled)
    .map((item) => [item.shortcut, {
      options: item.options,
      tool: item.tool
    }]));
}

function getItemStatus(item, toolsState) {
  const active = item.tool === toolsState.activeTool;
  const pending = active && toolsState.pendingCount > 0;

  return {
    ...item,
    active,
    ariaPressed: active,
    disabled: !!item.disabled,
    pending,
    pendingCount: pending ? toolsState.pendingCount : 0
  };
}

export function createViewerToolbarModel(tools, {
  items = DEFAULT_VIEWER_TOOL_ITEMS
} = {}) {
  if (!tools || typeof tools.getState !== 'function') {
    throw new Error('createViewerToolbarModel requires a viewer tool controller.');
  }

  const normalizedItems = normalizeItems(items);
  const toolsState = tools.getState();

  return {
    activeTool: toolsState.activeTool,
    items: normalizedItems.map((item) => getItemStatus(item, toolsState)),
    pendingCount: toolsState.pendingCount,
    shortcutMap: getShortcutMap(normalizedItems),
    toolsState
  };
}

export class ViewerToolbarController extends EventTarget {
  constructor(tools, options = {}) {
    super();

    if (!tools || typeof tools.setTool !== 'function' || typeof tools.getState !== 'function') {
      throw new Error('ViewerToolbarController requires a viewer tool controller.');
    }

    this.binding = null;
    this.items = normalizeItems(options.items);
    this.tools = tools;

    this.handleToolsChange = this.handleToolsChange.bind(this);
    tools.addEventListener?.('change', this.handleToolsChange);
  }

  getModel() {
    return createViewerToolbarModel(this.tools, {
      items: this.items
    });
  }

  setItems(items) {
    this.items = normalizeItems(items);
    this.emitChange('items');
    return this.getModel();
  }

  activate(idOrTool, options) {
    const item = this.items.find((candidate) => candidate.id === idOrTool || candidate.tool === idOrTool);

    if (!item) {
      throw new Error(`Viewer toolbar item not found: ${idOrTool}`);
    }

    if (item.disabled) {
      return this.getModel();
    }

    const state = this.tools.setTool(item.tool, {
      ...(item.options ?? {}),
      ...(options ?? {})
    });
    this.emitChange('activate', { id: item.id, state, tool: item.tool });
    return this.getModel();
  }

  bindInput(target, options = {}) {
    this.binding?.dispose();
    this.binding = createViewerToolInputBinding(this.tools, {
      target,
      toolShortcuts: this.getModel().shortcutMap,
      ...options
    });
    this.emitChange('bind-input', { binding: this.binding });
    return this.binding;
  }

  dispose() {
    this.binding?.dispose();
    this.binding = null;
    this.tools.removeEventListener?.('change', this.handleToolsChange);
    this.emitChange('dispose');
  }

  handleToolsChange(event) {
    this.emitChange('tools', {
      toolsEvent: event?.detail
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

export function createViewerToolbarController(tools, options) {
  return new ViewerToolbarController(tools, options);
}

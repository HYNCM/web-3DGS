function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function cloneOptionValue(value) {
  return value === undefined ? undefined : cloneValue(value);
}

function cloneToolOptions(options = {}) {
  const source = options ?? {};
  const cloned = {
    ...source
  };

  if (source.annotation !== undefined) {
    cloned.annotation = cloneOptionValue(source.annotation);
  }

  if (source.measurement !== undefined) {
    cloned.measurement = cloneOptionValue(source.measurement);
  }

  if (source.selection !== undefined) {
    cloned.selection = cloneOptionValue(source.selection);
  }

  if (source.camera !== undefined) {
    cloned.camera = cloneOptionValue(source.camera);
  }

  if (source.plane !== undefined) {
    cloned.plane = cloneOptionValue(source.plane);
  }

  if (source.padding !== undefined) {
    cloned.padding = cloneOptionValue(source.padding);
  }

  if (source.up !== undefined) {
    cloned.up = cloneOptionValue(source.up);
  }

  return cloned;
}

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function normalizeTool(value) {
  const tool = `${value ?? 'inspect'}`.trim();
  return tool || 'inspect';
}

function clonePointer(pointer) {
  if (Array.isArray(pointer)) {
    return [...pointer];
  }

  return {
    clientX: pointer?.clientX,
    clientY: pointer?.clientY,
    offsetX: pointer?.offsetX,
    offsetY: pointer?.offsetY,
    x: pointer?.x,
    y: pointer?.y
  };
}

function assertInteraction(interaction, methodName, label) {
  if (typeof interaction?.[methodName] !== 'function') {
    throw new Error(`${label} requires an interaction controller with ${methodName}().`);
  }
}

export class ViewerToolController extends EventTarget {
  constructor(interaction, {
    activeTool = 'inspect',
    toolOptions = {}
  } = {}) {
    super();
    this.activeTool = normalizeTool(activeTool);
    this.interaction = interaction;
    this.pendingPointers = [];
    this.toolOptions = cloneToolOptions(toolOptions);
  }

  setTool(tool, options = {}) {
    this.activeTool = normalizeTool(tool);
    this.pendingPointers = [];
    this.toolOptions = cloneToolOptions(options);
    this.emitChange('tool');
    return this.getState();
  }

  clear() {
    this.pendingPointers = [];
    this.emitChange('clear');
  }

  getState() {
    return {
      activeTool: this.activeTool,
      pendingCount: this.pendingPointers.length,
      pendingPointers: this.pendingPointers.map(clonePointer),
      toolOptions: cloneToolOptions(this.toolOptions)
    };
  }

  pointerDown(pointer, options) {
    if (this.activeTool === 'select-bounds') {
      this.pendingPointers = [clonePointer(pointer)];
      this.emitChange('pointer-down');
      return null;
    }

    return this.pointerClick(pointer, options);
  }

  pointerUp(pointer, options) {
    if (this.activeTool === 'select-bounds') {
      if (this.pendingPointers.length === 0) {
        return null;
      }

      const startPointer = this.pendingPointers[0];
      this.pendingPointers = [];
      return this.complete('select-bounds', () => {
        assertInteraction(this.interaction, 'selectBounds', 'ViewerToolController.select-bounds');
        return this.interaction.selectBounds(startPointer, pointer, this.resolveOptions(options));
      });
    }

    return this.pointerClick(pointer, options);
  }

  pointerClick(pointer, options) {
    if (this.activeTool === 'inspect') {
      return null;
    }

    if (this.activeTool === 'annotate') {
      return this.complete('annotate', () => {
        assertInteraction(this.interaction, 'annotatePoint', 'ViewerToolController.annotate');
        return this.interaction.annotatePoint(pointer, this.resolveOptions(options));
      });
    }

    if (this.activeTool === 'measure-distance') {
      this.pendingPointers.push(clonePointer(pointer));

      if (this.pendingPointers.length < 2) {
        this.emitChange('pending');
        return null;
      }

      const [startPointer, endPointer] = this.pendingPointers;
      this.pendingPointers = [];
      return this.complete('measure-distance', () => {
        assertInteraction(this.interaction, 'measureDistance', 'ViewerToolController.measure-distance');
        return this.interaction.measureDistance(startPointer, endPointer, this.resolveOptions(options));
      });
    }

    if (this.activeTool === 'measure-polyline') {
      this.pendingPointers.push(clonePointer(pointer));
      this.emitChange('pending');
      return null;
    }

    throw new Error(`Unsupported viewer tool: ${this.activeTool}`);
  }

  completePolyline(options) {
    if (this.activeTool !== 'measure-polyline') {
      throw new Error('ViewerToolController.completePolyline requires the measure-polyline tool.');
    }

    if (this.pendingPointers.length < 2) {
      throw new Error('ViewerToolController.completePolyline requires at least two pending pointers.');
    }

    const pointers = this.pendingPointers.map(clonePointer);
    this.pendingPointers = [];
    return this.complete('measure-polyline', () => {
      assertInteraction(this.interaction, 'measurePolyline', 'ViewerToolController.measure-polyline');
      return this.interaction.measurePolyline(pointers, this.resolveOptions(options));
    });
  }

  cancel() {
    this.pendingPointers = [];
    this.emitChange('cancel');
  }

  resolveOptions(options) {
    const base = cloneToolOptions(this.toolOptions);
    const next = cloneToolOptions(options ?? {});
    const resolved = {
      ...base,
      ...next
    };

    if (base.annotation !== undefined || next.annotation !== undefined) {
      resolved.annotation = {
        ...(base.annotation ?? {}),
        ...(next.annotation ?? {})
      };
    }

    if (base.measurement !== undefined || next.measurement !== undefined) {
      resolved.measurement = {
        ...(base.measurement ?? {}),
        ...(next.measurement ?? {})
      };
    }

    if (base.selection !== undefined || next.selection !== undefined) {
      resolved.selection = {
        ...(base.selection ?? {}),
        ...(next.selection ?? {})
      };
    }

    return resolved;
  }

  complete(action, callback) {
    const result = callback();
    this.dispatchEvent(createDetailEvent('complete', {
      action,
      result,
      state: this.getState()
    }));
    this.emitChange(action, { result });
    return result;
  }

  emitChange(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState(),
      ...detail
    }));
  }
}

export function createViewerToolController(interaction, options) {
  return new ViewerToolController(interaction, options);
}

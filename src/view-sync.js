function cloneValue(value) {
  if (value === undefined) {
    return undefined;
  }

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

function normalizeId(value, fallback) {
  const id = `${value ?? ''}`.trim();
  return id || fallback;
}

function assertViewer(viewer, mode) {
  if (mode === 'state') {
    if (!viewer?.getState || !viewer?.applyState) {
      throw new Error('Viewer sync state mode requires viewers with getState() and applyState().');
    }

    return;
  }

  if (!viewer?.getCamera || !viewer?.setCamera) {
    throw new Error('Viewer sync camera mode requires viewers with getCamera() and setCamera().');
  }
}

function normalizeMode(mode = 'camera') {
  const normalized = `${mode ?? 'camera'}`.trim();

  if (normalized === 'camera' || normalized === 'state') {
    return normalized;
  }

  throw new Error(`Unsupported viewer sync mode: ${mode}.`);
}

function normalizeDirection(direction = 'one-way') {
  const normalized = `${direction ?? 'one-way'}`.trim();

  if (normalized === 'one-way' || normalized === 'two-way') {
    return normalized;
  }

  throw new Error(`Unsupported viewer sync direction: ${direction}.`);
}

function normalizeSourceEventTypes(eventTypes) {
  const types = eventTypes === undefined ? ['camera', 'change'] : Array.isArray(eventTypes) ? eventTypes : [eventTypes];
  return Array.from(new Set(
    types
      .map((type) => `${type ?? ''}`.trim())
      .filter(Boolean)
  ));
}

function readPayload(viewer, mode) {
  if (mode === 'state') {
    return viewer.getState();
  }

  return viewer.getCamera();
}

function applyPayload(viewer, payload, mode, options = {}) {
  if (mode === 'state') {
    return viewer.applyState(cloneValue(payload), options.applyOptions);
  }

  return viewer.setCamera(cloneValue(payload));
}

function isPromiseLike(value) {
  return value && typeof value.then === 'function';
}

function createEndpoint(input, index, mode) {
  const viewer = input?.viewer ?? input;
  assertViewer(viewer, mode);

  return {
    eventTarget: input?.eventTarget ?? viewer,
    id: normalizeId(input?.id, `viewer-${index + 1}`),
    role: `${input?.role ?? 'peer'}`.trim() || 'peer',
    viewer
  };
}

function getPrimaryEndpoint(endpoints, primaryId) {
  if (primaryId !== undefined && primaryId !== null) {
    return endpoints.find((endpoint) => endpoint.id === primaryId);
  }

  return endpoints.find((endpoint) => endpoint.role === 'primary') ?? endpoints[0] ?? null;
}

export class ViewerViewSyncController extends EventTarget {
  constructor({
    applyOptions,
    direction = 'one-way',
    enabled = true,
    eventTypes,
    mode = 'camera',
    primaryId,
    viewers = []
  } = {}) {
    super();
    this.applyOptions = applyOptions;
    this.direction = normalizeDirection(direction);
    this.disposers = [];
    this.enabled = enabled !== false;
    this.eventTypes = normalizeSourceEventTypes(eventTypes);
    this.mode = normalizeMode(mode);
    this.primaryId = primaryId ?? null;
    this.syncing = false;
    this.viewers = [];

    this.setViewers(viewers, { emit: false });
  }

  setViewers(viewers = [], { emit = true } = {}) {
    this.unbind();
    this.viewers = viewers.map((viewer, index) => createEndpoint(viewer, index, this.mode));
    this.bind();

    if (emit) {
      this.emitChange('set-viewers');
    }

    return this.getState();
  }

  addViewer(viewer, { emit = true } = {}) {
    const endpoint = createEndpoint(viewer, this.viewers.length, this.mode);
    this.viewers.push(endpoint);
    this.bindEndpoint(endpoint);

    if (emit) {
      this.emitChange('add-viewer', { id: endpoint.id });
    }

    return endpoint;
  }

  removeViewer(id) {
    const index = this.viewers.findIndex((endpoint) => endpoint.id === id);

    if (index < 0) {
      return false;
    }

    this.unbind();
    this.viewers.splice(index, 1);
    this.bind();
    this.emitChange('remove-viewer', { id });
    return true;
  }

  setEnabled(enabled = true) {
    this.enabled = enabled !== false;
    this.emitChange(this.enabled ? 'enable' : 'disable');
    return this.getState();
  }

  setPrimary(id) {
    if (id !== null && !this.viewers.some((endpoint) => endpoint.id === id)) {
      throw new Error(`Viewer sync endpoint not found: ${id}`);
    }

    this.primaryId = id;
    this.emitChange('set-primary', { id });
    return this.getState();
  }

  bind() {
    this.viewers.forEach((endpoint) => this.bindEndpoint(endpoint));
  }

  bindEndpoint(endpoint) {
    if (!endpoint.eventTarget?.addEventListener || !endpoint.eventTarget?.removeEventListener) {
      return () => {};
    }

    const listeners = this.eventTypes.map((type) => {
      const listener = () => {
        if (this.direction === 'two-way' || this.isPrimary(endpoint.id)) {
          this.syncFrom(endpoint.id);
        }
      };
      endpoint.eventTarget.addEventListener(type, listener);
      return {
        listener,
        type
      };
    });

    const dispose = () => {
      listeners.splice(0).forEach(({ listener, type }) => {
        endpoint.eventTarget.removeEventListener(type, listener);
      });
      this.disposers = this.disposers.filter((candidate) => candidate !== dispose);
    };

    this.disposers.push(dispose);
    return dispose;
  }

  unbind() {
    this.disposers.splice(0).forEach((dispose) => dispose());
  }

  isPrimary(id) {
    const primary = getPrimaryEndpoint(this.viewers, this.primaryId);
    return primary?.id === id;
  }

  getEndpoint(id) {
    return this.viewers.find((endpoint) => endpoint.id === id) ?? null;
  }

  syncFrom(id = this.primaryId, options = {}) {
    if (!this.enabled || this.syncing) {
      return [];
    }

    const source = id ? this.getEndpoint(id) : getPrimaryEndpoint(this.viewers, this.primaryId);

    if (!source) {
      throw new Error(`Viewer sync endpoint not found: ${id ?? 'primary'}`);
    }

    const payload = readPayload(source.viewer, this.mode);
    const targets = this.viewers.filter((endpoint) => endpoint.id !== source.id);
    const results = [];
    this.syncing = true;

    try {
      targets.forEach((target) => {
        const result = applyPayload(target.viewer, payload, this.mode, {
          applyOptions: options.applyOptions ?? this.applyOptions
        });
        results.push({
          id: target.id,
          result
        });
      });
    } catch (error) {
      this.syncing = false;
      throw error;
    }

    const pending = results
      .map((entry) => entry.result)
      .filter(isPromiseLike);

    const finishSync = () => {
      this.syncing = false;
      this.emitChange('sync', {
        sourceId: source.id,
        targetIds: targets.map((target) => target.id)
      });
    };

    if (pending.length > 0) {
      Promise.allSettled(pending).then(finishSync);
    } else {
      finishSync();
    }

    return results;
  }

  syncPrimary(options) {
    const primary = getPrimaryEndpoint(this.viewers, this.primaryId);
    return this.syncFrom(primary?.id, options);
  }

  dispose() {
    this.unbind();
    this.emitChange('dispose');
  }

  getState() {
    const primary = getPrimaryEndpoint(this.viewers, this.primaryId);

    return {
      direction: this.direction,
      enabled: this.enabled,
      eventTypes: [...this.eventTypes],
      length: this.viewers.length,
      mode: this.mode,
      primaryId: primary?.id ?? null,
      syncing: this.syncing,
      viewers: this.viewers.map((endpoint) => ({
        id: endpoint.id,
        primary: primary?.id === endpoint.id,
        role: endpoint.role
      }))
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

export function createViewerViewSyncController(options) {
  return new ViewerViewSyncController(options);
}

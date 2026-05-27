function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

const DEFAULT_SOURCE_EVENTS = ['change'];

const DEFAULT_VIEWER_EVENTS = ['load', 'status', 'metrics', 'error'];

const DEFAULT_SESSION_EVENT_SOURCES = [
  'session',
  {
    eventTypes: DEFAULT_VIEWER_EVENTS,
    name: 'viewer'
  },
  'cameraPaths',
  'cameraPlayer',
  'editor',
  'interaction',
  'annotations',
  'assets',
  'commands',
  'loadState',
  'measurements',
  'overlays',
  'presets',
  'selections',
  'tools',
  'transformHandles',
  'toolbar'
];

function normalizeEventTypes(eventTypes = DEFAULT_SOURCE_EVENTS) {
  const types = Array.isArray(eventTypes) ? eventTypes : [eventTypes];
  return Array.from(new Set(
    types
      .map((type) => `${type ?? ''}`.trim())
      .filter(Boolean)
  ));
}

function getSourceTarget(session, source) {
  if (typeof source.target === 'function') {
    return source.target(session);
  }

  if (source.target !== undefined) {
    return source.target;
  }

  return source.name === 'session' ? session : session[source.name];
}

function normalizeSource(source) {
  if (typeof source === 'string') {
    return {
      eventTypes: DEFAULT_SOURCE_EVENTS,
      getState: null,
      name: source
    };
  }

  const name = `${source?.name ?? ''}`.trim();

  if (!name) {
    throw new Error('ViewerSessionEventHub source requires a name.');
  }

  return {
    eventTypes: normalizeEventTypes(source.eventTypes ?? DEFAULT_SOURCE_EVENTS),
    getState: typeof source.getState === 'function' ? source.getState : null,
    name,
    target: source.target
  };
}

function readSafely(callback, fallback = null) {
  try {
    return callback();
  } catch {
    return fallback;
  }
}

function getDetailAction(event) {
  const detail = event?.detail ?? {};
  return detail.action ?? detail.command ?? event?.type ?? 'change';
}

function getEventState(detail, target, getState) {
  if (detail?.state !== undefined) {
    return detail.state;
  }

  if (detail?.model !== undefined) {
    return detail.model;
  }

  if (detail?.history !== undefined) {
    return detail.history;
  }

  if (getState) {
    return readSafely(() => getState(target), null);
  }

  if (typeof target?.getState === 'function') {
    return readSafely(() => target.getState(), null);
  }

  if (typeof target?.getModel === 'function') {
    return readSafely(() => target.getModel(), null);
  }

  if (typeof target?.getHistoryState === 'function') {
    return readSafely(() => target.getHistoryState(), null);
  }

  return null;
}

export class ViewerSessionEventHub extends EventTarget {
  constructor(session, { sources = DEFAULT_SESSION_EVENT_SOURCES } = {}) {
    super();

    if (!session || typeof session.getState !== 'function') {
      throw new Error('ViewerSessionEventHub requires a session with getState().');
    }

    this.disposed = false;
    this.disposers = [];
    this.session = session;

    sources.forEach((source) => {
      const normalized = normalizeSource(source);
      const target = getSourceTarget(session, normalized);
      this.bindSource(normalized.name, target, {
        eventTypes: normalized.eventTypes,
        getState: normalized.getState
      });
    });
  }

  bindSource(name, target, {
    eventTypes = DEFAULT_SOURCE_EVENTS,
    getState
  } = {}) {
    const source = `${name ?? ''}`.trim();

    if (!source) {
      throw new Error('ViewerSessionEventHub.bindSource requires a source name.');
    }

    const types = normalizeEventTypes(eventTypes);

    if (!target || typeof target.addEventListener !== 'function' || typeof target.removeEventListener !== 'function') {
      return () => {};
    }

    const listeners = types.map((type) => {
      const listener = (event) => this.handleSourceEvent(source, target, event, getState);
      target.addEventListener(type, listener);
      return {
        listener,
        type
      };
    });

    const dispose = () => {
      listeners.splice(0).forEach(({ listener, type }) => {
        target.removeEventListener(type, listener);
      });
      this.disposers = this.disposers.filter((candidate) => candidate !== dispose);
    };

    this.disposers.push(dispose);
    return dispose;
  }

  getSnapshot() {
    return this.session.getState();
  }

  subscribe(listener, { emitCurrent = false } = {}) {
    if (typeof listener !== 'function') {
      throw new Error('ViewerSessionEventHub.subscribe requires a listener function.');
    }

    const handleChange = (event) => listener(event.detail, event);
    this.addEventListener('change', handleChange);

    if (emitCurrent) {
      const snapshot = this.getSnapshot();
      listener({
        action: 'snapshot',
        detail: {
          action: 'snapshot',
          state: snapshot
        },
        snapshot,
        source: 'session',
        state: snapshot,
        type: 'snapshot'
      }, null);
    }

    return () => this.removeEventListener('change', handleChange);
  }

  dispose() {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.dispatchChange({
      action: 'dispose',
      detail: {
        action: 'dispose'
      },
      source: 'events',
      state: null,
      type: 'dispose'
    });
    this.disposers.splice(0).forEach((dispose) => dispose());
  }

  handleSourceEvent(source, target, event, getState) {
    if (this.disposed) {
      return;
    }

    const detail = event?.detail ?? {};
    this.dispatchChange({
      action: getDetailAction(event),
      detail,
      source,
      state: getEventState(detail, target, getState),
      type: event?.type ?? 'change'
    });
  }

  dispatchChange({ action, detail, source, state, type }) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      detail,
      snapshot: readSafely(() => this.getSnapshot(), null),
      source,
      state,
      type
    }));
  }
}

export function createViewerSessionEventHub(session, options) {
  return new ViewerSessionEventHub(session, options);
}

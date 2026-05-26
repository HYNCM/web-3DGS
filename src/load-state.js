function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function clonePlainValue(value, fallback = null) {
  if (value === undefined) {
    return fallback;
  }

  try {
    return typeof globalThis.structuredClone === 'function'
      ? globalThis.structuredClone(value)
      : JSON.parse(JSON.stringify(value));
  } catch {
    return fallback;
  }
}

function nowIso() {
  return new Date().toISOString();
}

function finiteNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function clampPercent(value) {
  const number = finiteNumber(value);

  if (number === null) {
    return null;
  }

  return Math.min(100, Math.max(0, number));
}

function formatBytes(bytes) {
  const value = finiteNumber(bytes);

  if (value === null || value < 0) {
    return '';
  }

  if (value < 1024) {
    return `${Math.round(value)} B`;
  }

  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function getLastPathSegment(value) {
  const segments = `${value ?? ''}`.split('/').filter(Boolean);
  return segments.length > 0 ? segments[segments.length - 1] : `${value ?? ''}`;
}

export function createViewerLoadProgress({ loaded = null, percent, total = null } = {}) {
  const safeLoaded = finiteNumber(loaded);
  const safeTotal = finiteNumber(total);
  const inferredPercent = safeLoaded !== null && safeTotal && safeTotal > 0
    ? (safeLoaded / safeTotal) * 100
    : null;
  const safePercent = percent !== undefined && percent !== null
    ? clampPercent(percent)
    : clampPercent(inferredPercent);
  let label = '';

  if (safePercent !== null) {
    label = `${Math.round(safePercent)}%`;
  } else if (safeLoaded !== null) {
    label = formatBytes(safeLoaded);
  }

  return {
    label,
    loaded: safeLoaded,
    percent: safePercent,
    total: safeTotal
  };
}

function getSourceUrl(source) {
  return source?.url ?? source?.file?.url ?? null;
}

function normalizeSource(source) {
  if (!source) {
    return null;
  }

  if (typeof source === 'string') {
    return {
      displayName: source,
      kind: 'url',
      name: getLastPathSegment(source),
      shareable: true,
      url: source
    };
  }

  const url = getSourceUrl(source);
  const name = source.name ?? source.file?.filename ?? (url ? getLastPathSegment(url) : null);

  return {
    displayName: source.displayName ?? name ?? url ?? 'Asset',
    kind: source.kind ?? null,
    name: name ?? 'Asset',
    shareable: source.shareable !== undefined ? !!source.shareable : !!url,
    url
  };
}

function normalizeError(error) {
  if (!error) {
    return null;
  }

  if (typeof error === 'string') {
    return {
      message: error,
      name: 'Error'
    };
  }

  return {
    message: `${error.message ?? error}`,
    name: `${error.name ?? 'Error'}`
  };
}

function getTargetSource(target) {
  if (target?.currentSource) {
    return target.currentSource;
  }

  if (typeof target?.getState === 'function') {
    try {
      return target.getState()?.source ?? null;
    } catch {
      return null;
    }
  }

  return null;
}

function getInitialState(target, initialState = {}) {
  const metrics = initialState.metrics !== undefined
    ? clonePlainValue(initialState.metrics, null)
    : clonePlainValue(target?.getMetrics?.(), null);
  const source = initialState.source !== undefined
    ? normalizeSource(initialState.source)
    : normalizeSource(getTargetSource(target));

  return {
    error: normalizeError(initialState.error),
    message: `${initialState.message ?? ''}`,
    metrics,
    phase: initialState.phase ?? 'idle',
    progress: initialState.progress ? createViewerLoadProgress(initialState.progress) : null,
    source,
    updatedAt: initialState.updatedAt ?? nowIso()
  };
}

function isEventTarget(target) {
  return !!target && typeof target.addEventListener === 'function' && typeof target.removeEventListener === 'function';
}

export class ViewerLoadStateController extends EventTarget {
  constructor(target, { bind = true, initialState } = {}) {
    super();
    this.disposed = false;
    this.disposers = [];
    this.state = getInitialState(target, initialState);
    this.target = null;

    if (bind && target) {
      this.bind(target);
    }
  }

  bind(target) {
    this.disposeBindings();
    this.target = target;

    if (!isEventTarget(target)) {
      return () => {};
    }

    const bindings = [
      ['status', (event) => this.handleStatus(event.detail ?? {})],
      ['progress', (event) => this.handleProgress(event.detail ?? {})],
      ['metrics', (event) => this.handleMetrics(event.detail ?? {})],
      ['load', (event) => this.handleLoad(event.detail ?? {})],
      ['error', (event) => this.handleError(event.detail ?? {})]
    ];

    bindings.forEach(([type, listener]) => target.addEventListener(type, listener));

    const dispose = () => {
      bindings.splice(0).forEach(([type, listener]) => target.removeEventListener(type, listener));
      this.disposers = this.disposers.filter((candidate) => candidate !== dispose);
    };
    this.disposers.push(dispose);
    return dispose;
  }

  getState() {
    return clonePlainValue(this.state, this.state);
  }

  subscribe(listener, { emitCurrent = false } = {}) {
    if (typeof listener !== 'function') {
      throw new Error('ViewerLoadStateController.subscribe requires a listener function.');
    }

    const handleChange = (event) => listener(event.detail, event);
    this.addEventListener('change', handleChange);

    if (emitCurrent) {
      listener({
        action: 'snapshot',
        state: this.getState()
      }, null);
    }

    return () => this.removeEventListener('change', handleChange);
  }

  reset() {
    this.update('reset', {
      error: null,
      message: '',
      phase: 'idle',
      progress: null,
      source: normalizeSource(getTargetSource(this.target))
    });
  }

  disposeBindings() {
    this.disposers.splice(0).forEach((dispose) => dispose());
  }

  dispose() {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.disposeBindings();
    this.dispatchEvent(createDetailEvent('change', {
      action: 'dispose',
      state: this.getState()
    }));
  }

  handleStatus(detail) {
    const hasProgress = Object.prototype.hasOwnProperty.call(detail, 'progress');
    const nextProgress = hasProgress && detail.progress
      ? createViewerLoadProgress(detail.progress)
      : hasProgress ? null : this.state.progress;

    this.update('status', {
      error: detail.phase === 'error' ? normalizeError(detail.error) : null,
      message: detail.message ?? this.state.message,
      phase: detail.phase ?? this.state.phase,
      progress: nextProgress,
      source: normalizeSource(detail.source) ?? this.state.source ?? normalizeSource(getTargetSource(this.target))
    });
  }

  handleProgress(detail) {
    this.update('progress', {
      error: null,
      message: detail.message ?? this.state.message,
      phase: 'loading',
      progress: createViewerLoadProgress(detail.progress ?? detail),
      source: normalizeSource(detail.source) ?? this.state.source ?? normalizeSource(getTargetSource(this.target))
    });
  }

  handleMetrics(metrics) {
    this.update('metrics', {
      metrics: clonePlainValue(metrics, null)
    });
  }

  handleLoad(detail) {
    const progress = this.state.progress?.total
      ? createViewerLoadProgress({
        loaded: this.state.progress.total,
        total: this.state.progress.total
      })
      : createViewerLoadProgress({ percent: 100 });

    this.update('load', {
      error: null,
      message: detail.message ?? 'Asset loaded',
      phase: 'loaded',
      progress,
      source: normalizeSource(detail.source) ?? this.state.source ?? normalizeSource(getTargetSource(this.target))
    });
  }

  handleError(detail) {
    const error = normalizeError(detail.error);
    this.update('error', {
      error,
      message: detail.message ?? error?.message ?? 'Load failed',
      phase: 'error',
      source: normalizeSource(detail.source) ?? this.state.source ?? normalizeSource(getTargetSource(this.target))
    });
  }

  update(action, patch) {
    if (this.disposed) {
      return;
    }

    this.state = {
      ...this.state,
      ...patch,
      updatedAt: nowIso()
    };
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState()
    }));
  }
}

export function createViewerLoadStateController(target, options) {
  return new ViewerLoadStateController(target, options);
}

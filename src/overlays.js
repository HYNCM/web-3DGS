import { normalizeBounds } from './bounds.js';

function createDetailEvent(type, detail) {
  if (typeof CustomEvent === 'function') {
    return new CustomEvent(type, { detail });
  }

  const event = new Event(type);
  event.detail = detail;
  return event;
}

function getStoreList(store) {
  return typeof store?.list === 'function' ? store.list() : [];
}

function getProjectionOptions(options = {}) {
  return {
    camera: options.camera,
    up: options.up,
    viewport: options.viewport
  };
}

function normalizeInclude(include = {}) {
  return {
    annotations: include.annotations !== false,
    measurements: include.measurements !== false,
    selections: include.selections !== false
  };
}

function shouldKeepOverlay(overlay, visibleOnly) {
  return !visibleOnly || (overlay.visible && overlay.inViewport);
}

function getBoundsCorners(bounds) {
  const normalized = normalizeBounds(bounds);
  const [minX, minY, minZ] = normalized.min;
  const [maxX, maxY, maxZ] = normalized.max;

  return [
    [minX, minY, minZ],
    [minX, minY, maxZ],
    [minX, maxY, minZ],
    [minX, maxY, maxZ],
    [maxX, minY, minZ],
    [maxX, minY, maxZ],
    [maxX, maxY, minZ],
    [maxX, maxY, maxZ]
  ];
}

function getScreenBounds(corners) {
  const visibleCorners = corners
    .map((corner) => corner.screen)
    .filter((screen) => screen.visible && Number.isFinite(screen.x) && Number.isFinite(screen.y));

  if (visibleCorners.length === 0) {
    return null;
  }

  const xs = visibleCorners.map((screen) => screen.x);
  const ys = visibleCorners.map((screen) => screen.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX
  };
}

function createProjectedOverlay(type, source, projection, extra = {}) {
  if (!projection) {
    return null;
  }

  return {
    id: source.id,
    inViewport: projection.screen.inViewport,
    key: `${type}:${source.id}`,
    point: projection.point,
    screen: projection.screen,
    type,
    visible: projection.screen.visible,
    ...extra
  };
}

function bindStore(store, handler) {
  if (!store?.addEventListener || !store?.removeEventListener) {
    return () => {};
  }

  store.addEventListener('change', handler);
  return () => store.removeEventListener('change', handler);
}

export class ViewerOverlayProjector extends EventTarget {
  constructor(interaction, {
    annotationStore,
    bindStores = true,
    include,
    measurementStore,
    selectionStore,
    visibleOnly = false
  } = {}) {
    super();

    if (!interaction || typeof interaction.projectWorldToScreen !== 'function') {
      throw new Error('ViewerOverlayProjector requires an interaction controller.');
    }

    this.annotationStore = annotationStore ?? interaction.annotationStore ?? null;
    this.include = normalizeInclude(include);
    this.interaction = interaction;
    this.measurementStore = measurementStore ?? interaction.measurementStore ?? null;
    this.selectionStore = selectionStore ?? interaction.selectionStore ?? null;
    this.visibleOnly = visibleOnly;
    this.disposers = [];
    this.handleStoreChange = this.handleStoreChange.bind(this);

    if (bindStores) {
      this.bindStores();
    }
  }

  bindStores() {
    this.dispose();
    this.disposers = [
      bindStore(this.annotationStore, this.handleStoreChange),
      bindStore(this.measurementStore, this.handleStoreChange),
      bindStore(this.selectionStore, this.handleStoreChange)
    ];
    return () => this.dispose();
  }

  dispose() {
    this.disposers.splice(0).forEach((dispose) => dispose());
  }

  setOptions({ include, visibleOnly } = {}) {
    if (include !== undefined) {
      this.include = normalizeInclude({
        ...this.include,
        ...include
      });
    }

    if (visibleOnly !== undefined) {
      this.visibleOnly = Boolean(visibleOnly);
    }

    this.emitChange('options');
    return this.getState();
  }

  getState(options) {
    return this.project(options);
  }

  project({
    include = this.include,
    visibleOnly = this.visibleOnly,
    ...options
  } = {}) {
    const normalizedInclude = normalizeInclude({
      ...this.include,
      ...include
    });
    const annotations = normalizedInclude.annotations ? this.projectAnnotations({ visibleOnly, ...options }) : [];
    const measurements = normalizedInclude.measurements ? this.projectMeasurements({ visibleOnly, ...options }) : [];
    const selections = normalizedInclude.selections ? this.projectSelections({ visibleOnly, ...options }) : [];

    return {
      annotations,
      length: annotations.length + measurements.length + selections.length,
      measurements,
      selections
    };
  }

  projectAnnotations(options = {}) {
    const projectionOptions = getProjectionOptions(options);
    return getStoreList(this.annotationStore)
      .map((annotation) => this.projectAnnotation(annotation, projectionOptions))
      .filter((overlay) => overlay && shouldKeepOverlay(overlay, options.visibleOnly));
  }

  projectAnnotation(annotation, options = {}) {
    const projection = this.interaction.projectAnnotationToScreen(annotation, {
      ...getProjectionOptions(options),
      measurementStore: options.measurementStore ?? this.measurementStore
    });

    return createProjectedOverlay('annotation', annotation, projection, {
      annotation: projection?.annotation ?? annotation,
      measurement: projection?.measurement ?? null
    });
  }

  projectMeasurements(options = {}) {
    const projectionOptions = getProjectionOptions(options);
    return getStoreList(this.measurementStore)
      .map((measurement) => this.projectMeasurement(measurement, projectionOptions))
      .filter((overlay) => overlay && shouldKeepOverlay(overlay, options.visibleOnly));
  }

  projectMeasurement(measurement, options = {}) {
    const projection = this.interaction.projectMeasurementToScreen(measurement, getProjectionOptions(options));

    return createProjectedOverlay('measurement', measurement, projection, {
      measurement: projection?.measurement ?? measurement
    });
  }

  projectSelections(options = {}) {
    const projectionOptions = getProjectionOptions(options);
    return getStoreList(this.selectionStore)
      .map((selection) => this.projectSelection(selection, projectionOptions))
      .filter((overlay) => overlay && shouldKeepOverlay(overlay, options.visibleOnly));
  }

  projectSelection(selection, options = {}) {
    if (!selection?.bounds) {
      return null;
    }

    const projectionOptions = getProjectionOptions(options);
    const bounds = normalizeBounds(selection.bounds);
    const screen = this.interaction.projectWorldToScreen(bounds.center, projectionOptions);
    const corners = getBoundsCorners(bounds).map((point, index) => ({
      index,
      point,
      screen: this.interaction.projectWorldToScreen(point, projectionOptions)
    }));
    const screenBounds = getScreenBounds(corners);
    const inViewport = screen.inViewport || corners.some((corner) => corner.screen.inViewport);
    const visible = screen.visible || corners.some((corner) => corner.screen.visible);

    return {
      bounds,
      corners,
      id: selection.id,
      inViewport,
      key: `selection:${selection.id}`,
      point: bounds.center,
      screen,
      screenBounds,
      selection,
      type: 'selection',
      visible
    };
  }

  handleStoreChange(event) {
    this.emitChange(event?.detail?.action ?? 'store-change', {
      sourceEvent: event ?? null
    });
  }

  emitChange(action, detail = {}) {
    this.dispatchEvent(createDetailEvent('change', {
      action,
      state: this.getState(),
      ...detail
    }));
  }
}

export function createViewerOverlayProjector(interaction, options) {
  return new ViewerOverlayProjector(interaction, options);
}

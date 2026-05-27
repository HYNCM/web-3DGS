import { createViewerAnnotationStore } from './annotations.js';
import { createViewerAssetCatalog } from './catalog.js';
import { createViewerCameraPathPlayer, createViewerCameraPathStore } from './camera-paths.js';
import { createViewerCommandController } from './commands.js';
import { createViewerEditor } from './editor.js';
import { createViewerTransformHandleController } from './edit-gestures.js';
import { createViewerInteractionController } from './interactions.js';
import { createViewerMeasurementStore } from './measurements.js';
import { createViewerOverlayProjector } from './overlays.js';
import { createViewerPresetStore } from './presets.js';
import { createViewerSelectionStore } from './selections.js';
import { createViewerJsonStorage } from './storage.js';
import { createViewerToolController } from './tools.js';
import { createViewerToolbarController } from './toolbar.js';
import { createViewerSessionEventHub } from './events.js';
import { createViewerLoadStateController } from './load-state.js';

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

function bindIfAvailable(storage, store, key, disposers) {
  if (!storage || !store) {
    return;
  }

  const dispose = storage.bindStore(store, key);
  disposers.push(dispose);
  return dispose;
}

function getSourceUrl(state) {
  return state?.source?.url ?? null;
}

function shouldLoadState(currentState, nextState, explicitLoad) {
  if (explicitLoad !== undefined) {
    return explicitLoad;
  }

  const currentUrl = getSourceUrl(currentState);
  const nextUrl = getSourceUrl(nextState);

  return !!nextUrl && currentUrl !== nextUrl;
}

function getEditorSnappingState(editor) {
  return editor?.getSnappingState?.() ?? null;
}

function restoreEditorSnapping(editor, snapping) {
  if (snapping === undefined) {
    return;
  }

  if (snapping === null || snapping === false) {
    editor?.setSnapping?.(false);
    return;
  }

  if (typeof editor?.setSnapping === 'function') {
    editor.setSnapping(cloneValue(snapping));
    return;
  }

  editor?.setSnapSettings?.(cloneValue(snapping));
}

function bindEditorSnapping(storage, editor, key, disposers) {
  if (!storage || !editor || !key || typeof editor.getSnappingState !== 'function') {
    return;
  }

  const stored = storage.load(key, undefined);

  if (stored !== undefined) {
    restoreEditorSnapping(editor, stored);
  }

  const save = (event) => {
    const command = event?.detail?.command;

    if (command && !['set-snapping', 'snapping'].includes(command)) {
      return;
    }

    storage.save(key, getEditorSnappingState(editor));
  };

  save();

  if (typeof editor.addEventListener !== 'function') {
    return;
  }

  editor.addEventListener('change', save);
  const dispose = () => editor.removeEventListener?.('change', save);
  disposers.push(dispose);
  return dispose;
}

export class ViewerSessionController extends EventTarget {
  constructor(viewer, {
    annotationStore,
    cameraPathPlayer,
    cameraPathPlayerOptions,
    assetCatalog,
    cameraPathStore,
    commandController,
    commandOptions,
    editor,
    editorOptions,
    eventHub,
    eventHubOptions,
    interaction,
    interactionOptions,
    loadState,
    loadStateOptions,
    measurementStore,
    overlayProjector,
    overlayOptions,
    presetStore,
    selectionStore,
    storage,
    storageKeys = {},
    storageOptions,
    toolController,
    toolOptions,
    transformHandleController,
    transformHandleOptions,
    toolbarController,
    toolbarOptions,
    viewport
  } = {}) {
    super();
    this.viewer = viewer;
    this.annotations = annotationStore ?? createViewerAnnotationStore();
    this.assets = assetCatalog ?? createViewerAssetCatalog();
    this.cameraPaths = cameraPathStore ?? createViewerCameraPathStore();
    this.cameraPlayer = cameraPathPlayer ?? createViewerCameraPathPlayer(viewer, {
      store: this.cameraPaths,
      ...cameraPathPlayerOptions
    });
    this.measurements = measurementStore ?? createViewerMeasurementStore();
    this.presets = presetStore ?? createViewerPresetStore();
    this.selections = selectionStore ?? createViewerSelectionStore();
    this.editor = editor ?? createViewerEditor(viewer, editorOptions);
    this.interaction = interaction ?? createViewerInteractionController(viewer, {
      annotationStore: this.annotations,
      measurementStore: this.measurements,
      selectionStore: this.selections,
      viewport,
      ...interactionOptions
    });
    this.tools = toolController ?? createViewerToolController(this.interaction, toolOptions);
    this.transformHandles = transformHandleController ?? createViewerTransformHandleController(this.editor, this.interaction, transformHandleOptions);
    this.toolbar = toolbarController ?? createViewerToolbarController(this.tools, toolbarOptions);
    this.overlays = overlayProjector ?? createViewerOverlayProjector(this.interaction, overlayOptions);
    this.commands = commandController ?? createViewerCommandController(this, commandOptions);
    this.loadState = loadState === false ? null : loadState ?? createViewerLoadStateController(viewer, loadStateOptions);
    this.events = eventHub === false ? null : eventHub ?? createViewerSessionEventHub(this, eventHubOptions);
    this.storage = storage ?? (storageOptions ? createViewerJsonStorage(storageOptions) : null);
    this.storageKeys = {
      annotations: 'annotations',
      assets: 'assets',
      cameraPaths: 'camera-paths',
      measurements: 'measurements',
      presets: 'presets',
      selections: 'selections',
      snapping: 'snapping',
      ...storageKeys
    };
    this.disposers = [];

    if (this.storage) {
      this.bindStorage(this.storage, this.storageKeys);
    }
  }

  bindStorage(storage = this.storage, keys = this.storageKeys) {
    this.disposeStorage();
    this.storage = storage;
    this.storageKeys = {
      ...this.storageKeys,
      ...keys
    };
    const activeDisposers = [];

    bindIfAvailable(this.storage, this.presets, this.storageKeys.presets, activeDisposers);
    bindIfAvailable(this.storage, this.assets, this.storageKeys.assets, activeDisposers);
    bindIfAvailable(this.storage, this.cameraPaths, this.storageKeys.cameraPaths, activeDisposers);
    bindIfAvailable(this.storage, this.selections, this.storageKeys.selections, activeDisposers);
    bindIfAvailable(this.storage, this.annotations, this.storageKeys.annotations, activeDisposers);
    bindIfAvailable(this.storage, this.measurements, this.storageKeys.measurements, activeDisposers);
    bindEditorSnapping(this.storage, this.editor, this.storageKeys.snapping, activeDisposers);
    this.disposers.push(...activeDisposers);
    this.emitChange('bind-storage');
    return () => {
      const disposers = activeDisposers.splice(0);
      disposers.forEach((dispose) => dispose());
      this.disposers = this.disposers.filter((dispose) => !disposers.includes(dispose));
    };
  }

  disposeStorage() {
    this.disposers.splice(0).forEach((dispose) => dispose());
  }

  dispose() {
    this.disposeStorage();
    this.toolbar?.dispose?.();
    this.commands?.dispose?.();
    this.transformHandles?.dispose?.();
    this.cameraPlayer?.dispose?.();
    this.overlays?.dispose?.();
    this.emitChange('dispose');
    this.events?.dispose?.();
    this.loadState?.dispose?.();
  }

  getState() {
    return {
      annotations: this.annotations.getState(),
      assets: this.assets.getState(),
      cameraPaths: this.cameraPaths.getState(),
      cameraPlayer: this.cameraPlayer.getState(),
      commands: this.commands.getState(),
      editSession: this.editor.getEditSessionState?.() ?? null,
      history: this.editor.getHistoryState(),
      load: this.loadState?.getState() ?? null,
      measurements: this.measurements.getState(),
      overlays: this.overlays.getState(),
      presets: this.presets.getState(),
      selections: this.selections.getState(),
      snapping: getEditorSnappingState(this.editor),
      toolbar: this.toolbar.getModel(),
      tools: this.tools.getState(),
      transformHandles: this.transformHandles.getModel(),
      viewer: this.viewer.getState()
    };
  }

  export() {
    return {
      annotations: this.annotations.export(),
      assets: this.assets.export(),
      cameraPaths: this.cameraPaths.export(),
      measurements: this.measurements.export(),
      presets: this.presets.export(),
      selections: this.selections.export(),
      snapping: getEditorSnappingState(this.editor),
      version: 1,
      viewer: this.viewer.getState()
    };
  }

  async import(data, { applyViewer = true, load, replace = true } = {}) {
    if (!data || typeof data !== 'object') {
      throw new Error('ViewerSessionController.import requires a session object.');
    }

    if (data.presets) {
      this.presets.import(data.presets, { replace });
    }

    if (data.assets) {
      this.assets.import(data.assets, { replace });
    }

    if (data.cameraPaths) {
      this.cameraPaths.import(data.cameraPaths, { replace });
    }

    if (data.selections) {
      this.selections.import(data.selections, { replace });
    }

    if (data.annotations) {
      this.annotations.import(data.annotations, { replace });
    }

    if (data.measurements) {
      this.measurements.import(data.measurements, { replace });
    }

    restoreEditorSnapping(this.editor, data.snapping);

    if (applyViewer && data.viewer) {
      await this.editor.applyState(cloneValue(data.viewer), { load }, {
        command: 'import-session'
      });
    }

    this.emitChange('import');
    return this.getState();
  }

  savePreset(options) {
    const preset = this.presets.saveFrom(this.viewer, options);
    this.emitChange('save-preset', { id: preset.id });
    return preset;
  }

  async applyPreset(id, options) {
    const preset = this.presets.get(id);

    if (!preset) {
      throw new Error(`Viewer preset not found: ${id}`);
    }

    const result = await this.editor.applyState(cloneValue(preset.state), {
      ...options,
      load: shouldLoadState(this.viewer.getState(), preset.state, options?.load)
    }, {
      command: 'apply-preset'
    });
    this.emitChange('apply-preset', { id });
    return result;
  }

  async load(input, options) {
    const plan = await this.editor.loadInput(input, options);
    this.emitChange('load', { plan });
    return plan;
  }

  async loadAsset(id = this.assets.activeId, options) {
    if (id !== this.assets.activeId) {
      this.assets.setActive(id);
    }

    const plan = await this.assets.loadActive(this.editor, options);
    this.emitChange('load-asset', { id, plan });
    return plan;
  }

  saveCameraPath(options) {
    const path = this.cameraPaths.saveFrom(this.viewer, options);
    this.emitChange('save-camera-path', { id: path.id });
    return path;
  }

  appendCameraPath(id = this.cameraPaths.activeId, options) {
    const path = this.cameraPaths.appendFrom(this.viewer, id, options);
    this.emitChange('append-camera-path', { id: path.id });
    return path;
  }

  applyCameraPath(id = this.cameraPaths.activeId, time = 0, {
    capture = true,
    command = 'apply-camera-path',
    ...sampleOptions
  } = {}) {
    const camera = this.cameraPaths.sample(id, time, sampleOptions);
    this.cameraPlayer.seek(time, {
      pathId: id,
      ...sampleOptions
    });
    const result = this.editor.setCamera(camera, { capture, command });
    this.emitChange('apply-camera-path', { camera, id, time });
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

export function createViewerSession(viewer, options) {
  return new ViewerSessionController(viewer, options);
}

import type { ViewerAnnotationExport, ViewerAnnotationStore, ViewerAnnotationStoreSnapshot } from './annotations.js';
import type { ViewerAssetCatalog, ViewerAssetCatalogExport, ViewerAssetCatalogSnapshot } from './catalog.js';
import type {
  ViewerCameraPathExport,
  ViewerCameraPathPlayer,
  ViewerCameraPathPlayerOptions,
  ViewerCameraPathPlayerState,
  ViewerCameraPathStore,
  ViewerCameraPathStoreSnapshot
} from './camera-paths.js';
import type { ViewerCommandController, ViewerCommandControllerOptions, ViewerCommandState } from './commands.js';
import type {
  ViewerEditorController,
  ViewerEditorControllerOptions,
  ViewerEditorEditSessionState,
  ViewerLikeWithEditing
} from './editor.js';
import type {
  ViewerTransformHandleController,
  ViewerTransformHandleControllerOptions,
  ViewerTransformHandleModel
} from './edit-gestures.js';
import type { ViewerSessionEventHub, ViewerSessionEventHubOptions } from './events.js';
import type { ViewerInteractionController, ViewerInteractionControllerOptions, ViewportLike } from './interactions.js';
import type { ViewerLoadState, ViewerLoadStateController, ViewerLoadStateControllerOptions } from './load-state.js';
import type { ViewerMeasurementExport, ViewerMeasurementStore, ViewerMeasurementStoreSnapshot } from './measurements.js';
import type { ViewerOverlayProjector, ViewerOverlayProjectorOptions, ViewerOverlayProjectorState } from './overlays.js';
import type { ViewerPreset, ViewerPresetExport, ViewerPresetStore, ViewerPresetStoreSnapshot } from './presets.js';
import type { ViewerSelectionExport, ViewerSelectionStore, ViewerSelectionStoreSnapshot } from './selections.js';
import type { ViewerJsonStorage, ViewerJsonStorageOptions } from './storage.js';
import type { ViewerStateHistorySnapshot } from './state-history.js';
import type { ViewerSnapControllerSettings } from './snapping.js';
import type { ViewerToolController, ViewerToolControllerOptions, ViewerToolState } from './tools.js';
import type { ViewerToolbarController, ViewerToolbarControllerOptions, ViewerToolbarModel } from './toolbar.js';
import type { SplatLoadPlan, SplatRenderer } from './assets.js';

export type ViewerSessionStorageKeys = {
  annotations?: string;
  assets?: string;
  cameraPaths?: string;
  measurements?: string;
  presets?: string;
  selections?: string;
  snapping?: string;
};

export type ViewerSessionControllerOptions<TState = unknown> = {
  annotationStore?: ViewerAnnotationStore;
  assetCatalog?: ViewerAssetCatalog;
  cameraPathPlayer?: ViewerCameraPathPlayer;
  cameraPathPlayerOptions?: Omit<ViewerCameraPathPlayerOptions, 'store'>;
  cameraPathStore?: ViewerCameraPathStore;
  commandController?: ViewerCommandController<TState>;
  commandOptions?: ViewerCommandControllerOptions<TState>;
  editor?: ViewerEditorController<TState>;
  editorOptions?: ViewerEditorControllerOptions<TState>;
  eventHub?: ViewerSessionEventHub<TState> | false;
  eventHubOptions?: ViewerSessionEventHubOptions<TState>;
  interaction?: ViewerInteractionController;
  interactionOptions?: Omit<ViewerInteractionControllerOptions, 'annotationStore' | 'measurementStore' | 'selectionStore' | 'viewport'>;
  loadState?: ViewerLoadStateController | false;
  loadStateOptions?: ViewerLoadStateControllerOptions;
  measurementStore?: ViewerMeasurementStore;
  overlayOptions?: ViewerOverlayProjectorOptions;
  overlayProjector?: ViewerOverlayProjector;
  presetStore?: ViewerPresetStore<TState>;
  selectionStore?: ViewerSelectionStore;
  storage?: ViewerJsonStorage;
  storageKeys?: ViewerSessionStorageKeys;
  storageOptions?: ViewerJsonStorageOptions;
  toolController?: ViewerToolController;
  toolOptions?: ViewerToolControllerOptions;
  transformHandleController?: ViewerTransformHandleController<TState>;
  transformHandleOptions?: ViewerTransformHandleControllerOptions;
  toolbarController?: ViewerToolbarController;
  toolbarOptions?: ViewerToolbarControllerOptions;
  viewport?: ViewportLike;
};

export type ViewerSessionSnapshot<TState = unknown> = {
  annotations: ViewerAnnotationStoreSnapshot;
  assets: ViewerAssetCatalogSnapshot;
  cameraPlayer: ViewerCameraPathPlayerState;
  cameraPaths: ViewerCameraPathStoreSnapshot;
  commands: ViewerCommandState;
  editSession: ViewerEditorEditSessionState | null;
  history: ViewerStateHistorySnapshot;
  load: ViewerLoadState | null;
  measurements: ViewerMeasurementStoreSnapshot;
  overlays: ViewerOverlayProjectorState;
  presets: ViewerPresetStoreSnapshot;
  selections: ViewerSelectionStoreSnapshot;
  snapping: ViewerSnapControllerSettings | null;
  toolbar: ViewerToolbarModel;
  tools: ViewerToolState;
  transformHandles: ViewerTransformHandleModel;
  viewer: TState;
};

export type ViewerSessionExport<TState = unknown> = {
  annotations: ViewerAnnotationExport;
  assets: ViewerAssetCatalogExport;
  cameraPaths: ViewerCameraPathExport;
  measurements: ViewerMeasurementExport;
  presets: ViewerPresetExport<TState>;
  selections: ViewerSelectionExport;
  snapping: ViewerSnapControllerSettings | null;
  version: number;
  viewer: TState;
};

export type ViewerSessionImportOptions = {
  applyViewer?: boolean;
  load?: boolean;
  replace?: boolean;
};

export declare class ViewerSessionController<TState = unknown> extends EventTarget {
  constructor(viewer: ViewerLikeWithEditing<TState>, options?: ViewerSessionControllerOptions<TState>);
  annotations: ViewerAnnotationStore;
  assets: ViewerAssetCatalog;
  cameraPlayer: ViewerCameraPathPlayer;
  cameraPaths: ViewerCameraPathStore;
  commands: ViewerCommandController<TState>;
  editor: ViewerEditorController<TState>;
  events: ViewerSessionEventHub<TState> | null;
  interaction: ViewerInteractionController;
  loadState: ViewerLoadStateController | null;
  measurements: ViewerMeasurementStore;
  overlays: ViewerOverlayProjector;
  presets: ViewerPresetStore<TState>;
  selections: ViewerSelectionStore;
  storage: ViewerJsonStorage | null;
  storageKeys: Required<ViewerSessionStorageKeys>;
  toolbar: ViewerToolbarController;
  tools: ViewerToolController;
  transformHandles: ViewerTransformHandleController<TState>;
  viewer: ViewerLikeWithEditing<TState>;
  bindStorage(storage?: ViewerJsonStorage | null, keys?: ViewerSessionStorageKeys): () => void;
  disposeStorage(): void;
  dispose(): void;
  getState(): ViewerSessionSnapshot<TState>;
  export(): ViewerSessionExport<TState>;
  import(data: ViewerSessionExport<TState>, options?: ViewerSessionImportOptions): Promise<ViewerSessionSnapshot<TState>>;
  savePreset(options?: { id?: string; name?: string }): ViewerPreset<TState>;
  applyPreset(id: string, options?: { load?: boolean }): Promise<unknown>;
  load(input: string | File, options?: {
    capture?: boolean;
    command?: string;
    planner?: (input: string | File, options?: { renderer?: SplatRenderer | 'auto' }) => Promise<SplatLoadPlan>;
    renderer?: SplatRenderer | 'auto';
  }): Promise<SplatLoadPlan>;
  loadAsset(id?: string | null, options?: {
    capture?: boolean;
    command?: string;
    planner?: (input: string | File, options?: { renderer?: SplatRenderer | 'auto' }) => Promise<SplatLoadPlan>;
    renderer?: SplatRenderer | 'auto';
  }): Promise<SplatLoadPlan>;
  saveCameraPath(options?: {
    id?: string;
    keyframeId?: string;
    keyframeName?: string;
    loop?: boolean;
    metadata?: unknown;
    name?: string;
  }): ReturnType<ViewerCameraPathStore['saveFrom']>;
  appendCameraPath(id?: string | null, options?: {
    duration?: number;
    easing?: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
    keyframeId?: string;
    keyframeName?: string;
    time?: number;
  }): ReturnType<ViewerCameraPathStore['appendFrom']>;
  applyCameraPath(id?: string | null, time?: number, options?: {
    capture?: boolean;
    command?: string;
    loop?: boolean;
  }): unknown;
}

export declare function createViewerSession<TState = unknown>(
  viewer: ViewerLikeWithEditing<TState>,
  options?: ViewerSessionControllerOptions<TState>
): ViewerSessionController<TState>;

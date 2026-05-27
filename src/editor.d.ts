import type {
  BoundsInput,
  FrameCameraOptions,
  Vector3
} from './bounds.js';
import type {
  ViewerLikeWithState,
  ViewerStateHistory,
  ViewerStateHistorySnapshot
} from './state-history.js';
import type { Quaternion } from './rotation.js';
import type { SplatLoadPlan, SplatRenderer } from './assets.js';
import type {
  SnapCameraOptions,
  SnapTransformOptions,
  ViewerSnapController,
  ViewerSnapControllerSettings
} from './snapping.js';

export type ScaleInput = number | Vector3;
export type RotationInput = {
  euler?: Vector3;
  quaternion?: Quaternion;
};

export type ViewerLikeWithEditing<TState = unknown> = ViewerLikeWithState<TState> & {
  getCamera(): {
    fov?: number;
    position?: Vector3;
    target?: Vector3;
    [key: string]: unknown;
  };
  getTransform(): {
    position: Vector3;
    scale: Vector3;
    [key: string]: unknown;
  };
  load?(source: unknown): Promise<unknown>;
  loadFile?(file: File): Promise<unknown>;
  loadUrl?(url: string): Promise<unknown>;
  reload?(): Promise<unknown>;
  setCamera(camera: Record<string, unknown>): unknown;
  setOptions(options: Record<string, unknown>): unknown;
  setTransform(transform: Record<string, unknown>): unknown;
};

export type ViewerEditorControllerOptions<TState = unknown> = {
  captureInitial?: boolean;
  history?: ViewerStateHistory<TState>;
  historyLimit?: number;
  snapping?: false | ViewerSnapController | ViewerSnapControllerSettings;
};

export type ViewerEditorCommandOptions = {
  capture?: boolean;
  command?: string;
};

export type ViewerEditorTransformCommandOptions = ViewerEditorCommandOptions & {
  snap?: boolean | SnapTransformOptions;
};

export type ViewerEditorCameraCommandOptions = ViewerEditorCommandOptions & {
  snap?: boolean | SnapCameraOptions;
};

export type ViewerEditorLoadInputOptions = ViewerEditorCommandOptions & {
  planner?: (input: string | File, options?: { renderer?: SplatRenderer | 'auto' }) => Promise<SplatLoadPlan>;
  renderer?: SplatRenderer | 'auto';
};

export type ViewerEditorFrameOptions = ViewerEditorCameraCommandOptions & {
  camera?: FrameCameraOptions;
};

export type ViewerEditorTransactionOptions = {
  capture?: boolean;
};

export type ViewerEditorEditSessionOptions<TState = unknown> = {
  applyOptions?: { load?: boolean };
  capture?: boolean;
  label?: string;
  state?: TState;
};

export type ViewerEditorEditSessionState = {
  active: boolean;
  capture: boolean;
  dirty: boolean;
  label: string;
};

export declare class ViewerEditorEditSession<TState = unknown> {
  constructor(
    editor: ViewerEditorController<TState>,
    options?: ViewerEditorEditSessionOptions<TState>
  );

  readonly editor: ViewerEditorController<TState>;
  readonly initialState: TState;
  readonly label: string;

  preview<TResult>(
    action: (editor: ViewerEditorController<TState>) => TResult,
    options?: { command?: string }
  ): TResult;
  commit(options?: { capture?: boolean; command?: string }): TState;
  cancel(options?: { applyOptions?: { load?: boolean }; command?: string }): Promise<unknown> | unknown;
  getState(): ViewerEditorEditSessionState;
}

export declare class ViewerEditorController<TState = unknown> extends EventTarget {
  constructor(
    viewer: ViewerLikeWithEditing<TState>,
    options?: ViewerEditorControllerOptions<TState>
  );

  readonly history: ViewerStateHistory<TState>;
  readonly viewer: ViewerLikeWithEditing<TState>;

  setSnapping(snapping?: false | ViewerSnapController | ViewerSnapControllerSettings): ViewerSnapControllerSettings | null;
  setSnapEnabled(enabled?: boolean): ViewerSnapControllerSettings;
  setSnapSettings(settings?: ViewerSnapControllerSettings): ViewerSnapControllerSettings;
  getSnappingState(): ViewerSnapControllerSettings | null;
  snapTransform<TTransform extends Record<string, unknown>>(
    transform: TTransform,
    options?: SnapTransformOptions
  ): TTransform;
  snapCamera<TCamera extends Record<string, unknown>>(
    camera: TCamera,
    options?: SnapCameraOptions
  ): TCamera;
  capture(label?: string): TState;
  run<TResult>(
    label: string,
    action: (viewer: ViewerLikeWithEditing<TState>) => TResult,
    options?: { capture?: boolean }
  ): TResult;
  transaction<TResult>(
    label: string,
    action: (editor: ViewerEditorController<TState>) => TResult,
    options?: ViewerEditorTransactionOptions
  ): TResult;
  batch<TResult>(
    label: string,
    action: (editor: ViewerEditorController<TState>) => TResult,
    options?: ViewerEditorTransactionOptions
  ): TResult;
  beginEditSession(
    label?: string,
    options?: Omit<ViewerEditorEditSessionOptions<TState>, 'label'>
  ): ViewerEditorEditSession<TState>;
  beginEditSession(options?: ViewerEditorEditSessionOptions<TState>): ViewerEditorEditSession<TState>;
  createEditSession(
    label?: string,
    options?: Omit<ViewerEditorEditSessionOptions<TState>, 'label'>
  ): ViewerEditorEditSession<TState>;
  createEditSession(options?: ViewerEditorEditSessionOptions<TState>): ViewerEditorEditSession<TState>;
  getEditSession(): ViewerEditorEditSession<TState> | null;
  getEditSessionState(): ViewerEditorEditSessionState | null;
  setOptions(options: Record<string, unknown>, commandOptions?: ViewerEditorCommandOptions): unknown;
  load(source: unknown, commandOptions?: ViewerEditorCommandOptions): Promise<unknown> | unknown;
  loadPlan(plan: SplatLoadPlan, commandOptions?: ViewerEditorCommandOptions): Promise<SplatLoadPlan>;
  loadInput(input: string | File, options?: ViewerEditorLoadInputOptions): Promise<SplatLoadPlan>;
  loadUrl(url: string, commandOptions?: ViewerEditorCommandOptions): Promise<unknown> | unknown;
  loadFile(file: File, commandOptions?: ViewerEditorCommandOptions): Promise<unknown> | unknown;
  reload(commandOptions?: ViewerEditorCommandOptions): Promise<unknown> | unknown;
  setTransform(transform: Record<string, unknown>, commandOptions?: ViewerEditorTransformCommandOptions): unknown;
  translate(delta: Vector3, commandOptions?: ViewerEditorTransformCommandOptions): unknown;
  setScale(scale: ScaleInput, commandOptions?: ViewerEditorTransformCommandOptions): unknown;
  scaleBy(factor: ScaleInput, commandOptions?: ViewerEditorTransformCommandOptions): unknown;
  setRotation(rotation: RotationInput, commandOptions?: ViewerEditorTransformCommandOptions): unknown;
  rotateEuler(deltaEuler: Vector3, commandOptions?: ViewerEditorTransformCommandOptions): unknown;
  setCamera(camera: Record<string, unknown>, commandOptions?: ViewerEditorCameraCommandOptions): unknown;
  moveCamera(delta: Vector3, commandOptions?: ViewerEditorCameraCommandOptions): unknown;
  lookAt(target: Vector3, commandOptions?: ViewerEditorCameraCommandOptions): unknown;
  frameBounds(bounds: BoundsInput, options?: ViewerEditorFrameOptions): unknown;
  frameSelection(bounds: BoundsInput, options?: ViewerEditorFrameOptions): unknown;
  applyState(
    state: Partial<TState>,
    applyOptions?: { load?: boolean },
    commandOptions?: ViewerEditorCommandOptions
  ): Promise<unknown> | unknown;
  getHistoryApplyOptions(nextState: TState | null, options?: { load?: boolean }): { load: boolean };
  undo(options?: { load?: boolean }): Promise<unknown>;
  redo(options?: { load?: boolean }): Promise<unknown>;
  canUndo(): boolean;
  canRedo(): boolean;
  getHistoryState(): ViewerStateHistorySnapshot;
}

export declare function createViewerEditor<TState = unknown>(
  viewer: ViewerLikeWithEditing<TState>,
  options?: ViewerEditorControllerOptions<TState>
): ViewerEditorController<TState>;

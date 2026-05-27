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
};

export type ViewerEditorCommandOptions = {
  capture?: boolean;
  command?: string;
};

export type ViewerEditorLoadInputOptions = ViewerEditorCommandOptions & {
  planner?: (input: string | File, options?: { renderer?: SplatRenderer | 'auto' }) => Promise<SplatLoadPlan>;
  renderer?: SplatRenderer | 'auto';
};

export type ViewerEditorFrameOptions = ViewerEditorCommandOptions & {
  camera?: FrameCameraOptions;
};

export type ViewerEditorTransactionOptions = {
  capture?: boolean;
};

export declare class ViewerEditorController<TState = unknown> extends EventTarget {
  constructor(
    viewer: ViewerLikeWithEditing<TState>,
    options?: ViewerEditorControllerOptions<TState>
  );

  readonly history: ViewerStateHistory<TState>;
  readonly viewer: ViewerLikeWithEditing<TState>;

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
  setOptions(options: Record<string, unknown>, commandOptions?: ViewerEditorCommandOptions): unknown;
  load(source: unknown, commandOptions?: ViewerEditorCommandOptions): Promise<unknown> | unknown;
  loadPlan(plan: SplatLoadPlan, commandOptions?: ViewerEditorCommandOptions): Promise<SplatLoadPlan>;
  loadInput(input: string | File, options?: ViewerEditorLoadInputOptions): Promise<SplatLoadPlan>;
  loadUrl(url: string, commandOptions?: ViewerEditorCommandOptions): Promise<unknown> | unknown;
  loadFile(file: File, commandOptions?: ViewerEditorCommandOptions): Promise<unknown> | unknown;
  reload(commandOptions?: ViewerEditorCommandOptions): Promise<unknown> | unknown;
  setTransform(transform: Record<string, unknown>, commandOptions?: ViewerEditorCommandOptions): unknown;
  translate(delta: Vector3, commandOptions?: ViewerEditorCommandOptions): unknown;
  setScale(scale: ScaleInput, commandOptions?: ViewerEditorCommandOptions): unknown;
  scaleBy(factor: ScaleInput, commandOptions?: ViewerEditorCommandOptions): unknown;
  setRotation(rotation: RotationInput, commandOptions?: ViewerEditorCommandOptions): unknown;
  rotateEuler(deltaEuler: Vector3, commandOptions?: ViewerEditorCommandOptions): unknown;
  setCamera(camera: Record<string, unknown>, commandOptions?: ViewerEditorCommandOptions): unknown;
  moveCamera(delta: Vector3, commandOptions?: ViewerEditorCommandOptions): unknown;
  lookAt(target: Vector3, commandOptions?: ViewerEditorCommandOptions): unknown;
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

import type { Vector3 } from './bounds.js';
import type {
  PlaneOptions,
  PointerLike,
  ViewerInteractionController
} from './interactions.js';
import type {
  ViewerEditorController,
  ViewerEditorEditSessionState,
  ViewerEditorTransformCommandOptions
} from './editor.js';

export type ViewerTransformDragAxis = 'x' | 'y' | 'z' | Vector3;

export type ViewerTransformDragControllerOptions = {
  axis?: ViewerTransformDragAxis;
  capture?: boolean;
  label?: string;
  plane?: PlaneOptions;
  snap?: ViewerEditorTransformCommandOptions['snap'];
};

export type ViewerTransformDragStartOptions<TState = unknown> = ViewerTransformDragControllerOptions & {
  applyOptions?: { load?: boolean };
  position?: Vector3;
  state?: TState;
};

export type ViewerTransformDragMoveOptions = {
  axis?: ViewerTransformDragAxis;
  command?: string;
  plane?: PlaneOptions;
  snap?: ViewerEditorTransformCommandOptions['snap'];
};

export type ViewerTransformDragState = {
  active: boolean;
  drag: null | {
    axis: ViewerTransformDragAxis | null;
    currentPoint: Vector3;
    delta: Vector3;
    editSession: ViewerEditorEditSessionState;
    label: string;
    position: Vector3;
    startPoint: Vector3;
    startPosition: Vector3;
  };
};

export declare class ViewerTransformDragController<TState = unknown> extends EventTarget {
  constructor(
    editor: ViewerEditorController<TState>,
    interaction: ViewerInteractionController,
    options?: ViewerTransformDragControllerOptions
  );

  readonly active: boolean;
  readonly editor: ViewerEditorController<TState>;
  readonly interaction: ViewerInteractionController;

  getPlanePoint(pointer: PointerLike, options?: { plane?: PlaneOptions }): Vector3;
  start(pointer: PointerLike, options?: ViewerTransformDragStartOptions<TState>): ViewerTransformDragState;
  move(pointer: PointerLike, options?: ViewerTransformDragMoveOptions): unknown;
  commit(options?: { capture?: boolean; command?: string }): TState;
  cancel(options?: { applyOptions?: { load?: boolean }; command?: string }): Promise<unknown> | unknown;
  dispose(options?: { cancel?: boolean }): Promise<unknown> | unknown | null;
  getState(): ViewerTransformDragState;
}

export declare function createViewerTransformDragController<TState = unknown>(
  editor: ViewerEditorController<TState>,
  interaction: ViewerInteractionController,
  options?: ViewerTransformDragControllerOptions
): ViewerTransformDragController<TState>;

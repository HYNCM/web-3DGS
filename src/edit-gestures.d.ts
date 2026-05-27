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

export type ViewerTransformDragInputAction = 'pointer-down' | 'pointer-move' | 'pointer-up';

export type ViewerTransformDragInputOptions<TState = unknown> = {
  cancelKey?: string | string[] | false | null;
  capturePointer?: boolean;
  ignoreEditableTargets?: boolean;
  keyboardTarget?: EventTarget | null;
  pointerOptions?:
    | ViewerTransformDragStartOptions<TState>
    | ViewerTransformDragMoveOptions
    | ((event: PointerEvent, action: ViewerTransformDragInputAction) =>
        ViewerTransformDragStartOptions<TState> | ViewerTransformDragMoveOptions | undefined);
  preventDefault?: boolean;
  primaryButtonOnly?: boolean;
  stopPropagation?: boolean;
  target: EventTarget;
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

export type ViewerTransformDragInputBindingState = {
  active: boolean;
  activePointerId: number | null;
  cancelKeys: string[];
  connected: boolean;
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

export declare class ViewerTransformDragInputBinding<TState = unknown> extends EventTarget {
  constructor(
    transformDrag: ViewerTransformDragController<TState>,
    options?: ViewerTransformDragInputOptions<TState>
  );

  readonly connected: boolean;
  readonly target: EventTarget;
  readonly transformDrag: ViewerTransformDragController<TState>;

  connect(): () => void;
  disconnect(): void;
  dispose(options?: { cancel?: boolean }): Promise<unknown> | unknown | null;
  getState(): ViewerTransformDragInputBindingState;
}

export declare function createViewerTransformDragController<TState = unknown>(
  editor: ViewerEditorController<TState>,
  interaction: ViewerInteractionController,
  options?: ViewerTransformDragControllerOptions
): ViewerTransformDragController<TState>;

export declare function createViewerTransformDragInputBinding<TState = unknown>(
  transformDrag: ViewerTransformDragController<TState>,
  options?: ViewerTransformDragInputOptions<TState>
): ViewerTransformDragInputBinding<TState>;

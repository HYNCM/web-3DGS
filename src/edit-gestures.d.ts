import type { Vector3 } from './bounds.js';
import type {
  InteractionProjectionOptions,
  PlaneOptions,
  PointerLike,
  ScreenProjection,
  ViewerInteractionController
} from './interactions.js';
import type {
  ViewerEditorController,
  ViewerEditorEditSessionState,
  ViewerEditorTransformCommandOptions
} from './editor.js';
import type { ViewerCommandModel } from './commands.js';

export type ViewerTransformDragAxis = 'x' | 'y' | 'z' | Vector3;
export type ViewerTransformScaleAxis = ViewerTransformDragAxis | 'uniform' | 'all';
export type ViewerTransformGestureMode = 'translate' | 'scale' | 'rotate';

export type ViewerTransformGestureHandle = {
  axis?: ViewerTransformDragAxis | ViewerTransformScaleAxis;
  capture?: boolean;
  degreesPerUnit?: number;
  disabled?: boolean;
  disabledReason?: string | null;
  direction?: Vector3;
  group?: string;
  id: string;
  label?: string;
  minFactor?: number;
  mode: ViewerTransformGestureMode;
  order?: number;
  plane?: PlaneOptions;
  sensitivity?: number;
  snap?: ViewerEditorTransformCommandOptions['snap'];
};

export type ViewerTransformGestureControllerOptions = Partial<Omit<ViewerTransformGestureHandle, 'id' | 'mode'>>;
export type ViewerTransformGestureHandleInput = string | ViewerTransformGestureHandle;
export type ViewerTransformHandleListInput = readonly ViewerTransformGestureHandleInput[];
export type ViewerTransformHandleDisabledUpdate = boolean | null | {
  disabled?: boolean;
  disabledReason?: string | null;
};
export type ViewerTransformHandleDisabledUpdates = Record<string, ViewerTransformHandleDisabledUpdate>;

export type ViewerTransformHandleModelItem = ViewerTransformGestureHandle & {
  active: boolean;
  ariaDisabled: boolean;
  ariaPressed: boolean;
  disabled: boolean;
  disabledReason: string | null;
  focused: boolean;
  group: string;
  hovered: boolean;
  label: string;
  order: number;
};

export type ViewerTransformHandleModelGroup = {
  handleIds: string[];
  id: string;
  label: string;
};

export type ViewerTransformHandleModel = {
  activeHandleId: string | null;
  focusedHandleId: string | null;
  groups: ViewerTransformHandleModelGroup[];
  hoveredHandleId: string | null;
  handles: ViewerTransformHandleModelItem[];
};

export type ViewerTransformHandleProjectionModelItem = ViewerTransformHandleModelItem & {
  axisVector: Vector3;
  inViewport: boolean;
  point: Vector3;
  screen: ScreenProjection;
  visible: boolean;
};

export type ViewerTransformHandleProjectionModel = {
  activeHandleId: string | null;
  focusedHandleId: string | null;
  groups: ViewerTransformHandleModelGroup[];
  handles: ViewerTransformHandleProjectionModelItem[];
  hoveredHandleId: string | null;
  length: number;
  origin: Vector3;
};

export type ViewerTransformHandleScreenHit = {
  distance: number;
  handle: ViewerTransformHandleProjectionModelItem;
  handleId: string;
  point: [number, number];
};

export type ViewerTransformHandleModelOptions = {
  activeHandleId?: string | null;
  focusedHandleId?: string | null;
  hoveredHandleId?: string | null;
  handles?: ViewerTransformHandleListInput;
};

export type ViewerTransformHandleProjectionModelOptions = InteractionProjectionOptions & {
  activeHandleId?: string | null;
  focusedHandleId?: string | null;
  handles?: ViewerTransformHandleListInput;
  hoveredHandleId?: string | null;
  model?: ViewerTransformHandleModel;
  origin?: Vector3;
  size?: number;
  transform?: {
    position?: Vector3;
  };
  visibleOnly?: boolean;
};

export type ViewerTransformHandleControllerProjectOptions = Omit<
  ViewerTransformHandleProjectionModelOptions,
  'activeHandleId' | 'focusedHandleId' | 'handles' | 'hoveredHandleId' | 'model'
>;

export type ViewerTransformHandleScreenHitOptions = {
  includeDisabled?: boolean;
  radius?: number;
  visibleOnly?: boolean;
};

export type ViewerTransformHandleControllerHitTestOptions =
  ViewerTransformHandleControllerProjectOptions & ViewerTransformHandleScreenHitOptions;

export type ViewerTransformHandleControllerOptions = {
  handles?: ViewerTransformHandleListInput;
};

export type ViewerTransformHandleFocusAdjacentOptions = {
  wrap?: boolean;
};

export type ViewerTransformHandleCommandOptions = ViewerEditorTransformCommandOptions & {
  amount?: number;
  axis?: 'x' | 'y' | 'z' | 'uniform' | 'all';
  commandId?: string | null;
  delta?: Vector3;
  deltaEuler?: Vector3;
  direction?: number;
  factor?: number | Vector3;
};

export type ViewerTransformHandleCommand = {
  command: string;
  commandId: string;
  options: ViewerTransformHandleCommandOptions;
};

export type ViewerTransformHandleCommandModelItem = ViewerTransformHandleModelItem & {
  command: string;
  commandDisabled: boolean;
  commandDisabledReason: string | null;
  commandEnabled: boolean;
  commandGroup: string | null;
  commandId: string;
  commandLabel: string;
  commandOptions: ViewerTransformHandleCommandOptions;
  commandOrder: number | null;
  commandShortcut: string | null;
  commandVisible: boolean;
};

export type ViewerTransformHandleCommandModel = {
  activeHandleId: string | null;
  focusedHandleId: string | null;
  groups: ViewerTransformHandleModelGroup[];
  handles: ViewerTransformHandleCommandModelItem[];
  hoveredHandleId: string | null;
  length: number;
};

export type ViewerTransformHandleCommandModelSource =
  | ViewerTransformHandleListInput
  | ViewerTransformHandleModel
  | ViewerTransformHandleProjectionModel;

export type ViewerTransformHandleCommandController = {
  addEventListener?: EventTarget['addEventListener'];
  canRun(command: string, options?: ViewerTransformHandleCommandOptions): boolean;
  removeEventListener?: EventTarget['removeEventListener'];
  run(command: string, options?: ViewerTransformHandleCommandOptions): unknown;
};

export type ViewerTransformHandleCommandStateController = {
  get(command: string, options?: ViewerTransformHandleCommandOptions): ViewerCommandModel | null;
};

export type ViewerTransformHandleCommandKeyboardShortcut =
  ViewerTransformHandleCommandOptions | false | null | undefined;

export type ViewerTransformHandleCommandKeyboardBindingOptions = {
  ignoreEditableTargets?: boolean;
  keyboardTarget?: EventTarget;
  preventDefault?: boolean;
  shortcuts?: Record<string, ViewerTransformHandleCommandKeyboardShortcut>;
  stopPropagation?: boolean;
  target?: EventTarget;
};

export type ViewerTransformHandleCommandKeyboardBindingState = {
  connected: boolean;
  focusedHandleId: string | null;
  shortcuts: Record<string, ViewerTransformHandleCommandOptions>;
};

export type ViewerTransformHandleKeyboardShortcut = number | false | null | undefined | {
  offset?: number;
  shiftOffset?: number;
  wrap?: boolean;
};

export type ViewerTransformHandleKeyboardBindingOptions = {
  ignoreEditableTargets?: boolean;
  includeDefaultShortcuts?: boolean;
  keyboardTarget?: EventTarget;
  preventDefault?: boolean;
  shortcuts?: Record<string, ViewerTransformHandleKeyboardShortcut>;
  stopPropagation?: boolean;
  target?: EventTarget;
  wrap?: boolean;
};

export declare const DEFAULT_VIEWER_TRANSFORM_HANDLES: readonly Readonly<ViewerTransformGestureHandle>[];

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

export type ViewerTransformScaleDragControllerOptions = {
  axis?: ViewerTransformScaleAxis;
  capture?: boolean;
  direction?: Vector3;
  label?: string;
  minFactor?: number;
  plane?: PlaneOptions;
  sensitivity?: number;
  snap?: ViewerEditorTransformCommandOptions['snap'];
};

export type ViewerTransformScaleDragStartOptions<TState = unknown> = ViewerTransformScaleDragControllerOptions & {
  applyOptions?: { load?: boolean };
  scale?: Vector3;
  state?: TState;
};

export type ViewerTransformScaleDragMoveOptions = {
  axis?: ViewerTransformScaleAxis;
  command?: string;
  direction?: Vector3;
  minFactor?: number;
  plane?: PlaneOptions;
  sensitivity?: number;
  snap?: ViewerEditorTransformCommandOptions['snap'];
};

export type ViewerTransformRotateDragControllerOptions = {
  axis?: ViewerTransformDragAxis;
  capture?: boolean;
  degreesPerUnit?: number;
  direction?: Vector3;
  label?: string;
  plane?: PlaneOptions;
  snap?: ViewerEditorTransformCommandOptions['snap'];
};

export type ViewerTransformRotateDragStartOptions<TState = unknown> = ViewerTransformRotateDragControllerOptions & {
  applyOptions?: { load?: boolean };
  euler?: Vector3;
  state?: TState;
};

export type ViewerTransformRotateDragMoveOptions = {
  axis?: ViewerTransformDragAxis;
  command?: string;
  degreesPerUnit?: number;
  direction?: Vector3;
  plane?: PlaneOptions;
  snap?: ViewerEditorTransformCommandOptions['snap'];
};

export type ViewerTransformDragInputAction = 'pointer-down' | 'pointer-move' | 'pointer-up';

export type ViewerTransformDragInputController<TState = unknown> =
  | ViewerTransformDragController<TState>
  | ViewerTransformRotateDragController<TState>
  | ViewerTransformScaleDragController<TState>;

export type ViewerTransformDragInputOptions<TState = unknown> = {
  cancelKey?: string | string[] | false | null;
  capturePointer?: boolean;
  ignoreEditableTargets?: boolean;
  keyboardTarget?: EventTarget | null;
  pointerOptions?:
    | ViewerTransformDragStartOptions<TState>
    | ViewerTransformDragMoveOptions
    | ViewerTransformRotateDragStartOptions<TState>
    | ViewerTransformRotateDragMoveOptions
    | ViewerTransformScaleDragStartOptions<TState>
    | ViewerTransformScaleDragMoveOptions
    | ((event: PointerEvent, action: ViewerTransformDragInputAction) =>
        | ViewerTransformDragStartOptions<TState>
        | ViewerTransformDragMoveOptions
        | ViewerTransformRotateDragStartOptions<TState>
        | ViewerTransformRotateDragMoveOptions
        | ViewerTransformScaleDragStartOptions<TState>
        | ViewerTransformScaleDragMoveOptions
        | undefined);
  preventDefault?: boolean;
  primaryButtonOnly?: boolean;
  stopPropagation?: boolean;
  target: EventTarget;
};

export type ViewerTransformGestureInputOptions<TState = unknown> = {
  cancelKey?: string | string[] | false | null;
  capturePointer?: boolean;
  controllerOptions?:
    | ViewerTransformGestureControllerOptions
    | ((event: PointerEvent, handle: ViewerTransformGestureHandleInput) =>
        | ViewerTransformGestureControllerOptions
        | undefined);
  handle?:
    | ViewerTransformGestureHandleInput
    | ((event: PointerEvent) => ViewerTransformGestureHandleInput | null | undefined);
  handleAttribute?: string | false | null;
  ignoreEditableTargets?: boolean;
  keyboardTarget?: EventTarget | null;
  pointerOptions?:
    | ViewerTransformDragStartOptions<TState>
    | ViewerTransformDragMoveOptions
    | ViewerTransformRotateDragStartOptions<TState>
    | ViewerTransformRotateDragMoveOptions
    | ViewerTransformScaleDragStartOptions<TState>
    | ViewerTransformScaleDragMoveOptions
    | ((event: PointerEvent, action: ViewerTransformDragInputAction, handle: ViewerTransformGestureHandleInput | null) =>
        | ViewerTransformDragStartOptions<TState>
        | ViewerTransformDragMoveOptions
        | ViewerTransformRotateDragStartOptions<TState>
        | ViewerTransformRotateDragMoveOptions
        | ViewerTransformScaleDragStartOptions<TState>
        | ViewerTransformScaleDragMoveOptions
        | undefined);
  preventDefault?: boolean;
  primaryButtonOnly?: boolean;
  stopPropagation?: boolean;
  target: EventTarget;
};

export type ViewerTransformHandleControllerInputOptions<TState = unknown> =
  Omit<ViewerTransformGestureInputOptions<TState>, 'target'>;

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

export type ViewerTransformScaleDragState = {
  active: boolean;
  drag: null | {
    axis: ViewerTransformScaleAxis | null;
    currentPoint: Vector3;
    delta: Vector3;
    direction: Vector3;
    editSession: ViewerEditorEditSessionState;
    factor: number;
    label: string;
    scale: Vector3;
    startPoint: Vector3;
    startScale: Vector3;
  };
};

export type ViewerTransformRotateDragState = {
  active: boolean;
  drag: null | {
    angle: number;
    axis: ViewerTransformDragAxis | null;
    currentPoint: Vector3;
    degreesPerUnit: number;
    delta: Vector3;
    direction: Vector3;
    editSession: ViewerEditorEditSessionState;
    euler: Vector3;
    eulerDelta: Vector3;
    label: string;
    startEuler: Vector3;
    startPoint: Vector3;
  };
};

export type ViewerTransformDragInputBindingState = {
  active: boolean;
  activePointerId: number | null;
  cancelKeys: string[];
  connected: boolean;
};

export type ViewerTransformGestureInputBindingState = ViewerTransformDragInputBindingState & {
  activeHandleId: string | null;
};

export type ViewerTransformHandleKeyboardShortcutState = {
  offset: number;
  shiftOffset?: number;
  wrap: boolean;
};

export type ViewerTransformHandleKeyboardBindingState = {
  connected: boolean;
  focusedHandleId: string | null;
  shortcuts: Record<string, ViewerTransformHandleKeyboardShortcutState>;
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

export declare class ViewerTransformScaleDragController<TState = unknown> extends EventTarget {
  constructor(
    editor: ViewerEditorController<TState>,
    interaction: ViewerInteractionController,
    options?: ViewerTransformScaleDragControllerOptions
  );

  readonly active: boolean;
  readonly editor: ViewerEditorController<TState>;
  readonly interaction: ViewerInteractionController;

  getPlanePoint(pointer: PointerLike, options?: { plane?: PlaneOptions }): Vector3;
  start(pointer: PointerLike, options?: ViewerTransformScaleDragStartOptions<TState>): ViewerTransformScaleDragState;
  move(pointer: PointerLike, options?: ViewerTransformScaleDragMoveOptions): unknown;
  commit(options?: { capture?: boolean; command?: string }): TState;
  cancel(options?: { applyOptions?: { load?: boolean }; command?: string }): Promise<unknown> | unknown;
  dispose(options?: { cancel?: boolean }): Promise<unknown> | unknown | null;
  getState(): ViewerTransformScaleDragState;
}

export declare class ViewerTransformRotateDragController<TState = unknown> extends EventTarget {
  constructor(
    editor: ViewerEditorController<TState>,
    interaction: ViewerInteractionController,
    options?: ViewerTransformRotateDragControllerOptions
  );

  readonly active: boolean;
  readonly editor: ViewerEditorController<TState>;
  readonly interaction: ViewerInteractionController;

  getPlanePoint(pointer: PointerLike, options?: { plane?: PlaneOptions }): Vector3;
  start(pointer: PointerLike, options?: ViewerTransformRotateDragStartOptions<TState>): ViewerTransformRotateDragState;
  move(pointer: PointerLike, options?: ViewerTransformRotateDragMoveOptions): unknown;
  commit(options?: { capture?: boolean; command?: string }): TState;
  cancel(options?: { applyOptions?: { load?: boolean }; command?: string }): Promise<unknown> | unknown;
  dispose(options?: { cancel?: boolean }): Promise<unknown> | unknown | null;
  getState(): ViewerTransformRotateDragState;
}

export declare class ViewerTransformDragInputBinding<TState = unknown> extends EventTarget {
  constructor(
    transformDrag: ViewerTransformDragInputController<TState>,
    options?: ViewerTransformDragInputOptions<TState>
  );

  readonly connected: boolean;
  readonly target: EventTarget;
  readonly transformDrag: ViewerTransformDragInputController<TState>;

  connect(): () => void;
  disconnect(): void;
  dispose(options?: { cancel?: boolean }): Promise<unknown> | unknown | null;
  getState(): ViewerTransformDragInputBindingState;
}

export declare class ViewerTransformGestureInputBinding<TState = unknown> extends EventTarget {
  constructor(
    editor: ViewerEditorController<TState>,
    interaction: ViewerInteractionController,
    options?: ViewerTransformGestureInputOptions<TState>
  );

  readonly activeController: ViewerTransformDragInputController<TState> | null;
  readonly activeHandleId: string | null;
  readonly connected: boolean;
  readonly editor: ViewerEditorController<TState>;
  readonly interaction: ViewerInteractionController;
  readonly target: EventTarget;

  connect(): () => void;
  disconnect(): void;
  dispose(options?: { cancel?: boolean }): Promise<unknown> | unknown | null;
  getState(): ViewerTransformGestureInputBindingState;
}

export declare class ViewerTransformHandleKeyboardBinding<TState = unknown> extends EventTarget {
  constructor(
    controller: ViewerTransformHandleController<TState>,
    options?: ViewerTransformHandleKeyboardBindingOptions
  );

  readonly connected: boolean;
  readonly controller: ViewerTransformHandleController<TState>;
  readonly keyboardTarget: EventTarget;
  readonly target: EventTarget;

  connect(): () => void;
  disconnect(): void;
  dispose(): void;
  getState(): ViewerTransformHandleKeyboardBindingState;
  handleKeyDown(event: KeyboardEvent): ViewerTransformHandleModel | null;
}

export declare class ViewerTransformHandleCommandKeyboardBinding<TState = unknown> extends EventTarget {
  constructor(
    controller: ViewerTransformHandleController<TState>,
    commands: ViewerTransformHandleCommandController,
    options?: ViewerTransformHandleCommandKeyboardBindingOptions
  );

  readonly commands: ViewerTransformHandleCommandController;
  readonly connected: boolean;
  readonly controller: ViewerTransformHandleController<TState>;
  readonly keyboardTarget: EventTarget;
  readonly target: EventTarget;

  connect(): () => void;
  disconnect(): void;
  dispose(): void;
  getState(): ViewerTransformHandleCommandKeyboardBindingState;
  getShortcutMap(): Record<string, ViewerTransformHandleCommandOptions>;
  handleKeyDown(event: KeyboardEvent): unknown | null;
  setShortcuts(
    shortcuts?: Record<string, ViewerTransformHandleCommandKeyboardShortcut>,
    options?: { emit?: boolean }
  ): ViewerTransformHandleCommandKeyboardBindingState;
}

export declare class ViewerTransformHandleController<TState = unknown> extends EventTarget {
  constructor(
    editor: ViewerEditorController<TState>,
    interaction: ViewerInteractionController,
    options?: ViewerTransformHandleControllerOptions
  );

  readonly binding: ViewerTransformGestureInputBinding<TState> | null;
  readonly editor: ViewerEditorController<TState>;
  readonly interaction: ViewerInteractionController;

  bindInput(
    target: EventTarget,
    options?: ViewerTransformHandleControllerInputOptions<TState>
  ): ViewerTransformGestureInputBinding<TState>;
  canRunFocusedHandleCommand(
    commands: Pick<ViewerTransformHandleCommandController, 'canRun'>,
    options?: ViewerTransformHandleCommandOptions
  ): boolean;
  createController(
    handleOrId: ViewerTransformGestureHandleInput,
    options?: ViewerTransformGestureControllerOptions
  ): ViewerTransformDragInputController<TState>;
  createFocusedHandleCommand(options?: ViewerTransformHandleCommandOptions): ViewerTransformHandleCommand | null;
  dispose(): void;
  focusAdjacentHandle(offset?: number, options?: ViewerTransformHandleFocusAdjacentOptions): ViewerTransformHandleModel;
  getFocusedHandle(): ViewerTransformGestureHandle | null;
  getHandle(id: string): ViewerTransformGestureHandle | null;
  getHandles(): ViewerTransformGestureHandle[];
  getCommandModel(
    commands: ViewerTransformHandleCommandStateController,
    options?: ViewerTransformHandleCommandOptions
  ): ViewerTransformHandleCommandModel;
  getModel(): ViewerTransformHandleModel;
  hitTest(pointer: PointerLike, options?: ViewerTransformHandleControllerHitTestOptions): ViewerTransformHandleScreenHit | null;
  project(options?: ViewerTransformHandleControllerProjectOptions): ViewerTransformHandleProjectionModel;
  runFocusedHandleCommand(
    commands: Pick<ViewerTransformHandleCommandController, 'run'>,
    options?: ViewerTransformHandleCommandOptions
  ): unknown | null;
  setHandleDisabled(handleId: string, disabled?: boolean, reason?: string | null): ViewerTransformHandleModel;
  setHandlesDisabled(updates: ViewerTransformHandleDisabledUpdates): ViewerTransformHandleModel;
  setFocusedHandleId(handleId?: string | null): ViewerTransformHandleModel;
  setHoveredHandleId(handleId?: string | null): ViewerTransformHandleModel;
  setHandles(handles: ViewerTransformHandleListInput): ViewerTransformHandleModel;
  updateHoveredHandleFromPointer(
    pointer: PointerLike,
    options?: ViewerTransformHandleControllerHitTestOptions
  ): ViewerTransformHandleScreenHit | null;
}

export declare function createViewerTransformDragController<TState = unknown>(
  editor: ViewerEditorController<TState>,
  interaction: ViewerInteractionController,
  options?: ViewerTransformDragControllerOptions
): ViewerTransformDragController<TState>;

export declare function createViewerTransformScaleDragController<TState = unknown>(
  editor: ViewerEditorController<TState>,
  interaction: ViewerInteractionController,
  options?: ViewerTransformScaleDragControllerOptions
): ViewerTransformScaleDragController<TState>;

export declare function createViewerTransformRotateDragController<TState = unknown>(
  editor: ViewerEditorController<TState>,
  interaction: ViewerInteractionController,
  options?: ViewerTransformRotateDragControllerOptions
): ViewerTransformRotateDragController<TState>;

export declare function createViewerTransformGestureController<TState = unknown>(
  editor: ViewerEditorController<TState>,
  interaction: ViewerInteractionController,
  handle: string | ViewerTransformGestureHandle,
  options?: ViewerTransformGestureControllerOptions
): ViewerTransformDragInputController<TState>;

export declare function createViewerTransformHandleCommand(
  handle: string | ViewerTransformGestureHandle,
  options?: ViewerTransformHandleCommandOptions
): ViewerTransformHandleCommand;

export declare function createViewerTransformHandleCommandModel(
  source: ViewerTransformHandleCommandModelSource | null | undefined,
  commands: ViewerTransformHandleCommandStateController,
  options?: ViewerTransformHandleCommandOptions
): ViewerTransformHandleCommandModel;

export declare function createViewerTransformDragInputBinding<TState = unknown>(
  transformDrag: ViewerTransformDragInputController<TState>,
  options?: ViewerTransformDragInputOptions<TState>
): ViewerTransformDragInputBinding<TState>;

export declare function createViewerTransformGestureInputBinding<TState = unknown>(
  editor: ViewerEditorController<TState>,
  interaction: ViewerInteractionController,
  options?: ViewerTransformGestureInputOptions<TState>
): ViewerTransformGestureInputBinding<TState>;

export declare function createViewerTransformHandleCommandKeyboardBinding<TState = unknown>(
  controller: ViewerTransformHandleController<TState>,
  commands: ViewerTransformHandleCommandController,
  options?: ViewerTransformHandleCommandKeyboardBindingOptions
): ViewerTransformHandleCommandKeyboardBinding<TState>;

export declare function createViewerTransformHandleKeyboardBinding<TState = unknown>(
  controller: ViewerTransformHandleController<TState>,
  options?: ViewerTransformHandleKeyboardBindingOptions
): ViewerTransformHandleKeyboardBinding<TState>;

export declare function createViewerTransformHandleController<TState = unknown>(
  editor: ViewerEditorController<TState>,
  interaction: ViewerInteractionController,
  options?: ViewerTransformHandleControllerOptions
): ViewerTransformHandleController<TState>;

export declare function createViewerTransformHandleModel(
  options?: ViewerTransformHandleModelOptions
): ViewerTransformHandleModel;

export declare function createViewerTransformHandleProjectionModel(
  interaction: ViewerInteractionController,
  options?: ViewerTransformHandleProjectionModelOptions
): ViewerTransformHandleProjectionModel;

export declare function findViewerTransformHandleScreenHit(
  model: ViewerTransformHandleProjectionModel,
  pointer: PointerLike,
  options?: ViewerTransformHandleScreenHitOptions
): ViewerTransformHandleScreenHit | null;

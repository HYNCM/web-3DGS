import type { SplatLoadPlan } from './assets.js';
import type { CameraStateLike } from './camera-paths.js';
import type { ViewerPreset } from './presets.js';
import type { ViewerSessionController, ViewerSessionExport, ViewerSessionSnapshot } from './session.js';
import type { ViewerStateHistorySnapshot } from './state-history.js';
import type { ViewerToolState } from './tools.js';

export type ViewerCommandRunOptions = Record<string, unknown>;

export type ViewerCommandContext<TState = unknown> = ViewerSessionController<TState>;

export type ViewerCommandInput<TState = unknown> = {
  disabledReason?: string | null | ((session: ViewerCommandContext<TState>, options?: ViewerCommandRunOptions) => string | null);
  enabled?: boolean | ((session: ViewerCommandContext<TState>, options?: ViewerCommandRunOptions) => boolean);
  group?: string;
  id: string;
  label?: string;
  order?: number;
  run: (
    session: ViewerCommandContext<TState>,
    options?: ViewerCommandRunOptions,
    controller?: ViewerCommandController<TState>
  ) => unknown;
  shortcut?: string | false | null;
  visible?: boolean | ((session: ViewerCommandContext<TState>, options?: ViewerCommandRunOptions) => boolean);
};

export type ViewerCommandModel = {
  disabled: boolean;
  disabledReason: string | null;
  enabled: boolean;
  group: string;
  id: string;
  label: string;
  order: number;
  shortcut: string | null;
  visible: boolean;
};

export type ViewerCommandState = {
  commands: ViewerCommandModel[];
  length: number;
};

export type ViewerCommandControllerOptions<TState = unknown> = {
  commands?: ViewerCommandInput<TState>[];
};

export type ViewerCommandInputBindingOptions = {
  ignoreEditableTargets?: boolean;
  keyboardTarget: EventTarget;
  preventDefault?: boolean;
  shortcuts?: Record<string, ViewerCommandShortcutBinding | false | null | undefined>;
  stopPropagation?: boolean;
};

export type ViewerCommandShortcutBinding =
  | string
  | {
      command: string;
      options?: ViewerCommandRunOptions;
    };

export type ViewerCommandResult<TState = unknown> =
  | SplatLoadPlan
  | CameraStateLike
  | ViewerPreset<TState>
  | ViewerSessionExport<TState>
  | ViewerSessionSnapshot<TState>
  | ViewerStateHistorySnapshot
  | ViewerToolState
  | unknown;

export declare const DEFAULT_VIEWER_COMMANDS: ViewerCommandInput[];

export declare class ViewerCommandController<TState = unknown> extends EventTarget {
  constructor(session: ViewerSessionController<TState>, options?: ViewerCommandControllerOptions<TState>);
  session: ViewerSessionController<TState>;
  setCommands(commands?: ViewerCommandInput<TState>[], options?: { emit?: boolean }): ViewerCommandState;
  register(command: ViewerCommandInput<TState>): ViewerCommandModel;
  unregister(id: string): boolean;
  get(id: string, options?: ViewerCommandRunOptions): ViewerCommandModel | null;
  list(options?: ViewerCommandRunOptions & { includeHidden?: boolean }): ViewerCommandModel[];
  canRun(id: string, options?: ViewerCommandRunOptions): boolean;
  run(id: string, options?: ViewerCommandRunOptions): ViewerCommandResult<TState>;
  getState(): ViewerCommandState;
  dispose(): void;
}

export declare class ViewerCommandInputBinding<TState = unknown> extends EventTarget {
  constructor(commands: ViewerCommandController<TState>, options?: ViewerCommandInputBindingOptions);
  commands: ViewerCommandController<TState>;
  connected: boolean;
  keyboardTarget: EventTarget;
  connect(): () => void;
  disconnect(): void;
  dispose(): void;
  setShortcuts(
    shortcuts?: Record<string, ViewerCommandShortcutBinding | false | null | undefined>,
    options?: { emit?: boolean }
  ): {
    connected: boolean;
    shortcuts: Record<string, string>;
  };
  getShortcutMap(): Record<string, string>;
  getState(): {
    connected: boolean;
    shortcuts: Record<string, string>;
  };
}

export declare function createViewerCommandController<TState = unknown>(
  session: ViewerSessionController<TState>,
  options?: ViewerCommandControllerOptions<TState>
): ViewerCommandController<TState>;

export declare function createViewerCommandInputBinding<TState = unknown>(
  commands: ViewerCommandController<TState>,
  options?: ViewerCommandInputBindingOptions
): ViewerCommandInputBinding<TState>;

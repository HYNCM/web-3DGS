import type { ViewerSessionController, ViewerSessionSnapshot } from './session.js';

export type ViewerSessionEventSource<TState = unknown> =
  | string
  | {
    eventTypes?: string | string[];
    getState?: (target: unknown) => unknown;
    name: string;
    target?: unknown | ((session: ViewerSessionController<TState>) => unknown);
  };

export type ViewerSessionEventHubOptions<TState = unknown> = {
  sources?: ViewerSessionEventSource<TState>[];
};

export type ViewerSessionEventDetail<TState = unknown, TSourceState = unknown> = {
  action: string;
  detail: unknown;
  snapshot: ViewerSessionSnapshot<TState> | null;
  source: string;
  state: TSourceState | null;
  type: string;
};

export type ViewerSessionEventListener<TState = unknown> = (
  detail: ViewerSessionEventDetail<TState>,
  event: Event | null
) => void;

export declare class ViewerSessionEventHub<TState = unknown> extends EventTarget {
  constructor(session: ViewerSessionController<TState>, options?: ViewerSessionEventHubOptions<TState>);
  readonly disposed: boolean;
  readonly session: ViewerSessionController<TState>;
  bindSource(name: string, target: unknown, options?: {
    eventTypes?: string | string[];
    getState?: (target: unknown) => unknown;
  }): () => void;
  getSnapshot(): ViewerSessionSnapshot<TState>;
  subscribe(listener: ViewerSessionEventListener<TState>, options?: { emitCurrent?: boolean }): () => void;
  dispose(): void;
}

export declare function createViewerSessionEventHub<TState = unknown>(
  session: ViewerSessionController<TState>,
  options?: ViewerSessionEventHubOptions<TState>
): ViewerSessionEventHub<TState>;

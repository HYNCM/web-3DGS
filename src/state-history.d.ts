export type ViewerStateHistorySnapshot = {
  canRedo: boolean;
  canUndo: boolean;
  index: number;
  length: number;
  limit: number;
};

export type ViewerLikeWithState<TState> = {
  getState(): TState;
  applyState(state: Partial<TState>, options?: { load?: boolean }): Promise<unknown>;
};

export type ViewerStateHistoryOptions<TState> = {
  limit?: number;
  stateKey?: (state: TState) => string;
};

export declare class ViewerStateHistory<TState = unknown> extends EventTarget {
  constructor(options?: ViewerStateHistoryOptions<TState>);
  capture(state: TState): TState;
  captureFrom(viewer: Pick<ViewerLikeWithState<TState>, 'getState'>): TState;
  applyCurrent(viewer: Pick<ViewerLikeWithState<TState>, 'applyState'>, options?: { load?: boolean }): Promise<unknown>;
  undo(viewer: Pick<ViewerLikeWithState<TState>, 'applyState'>, options?: { load?: boolean }): Promise<unknown>;
  redo(viewer: Pick<ViewerLikeWithState<TState>, 'applyState'>, options?: { load?: boolean }): Promise<unknown>;
  clear(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  getEntry(index: number): TState | null;
  getUndoState(): TState | null;
  getRedoState(): TState | null;
  getCurrent(): TState | null;
  getState(): ViewerStateHistorySnapshot;
}

export declare function createViewerStateHistory<TState = unknown>(
  options?: ViewerStateHistoryOptions<TState>
): ViewerStateHistory<TState>;

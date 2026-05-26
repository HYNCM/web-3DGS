export type ViewerPresetSource = {
  displayName?: string;
  kind?: string;
  name?: string;
  url?: string;
};

export type ViewerPreset<TState = unknown> = {
  createdAt: string;
  id: string;
  name: string;
  state: TState;
  updatedAt: string;
};

export type ViewerPresetSummary = {
  createdAt: string;
  id: string;
  name: string;
  source: ViewerPresetSource | null;
  updatedAt: string;
};

export type ViewerPresetStoreSnapshot = {
  length: number;
  presets: ViewerPresetSummary[];
};

export type ViewerPresetExport<TState = unknown> = {
  presets: ViewerPreset<TState>[];
  version: number;
};

export type ViewerPresetInput<TState = unknown> = {
  createdAt?: string;
  id?: string;
  name?: string;
  state: TState;
  updatedAt?: string;
};

export type ViewerLikeWithPresetState<TState = unknown> = {
  getState(): TState;
  applyState(state: Partial<TState>, options?: { load?: boolean }): Promise<unknown>;
};

export declare class ViewerPresetStore<TState = unknown> extends EventTarget {
  constructor(options?: { presets?: ViewerPresetInput<TState>[] });
  saveFrom(viewer: Pick<ViewerLikeWithPresetState<TState>, 'getState'>, options?: { id?: string; name?: string }): ViewerPreset<TState>;
  set(preset: ViewerPresetInput<TState>, options?: { emit?: boolean; fallbackId?: string }): ViewerPreset<TState>;
  delete(id: string): boolean;
  clear(): void;
  has(id: string): boolean;
  get(id: string): ViewerPreset<TState> | null;
  list(): ViewerPresetSummary[];
  getState(): ViewerPresetStoreSnapshot;
  export(): ViewerPresetExport<TState>;
  import(data: ViewerPresetExport<TState> | ViewerPresetInput<TState>[], options?: { replace?: boolean }): ViewerPresetStoreSnapshot;
  applyTo(
    viewer: ViewerLikeWithPresetState<TState>,
    id: string,
    options?: { load?: boolean }
  ): Promise<unknown>;
}

export declare function createViewerPresetStore<TState = unknown>(
  options?: { presets?: ViewerPresetInput<TState>[] }
): ViewerPresetStore<TState>;

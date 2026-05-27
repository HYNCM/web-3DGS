export type ViewerSyncMode = 'camera' | 'state';
export type ViewerSyncDirection = 'one-way' | 'two-way';

export type ViewerSyncCameraLike = {
  getCamera(): Record<string, unknown>;
  setCamera(camera: Record<string, unknown>): unknown;
};

export type ViewerSyncStateLike<TState = unknown> = {
  applyState(state: Partial<TState>, options?: unknown): Promise<unknown> | unknown;
  getState(): TState;
};

export type ViewerSyncViewer<TState = unknown> = ViewerSyncCameraLike | ViewerSyncStateLike<TState>;

export type ViewerSyncEndpointInput<TState = unknown> =
  | ViewerSyncViewer<TState>
  | {
      eventTarget?: EventTarget;
      id?: string;
      role?: string;
      viewer: ViewerSyncViewer<TState>;
    };

export type ViewerSyncEndpoint<TState = unknown> = {
  eventTarget?: EventTarget;
  id: string;
  role: string;
  viewer: ViewerSyncViewer<TState>;
};

export type ViewerSyncControllerOptions<TState = unknown> = {
  applyOptions?: unknown;
  direction?: ViewerSyncDirection;
  enabled?: boolean;
  eventTypes?: string | string[];
  mode?: ViewerSyncMode;
  primaryId?: string | null;
  viewers?: ViewerSyncEndpointInput<TState>[];
};

export type ViewerSyncState = {
  direction: ViewerSyncDirection;
  enabled: boolean;
  eventTypes: string[];
  length: number;
  mode: ViewerSyncMode;
  primaryId: string | null;
  syncing: boolean;
  viewers: Array<{
    id: string;
    primary: boolean;
    role: string;
  }>;
};

export type ViewerSyncResult = {
  id: string;
  result: unknown;
};

export declare class ViewerViewSyncController<TState = unknown> extends EventTarget {
  constructor(options?: ViewerSyncControllerOptions<TState>);
  applyOptions: unknown;
  direction: ViewerSyncDirection;
  enabled: boolean;
  eventTypes: string[];
  mode: ViewerSyncMode;
  primaryId: string | null;
  syncing: boolean;
  viewers: ViewerSyncEndpoint<TState>[];
  setViewers(viewers?: ViewerSyncEndpointInput<TState>[], options?: { emit?: boolean }): ViewerSyncState;
  addViewer(viewer: ViewerSyncEndpointInput<TState>, options?: { emit?: boolean }): ViewerSyncEndpoint<TState>;
  removeViewer(id: string): boolean;
  setEnabled(enabled?: boolean): ViewerSyncState;
  setPrimary(id: string | null): ViewerSyncState;
  bind(): void;
  bindEndpoint(endpoint: ViewerSyncEndpoint<TState>): () => void;
  unbind(): void;
  isPrimary(id: string): boolean;
  getEndpoint(id: string): ViewerSyncEndpoint<TState> | null;
  syncFrom(id?: string | null, options?: { applyOptions?: unknown }): ViewerSyncResult[];
  syncPrimary(options?: { applyOptions?: unknown }): ViewerSyncResult[];
  dispose(): void;
  getState(): ViewerSyncState;
}

export declare function createViewerViewSyncController<TState = unknown>(
  options?: ViewerSyncControllerOptions<TState>
): ViewerViewSyncController<TState>;

export type ViewerLoadPhase = 'idle' | 'loading' | 'ready' | 'loaded' | 'error' | (string & {});

export type ViewerLoadProgress = {
  label: string;
  loaded: number | null;
  percent: number | null;
  total: number | null;
};

export type ViewerLoadSource = {
  displayName: string;
  kind: string | null;
  name: string;
  shareable: boolean;
  url: string | null;
};

export type ViewerLoadError = {
  message: string;
  name: string;
};

export type ViewerLoadState<TMetrics = unknown> = {
  error: ViewerLoadError | null;
  message: string;
  metrics: TMetrics | null;
  phase: ViewerLoadPhase;
  progress: ViewerLoadProgress | null;
  source: ViewerLoadSource | null;
  updatedAt: string;
};

export type ViewerLoadStateControllerOptions<TMetrics = unknown> = {
  bind?: boolean;
  initialState?: Partial<ViewerLoadState<TMetrics>>;
};

export type ViewerLoadStateChange<TMetrics = unknown> = {
  action: string;
  state: ViewerLoadState<TMetrics>;
};

export type ViewerLoadStateListener<TMetrics = unknown> = (
  detail: ViewerLoadStateChange<TMetrics>,
  event: Event | null
) => void;

export type ViewerLoadEventTarget = EventTarget & {
  currentSource?: unknown;
  getMetrics?: () => unknown;
  getState?: () => { source?: unknown } | unknown;
};

export declare function createViewerLoadProgress(options?: {
  loaded?: number | null;
  percent?: number | null;
  total?: number | null;
}): ViewerLoadProgress;

export declare class ViewerLoadStateController<TMetrics = unknown> extends EventTarget {
  constructor(target?: ViewerLoadEventTarget | null, options?: ViewerLoadStateControllerOptions<TMetrics>);
  readonly disposed: boolean;
  readonly target: ViewerLoadEventTarget | null;
  bind(target: ViewerLoadEventTarget): () => void;
  getState(): ViewerLoadState<TMetrics>;
  subscribe(listener: ViewerLoadStateListener<TMetrics>, options?: { emitCurrent?: boolean }): () => void;
  reset(): void;
  disposeBindings(): void;
  dispose(): void;
}

export declare function createViewerLoadStateController<TMetrics = unknown>(
  target?: ViewerLoadEventTarget | null,
  options?: ViewerLoadStateControllerOptions<TMetrics>
): ViewerLoadStateController<TMetrics>;

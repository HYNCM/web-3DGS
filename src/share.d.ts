export declare const VIEWER_SHARE_PARAM = 'state';

export type ViewerShareUrlOptions = {
  param?: string;
  url?: string | URL;
};

export type ViewerShareReadOptions<TFallback = unknown> = {
  fallback?: TFallback;
  param?: string;
};

export type ViewerShareParamOptions = {
  param?: string;
};

export declare function encodeViewerShareState<TState = unknown>(value: TState): string;
export declare function decodeViewerShareState<TState = unknown>(token: string): TState;
export declare function createViewerShareUrl<TState = unknown>(
  value: TState,
  options?: ViewerShareUrlOptions
): string;
export declare function hasViewerShareState(
  source?: string | URL | URLSearchParams | { search?: string; searchParams?: URLSearchParams },
  options?: ViewerShareParamOptions
): boolean;
export declare function readViewerShareState<TState = unknown, TFallback = null>(
  source?: string | URL | URLSearchParams | { search?: string; searchParams?: URLSearchParams },
  options?: ViewerShareReadOptions<TFallback>
): TState | TFallback;
export declare function removeViewerShareState(
  source?: string | URL,
  options?: ViewerShareParamOptions
): string;

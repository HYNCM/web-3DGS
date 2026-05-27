export type StorageLike = {
  getItem?(key: string): string | null;
  removeItem?(key: string): void;
  setItem?(key: string, value: string): void;
  [key: string]: unknown;
};

export type ViewerJsonStorageOptions = {
  prefix?: string;
  storage?: StorageLike;
};

export declare function createMemoryStorage(initialEntries?: Record<string, unknown>): Required<Pick<StorageLike, 'getItem' | 'removeItem' | 'setItem'>>;

export declare class ViewerJsonStorage {
  constructor(options?: ViewerJsonStorageOptions);
  readonly prefix: string;
  readonly storage: StorageLike;
  getKey(key: string): string;
  load<TValue = unknown>(key: string, fallback?: TValue | null): TValue | null;
  save<TValue = unknown>(key: string, value: TValue): TValue;
  remove(key: string): void;
  bindStore(store: EventTarget & { export(): unknown; import(data: unknown, options?: { replace?: boolean }): unknown }, key: string): () => void;
  bindPresetStore(store: EventTarget & { export(): unknown; import(data: unknown, options?: { replace?: boolean }): unknown }, key?: string): () => void;
  bindCameraPathStore(store: EventTarget & { export(): unknown; import(data: unknown, options?: { replace?: boolean }): unknown }, key?: string): () => void;
  bindSelectionStore(store: EventTarget & { export(): unknown; import(data: unknown, options?: { replace?: boolean }): unknown }, key?: string): () => void;
  bindMeasurementStore(store: EventTarget & { export(): unknown; import(data: unknown, options?: { replace?: boolean }): unknown }, key?: string): () => void;
  bindAnnotationStore(store: EventTarget & { export(): unknown; import(data: unknown, options?: { replace?: boolean }): unknown }, key?: string): () => void;
  bindAssetCatalog(store: EventTarget & { export(): unknown; import(data: unknown, options?: { replace?: boolean }): unknown }, key?: string): () => void;
}

export declare function createViewerJsonStorage(options?: ViewerJsonStorageOptions): ViewerJsonStorage;

export type SparkLodMode = 'auto' | 'generated' | 'paged' | 'off';
export type SparkRenderMode = 'continuous' | 'on-demand';
export type SparkLodTraverseMode = 'dynamic' | 'standard';
export type SparkSourceKind = 'single' | 'paged' | 'unsupported';

export type SparkSource = {
  displayName: string;
  fileBytes?: Uint8Array;
  kind?: SparkSourceKind;
  name: string;
  shareable?: boolean;
  url?: string;
};

export type SparkViewerMetrics = {
  asset: string;
  budget: number;
  fps: number | null;
  lod: string;
  lodTraverseMode: SparkLodTraverseMode;
  renderMode: SparkRenderMode;
  renderer: string;
  splats: string;
};

export type SparkViewerStatus = {
  error?: unknown;
  message: string;
  phase: 'ready' | 'loading' | 'loaded' | 'error';
  progress?: SparkViewerProgress;
  source?: SparkSource;
};

export type SparkViewerProgress = {
  loaded: number;
  percent: number | null;
  total: number;
};

export type SparkTransform = {
  position?: [number, number, number];
  quaternion?: [number, number, number, number];
  scale?: [number, number, number];
};

export type SparkCameraState = {
  fov?: number;
  position?: [number, number, number];
  target?: [number, number, number];
};

export type SparkViewerState = {
  camera: Required<SparkCameraState>;
  options: {
    autoRotate: boolean;
    extSplats: boolean;
    lodMode: SparkLodMode;
    lodScale: number;
    lodTraverseMode: SparkLodTraverseMode;
    maxPagedSplats: number | null;
    numLodFetchers: number;
    renderMode: SparkRenderMode;
    renderScale: number;
    splatBudget: number;
  };
  renderer: 'spark';
  source: {
    displayName: string;
    kind?: SparkSourceKind;
    name: string;
    url: string;
  } | null;
  transform: Required<SparkTransform>;
  version: 1;
};

export type SparkViewerOptions = {
  autoRotate?: boolean;
  background?: number;
  camera?: SparkCameraState;
  canvas: HTMLCanvasElement;
  extSplats?: boolean;
  lodMode?: SparkLodMode;
  lodScale?: number;
  lodTraverseMode?: SparkLodTraverseMode;
  maxPagedSplats?: number | null;
  numLodFetchers?: number;
  onMetrics?: (metrics: SparkViewerMetrics) => void;
  onStatus?: (status: SparkViewerStatus) => void;
  renderMode?: SparkRenderMode;
  renderScale?: number;
  splatBudget?: number;
  splatPosition?: [number, number, number];
  splatQuaternion?: [number, number, number, number];
  splatScale?: [number, number, number];
};

export declare const SPARK_LOD_MODES: SparkLodMode[];
export declare const SPARK_RENDER_MODES: SparkRenderMode[];
export declare const SPARK_LOD_TRAVERSE_MODES: SparkLodTraverseMode[];

export declare class SparkGsplatViewer extends EventTarget {
  constructor(options: SparkViewerOptions);
  boot(): Promise<this>;
  loadUrl(url: string): Promise<unknown>;
  loadFile(file: File): Promise<unknown>;
  load(source: SparkSource): Promise<unknown>;
  reload(): Promise<unknown>;
  setOptions(options?: Partial<Omit<SparkViewerOptions, 'canvas' | 'onMetrics' | 'onStatus'>>): this;
  setTransform(transform?: SparkTransform): this;
  getTransform(): Required<SparkTransform>;
  getBounds(): { center: [number, number, number]; size: [number, number, number] } | null;
  setCamera(camera?: SparkCameraState): this;
  getCamera(): Required<SparkCameraState>;
  getState(): SparkViewerState;
  applyState(state: Partial<SparkViewerState>, options?: { load?: boolean }): Promise<unknown>;
  applyOptions(): void;
  requestRender(): void;
  resize(): void;
  clear(): void;
  dispose(): void;
  getMetrics(): SparkViewerMetrics;
}

export declare function createSparkGsplatViewer(options: SparkViewerOptions): Promise<SparkGsplatViewer>;

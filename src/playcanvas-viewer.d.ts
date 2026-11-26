export type PlayCanvasRendererMode = 'auto' | 'compute' | 'gpu' | 'cpu';
export type PlayCanvasSplatBudgetMode = 'target' | 'limit';
export type PlayCanvasSourceKind = 'single' | 'streaming' | 'local';

export type PlayCanvasSource = {
  displayName: string;
  file: {
    contents?: BodyInit;
    filename: string;
    url: string;
  };
  kind: PlayCanvasSourceKind;
  name: string;
  shareable?: boolean;
  url?: string;
};

export type PlayCanvasViewerMetrics = {
  asset: string;
  budget: number;
  chunks: string;
  device: string;
  fps: number | null;
  frameMs: number | null;
  mode: string;
  renderer: string;
  rendererMode: PlayCanvasRendererMode;
  splatBudgetMode: PlayCanvasSplatBudgetMode;
  stream: string;
  streaming: boolean;
  webgpu: string;
};

export type PlayCanvasViewerStatus = {
  error?: unknown;
  message: string;
  phase: 'ready' | 'loading' | 'loaded' | 'error';
  progress?: PlayCanvasViewerProgress;
  source?: PlayCanvasSource;
};

export type PlayCanvasViewerProgress = {
  loaded: number;
  percent: number | null;
  total: number;
};

export type PlayCanvasTransform = {
  euler?: [number, number, number];
  position?: [number, number, number];
  scale?: [number, number, number];
};

export type PlayCanvasCameraState = {
  distance?: number;
  farClip?: number;
  fov?: number;
  nearClip?: number;
  pitch?: number;
  position?: [number, number, number];
  target?: [number, number, number];
  yaw?: number;
};

export type PlayCanvasViewerState = {
  camera: Required<PlayCanvasCameraState>;
  options: {
    colorizeLod: boolean;
    highQualitySH: boolean;
    lodBaseDistance: number;
    lodMultiplier: number;
    lodRangeMax: number;
    lodRangeMin: number;
    minContribution: number;
    minPixelSize: number;
    rendererMode: PlayCanvasRendererMode;
    splatBudget: number;
    splatBudgetMode: PlayCanvasSplatBudgetMode;
  };
  renderer: 'playcanvas';
  source: {
    displayName: string;
    kind: PlayCanvasSourceKind;
    name: string;
    url: string;
  } | null;
  transform: Required<PlayCanvasTransform>;
  version: 1;
};

export type PlayCanvasViewerOptions = {
  background?: [number, number, number];
  camera?: {
    farClip?: number;
    fov?: number;
    nearClip?: number;
  };
  canvas: HTMLCanvasElement;
  colorizeLod?: boolean;
  deviceTypes?: string[];
  enableControls?: boolean;
  highQualitySH?: boolean;
  lodBaseDistance?: number;
  lodMultiplier?: number;
  lodRangeMax?: number;
  lodRangeMin?: number;
  minContribution?: number;
  minPixelSize?: number;
  onMetrics?: (metrics: PlayCanvasViewerMetrics) => void;
  onStatus?: (status: PlayCanvasViewerStatus) => void;
  orbit?: PlayCanvasCameraState;
  rendererMode?: PlayCanvasRendererMode;
  splatBudget?: number;
  splatBudgetMode?: PlayCanvasSplatBudgetMode;
  splatEuler?: [number, number, number];
  splatPosition?: [number, number, number];
  splatScale?: [number, number, number];
};

export declare const PLAYCANVAS_RENDERER_MODES: PlayCanvasRendererMode[];
export declare const PLAYCANVAS_SPLAT_BUDGET_MODES: PlayCanvasSplatBudgetMode[];

export declare class PlayCanvasGsplatViewer extends EventTarget {
  constructor(options: PlayCanvasViewerOptions);
  boot(): Promise<this>;
  loadUrl(url: string): Promise<unknown>;
  loadFile(file: File): Promise<unknown>;
  load(source: PlayCanvasSource): Promise<unknown>;
  reload(): Promise<unknown>;
  setOptions(options?: Partial<Omit<PlayCanvasViewerOptions, 'canvas' | 'onMetrics' | 'onStatus'>>): this;
  setTransform(transform?: PlayCanvasTransform): this;
  getTransform(): Required<PlayCanvasTransform>;
  getBounds(): { center: [number, number, number]; size: [number, number, number] } | null;
  setCamera(camera?: PlayCanvasCameraState): this;
  getCamera(): Required<PlayCanvasCameraState>;
  getState(): PlayCanvasViewerState;
  applyState(state: Partial<PlayCanvasViewerState>, options?: { load?: boolean }): Promise<unknown>;
  applyOptions(): void;
  resize(): void;
  clear(): void;
  dispose(): void;
  getMetrics(): PlayCanvasViewerMetrics;
}

export declare function createPlayCanvasGsplatViewer(options: PlayCanvasViewerOptions): Promise<PlayCanvasGsplatViewer>;

import type { Vector3 } from './bounds.js';

export type CameraPathEasing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';

export type CameraStateLike = {
  distance?: number;
  farClip?: number;
  fov?: number;
  nearClip?: number;
  pitch?: number;
  position?: Vector3;
  target?: Vector3;
  up?: Vector3;
  yaw?: number;
  [key: string]: unknown;
};

export type ViewerCameraPathKeyframeInput = {
  camera: CameraStateLike;
  duration?: number;
  easing?: CameraPathEasing;
  id?: string;
  name?: string;
  time?: number;
};

export type ViewerCameraPathKeyframe = {
  camera: CameraStateLike;
  easing: CameraPathEasing;
  id: string;
  name: string;
  time: number;
};

export type ViewerCameraPathInput = {
  createdAt?: string;
  id?: string;
  keyframes: ViewerCameraPathKeyframeInput[];
  loop?: boolean;
  metadata?: unknown;
  name?: string;
  updatedAt?: string;
};

export type ViewerCameraPath = {
  createdAt: string;
  id: string;
  keyframes: ViewerCameraPathKeyframe[];
  loop: boolean;
  metadata: unknown | null;
  name: string;
  totalDuration: number;
  updatedAt: string;
  version: 1;
};

export type ViewerCameraPathSummary = {
  createdAt: string;
  id: string;
  length: number;
  loop: boolean;
  metadata: unknown | null;
  name: string;
  totalDuration: number;
  updatedAt: string;
};

export type ViewerCameraPathStoreSnapshot = {
  activeId: string | null;
  length: number;
  paths: ViewerCameraPathSummary[];
};

export type ViewerCameraPathExport = {
  activeId: string | null;
  paths: ViewerCameraPath[];
  version: number;
};

export type ViewerCameraPathStoreOptions = {
  activeId?: string | null;
  defaultSegmentDuration?: number;
  paths?: ViewerCameraPathInput[];
};

export type ViewerWithCameraPathState = {
  getCamera(): CameraStateLike;
  setCamera(camera: CameraStateLike): unknown;
};

export type CameraPathSampleOptions = {
  loop?: boolean;
};

export type ViewerCameraPathPlayerOptions = {
  autoplay?: boolean;
  cancelFrame?: ((id: unknown) => void) | null;
  clock?: () => number;
  loop?: boolean;
  path?: ViewerCameraPathInput | null;
  pathId?: string | null;
  rate?: number;
  requestFrame?: ((callback: (timestamp: number) => void) => unknown) | false | null;
  store?: ViewerCameraPathStore | null;
};

export type ViewerCameraPathPlaybackOptions = {
  loop?: boolean;
  pathId?: string | null;
  rate?: number;
  startTime?: number;
  time?: number;
};

export type ViewerCameraPathPlayerState = {
  duration: number;
  hasPath: boolean;
  loop: boolean;
  pathId: string | null;
  playing: boolean;
  progress: number;
  rate: number;
  time: number;
};

export declare const WEB3DGS_CAMERA_EASINGS: CameraPathEasing[];

export declare function normalizeCameraPath(
  input: ViewerCameraPathInput,
  options?: {
    defaultSegmentDuration?: number;
    fallbackId?: string;
  }
): ViewerCameraPath;

export declare function getCameraPathDuration(path: ViewerCameraPathInput): number;

export declare function interpolateCameraState(
  fromCamera: CameraStateLike,
  toCamera: CameraStateLike,
  progress: number
): CameraStateLike;

export declare function sampleCameraPath(
  path: ViewerCameraPathInput,
  time?: number,
  options?: CameraPathSampleOptions
): CameraStateLike;

export declare class ViewerCameraPathStore extends EventTarget {
  constructor(options?: ViewerCameraPathStoreOptions);
  activeId: string | null;
  defaultSegmentDuration: number;
  saveFrom(
    viewer: Pick<ViewerWithCameraPathState, 'getCamera'>,
    options?: {
      id?: string;
      keyframeId?: string;
      keyframeName?: string;
      loop?: boolean;
      metadata?: unknown;
      name?: string;
    }
  ): ViewerCameraPath;
  appendFrom(
    viewer: Pick<ViewerWithCameraPathState, 'getCamera'>,
    id?: string | null,
    options?: {
      duration?: number;
      easing?: CameraPathEasing;
      keyframeId?: string;
      keyframeName?: string;
      time?: number;
    }
  ): ViewerCameraPath;
  set(
    path: ViewerCameraPathInput,
    options?: {
      activate?: boolean;
      emit?: boolean;
      fallbackId?: string;
    }
  ): ViewerCameraPath;
  delete(id: string): boolean;
  clear(): void;
  has(id: string): boolean;
  get(id: string): ViewerCameraPath | null;
  list(): ViewerCameraPathSummary[];
  setActive(id: string | null): ViewerCameraPath | null;
  getActive(): ViewerCameraPath | null;
  sample(id?: string | null, time?: number, options?: CameraPathSampleOptions): CameraStateLike;
  applyTo(viewer: Pick<ViewerWithCameraPathState, 'setCamera'>, id?: string | null, time?: number, options?: CameraPathSampleOptions): CameraStateLike;
  getState(): ViewerCameraPathStoreSnapshot;
  export(): ViewerCameraPathExport;
  import(data: ViewerCameraPathExport | ViewerCameraPathInput[], options?: { replace?: boolean }): ViewerCameraPathStoreSnapshot;
}

export declare class ViewerCameraPathPlayer extends EventTarget {
  constructor(viewer: Pick<ViewerWithCameraPathState, 'setCamera'>, options?: ViewerCameraPathPlayerOptions);
  loop: boolean | undefined;
  pathId: string | null;
  playing: boolean;
  rate: number;
  time: number;
  readonly store: ViewerCameraPathStore | null;
  readonly viewer: Pick<ViewerWithCameraPathState, 'setCamera'>;
  setStore(store: ViewerCameraPathStore, options?: { pathId?: string | null }): ViewerCameraPathPlayerState;
  setPath(path: ViewerCameraPathInput, options?: { pathId?: string | null }): ViewerCameraPathPlayerState;
  setPathId(pathId: string | null): ViewerCameraPathPlayerState;
  setLoop(loop?: boolean): ViewerCameraPathPlayerState;
  setRate(rate: number): ViewerCameraPathPlayerState;
  play(options?: ViewerCameraPathPlaybackOptions): ViewerCameraPathPlayerState;
  pause(): ViewerCameraPathPlayerState;
  stop(): ViewerCameraPathPlayerState;
  seek(time?: number, options?: { loop?: boolean; pathId?: string | null }): ViewerCameraPathPlayerState;
  tick(timestamp?: number): ViewerCameraPathPlayerState;
  dispose(): void;
  resolvePath(required?: boolean): ViewerCameraPath | null;
  apply(path?: ViewerCameraPathInput): CameraStateLike;
  getState(): ViewerCameraPathPlayerState;
}

export declare function createViewerCameraPathStore(options?: ViewerCameraPathStoreOptions): ViewerCameraPathStore;
export declare function createViewerCameraPathPlayer(
  viewer: Pick<ViewerWithCameraPathState, 'setCamera'>,
  options?: ViewerCameraPathPlayerOptions
): ViewerCameraPathPlayer;

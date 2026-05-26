export type Vector3 = [number, number, number];

export type BoundsInput =
  | {
      min: Vector3;
      max: Vector3;
    }
  | {
      center: Vector3;
      size: Vector3;
    };

export type Bounds = {
  center: Vector3;
  max: Vector3;
  min: Vector3;
  size: Vector3;
};

export type TransformLike = {
  position?: Vector3;
  scale?: Vector3;
};

export type FrameCameraOptions = {
  direction?: Vector3;
  fov?: number;
  maxDistance?: number;
  minDistance?: number;
  padding?: number;
};

export type FrameCameraState = {
  distance: number;
  fov: number;
  position: Vector3;
  target: Vector3;
};

export declare function normalizeVector3(value: unknown, fallback?: Vector3): Vector3;
export declare function addVector3(a: Vector3, b: Vector3): Vector3;
export declare function subtractVector3(a: Vector3, b: Vector3): Vector3;
export declare function multiplyVector3(a: Vector3, b: Vector3): Vector3;
export declare function scaleVector3(vector: Vector3, scale: number): Vector3;
export declare function getVectorLength(vector: Vector3): number;
export declare function getDistance(a: Vector3, b: Vector3): number;
export declare function getPolylineLength(points: Vector3[]): number;
export declare function normalizeBounds(bounds: BoundsInput): Bounds;
export declare function getTransformedBounds(bounds: BoundsInput, transform?: TransformLike): Bounds;
export declare function getBoundsRadius(bounds: BoundsInput): number;
export declare function getFrameCamera(bounds: BoundsInput, options?: FrameCameraOptions): FrameCameraState;

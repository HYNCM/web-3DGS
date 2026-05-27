import type { Vector3 } from './bounds.js';

export type ViewerSnapMode = 'nearest' | 'floor' | 'ceil';
export type ViewerSnapStep = number | Vector3;

export type SnapNumberOptions = {
  enabled?: boolean;
  mode?: ViewerSnapMode;
  origin?: number;
  precision?: number;
  step?: number;
};

export type SnapVector3Options = {
  enabled?: boolean;
  fallback?: Vector3;
  mode?: ViewerSnapMode;
  origin?: Vector3;
  precision?: number;
  step?: ViewerSnapStep;
};

export type SnapTransformOptions = {
  enabled?: boolean;
  mode?: ViewerSnapMode;
  origin?: Vector3;
  positionStep?: ViewerSnapStep;
  precision?: number;
  rotationStep?: ViewerSnapStep;
  scaleOrigin?: Vector3;
  scaleStep?: ViewerSnapStep;
  step?: ViewerSnapStep;
};

export type SnapCameraOptions = {
  cameraStep?: ViewerSnapStep;
  distanceStep?: number;
  enabled?: boolean;
  fovStep?: number;
  mode?: ViewerSnapMode;
  origin?: Vector3;
  precision?: number;
  targetStep?: ViewerSnapStep;
};

export type ViewerSnapControllerSettings = SnapTransformOptions & SnapCameraOptions;

export declare const VIEWER_SNAP_MODES: ViewerSnapMode[];

export declare function snapNumber(value: number, options?: SnapNumberOptions): number;
export declare function snapVector3(value: Vector3, options?: SnapVector3Options): Vector3;
export declare function snapTransform<TTransform extends Record<string, unknown>>(
  transform: TTransform,
  options?: SnapTransformOptions
): TTransform;
export declare function snapCamera<TCamera extends Record<string, unknown>>(
  camera: TCamera,
  options?: SnapCameraOptions
): TCamera;

export declare class ViewerSnapController extends EventTarget {
  constructor(settings?: ViewerSnapControllerSettings);
  setEnabled(enabled?: boolean): ViewerSnapControllerSettings;
  setSettings(settings?: ViewerSnapControllerSettings): ViewerSnapControllerSettings;
  snapNumber(value: number, options?: SnapNumberOptions): number;
  snapVector3(value: Vector3, options?: SnapVector3Options): Vector3;
  snapTransform<TTransform extends Record<string, unknown>>(
    transform: TTransform,
    options?: SnapTransformOptions
  ): TTransform;
  snapCamera<TCamera extends Record<string, unknown>>(
    camera: TCamera,
    options?: SnapCameraOptions
  ): TCamera;
  getState(): ViewerSnapControllerSettings;
}

export declare function createViewerSnapController(
  settings?: ViewerSnapControllerSettings
): ViewerSnapController;

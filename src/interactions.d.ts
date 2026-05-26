import type { Bounds, BoundsInput, Vector3 } from './bounds.js';
import type { ViewerAnnotation, ViewerAnnotationInput } from './annotations.js';
import type { ViewerMeasurement, ViewerMeasurementInput } from './measurements.js';
import type { ViewerSelection, ViewerSelectionInput } from './selections.js';

export type Vector2 = [number, number];

export type ViewportLike = {
  clientHeight?: number;
  clientWidth?: number;
  getBoundingClientRect?(): {
    height?: number;
    left?: number;
    top?: number;
    width?: number;
  };
  height?: number;
  left?: number;
  top?: number;
  width?: number;
};

export type PointerLike =
  | Vector2
  | {
      clientX?: number;
      clientY?: number;
      offsetX?: number;
      offsetY?: number;
      x?: number;
      y?: number;
    };

export type CameraLike = {
  distance?: number;
  fov?: number;
  position?: Vector3;
  target?: Vector3;
};

export type NormalizedViewport = {
  height: number;
  left: number;
  top: number;
  width: number;
};

export type PointerPosition = {
  ndc: Vector2;
  viewport: NormalizedViewport;
  x: number;
  y: number;
};

export type PointerRay = {
  direction: Vector3;
  ndc: Vector2;
  origin: Vector3;
  viewport: NormalizedViewport;
  x: number;
  y: number;
};

export type ScreenProjection = {
  depth: number;
  inViewport: boolean;
  ndc: Vector2 | null;
  visible: boolean;
  viewport: NormalizedViewport;
  x: number | null;
  y: number | null;
};

export type PlaneOptions = {
  epsilon?: number;
  minT?: number;
  normal?: Vector3;
  point?: Vector3;
};

export type PlaneIntersection = {
  normal: Vector3;
  point: Vector3;
  ray: {
    direction: Vector3;
    origin: Vector3;
  };
  t: number;
};

export type PointerProjectionOptions = PlaneOptions & {
  up?: Vector3;
};

export type InteractionPickOptions = {
  camera?: CameraLike;
  plane?: PlaneOptions;
  up?: Vector3;
  viewport?: ViewportLike;
};

export type InteractionProjectionOptions = {
  camera?: CameraLike;
  up?: Vector3;
  viewport?: ViewportLike;
};

export type ViewerLikeWithCamera = {
  canvas?: ViewportLike;
  getCamera(): CameraLike;
};

export type AnnotationStoreLike = EventTarget & {
  addPoint(point: Vector3, options?: Omit<ViewerAnnotationInput, 'anchor' | 'bounds' | 'measurementId' | 'point'>): ViewerAnnotation;
};

export type MeasurementStoreLike = EventTarget & {
  get?(id: string): ViewerMeasurement | null;
  measureDistance(points: Vector3[], options?: Omit<ViewerMeasurementInput, 'points' | 'type'>): ViewerMeasurement;
  measurePolyline(points: Vector3[], options?: Omit<ViewerMeasurementInput, 'points' | 'type'>): ViewerMeasurement;
};

export type SelectionStoreLike = EventTarget & {
  set(selection: ViewerSelectionInput, options?: { activate?: boolean; emit?: boolean; fallbackId?: string }): ViewerSelection;
};

export type ViewerInteractionControllerOptions = {
  annotationStore?: AnnotationStoreLike;
  measurementStore?: MeasurementStoreLike;
  plane?: PlaneOptions;
  selectionStore?: SelectionStoreLike;
  viewport?: ViewportLike;
};

export type AnnotatePointOptions = InteractionPickOptions & {
  annotation?: Omit<ViewerAnnotationInput, 'anchor' | 'bounds' | 'measurementId' | 'point'>;
};

export type MeasureDistanceOptions = InteractionPickOptions & {
  measurement?: Omit<ViewerMeasurementInput, 'points' | 'type'>;
};

export type MeasurePolylineOptions = InteractionPickOptions & {
  measurement?: Omit<ViewerMeasurementInput, 'points' | 'type'>;
};

export type SelectBoundsOptions = InteractionPickOptions & {
  padding?: Vector3;
  selection?: Omit<ViewerSelectionInput, 'bounds'>;
};

export type AnnotationProjectionOptions = InteractionProjectionOptions & {
  measurementStore?: MeasurementStoreLike;
};

export type AnnotationScreenProjection = {
  annotation: ViewerAnnotation;
  measurement: ViewerMeasurement | null;
  point: Vector3;
  screen: ScreenProjection;
};

export type MeasurementScreenProjection = {
  measurement: ViewerMeasurement;
  point: Vector3;
  screen: ScreenProjection;
};

export declare function normalizeViewport(viewport: ViewportLike): NormalizedViewport;
export declare function getPointerPosition(pointer: PointerLike, viewport: ViewportLike): PointerPosition;
export declare function getPointerRay(camera: CameraLike, pointer: PointerLike, viewport: ViewportLike, options?: { up?: Vector3 }): PointerRay;
export declare function projectWorldToScreen(camera: CameraLike, point: Vector3, viewport: ViewportLike, options?: { up?: Vector3 }): ScreenProjection;
export declare function intersectRayPlane(ray: Pick<PointerRay, 'direction' | 'origin'>, options?: PlaneOptions): PlaneIntersection | null;
export declare function projectPointerToPlane(
  camera: CameraLike,
  pointer: PointerLike,
  viewport: ViewportLike,
  planeOptions?: PointerProjectionOptions
): PlaneIntersection | null;
export declare function projectAnnotationToScreen(
  camera: CameraLike,
  annotation: ViewerAnnotation,
  viewport: ViewportLike,
  options?: AnnotationProjectionOptions
): AnnotationScreenProjection | null;
export declare function projectMeasurementToScreen(
  camera: CameraLike,
  measurement: ViewerMeasurement,
  viewport: ViewportLike,
  options?: { up?: Vector3 }
): MeasurementScreenProjection | null;

export declare class ViewerInteractionController extends EventTarget {
  constructor(viewer: ViewerLikeWithCamera, options?: ViewerInteractionControllerOptions);
  annotationStore: AnnotationStoreLike | null;
  measurementStore: MeasurementStoreLike | null;
  plane: PlaneOptions;
  selectionStore: SelectionStoreLike | null;
  viewer: ViewerLikeWithCamera;
  viewport: ViewportLike | null;
  getViewport(viewport?: ViewportLike): NormalizedViewport;
  getCamera(camera?: CameraLike): CameraLike;
  getPointerRay(pointer: PointerLike, options?: InteractionPickOptions): PointerRay;
  projectPointerToPlane(pointer: PointerLike, options?: InteractionPickOptions): PlaneIntersection | null;
  getPlanePoint(pointer: PointerLike, options?: InteractionPickOptions): Vector3;
  projectWorldToScreen(point: Vector3, options?: InteractionProjectionOptions): ScreenProjection;
  projectAnnotationToScreen(annotation: ViewerAnnotation, options?: AnnotationProjectionOptions): AnnotationScreenProjection | null;
  projectMeasurementToScreen(measurement: ViewerMeasurement, options?: InteractionProjectionOptions): MeasurementScreenProjection | null;
  annotatePoint(pointer: PointerLike, options?: AnnotatePointOptions): ViewerAnnotation;
  measureDistance(startPointer: PointerLike, endPointer: PointerLike, options?: MeasureDistanceOptions): ViewerMeasurement;
  measurePolyline(pointers: PointerLike[], options?: MeasurePolylineOptions): ViewerMeasurement;
  selectBounds(startPointer: PointerLike, endPointer: PointerLike, options?: SelectBoundsOptions): ViewerSelection;
}

export declare function createViewerInteractionController(
  viewer: ViewerLikeWithCamera,
  options?: ViewerInteractionControllerOptions
): ViewerInteractionController;

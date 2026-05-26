import type { Bounds, Vector3 } from './bounds.js';
import type { InteractionProjectionOptions, MeasurementStoreLike, ScreenProjection, ViewerInteractionController } from './interactions.js';
import type { ViewerAnnotation, ViewerAnnotationStore } from './annotations.js';
import type { ViewerMeasurement, ViewerMeasurementStore } from './measurements.js';
import type { ViewerSelection, ViewerSelectionStore } from './selections.js';

export type ViewerOverlayInclude = {
  annotations?: boolean;
  measurements?: boolean;
  selections?: boolean;
};

export type ViewerOverlayProjectorOptions = {
  annotationStore?: ViewerAnnotationStore;
  bindStores?: boolean;
  include?: ViewerOverlayInclude;
  measurementStore?: ViewerMeasurementStore;
  selectionStore?: ViewerSelectionStore;
  visibleOnly?: boolean;
};

export type ViewerOverlayProjectOptions = InteractionProjectionOptions & {
  include?: ViewerOverlayInclude;
  visibleOnly?: boolean;
};

export type ViewerOverlayCorner = {
  index: number;
  point: Vector3;
  screen: ScreenProjection;
};

export type ViewerOverlayScreenBounds = {
  height: number;
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
  width: number;
};

export type ViewerOverlayBase = {
  id: string;
  inViewport: boolean;
  key: string;
  point: Vector3;
  screen: ScreenProjection;
  type: 'annotation' | 'measurement' | 'selection';
  visible: boolean;
};

export type ViewerAnnotationOverlay = ViewerOverlayBase & {
  annotation: ViewerAnnotation;
  measurement: ViewerMeasurement | null;
  type: 'annotation';
};

export type ViewerMeasurementOverlay = ViewerOverlayBase & {
  measurement: ViewerMeasurement;
  type: 'measurement';
};

export type ViewerSelectionOverlay = ViewerOverlayBase & {
  bounds: Bounds;
  corners: ViewerOverlayCorner[];
  screenBounds: ViewerOverlayScreenBounds | null;
  selection: ViewerSelection;
  type: 'selection';
};

export type ViewerOverlayProjectorState = {
  annotations: ViewerAnnotationOverlay[];
  length: number;
  measurements: ViewerMeasurementOverlay[];
  selections: ViewerSelectionOverlay[];
};

export declare class ViewerOverlayProjector extends EventTarget {
  constructor(interaction: ViewerInteractionController, options?: ViewerOverlayProjectorOptions);
  annotationStore: ViewerAnnotationStore | null;
  include: Required<ViewerOverlayInclude>;
  interaction: ViewerInteractionController;
  measurementStore: ViewerMeasurementStore | MeasurementStoreLike | null;
  selectionStore: ViewerSelectionStore | null;
  visibleOnly: boolean;
  bindStores(): () => void;
  dispose(): void;
  setOptions(options?: { include?: ViewerOverlayInclude; visibleOnly?: boolean }): ViewerOverlayProjectorState;
  getState(options?: ViewerOverlayProjectOptions): ViewerOverlayProjectorState;
  project(options?: ViewerOverlayProjectOptions): ViewerOverlayProjectorState;
  projectAnnotations(options?: ViewerOverlayProjectOptions): ViewerAnnotationOverlay[];
  projectAnnotation(annotation: ViewerAnnotation, options?: InteractionProjectionOptions & { measurementStore?: MeasurementStoreLike }): ViewerAnnotationOverlay | null;
  projectMeasurements(options?: ViewerOverlayProjectOptions): ViewerMeasurementOverlay[];
  projectMeasurement(measurement: ViewerMeasurement, options?: InteractionProjectionOptions): ViewerMeasurementOverlay | null;
  projectSelections(options?: ViewerOverlayProjectOptions): ViewerSelectionOverlay[];
  projectSelection(selection: ViewerSelection, options?: InteractionProjectionOptions): ViewerSelectionOverlay | null;
}

export declare function createViewerOverlayProjector(
  interaction: ViewerInteractionController,
  options?: ViewerOverlayProjectorOptions
): ViewerOverlayProjector;

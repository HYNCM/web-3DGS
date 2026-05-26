import type { AnnotatePointOptions, MeasureDistanceOptions, MeasurePolylineOptions, PointerLike, SelectBoundsOptions, ViewerInteractionController } from './interactions.js';
import type { ViewerAnnotation } from './annotations.js';
import type { ViewerMeasurement } from './measurements.js';
import type { ViewerSelection } from './selections.js';

export type ViewerTool =
  | 'annotate'
  | 'inspect'
  | 'measure-distance'
  | 'measure-polyline'
  | 'select-bounds'
  | (string & {});

export type ViewerToolOptions = AnnotatePointOptions & MeasureDistanceOptions & MeasurePolylineOptions & SelectBoundsOptions;

export type ViewerToolControllerOptions = {
  activeTool?: ViewerTool;
  toolOptions?: ViewerToolOptions;
};

export type ViewerToolState = {
  activeTool: ViewerTool;
  pendingCount: number;
  pendingPointers: PointerLike[];
  toolOptions: ViewerToolOptions;
};

export type ViewerToolResult = ViewerAnnotation | ViewerMeasurement | ViewerSelection;

export declare class ViewerToolController extends EventTarget {
  constructor(interaction: ViewerInteractionController, options?: ViewerToolControllerOptions);
  activeTool: ViewerTool;
  interaction: ViewerInteractionController;
  pendingPointers: PointerLike[];
  toolOptions: ViewerToolOptions;
  setTool(tool: ViewerTool, options?: ViewerToolOptions): ViewerToolState;
  clear(): void;
  getState(): ViewerToolState;
  pointerDown(pointer: PointerLike, options?: ViewerToolOptions): ViewerToolResult | null;
  pointerUp(pointer: PointerLike, options?: ViewerToolOptions): ViewerToolResult | null;
  pointerClick(pointer: PointerLike, options?: ViewerToolOptions): ViewerToolResult | null;
  completePolyline(options?: ViewerToolOptions): ViewerMeasurement;
  cancel(): void;
}

export declare function createViewerToolController(
  interaction: ViewerInteractionController,
  options?: ViewerToolControllerOptions
): ViewerToolController;

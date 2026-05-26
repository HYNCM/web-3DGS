import type { Bounds, BoundsInput, Vector3 } from './bounds.js';

export type ViewerMeasurementType = 'bounds' | 'distance' | 'polyline';

export type ViewerMeasurement = {
  bounds?: Bounds;
  createdAt: string;
  depth?: number;
  diagonal?: number;
  height?: number;
  id: string;
  metadata: unknown | null;
  name: string;
  points?: Vector3[];
  type: ViewerMeasurementType;
  unit: string;
  updatedAt: string;
  value: number;
  width?: number;
};

export type ViewerMeasurementInput = {
  bounds?: BoundsInput;
  createdAt?: string;
  id?: string;
  metadata?: unknown;
  name?: string;
  points?: Vector3[];
  type?: ViewerMeasurementType;
  unit?: string;
  updatedAt?: string;
};

export type ViewerMeasurementStoreSnapshot = {
  length: number;
  measurements: ViewerMeasurement[];
};

export type ViewerMeasurementExport = {
  measurements: ViewerMeasurement[];
  version: number;
};

export declare class ViewerMeasurementStore extends EventTarget {
  constructor(options?: { measurements?: ViewerMeasurementInput[] });
  set(measurement: ViewerMeasurementInput, options?: { emit?: boolean; fallbackId?: string }): ViewerMeasurement;
  measureDistance(points: Vector3[], options?: Omit<ViewerMeasurementInput, 'points' | 'type'>): ViewerMeasurement;
  measurePolyline(points: Vector3[], options?: Omit<ViewerMeasurementInput, 'points' | 'type'>): ViewerMeasurement;
  measureBounds(bounds: BoundsInput, options?: Omit<ViewerMeasurementInput, 'bounds' | 'type'>): ViewerMeasurement;
  delete(id: string): boolean;
  clear(): void;
  has(id: string): boolean;
  get(id: string): ViewerMeasurement | null;
  list(): ViewerMeasurement[];
  getState(): ViewerMeasurementStoreSnapshot;
  export(): ViewerMeasurementExport;
  import(data: ViewerMeasurementExport | ViewerMeasurementInput[], options?: { replace?: boolean }): ViewerMeasurementStoreSnapshot;
}

export declare function createViewerMeasurementStore(
  options?: { measurements?: ViewerMeasurementInput[] }
): ViewerMeasurementStore;

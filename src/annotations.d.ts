import type { Bounds, BoundsInput, Vector3 } from './bounds.js';

export type ViewerAnnotationAnchor =
  | {
      point: Vector3;
      type: 'point';
    }
  | {
      bounds: Bounds;
      type: 'bounds';
    }
  | {
      measurementId: string;
      type: 'measurement';
    };

export type ViewerAnnotationAnchorInput =
  | {
      point: Vector3;
    }
  | {
      bounds: BoundsInput;
    }
  | {
      measurementId: string;
    };

export type ViewerAnnotation = {
  anchor: ViewerAnnotationAnchor;
  body: string;
  createdAt: string;
  id: string;
  metadata: unknown | null;
  status: string;
  tags: string[];
  title: string;
  updatedAt: string;
};

export type ViewerAnnotationInput = {
  anchor?: ViewerAnnotationAnchorInput;
  body?: string;
  bounds?: BoundsInput;
  createdAt?: string;
  id?: string;
  measurementId?: string;
  metadata?: unknown;
  point?: Vector3;
  status?: string;
  tags?: string[];
  title?: string;
  updatedAt?: string;
};

export type ViewerAnnotationPatch = Partial<Omit<ViewerAnnotationInput, 'id' | 'createdAt'>>;

export type ViewerAnnotationStoreSnapshot = {
  activeId: string | null;
  annotations: ViewerAnnotation[];
  length: number;
};

export type ViewerAnnotationExport = {
  activeId: string | null;
  annotations: ViewerAnnotation[];
  version: number;
};

export type ViewerAnnotationListFilter = {
  status?: string;
  tag?: string;
};

export declare class ViewerAnnotationStore extends EventTarget {
  constructor(options?: { activeId?: string | null; annotations?: ViewerAnnotationInput[] });
  activeId: string | null;
  set(annotation: ViewerAnnotationInput, options?: { activate?: boolean; emit?: boolean; fallbackId?: string }): ViewerAnnotation;
  addPoint(point: Vector3, options?: Omit<ViewerAnnotationInput, 'anchor' | 'bounds' | 'measurementId' | 'point'>): ViewerAnnotation;
  addBounds(bounds: BoundsInput, options?: Omit<ViewerAnnotationInput, 'anchor' | 'bounds' | 'measurementId' | 'point'>): ViewerAnnotation;
  addMeasurement(measurementId: string, options?: Omit<ViewerAnnotationInput, 'anchor' | 'bounds' | 'measurementId' | 'point'>): ViewerAnnotation;
  update(id: string, patch?: ViewerAnnotationPatch): ViewerAnnotation;
  setStatus(id: string, status: string): ViewerAnnotation;
  delete(id: string): boolean;
  clear(): void;
  has(id: string): boolean;
  get(id: string): ViewerAnnotation | null;
  list(filter?: ViewerAnnotationListFilter): ViewerAnnotation[];
  setActive(id: string | null): ViewerAnnotation | null;
  getActive(): ViewerAnnotation | null;
  getState(): ViewerAnnotationStoreSnapshot;
  export(): ViewerAnnotationExport;
  import(data: ViewerAnnotationExport | ViewerAnnotationInput[], options?: { replace?: boolean }): ViewerAnnotationStoreSnapshot;
}

export declare function createViewerAnnotationStore(
  options?: { activeId?: string | null; annotations?: ViewerAnnotationInput[] }
): ViewerAnnotationStore;

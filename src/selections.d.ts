import type { Bounds, BoundsInput } from './bounds.js';
import type { ViewerEditorFrameOptions } from './editor.js';

export type ViewerSelection = {
  bounds: Bounds;
  createdAt: string;
  id: string;
  metadata: unknown | null;
  name: string;
  updatedAt: string;
};

export type ViewerSelectionInput = {
  bounds: BoundsInput;
  createdAt?: string;
  id?: string;
  metadata?: unknown;
  name?: string;
  updatedAt?: string;
};

export type ViewerSelectionStoreSnapshot = {
  activeId: string | null;
  length: number;
  selections: ViewerSelection[];
};

export type ViewerSelectionExport = {
  activeId: string | null;
  selections: ViewerSelection[];
  version: number;
};

export type ViewerEditorWithSelectionFrame = {
  frameSelection(bounds: BoundsInput, options?: ViewerEditorFrameOptions): unknown;
};

export declare class ViewerSelectionStore extends EventTarget {
  constructor(options?: { activeId?: string | null; selections?: ViewerSelectionInput[] });
  activeId: string | null;
  set(selection: ViewerSelectionInput, options?: { activate?: boolean; emit?: boolean; fallbackId?: string }): ViewerSelection;
  delete(id: string): boolean;
  clear(): void;
  has(id: string): boolean;
  get(id: string): ViewerSelection | null;
  list(): ViewerSelection[];
  setActive(id: string | null): ViewerSelection | null;
  getActive(): ViewerSelection | null;
  getActiveBounds(): Bounds | null;
  getState(): ViewerSelectionStoreSnapshot;
  export(): ViewerSelectionExport;
  import(data: ViewerSelectionExport | ViewerSelectionInput[], options?: { replace?: boolean }): ViewerSelectionStoreSnapshot;
  frameActive(editor: ViewerEditorWithSelectionFrame, options?: ViewerEditorFrameOptions): unknown;
}

export declare function createViewerSelectionStore(
  options?: { activeId?: string | null; selections?: ViewerSelectionInput[] }
): ViewerSelectionStore;

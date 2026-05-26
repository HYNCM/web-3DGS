import type { SplatAssetProfile, SplatAssetProfileKind, SplatLoadPlan, SplatRenderer } from './assets.js';
import type { ViewerEditorLoadInputOptions } from './editor.js';

export type ViewerCatalogAsset = {
  createdAt: string;
  description: string;
  id: string;
  metadata: unknown | null;
  name: string;
  profile: SplatAssetProfile;
  renderer: SplatRenderer | null;
  tags: string[];
  updatedAt: string;
  url: string;
  warnings: string[];
};

export type ViewerCatalogAssetInput = {
  createdAt?: string;
  description?: string;
  id?: string;
  input?: string;
  metadata?: unknown;
  name?: string;
  profile?: SplatAssetProfile;
  renderer?: SplatRenderer | null;
  tags?: string[];
  updatedAt?: string;
  url?: string;
  warnings?: string[];
};

export type ViewerAssetCatalogFilters = {
  kind?: SplatAssetProfileKind;
  renderer?: SplatRenderer | null;
  streaming?: boolean;
  tag?: string;
};

export type ViewerAssetCatalogSnapshot = {
  activeId: string | null;
  assets: ViewerCatalogAsset[];
  length: number;
};

export type ViewerAssetCatalogExport = {
  activeId: string | null;
  assets: ViewerCatalogAsset[];
  version: number;
};

export type ViewerAssetCatalogLoadTarget = {
  load?: (input: string | File, options?: ViewerEditorLoadInputOptions) => Promise<SplatLoadPlan>;
  loadInput?: (input: string | File, options?: ViewerEditorLoadInputOptions) => Promise<SplatLoadPlan>;
};

export declare class ViewerAssetCatalog extends EventTarget {
  constructor(options?: { activeId?: string | null; assets?: ViewerCatalogAssetInput[] });
  activeId: string | null;
  set(asset: ViewerCatalogAssetInput, options?: { activate?: boolean; emit?: boolean; fallbackId?: string }): ViewerCatalogAsset;
  delete(id: string): boolean;
  clear(): void;
  has(id: string): boolean;
  get(id: string): ViewerCatalogAsset | null;
  list(filters?: ViewerAssetCatalogFilters): ViewerCatalogAsset[];
  setActive(id: string | null): ViewerCatalogAsset | null;
  getActive(): ViewerCatalogAsset | null;
  createLoadPlan(id?: string | null, options?: {
    planner?: (input: string | File, options?: { renderer?: SplatRenderer | 'auto' }) => Promise<SplatLoadPlan>;
    renderer?: SplatRenderer | 'auto';
  }): Promise<SplatLoadPlan>;
  loadActive(target: ViewerAssetCatalogLoadTarget, options?: ViewerEditorLoadInputOptions): Promise<SplatLoadPlan>;
  getState(filters?: ViewerAssetCatalogFilters): ViewerAssetCatalogSnapshot;
  export(): ViewerAssetCatalogExport;
  import(data: ViewerAssetCatalogExport | ViewerCatalogAssetInput[], options?: { replace?: boolean }): ViewerAssetCatalogSnapshot;
}

export declare function createViewerAssetCatalog(
  options?: { activeId?: string | null; assets?: ViewerCatalogAssetInput[] }
): ViewerAssetCatalog;

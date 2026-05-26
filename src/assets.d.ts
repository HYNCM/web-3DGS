export declare const PLAYCANVAS_SPLAT_EXTENSIONS: string[];
export declare const PLAYCANVAS_STREAMING_MANIFEST: 'lod-meta.json';
export declare const SPARK_SPLAT_EXTENSIONS: string[];
export declare const WEB3DGS_ASSET_PROFILES: SplatAssetProfileKind[];
export declare const WEB3DGS_RENDERERS: SplatRenderer[];

export type SplatAssetProfileKind = 'playcanvas-streaming' | 'spark-paged' | 'single-file' | 'unknown';
export type SplatAssetPlayCanvasKind = 'single' | 'streaming' | 'unsupported';
export type SplatAssetSparkKind = 'single' | 'paged' | 'unsupported';
export type SplatRenderer = 'playcanvas' | 'spark';
export type SplatLoadInputType = 'url' | 'file';

export type SplatAssetProfile = {
  extension: string;
  kind: SplatAssetProfileKind;
  name: string;
  playcanvas: {
    kind: SplatAssetPlayCanvasKind;
    supported: boolean;
  };
  spark: {
    kind: SplatAssetSparkKind;
    lodMode: 'generated' | 'paged' | 'off';
    supported: boolean;
  };
  streaming: boolean;
};

export type PlayCanvasSplatSource = {
  displayName: string;
  file: {
    contents?: Response;
    filename: string;
    url: string;
  };
  kind: 'single' | 'streaming' | 'local';
  name: string;
  shareable: boolean;
  url?: string;
};

export type SparkSplatSource = {
  displayName: string;
  fileBytes?: Uint8Array;
  kind: SplatAssetSparkKind;
  name: string;
  shareable: boolean;
  url?: string;
};

export type SplatLoadPlan = {
  inputType: SplatLoadInputType;
  profile: SplatAssetProfile;
  renderer: SplatRenderer;
  requestedRenderer: SplatRenderer | 'auto';
  shareable: boolean;
  source: PlayCanvasSplatSource | SparkSplatSource;
  streaming: boolean;
  url: string | null;
  viewerOptions: Record<string, boolean | number | string>;
  warnings: string[];
};

export declare function createPlayCanvasSourceFromFile(file: File): {
  displayName: string;
  file: {
    contents: Response;
    filename: string;
    url: string;
  };
  kind: 'local';
  name: string;
  shareable: false;
};

export declare function createPlayCanvasSourceFromUrl(url: string): {
  displayName: string;
  file: {
    filename: string;
    url: string;
  };
  kind: 'single' | 'streaming';
  name: string;
  shareable: true;
  url: string;
};

export declare function createSparkSourceFromFile(file: File): Promise<{
  displayName: string;
  fileBytes: Uint8Array;
  kind: SplatAssetSparkKind;
  name: string;
  shareable: false;
}>;

export declare function createSparkSourceFromUrl(url: string): {
  displayName: string;
  kind: SplatAssetSparkKind;
  name: string;
  shareable: true;
  url: string;
};

export declare function createSplatLoadPlan(
  input: string | File,
  options?: { renderer?: SplatRenderer | 'auto' }
): Promise<SplatLoadPlan>;

export declare function formatBytes(bytes: number): string;
export declare function formatCount(value: number): string;
export declare function formatSplatBudget(value: string | number): string;
export declare function getAssetNameFromUrl(url: string, fallback?: string): string;
export declare function getFileExtension(name: string, extensions: string[]): string;
export declare function getRecommendedRenderer(urlOrName: string): 'playcanvas' | 'spark' | null;
export declare function getSplatAssetProfile(urlOrName: string): SplatAssetProfile;
export declare function isPlayCanvasStreamingManifest(urlOrName: string): boolean;
export declare function isRadAsset(urlOrName: string): boolean;
export declare function isStreamingSplatAsset(urlOrName: string): boolean;
export declare function isSupportedSplatFile(file: File, extensions: string[]): boolean;
export declare function sanitizeAssetUrl(url: string): string;

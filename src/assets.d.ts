export declare const PLAYCANVAS_SPLAT_EXTENSIONS: string[];
export declare const SPARK_SPLAT_EXTENSIONS: string[];

export declare function createSparkSourceFromFile(file: File): Promise<{
  displayName: string;
  fileBytes: Uint8Array;
  name: string;
  shareable: false;
}>;

export declare function createSparkSourceFromUrl(url: string): {
  displayName: string;
  name: string;
  shareable: true;
  url: string;
};

export declare function formatBytes(bytes: number): string;
export declare function formatCount(value: number): string;
export declare function formatSplatBudget(value: string | number): string;
export declare function getAssetNameFromUrl(url: string, fallback?: string): string;
export declare function getFileExtension(name: string, extensions: string[]): string;
export declare function isRadAsset(urlOrName: string): boolean;
export declare function isSupportedSplatFile(file: File, extensions: string[]): boolean;
export declare function sanitizeAssetUrl(url: string): string;

import type { SplatAssetProfile, SplatLoadInputType, SplatRenderer } from './assets.js';

export type ViewerCapabilityRenderer = SplatRenderer | 'auto';

export type ViewerCanvasLimits = {
  maxHeight: number;
  maxPixels: number;
  maxWidth: number;
};

export type ViewerEnvironmentFeatures = {
  canvasLimits: ViewerCanvasLimits;
  deviceMemory: number | null;
  hardwareConcurrency: number | null;
  mobile: boolean;
  secureContext: boolean;
  userAgent: string;
  webgl2: boolean;
  webgpu: boolean;
};

export type ViewerEnvironmentInput = Partial<ViewerEnvironmentFeatures> & {
  canvasLimits?: Partial<ViewerCanvasLimits>;
  document?: unknown;
  navigator?: unknown;
};

export type ViewerRendererCapability = {
  blockers: string[];
  reasons: string[];
  renderer: SplatRenderer;
  supported: boolean;
};

export type ViewerCapabilityReport = {
  blockers: string[];
  features: ViewerEnvironmentFeatures;
  input: {
    inputType: SplatLoadInputType;
    name: string;
  };
  profile: SplatAssetProfile;
  renderer: SplatRenderer | null;
  renderers: Record<SplatRenderer, ViewerRendererCapability>;
  requestedRenderer: ViewerCapabilityRenderer;
  supported: boolean;
  warnings: string[];
};

export declare function detectViewerEnvironment(environment?: ViewerEnvironmentInput): ViewerEnvironmentFeatures;

export declare function createViewerCapabilityReport(
  input: string | File,
  options?: {
    environment?: ViewerEnvironmentInput;
    renderer?: ViewerCapabilityRenderer;
  }
): ViewerCapabilityReport;

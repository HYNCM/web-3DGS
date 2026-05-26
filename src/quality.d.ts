import type { SplatRenderer } from './assets.js';
import type { ViewerCapabilityReport, ViewerEnvironmentInput } from './capabilities.js';
import type { PlayCanvasViewerOptions } from './playcanvas-viewer.js';
import type { SparkViewerOptions } from './spark-viewer.js';

export type ViewerQualityProfileName = 'performance' | 'balanced' | 'quality';
export type ViewerQualityPreference = ViewerQualityProfileName | 'auto';

export type ViewerQualityProfile = {
  capabilities: ViewerCapabilityReport;
  playcanvas: Partial<Omit<PlayCanvasViewerOptions, 'canvas' | 'onMetrics' | 'onStatus'>>;
  quality: ViewerQualityProfileName;
  renderer: SplatRenderer | null;
  requestedQuality: ViewerQualityPreference;
  spark: Partial<Omit<SparkViewerOptions, 'canvas' | 'onMetrics' | 'onStatus'>>;
  viewerOptions: Partial<Omit<PlayCanvasViewerOptions | SparkViewerOptions, 'canvas' | 'onMetrics' | 'onStatus'>>;
  warnings: string[];
};

export declare const WEB3DGS_QUALITY_PROFILES: ViewerQualityProfileName[];

export declare function createViewerQualityProfile(
  inputOrReport: string | File | ViewerCapabilityReport,
  options?: {
    environment?: ViewerEnvironmentInput;
    preference?: ViewerQualityPreference;
    renderer?: SplatRenderer | 'auto';
  }
): ViewerQualityProfile;

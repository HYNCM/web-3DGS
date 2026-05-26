import type { SplatLoadPlan, SplatRenderer } from './assets.js';
import type { ViewerCapabilityReport, ViewerEnvironmentInput } from './capabilities.js';
import type { PlayCanvasGsplatViewer, PlayCanvasViewerOptions } from './playcanvas-viewer.js';
import type { ViewerQualityPreference, ViewerQualityProfile } from './quality.js';
import type { SparkGsplatViewer, SparkViewerOptions } from './spark-viewer.js';
import type { ViewerSessionController, ViewerSessionControllerOptions } from './session.js';

export type ViewerRuntimeRenderer = SplatRenderer | 'auto';
export type ViewerRuntimeViewer = PlayCanvasGsplatViewer | SparkGsplatViewer;

export type ViewerRuntimeOptions<TState = unknown> = {
  canvas: HTMLCanvasElement;
  input?: string | File;
  renderer?: ViewerRuntimeRenderer;
  load?: boolean;
  environment?: ViewerEnvironmentInput;
  quality?: ViewerQualityPreference | false;
  playcanvas?: Partial<Omit<PlayCanvasViewerOptions, 'canvas'>>;
  spark?: Partial<Omit<SparkViewerOptions, 'canvas'>>;
  session?: boolean;
  sessionOptions?: ViewerSessionControllerOptions<TState>;
  planner?: (input: string | File, options?: { renderer?: ViewerRuntimeRenderer }) => Promise<SplatLoadPlan>;
  createPlayCanvasViewer?: (options: PlayCanvasViewerOptions) => Promise<PlayCanvasGsplatViewer>;
  createSessionController?: (
    viewer: ViewerRuntimeViewer,
    options?: ViewerSessionControllerOptions<TState>
  ) => ViewerSessionController<TState>;
  createSparkViewer?: (options: SparkViewerOptions) => Promise<SparkGsplatViewer>;
};

export type ViewerRuntime<TState = unknown> = {
  capabilities: ViewerCapabilityReport | null;
  editor: ViewerSessionController<TState>['editor'] | null;
  plan: SplatLoadPlan | null;
  quality: ViewerQualityProfile | null;
  renderer: SplatRenderer;
  session: ViewerSessionController<TState> | null;
  viewer: ViewerRuntimeViewer;
  warnings: string[];
};

export declare function createViewerRuntime<TState = unknown>(
  options: ViewerRuntimeOptions<TState>
): Promise<ViewerRuntime<TState>>;

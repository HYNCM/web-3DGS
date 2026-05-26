import type { ViewerTool, ViewerToolController, ViewerToolOptions, ViewerToolState } from './tools.js';
import type { ViewerToolInputBinding, ViewerToolInputBindingOptions, ViewerToolShortcut } from './tool-bindings.js';

export type ViewerToolbarItemInput = {
  disabled?: boolean;
  group?: string;
  id?: string;
  label?: string;
  options?: ViewerToolOptions;
  order?: number;
  shortcut?: string | false | null;
  tool?: ViewerTool;
};

export type ViewerToolbarItem = Required<Omit<ViewerToolbarItemInput, 'options' | 'shortcut'>> & {
  options?: ViewerToolOptions;
  shortcut: string | null;
};

export type ViewerToolbarModelItem = ViewerToolbarItem & {
  active: boolean;
  ariaPressed: boolean;
  pending: boolean;
  pendingCount: number;
};

export type ViewerToolbarModel = {
  activeTool: ViewerTool;
  items: ViewerToolbarModelItem[];
  pendingCount: number;
  shortcutMap: Record<string, ViewerToolShortcut>;
  toolsState: ViewerToolState;
};

export type ViewerToolbarControllerOptions = {
  items?: ViewerToolbarItemInput[];
};

export declare const DEFAULT_VIEWER_TOOL_ITEMS: ViewerToolbarItemInput[];

export declare function createViewerToolbarModel(
  tools: ViewerToolController,
  options?: ViewerToolbarControllerOptions
): ViewerToolbarModel;

export declare class ViewerToolbarController extends EventTarget {
  constructor(tools: ViewerToolController, options?: ViewerToolbarControllerOptions);
  binding: ViewerToolInputBinding | null;
  items: ViewerToolbarItem[];
  tools: ViewerToolController;
  getModel(): ViewerToolbarModel;
  setItems(items: ViewerToolbarItemInput[]): ViewerToolbarModel;
  activate(idOrTool: string, options?: ViewerToolOptions): ViewerToolbarModel;
  bindInput(
    target: ViewerToolInputBindingOptions['target'],
    options?: Omit<ViewerToolInputBindingOptions, 'target' | 'toolShortcuts'>
  ): ViewerToolInputBinding;
  dispose(): void;
}

export declare function createViewerToolbarController(
  tools: ViewerToolController,
  options?: ViewerToolbarControllerOptions
): ViewerToolbarController;

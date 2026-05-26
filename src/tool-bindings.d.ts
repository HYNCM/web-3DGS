import type { ViewerTool, ViewerToolController, ViewerToolOptions, ViewerToolState } from './tools.js';

export type ViewerToolShortcut =
  | ViewerTool
  | {
      options?: ViewerToolOptions;
      tool: ViewerTool;
    };

export type ViewerToolInputBindingOptions = {
  cancelKey?: string | string[] | false | null;
  capturePointer?: boolean;
  completePolylineKey?: string | string[] | false | null;
  ignoreEditableTargets?: boolean;
  keyboardTarget?: EventTarget | null;
  pointerOptions?: ViewerToolOptions | ((event: MouseEvent | PointerEvent, action: string) => ViewerToolOptions | undefined);
  preventDefault?: boolean;
  primaryButtonOnly?: boolean;
  stopPropagation?: boolean;
  target: EventTarget;
  toolShortcuts?: Record<string, ViewerToolShortcut>;
};

export type ViewerToolInputBindingState = {
  cancelKeys: string[];
  completePolylineKeys: string[];
  connected: boolean;
  toolShortcuts: Record<string, ViewerTool>;
};

export declare class ViewerToolInputBinding extends EventTarget {
  constructor(tools: ViewerToolController, options: ViewerToolInputBindingOptions);
  cancelKeys: string[];
  capturePointer: boolean;
  completePolylineKeys: string[];
  connected: boolean;
  ignoreEditableTargets: boolean;
  keyboardTarget: EventTarget | null;
  pointerOptions?: ViewerToolInputBindingOptions['pointerOptions'];
  preventDefault: boolean;
  primaryButtonOnly: boolean;
  stopPropagation: boolean;
  target: EventTarget;
  tools: ViewerToolController;
  toolShortcuts: Record<string, { options?: ViewerToolOptions; tool: ViewerTool }>;
  connect(): () => void;
  disconnect(): void;
  dispose(): void;
  getState(): ViewerToolInputBindingState;
  handleClick(event: MouseEvent): unknown;
  handlePointerDown(event: PointerEvent): unknown;
  handlePointerUp(event: PointerEvent): unknown;
  handleKeyDown(event: KeyboardEvent): ViewerToolState | unknown | null;
}

export declare function createViewerToolInputBinding(
  tools: ViewerToolController,
  options: ViewerToolInputBindingOptions
): ViewerToolInputBinding;

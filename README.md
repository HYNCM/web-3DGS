# Web 3DGS Core

[![Deploy GitHub Pages](https://github.com/HYNCM/web-3DGS/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/HYNCM/web-3DGS/actions/workflows/deploy-pages.yml)

**Live site:** https://hyncm.github.io/web-3DGS/


Composable browser viewers and utilities for building fast, approachable 3D Gaussian Splatting applications. The project keeps two runtime paths available:

- PlayCanvas + SOG/SOGS for browser delivery and GSplat octree streaming.
- Spark 2.4 + Three.js for broad splat format support, generated LOD, and `.rad` paged streaming.

The repository includes runnable demos under `public/`, while reusable application code should import from the package root or focused subpath exports. Static browser pages should prefer subpaths such as `@web3dgs/core/spark` and `@web3dgs/core/assets` so their import maps only need the renderer they actually use.

The current adapter targets PlayCanvas 2.24, Three.js 0.187, and Spark 2.4. The engine survey, per-backend tuning guidance, and migration notes live in `docs/3dgs-web-2026.md`.

## Install

```bash
npm install @web3dgs/core
```

For local development in this repository:

```bash
npm install
npm start
```

The server prints the local URL, normally:

```text
http://127.0.0.1:5173
```

Open the PlayCanvas viewer at `/` and the Spark viewer at `/spark.html`.

## PlayCanvas Viewer API

```js
import { createPlayCanvasGsplatViewer } from '@web3dgs/core/playcanvas';

const viewer = await createPlayCanvasGsplatViewer({
  canvas: document.querySelector('canvas'),
  rendererMode: 'auto',
  splatBudget: 4000000,
  splatBudgetMode: 'target',
  onMetrics: (metrics) => console.table(metrics)
});

await viewer.loadUrl('/assets/sample.sog');
viewer.setTransform({
  position: [0, -0.2, 0],
  scale: [1.2, 1.2, 1.2]
});
viewer.setCamera({ distance: 4.4, target: [0, 0, 0], yaw: 0.55, pitch: -0.24 });
const state = viewer.getState();
await viewer.applyState(state);
```

PlayCanvas mode is the primary path for browser-ready `.sog` scenes and PlayCanvas GSplat octree manifests named `lod-meta.json`. It runs on PlayCanvas 2.24 and can use the WebGPU compute renderer (`rendererMode: 'compute'`), GPU-sort rasterization (`'gpu'`), CPU sorting (`'cpu'`), or the automatic platform choice (`'auto'`). `splatBudgetMode` selects whether the splat budget is a target that LOD detail fills (`'target'`, default) or an upper limit that distance-based LOD may stay below (`'limit'`); `lodRangeMin` / `lodRangeMax` clamp the streamed LOD range. Use `loadFile(file)` for local `.sog`, `.ply`, or `.compressed.ply` inspection without uploading the file.
Use `setTransform({ position, euler, scale })`, `setCamera(...)`, and `getState()/applyState(...)` for lightweight runtime editing, presets, and shareable view state. Both viewers expose `getBounds()` when the loaded resource reports an AABB; the upload page uses it to frame a scene automatically.

## Spark Viewer API

```js
import { createSparkGsplatViewer } from '@web3dgs/core/spark';

const viewer = await createSparkGsplatViewer({
  canvas: document.querySelector('canvas'),
  lodMode: 'auto',
  renderMode: 'on-demand',
  splatBudget: 2500000,
  onStatus: ({ message }) => console.log(message),
  onMetrics: (metrics) => console.table(metrics)
});

await viewer.loadUrl('/assets/model.sog');
viewer.setTransform({
  position: [0, -0.35, -1.8],
  scale: [1.1, 1.1, 1.1]
});
viewer.setCamera({ position: [0, 0.1, 4.2], target: [0, -0.15, -1.8], fov: 58 });
const state = viewer.getState();
await viewer.applyState(state);
```

Spark mode accepts `.ply`, `.compressed.ply`, `.sog`, `.splat`, `.spz` (v4), `.ksplat`, and `.rad`. Use hosted `.rad` assets with `lodMode: 'paged'` for Spark 2.4's chunked streaming path, or `lodMode: 'generated'` for on-load LOD generation from a single splat asset. The Spark adapter now exposes `renderMode: 'on-demand' | 'continuous'` (on-demand renders only when OrbitControls, LOD, or load events mark the scene dirty), `lodTraverseMode`, `numLodFetchers`, `maxPagedSplats`, and render FPS metrics.
The Spark viewer also supports `setTransform({ position, quaternion, scale })`, `setCamera({ position, target, fov })`, and serializable state snapshots for runtime model and view edits.

## Asset Profiles

```js
import {
  createSplatLoadPlan,
  getRecommendedRenderer,
  getSplatAssetProfile,
  isStreamingSplatAsset
} from '@web3dgs/core/assets';
import { createViewerEditor } from '@web3dgs/core/editor';

const editor = createViewerEditor(sparkViewer);
const plan = await editor.loadInput('/assets/city.rad', {
  renderer: 'spark'
});

console.log(plan.profile.spark.lodMode); // paged

const profile = getSplatAssetProfile('/assets/city.rad');
console.log(isStreamingSplatAsset('/assets/city.rad')); // true
console.log(getRecommendedRenderer('/assets/city.rad')); // spark
```

Asset profiles classify source URLs as PlayCanvas octree streaming (`lod-meta.json`), Spark paged streaming (`.rad`), single-file splats, or unknown inputs. `createSplatLoadPlan(...)` builds on that profile and returns the recommended renderer, source object, viewer options, streaming flag, and user-facing warnings for URL or `File` inputs. `editor.loadInput(...)` runs that plan, applies recommended viewer options, loads the source, and captures the change in history. Local file loading remains for single-file assets; Spark `.rad` and PlayCanvas `lod-meta.json` scenes should be served over HTTP so referenced chunks and range requests can resolve.

## Capability Reports

```js
import { createViewerCapabilityReport } from '@web3dgs/core/capabilities';

const report = createViewerCapabilityReport('/assets/city.rad');

if (!report.supported) {
  showUnsupportedState(report.blockers);
} else {
  console.log(report.renderer, report.warnings);
}
```

Capability reports combine asset profiles with browser features such as WebGPU, WebGL2, device memory, CPU concurrency, mobile user agents, and canvas limits. They return a renderer support matrix, chosen renderer, blockers, and warnings before a viewer is created, so host apps can route users to Spark, PlayCanvas, lower-quality presets, or clear unsupported messages without duplicating environment checks.

## Quality Profiles

```js
import { createViewerQualityProfile } from '@web3dgs/core/quality';

const quality = createViewerQualityProfile('/assets/city.rad', {
  preference: 'auto',
  renderer: 'spark'
});

const runtime = await createViewerRuntime({
  canvas,
  input: '/assets/city.rad',
  quality: 'auto',
  spark: {
    renderScale: 1
  }
});
```

Quality profiles turn capability reports into renderer options for `performance`, `balanced`, `quality`, or `auto` startup modes. Auto mode selects conservative budgets on constrained devices such as mobile, low-memory, low-core, or small-canvas environments, while still preserving the load planner's streaming defaults. `createViewerRuntime(...)` only applies these recommendations when `quality` is explicitly provided; renderer-specific options passed by the host app override the profile.

## Asset Catalog

```js
import { createViewerAssetCatalog } from '@web3dgs/core/catalog';

const assets = createViewerAssetCatalog({
  assets: [
    { id: 'sample', name: 'Sample', tags: ['demo'], url: '/assets/sample.sog' },
    { id: 'city', name: 'City RAD', tags: ['streaming'], url: '/assets/city.rad' }
  ],
  activeId: 'city'
});

console.table(assets.list({ renderer: 'spark' }));
await assets.loadActive(session);
```

`ViewerAssetCatalog` stores reusable URL-backed 3DGS assets with derived profiles, recommended renderers, tags, metadata, active selection, import/export, and storage-friendly snapshots. It can create load plans directly or load the active asset through a `ViewerSessionController` or `ViewerEditorController`, so an application can keep model libraries, recent captures, and demo scene pickers outside UI-specific code.

## Viewer State History

```js
import { createViewerStateHistory } from '@web3dgs/core/state-history';

const history = createViewerStateHistory({ limit: 80 });
history.captureFrom(viewer);

viewer.setTransform({ position: [0, 0.2, 0] });
history.captureFrom(viewer);

await history.undo(viewer);
await history.redo(viewer);
```

The history helper stores cloned viewer states and applies them through `applyState()`, so it works with both PlayCanvas and Spark viewers.

## Editor Controller

```js
import { createViewerEditor } from '@web3dgs/core/editor';

const editor = createViewerEditor(viewer, {
  historyLimit: 80,
  snapping: {
    positionStep: 0.25,
    rotationStep: 15,
    scaleStep: 0.1
  }
});

await editor.loadInput('/assets/model.sog', { renderer: 'playcanvas' });
editor.translate([0, 0.2, 0], { snap: true });
editor.rotateEuler([0, 15, 0], { snap: true });
editor.scaleBy(1.1);
editor.moveCamera([0, 0, -0.5]);
editor.frameSelection({ center: [0, 0, 0], size: [2, 2, 2] });

editor.transaction('align-and-frame', (batch) => {
  batch.translate([0.5, 0, 0]);
  batch.rotateEuler([0, 30, 0]);
  batch.frameSelection({ center: [0, 0, 0], size: [2, 2, 2] });
});

const drag = editor.beginEditSession('drag-model');
drag.preview((preview) => {
  preview.translate([0.1, 0, 0], { snap: true });
});
drag.commit();

await editor.undo();
await editor.redo();
```

The editor controller wraps a viewer plus a history stack. It provides renderer-agnostic commands for common transform, camera, option, load, and state edits, while keeping undo/redo behavior reusable for production toolbars and inspectors. `transaction(...)` and its `batch(...)` alias group multiple commands into one history entry, which is useful for inspector forms and scripted setup steps. `beginEditSession(...)` supports UI gestures such as transform gizmos and sliders: preview updates stay out of history, `commit()` captures one undo entry, and `cancel()` restores the pre-gesture viewer state. Sessions expose the active edit session state so command palettes and shortcut bindings can enable commit/cancel actions during a gesture. `loadInput(...)` accepts a URL or `File`, uses the shared load planner, applies recommended viewer options, and records the result in history. Undo/redo automatically reloads URL-backed assets when the target history state points at a different model URL.

## Edit Gestures

```js
import {
  DEFAULT_VIEWER_TRANSFORM_HANDLES,
  createViewerTransformDragController,
  createViewerTransformDragInputBinding,
  createViewerTransformGestureController,
  createViewerTransformHandleCommandKeyboardBinding,
  createViewerTransformHandleController,
  createViewerTransformHandleKeyboardBinding,
  createViewerTransformHandleProjectionModel,
  createViewerTransformRotateDragController,
  createViewerTransformScaleDragController,
  findViewerTransformHandleScreenHit
} from '@web3dgs/core/edit-gestures';

const transformDrag = createViewerTransformDragController(editor, interaction, {
  axis: 'x',
  label: 'drag-model-x',
  snap: true
});

const dragInput = createViewerTransformDragInputBinding(transformDrag, {
  target: canvas,
  pointerOptions: (_event, action) => action === 'pointer-down'
    ? { axis: 'x', label: 'drag-model-x', snap: true }
    : { axis: 'x', snap: true }
});

const scaleDrag = createViewerTransformScaleDragController(editor, interaction, {
  axis: 'uniform',
  label: 'scale-model',
  sensitivity: 0.5,
  snap: true
});

const rotateDrag = createViewerTransformRotateDragController(editor, interaction, {
  axis: 'y',
  degreesPerUnit: 45,
  label: 'rotate-model-y',
  snap: true
});

const handleIds = DEFAULT_VIEWER_TRANSFORM_HANDLES.map((handle) => handle.id);
const handleDrag = createViewerTransformGestureController(editor, interaction, 'rotate-y', {
  snap: true
});

const transformHandles = createViewerTransformHandleController(editor, interaction);
const handleModel = transformHandles.getModel();
const handleCommandModel = transformHandles.getCommandModel(session.commands, {
  direction: 1,
  snap: true
});
const projectedHandles = transformHandles.project({
  size: 1.5,
  visibleOnly: true
});
const customProjectedHandles = createViewerTransformHandleProjectionModel(interaction, {
  model: handleModel,
  transform: viewer.getTransform()
});
const nearestHandle = findViewerTransformHandleScreenHit(projectedHandles, pointerEvent, {
  radius: 16
});
const controllerHit = transformHandles.updateHoveredHandleFromPointer(pointerEvent, {
  radius: 16,
  size: 1.5
});
transformHandles.setFocusedHandleId('translate-x');
transformHandles.focusAdjacentHandle(1);
transformHandles.setFocusedHandleId('scale-x');
const focusedHandle = transformHandles.getFocusedHandle();
if (focusedHandle && transformHandles.canRunFocusedHandleCommand(session.commands, { direction: 1, snap: true })) {
  transformHandles.runFocusedHandleCommand(session.commands, { direction: 1, snap: true });
}
const handleKeys = createViewerTransformHandleKeyboardBinding(transformHandles, {
  target: gizmoLayer,
  shortcuts: {
    KeyN: 1,
    KeyP: -1
  }
});
const handleCommandKeys = createViewerTransformHandleCommandKeyboardBinding(transformHandles, session.commands, {
  target: gizmoLayer,
  shortcuts: {
    Equal: { direction: 1, snap: true },
    Minus: { direction: -1, snap: true }
  }
});
transformHandles.setHandleDisabled('rotate-y', !canRotateSelection, 'Selection cannot rotate');
transformHandles.setHandlesDisabled({
  'scale-x': {
    disabled: !canScaleX,
    disabledReason: 'Selection cannot scale on X'
  },
  'scale-y': {
    disabled: !canScaleY,
    disabledReason: 'Selection cannot scale on Y'
  }
});
const handleInput = transformHandles.bindInput(gizmoLayer, {
  pointerOptions: (_event, _action, handle) => ({
    label: `transform-${typeof handle === 'string' ? handle : handle.id}`,
    snap: true
  })
});
```

Edit gesture controllers combine interaction projection with editor edit sessions. `ViewerTransformDragController` projects pointers onto the configured plane, converts pointer deltas into model translation previews, respects optional axis constraints and snapping, then commits one undo entry or cancels back to the starting state. `ViewerTransformScaleDragController` uses the same edit-session model for uniform or axis-constrained scale handles, with configurable drag direction, sensitivity, minimum scale factor, and snapping. `ViewerTransformRotateDragController` converts projected pointer movement into absolute Euler previews for axis-constrained rotation handles, so repeated move events do not accumulate drift. `DEFAULT_VIEWER_TRANSFORM_HANDLES` and `createViewerTransformGestureController(...)` provide stable handle ids such as `translate-x`, `scale-uniform`, and `rotate-y` for apps that want a ready transform gizmo model without accepting any visual UI. `createViewerTransformHandleCommand(...)` maps those same handle descriptors to `nudge-model`, `scale-model`, or `rotate-model` command bindings for shortcut-driven edits, with axis-specific scale commands supported by the command layer. `createViewerTransformHandleModel(...)`, `createViewerTransformHandleCommandModel(...)`, `createViewerTransformHandleProjectionModel(...)`, `findViewerTransformHandleScreenHit(...)`, and `ViewerTransformHandleController` turn those descriptors into grouped, active-, focused-, hover-, disabled-, command-aware, and accessibility-aware render models, screen-projected handle anchors, hit-test helpers, focused-handle lookup, focused-handle command helpers, and custom-handle input binding helpers. Projected handles include a world `point`, normalized `axisVector`, `screen` projection, `ariaPressed` / `ariaDisabled`, and `visible` / `inViewport` flags for positioning app-owned DOM or canvas gizmos; command models add `commandId`, `commandOptions`, `commandEnabled`, and `commandDisabledReason` for menus, toolbars, shortcuts, and handle affordances. Screen hit testing and bound input skip disabled handles by default; `setFocusedHandleId(...)`, `getFocusedHandle(...)`, `createFocusedHandleCommand(...)`, `canRunFocusedHandleCommand(...)`, `runFocusedHandleCommand(...)`, `getCommandModel(...)`, `focusAdjacentHandle(...)`, `setHoveredHandleId(...)`, and `updateHoveredHandleFromPointer(...)` reflect keyboard focus and hover state back into the render model, with adjacent focus movement skipping disabled handles, wrapping by default, and clamping when `wrap: false` is passed. `ViewerTransformHandleKeyboardBinding` maps arrow keys, Tab / Shift+Tab, or custom shortcuts onto that same focus model while skipping editable targets; `ViewerTransformHandleCommandKeyboardBinding` maps app-defined shortcuts to the focused handle command through a host command controller. `setHandleDisabled(...)` and `setHandlesDisabled(...)` toggle individual or batched handle availability plus `disabledReason` for mode or selection constraints without leaking visual assumptions into the library. `ViewerTransformDragInputBinding` is the optional DOM adapter for one controller; `ViewerTransformGestureInputBinding` is the multi-handle adapter that resolves a handle from `data-transform-handle` or a custom resolver, creates the matching controller, and keeps pointer capture, Escape-to-cancel, pointer-cancel rollback, editable-target keyboard guards, and clean teardown reusable. Together they give host apps a reusable core for transform gizmos, handles, and sliders while leaving visual handles, hit targets, keyboard layout, and styling to the app.

## Snapping

```js
import { createViewerSnapController } from '@web3dgs/core/snapping';

const snapping = createViewerSnapController({
  positionStep: 0.25,
  rotationStep: 15,
  scaleStep: 0.1
});

editor.transaction('snap-transform', (batch) => {
  batch.setSnapping(snapping);
  batch.setTransform({
    euler: [3, 17, 0],
    position: [0.33, 1.12, -0.08],
    scale: [1.04, 1.04, 1.04]
  }, { snap: true });
});
```

Snapping helpers keep precision editing out of UI code. Use `snapNumber(...)`, `snapVector3(...)`, `snapTransform(...)`, and `snapCamera(...)` directly for property panels, drag previews, and keyboard nudges, or pass a snap controller/settings object into `createViewerEditor(...)` and use `{ snap: true }` on transform and camera commands. The controller emits `change` events when snap settings or enabled state change, so toolbars can toggle grid/angle snapping without coupling to a renderer.

## Camera Paths

```js
import {
  createViewerCameraPathPlayer,
  createViewerCameraPathStore
} from '@web3dgs/core/camera-paths';

const cameraPaths = createViewerCameraPathStore({ defaultSegmentDuration: 2 });

cameraPaths.saveFrom(viewer, { id: 'hero-tour', name: 'Hero tour' });
viewer.setCamera({ position: [3, 2, 4], target: [0, 0, 0], fov: 50 });
cameraPaths.appendFrom(viewer, 'hero-tour', { easing: 'easeInOut' });

const previewCamera = cameraPaths.sample('hero-tour', 1);
viewer.setCamera(previewCamera);

const player = createViewerCameraPathPlayer(viewer, {
  pathId: 'hero-tour',
  store: cameraPaths
});
player.play({ rate: 1 });
```

Camera paths store named, serializable camera keyframes for tours, review flows, before/after walkthroughs, and demo beats. They normalize camera objects, interpolate numeric fields and vectors, support `linear`, `easeIn`, `easeOut`, and `easeInOut` segment easing, and can apply sampled camera states to any viewer with `setCamera()`. The player adds renderer-agnostic `play()`, `pause()`, `stop()`, `seek()`, `tick()`, loop, and rate controls, with injectable frame scheduling for tests or custom render loops. `createViewerSession(...)` includes `session.cameraPaths` and `session.cameraPlayer`, persists paths through `ViewerJsonStorage`, exports them with the session payload, and exposes `saveCameraPath(...)`, `appendCameraPath(...)`, and `applyCameraPath(...)`.

## View Sync

```js
import { createViewerViewSyncController } from '@web3dgs/core/view-sync';

const sync = createViewerViewSyncController({
  direction: 'two-way',
  mode: 'camera',
  viewers: [
    { id: 'playcanvas', role: 'primary', viewer: playcanvasViewer },
    { id: 'spark', viewer: sparkViewer }
  ]
});

sync.syncPrimary();
```

View sync keeps multiple viewer instances aligned for renderer comparisons, before/after review, dual-view editing, and quality-profile inspection. `mode: 'camera'` copies `getCamera()` snapshots through `setCamera()`. `mode: 'state'` copies `getState()` snapshots through `applyState(...)`, including optional `applyOptions` such as `{ load: false }`. One-way mode listens only to the primary viewer; two-way mode accepts changes from any endpoint and uses an internal sync guard so viewer events do not bounce endlessly between panes. Call `dispose()` when tearing down a split view.

## Shareable State

```js
import {
  createViewerShareUrl,
  readViewerShareState,
  removeViewerShareState
} from '@web3dgs/core/share';

const shareUrl = createViewerShareUrl(session.export(), {
  url: window.location.href
});

const sharedSession = readViewerShareState(window.location.href);
if (sharedSession) {
  await session.import(sharedSession, { load: true });
}

window.history.replaceState(null, '', removeViewerShareState(window.location.href));
```

Share helpers encode viewer or session JSON into URL-safe tokens for review links, saved workspaces, and handoff flows. They preserve existing URL parameters and hashes, support custom query parameter names, and decode back to plain JSON without depending on a specific renderer.

## Interaction Controller

```js
import { createViewerInteractionController } from '@web3dgs/core/interactions';
import { createViewerAnnotationStore } from '@web3dgs/core/annotations';
import { createViewerMeasurementStore } from '@web3dgs/core/measurements';

const annotations = createViewerAnnotationStore();
const measurements = createViewerMeasurementStore();
const interaction = createViewerInteractionController(viewer, {
  annotationStore: annotations,
  measurementStore: measurements,
  plane: { normal: [0, 1, 0], point: [0, 0, 0] },
  viewport: document.querySelector('canvas')
});

canvas.addEventListener('click', (event) => {
  interaction.annotatePoint(event, {
    annotation: {
      title: 'Review note',
      tags: ['qa']
    }
  });
});

const overlay = interaction.projectAnnotationToScreen(annotations.getActive());
if (overlay?.screen.visible) {
  noteElement.style.transform = `translate(${overlay.screen.x}px, ${overlay.screen.y}px)`;
}
```

The interaction controller converts pointer positions into camera rays, projects them onto a configurable plane, and bridges those picks into annotation, measurement, and selection stores. It can also project world points, measurements, and annotations back to screen coordinates for DOM labels and review overlays. It gives toolbars a reusable starting point for review notes, ground-plane measurements, and drag-created focus regions while staying independent from PlayCanvas or Spark internals.

## Viewer Tools

```js
import { createViewerToolController } from '@web3dgs/core/tools';
import { createViewerToolInputBinding } from '@web3dgs/core/tool-bindings';

const tools = createViewerToolController(interaction, {
  activeTool: 'annotate',
  toolOptions: {
    annotation: {
      tags: ['field-review']
    }
  }
});

const binding = createViewerToolInputBinding(tools, {
  target: canvas,
  toolShortcuts: {
    a: {
      tool: 'annotate',
      options: {
        annotation: {
          title: 'Surface note'
        }
      }
    },
    m: 'measure-distance',
    p: 'measure-polyline',
    r: 'select-bounds'
  }
});

measureButton.addEventListener('click', () => {
  tools.setTool('measure-distance', {
    measurement: {
      unit: 'm'
    }
  });
});

finishPathButton.addEventListener('click', () => {
  tools.completePolyline();
});
```

The tool controller owns lightweight UI mode and pending-pointer state for common review tools: `inspect`, `annotate`, `measure-distance`, `measure-polyline`, and `select-bounds`. It delegates all picking and Store writes to `ViewerInteractionController`, so applications can connect buttons, shortcuts, and canvas gestures without duplicating measurement or annotation workflows. `createViewerToolInputBinding(...)` is the optional DOM adapter for canvas clicks, drag selection, Enter-to-finish polyline, Escape-to-cancel, keyboard shortcuts, and clean teardown through `binding.dispose()`.

## Viewer Toolbar

```js
import { createViewerToolbarController } from '@web3dgs/core/toolbar';

const toolbar = createViewerToolbarController(tools);

renderToolbar(toolbar.getModel().items);

toolbar.addEventListener('change', (event) => {
  renderToolbar(event.detail.model.items);
});

toolbar.activate('measure-distance', {
  measurement: {
    unit: 'm'
  }
});

toolbar.bindInput(canvas);
```

The toolbar controller turns tool state into a renderer-agnostic, framework-friendly model with active, disabled, pending, `ariaPressed`, shortcut, and shortcut-map fields. It can activate tools from button ids and create a `ViewerToolInputBinding` from the same item list, so button rows and keyboard shortcuts stay in sync without duplicating tool configuration.

## Viewer Commands

```js
import {
  createViewerCommandController,
  createViewerCommandInputBinding
} from '@web3dgs/core/commands';

const commands = createViewerCommandController(session);
const commandKeys = createViewerCommandInputBinding(commands, {
  keyboardTarget: window,
  shortcuts: {
    ArrowRight: {
      command: 'nudge-model',
      options: { axis: 'x', snap: true }
    },
    ArrowLeft: {
      command: 'nudge-model',
      options: { axis: 'x', direction: -1, snap: true }
    }
  }
});

renderCommandMenu(commands.list());

commands.addEventListener('change', (event) => {
  renderCommandMenu(event.detail.state.commands);
});

await commands.run('load-active-asset');
commands.run('save-preset', { id: 'hero', name: 'Hero view' });
commands.run('frame-active-selection', { capture: false });
commands.run('nudge-model', { axis: 'x', snap: true });
commands.run('rotate-model', { amount: 15, snap: true });
commandKeys.dispose();
```

The command controller turns common workspace actions into a framework-friendly command model for menus, command palettes, and shortcuts. Built-in commands cover undo, redo, save view, frame active selection, snap-aware model nudge/rotate/scale, camera nudge, active edit-session commit/cancel, load active asset, cancel pending tool gestures, and export session. Commands report enabled/disabled state from the live session and emit `before-run`, `run`, and `error` events, so host UIs can show available actions without duplicating editor, tool, and Store checks. `scale-model` accepts `axis` for axis-constrained scale shortcuts as well as scalar or vector `factor` values. `createViewerCommandInputBinding(...)` is the optional keyboard adapter for command shortcuts such as `mod+z`, `mod+s`, `f`, and `escape`, plus custom shortcut mappings with fixed command options for directional edits; it skips editable targets and refreshes as command availability changes.

## Viewer Overlays

```js
import { createViewerOverlayProjector } from '@web3dgs/core/overlays';

const overlays = createViewerOverlayProjector(interaction);

overlays.addEventListener('change', () => {
  renderLabels(overlays.project({
    visibleOnly: true
  }));
});

const state = overlays.project();
for (const note of state.annotations) {
  noteElement.style.transform = `translate(${note.screen.x}px, ${note.screen.y}px)`;
}
```

The overlay projector converts annotation, measurement, and selection stores into renderer-agnostic screen overlay data for DOM labels, side panels, and review badges. It reuses `ViewerInteractionController` projection math, can filter to visible overlays, provides selection corner and screen bounds data, and can bind to Store changes so application views refresh without duplicating Store traversal code.

## Viewer Session

```js
import { createViewerSession } from '@web3dgs/core/session';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const session = createViewerSession(viewer, {
  storage: createViewerJsonStorage({ prefix: 'my-3dgs-app:' }),
  viewport: document.querySelector('canvas')
});

const unsubscribeLoad = session.loadState.subscribe(({ state }) => {
  renderLoadStatus(state.phase, state.progress?.label, state.metrics);
}, { emitCurrent: true });

const unsubscribe = session.events.subscribe(({ source, action, snapshot }) => {
  console.log(source, action, snapshot.viewer.source?.url);
}, { emitCurrent: true });

session.interaction.annotatePoint(pointerEvent, {
  annotation: {
    title: 'QA note',
    tags: ['review']
  }
});
session.tools.setTool('measure-distance', {
  measurement: {
    unit: 'm'
  }
});
const transformHandleModel = session.transformHandles.getModel();
session.commands.run('save-preset', { id: 'hero', name: 'Hero view' });
const overlays = session.overlays.project({ visibleOnly: true });

const portableSession = session.export();
await session.import(portableSession, { load: true });
unsubscribe();
unsubscribeLoad();
```

Viewer sessions assemble the editor controller, interaction controller, load state controller, event hub, tool controller, toolbar controller, transform handle controller, command controller, overlay projector, asset catalog, preset store, selection store, annotation store, measurement store, and optional JSON storage into one application-facing object. `session.commands` exposes menu-ready workspace commands, `session.transformHandles` exposes grouped transform gizmo handle models, focus and hover state, projection, hit testing, and binding helpers, `session.getState().editSession` reports active gesture edits, `session.loadState` normalizes viewer `status/progress/metrics/load/error` into a stable loading snapshot for progress bars, stream indicators, and diagnostics, and `session.events` normalizes `change`, viewer lifecycle, load state, and child-controller events into `{ source, action, state, snapshot }` records. `session.export()` includes viewer state, shared Store collections, and editor snapping settings so portable review/editing workspaces keep their precision controls. Use the lower-level modules when you want custom wiring; use sessions when you want a ready-made editing and review workspace.

## Viewer Runtime

```js
import { createViewerRuntime } from '@web3dgs/core/runtime';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const runtime = await createViewerRuntime({
  canvas: document.querySelector('canvas'),
  input: '/assets/city.rad',
  renderer: 'auto',
  spark: {
    splatBudget: 2500000
  },
  playcanvas: {
    splatBudget: 4000000
  },
  sessionOptions: {
    storage: createViewerJsonStorage({ prefix: 'my-3dgs-app:' })
  }
});

runtime.session.tools.setTool('measure-distance');
runtime.editor.frameSelection({ center: [0, 0, 0], size: [2, 2, 2] });
console.log(runtime.renderer, runtime.plan.profile.kind);
```

`createViewerRuntime(...)` is the highest-level browser entry point. It uses the shared load planner to select PlayCanvas or Spark, merges renderer-specific options with planned streaming defaults, creates the viewer, creates a session workspace by default, and can load the input immediately. The returned object includes `capabilities`, so startup UIs can show environment warnings alongside the chosen renderer. Pass `load: false` to inspect or customize the returned `plan` before loading, or `session: false` when an application only needs the low-level viewer.

## Bounds and Framing

```js
import { getFrameCamera, getTransformedBounds } from '@web3dgs/core/bounds';

const bounds = getTransformedBounds(
  { center: [0, 0, 0], size: [2, 2, 2] },
  viewer.getTransform()
);

viewer.setCamera(getFrameCamera(bounds, { padding: 1.2 }));
```

Bounds helpers normalize min/max or center/size inputs, apply simple transform scale/translation, and derive camera states that frame a model or selection. `createViewerEditor()` exposes the same logic through `frameBounds()` and `frameSelection()`.

## Viewer Selections

```js
import { createViewerSelectionStore } from '@web3dgs/core/selections';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const selections = createViewerSelectionStore();
const storage = createViewerJsonStorage();

storage.bindSelectionStore(selections, 'my-viewer-selections');

selections.set({
  id: 'facade',
  name: 'Facade',
  bounds: { center: [0, 0, 0], size: [2, 2, 2] }
});
selections.frameActive(editor, { camera: { padding: 1.4 } });
```

Selection stores keep named, normalized bounds for focus regions, review areas, crop candidates, and annotations. They stay renderer-agnostic, can be persisted with `ViewerJsonStorage`, and can frame the active region through `createViewerEditor()`.

## Viewer Annotations

```js
import { createViewerAnnotationStore } from '@web3dgs/core/annotations';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const annotations = createViewerAnnotationStore();
const storage = createViewerJsonStorage();

storage.bindAnnotationStore(annotations, 'my-viewer-annotations');

annotations.addPoint([1, 2, 3], {
  id: 'entry-note',
  tags: ['review'],
  title: 'Entry alignment'
});
annotations.addBounds({ center: [0, 0, 0], size: [2, 2, 2] }, {
  status: 'open'
});
```

Annotation stores keep portable review notes anchored to points, bounds, or measurement ids. They provide active annotation state, status/tag filtering, import/export, and the same persistence pattern as selections and measurements.

## Viewer Measurements

```js
import { createViewerMeasurementStore } from '@web3dgs/core/measurements';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const measurements = createViewerMeasurementStore();
const storage = createViewerJsonStorage();

storage.bindMeasurementStore(measurements, 'my-viewer-measurements');

measurements.measureDistance([[0, 0, 0], [3, 4, 0]], {
  id: 'door-width',
  name: 'Door width',
  unit: 'm'
});
measurements.measureBounds({ center: [0, 0, 0], size: [2, 4, 6] });
```

Measurement stores keep distance, polyline, and bounds-dimension results as portable app data. They use the same event, import/export, and storage patterns as presets and selections.

## Viewer Presets

```js
import { createViewerPresetStore } from '@web3dgs/core/presets';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const presets = createViewerPresetStore();
const storage = createViewerJsonStorage();

storage.bindPresetStore(presets, 'my-viewer-presets');

presets.saveFrom(viewer, { id: 'hero', name: 'Hero view' });
await presets.applyTo(viewer, 'hero');
const exported = presets.export();
```

Preset stores keep named, cloned viewer states for saved camera views, demo beats, before/after edits, and shareable app sessions. Applying a preset automatically reloads URL-backed assets when the target preset points at a different model URL.
Use `createViewerJsonStorage()` with `localStorage` or a custom storage adapter to persist preset, selection, annotation, measurement, asset, camera path, and session snapping state across browser refreshes.

The viewer can also load user-selected local files without uploading them:

```js
input.addEventListener('change', async (event) => {
  await viewer.loadFile(event.target.files[0]);
});
```

Local file loading is intended for single-file assets. Chunked `.rad` scenes with external chunk filenames should be served over HTTP so Spark can request ranges and relative chunk URLs.

## Exports

```js
import {
  PlayCanvasGsplatViewer,
  SparkGsplatViewer,
  createPlayCanvasGsplatViewer,
  createSparkGsplatViewer,
  createPlayCanvasSourceFromUrl,
  createSparkSourceFromFile,
  createSparkSourceFromUrl,
  createSplatLoadPlan,
  createViewerAssetCatalog,
  createViewerViewSyncController,
  createViewerRuntime,
  getSplatAssetProfile,
  SPARK_SPLAT_EXTENSIONS,
  PLAYCANVAS_SPLAT_EXTENSIONS,
  PLAYCANVAS_SPLAT_BUDGET_MODES,
  SPARK_LOD_TRAVERSE_MODES,
  SPARK_RENDER_MODES
} from '@web3dgs/core';
```

Subpath exports are available for smaller imports:

```js
import { createPlayCanvasGsplatViewer } from '@web3dgs/core/playcanvas';
import { createSparkGsplatViewer } from '@web3dgs/core/spark';
import { createSplatLoadPlan, getSplatAssetProfile, isSupportedSplatFile } from '@web3dgs/core/assets';
import { createViewerAssetCatalog } from '@web3dgs/core/catalog';
import { createViewerCapabilityReport } from '@web3dgs/core/capabilities';
import { createViewerCameraPathStore } from '@web3dgs/core/camera-paths';
import { createViewerViewSyncController } from '@web3dgs/core/view-sync';
import { createViewerSnapController } from '@web3dgs/core/snapping';
import { createViewerStateHistory } from '@web3dgs/core/state-history';
import { createViewerEditor } from '@web3dgs/core/editor';
import { createViewerInteractionController } from '@web3dgs/core/interactions';
import { createViewerToolController } from '@web3dgs/core/tools';
import { createViewerToolInputBinding } from '@web3dgs/core/tool-bindings';
import { createViewerToolbarController } from '@web3dgs/core/toolbar';
import { createViewerOverlayProjector } from '@web3dgs/core/overlays';
import { createViewerSessionEventHub } from '@web3dgs/core/events';
import { createViewerLoadStateController } from '@web3dgs/core/load-state';
import { createViewerSession } from '@web3dgs/core/session';
import { createViewerRuntime } from '@web3dgs/core/runtime';
import { createViewerShareUrl } from '@web3dgs/core/share';
import { getFrameCamera } from '@web3dgs/core/bounds';
import { eulerDegreesToQuaternion } from '@web3dgs/core/rotation';
import { createViewerSelectionStore } from '@web3dgs/core/selections';
import { createViewerAnnotationStore } from '@web3dgs/core/annotations';
import { createViewerMeasurementStore } from '@web3dgs/core/measurements';
import { createViewerPresetStore } from '@web3dgs/core/presets';
import { createViewerJsonStorage } from '@web3dgs/core/storage';
```

The root entry point re-exports both renderer viewers. Browser import-map deployments that only need Spark or only need PlayCanvas should use subpath imports, otherwise the page must also map unrelated renderer dependencies such as `playcanvas`, `three`, and `@sparkjsdev/spark`.

## Static Website

The root page (`public/index.html`) is an upload-first viewer for visitors:

- Drag and drop a `.sog`, `.ply`, `.compressed.ply`, `.spz`, `.splat`, or `.ksplat` file and view it in the browser.
- PlayCanvas and Spark are selected automatically from the file profile.
- Local files are read in the browser only; nothing is uploaded to a server.
- Hosted models can be opened by URL, including streamed `.rad` and `lod-meta.json` scenes. Use `?asset=<encoded-url>` to link directly to one.
- `workbench.html` keeps the advanced PlayCanvas controls; `spark.html` keeps the Spark workbench.

`viewer.js` uses the shared `createViewerRuntime(...)` path, so the upload page exercises the same planner, renderer selection, quality profile, and lifecycle code that applications use. The runtime and the selected renderer engine are loaded on demand, so the landing page stays light until a model is chosen.

## GitHub Pages Hosting

The repository deploys to GitHub Pages through `.github/workflows/deploy-pages.yml`:

1. Push this repository to GitHub.
2. The workflow configures Pages with `enablement: true` and publishes `public/` on every push to `main`.
3. Open the Pages URL shown by the deployment, normally `https://<user>.github.io/web-3DGS/`.
4. To deploy manually, run the **Deploy GitHub Pages** workflow from the Actions tab.

For a local copy of the same static output, run:

```bash
npm run prepare:pages
```

Uploaded files are intentionally not persisted. If you need permanent uploads and share links, add object storage and a small upload API; the current site remains a zero-backend, privacy-preserving viewer.

## Asset Layout

Put browser-ready assets under `public/assets/`.

Recommended targets:

- Single scene: `public/assets/sample.sog`
- LOD scene: `public/assets/my-scene/lod-meta.json` plus referenced chunk files

Then open the app and load one of these URLs:

```text
assets/sample.sog
assets/my-scene/lod-meta.json
```

Remote `asset` URLs must allow browser CORS access. Local file loading avoids that requirement because the selected model stays on the visitor's machine. The upload page accepts single-file formats directly and points `.rad` / `lod-meta.json` scenes at the URL loader, because those formats need HTTP range requests and relative chunk resolution. The local development server advertises byte ranges and serves `.sog`, `.sogs`, `.ply`, `.compressed.ply`, `.rad`, `.splat`, `.spz`, `.ksplat`, JSON metadata, and WebP texture payloads.

## Design Goals

1. Keep the public API small and composable.
2. Prefer browser-ready formats over raw training outputs.
3. Support both high-performance PlayCanvas delivery and Spark/Three.js composition.
4. Make large-scene LOD and streaming first-class concepts.
5. Provide reusable editing primitives instead of trapping important behavior in demos.
6. Keep demos thin so production applications can reuse the same library layer.

See `docs/playcanvas-sog-architecture.md` for implementation notes.

## Contributing

See `CONTRIBUTING.md` for the local workflow, validation commands, and project boundaries.

## Checks

```bash
npm run verify
```

Or run each gate individually:

```bash
npm run check
npm test
npm run prepare:pages
npm run verify:pages
npm run pack:dry
```

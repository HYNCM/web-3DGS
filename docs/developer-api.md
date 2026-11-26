# Developer API

This project is intended to be a library first and a demo second. Application code should import from `@web3dgs/core` or focused subpath exports instead of copying code from `public/`. Browser import-map pages should use subpaths such as `@web3dgs/core/spark`, `@web3dgs/core/playcanvas`, and `@web3dgs/core/assets` so they do not need to map renderer dependencies they are not using.

## Runtime Layers

- `src/assets.js`: format constants, URL/file helpers, asset profiles, renderer recommendations, and small display formatters.
- `src/bounds.js`: bounds normalization, transform-aware bounds, and frame-camera helpers.
- `src/playcanvas-viewer.js`: PlayCanvas Engine GSplat viewer lifecycle.
- `src/spark-viewer.js`: Spark 2.4 + Three.js viewer lifecycle.
- `src/annotations.js`: renderer-agnostic point, bounds, and measurement annotations.
- `src/catalog.js`: URL-backed asset catalog with profiles, recommended renderers, active asset state, and load helpers.
- `src/camera-paths.js`: renderer-agnostic camera keyframe paths for tours, reviews, and demo beats.
- `src/view-sync.js`: renderer-agnostic camera or state sync across multiple viewer instances.
- `src/snapping.js`: precision snapping helpers for numeric, vector, transform, and camera edits.
- `src/commands.js`: framework-agnostic command controller for menus, command palettes, and shortcuts.
- `src/capabilities.js`: preflight environment and asset capability reports for renderer choice and unsupported states.
- `src/editor.js`: renderer-agnostic editing commands with optional history capture.
- `src/events.js`: framework-agnostic session event hub for child controllers and viewer lifecycle events.
- `src/interactions.js`: pointer-to-ray, plane projection, and Store bridge helpers for tool UIs.
- `src/edit-gestures.js`: reusable transform translation, rotation, scale drag gestures, and handle projection models layered on interaction projection and editor sessions.
- `src/load-state.js`: load, progress, metrics, and error state controller for viewer status UI.
- `src/measurements.js`: renderer-agnostic distance, polyline, and bounds measurements.
- `src/presets.js`: named viewer state presets for saved views and app sessions.
- `src/quality.js`: capability-aware PlayCanvas and Spark quality profile recommendations.
- `src/selections.js`: named bounds selections for focus regions, review areas, and annotations.
- `src/session.js`: application-facing composition layer for editor, interaction, stores, and storage.
- `src/runtime.js`: high-level runtime factory that selects a renderer, creates a viewer, and optionally creates a session and loads input.
- `src/storage.js`: JSON persistence adapters for presets, selections, and app session data.
- `src/share.js`: URL-safe state encoding helpers for viewer states and portable session payloads.
- `src/tools.js`: lightweight tool mode and pending-pointer state for annotation, measurement, and selection gestures.
- `src/tool-bindings.js`: DOM event binding adapter for canvas tool input, keyboard shortcuts, cancellation, and disposal.
- `src/overlays.js`: projection helpers that turn Store entries into screen overlay models for labels and review UI.
- `src/index.js`: stable public entry point.
- `public/viewer.js`: upload-first static viewer; uses `createViewerRuntime(...)`.
- `public/app.js` / `public/spark-app.js`: advanced demo-only UI adapters.

## PlayCanvas Viewer

Create a PlayCanvas viewer with a canvas and load a browser-ready SOG or GSplat octree manifest:

```js
import { createPlayCanvasGsplatViewer } from '@web3dgs/core/playcanvas';

const viewer = await createPlayCanvasGsplatViewer({
  canvas,
  rendererMode: 'auto',
  splatBudget: 4000000,
  splatBudgetMode: 'target'
});

await viewer.loadUrl('/assets/sample.sog');
```

Useful options:

- `rendererMode`: `auto`, `compute` (WebGPU compute), `gpu` (WebGPU raster + GPU sort), or `cpu` (WebGL2 CPU sort).
- `splatBudget`: target or limit for active splats, depending on `splatBudgetMode`.
- `splatBudgetMode`: `target` (raise LOD detail until the budget is used) or `limit` (distance-based LOD may stay below the budget).
- `minContribution` / `minPixelSize`: renderer-side contribution and screen-size culling thresholds.
- `lodBaseDistance` / `lodMultiplier`: tune octree LOD selection.
- `lodRangeMin` / `lodRangeMax`: clamp the LOD indices a streamed asset may select.
- `splatPosition` / `splatEuler` / `splatScale`: initial model transform.
- `highQualitySH`: use high-quality spherical harmonics when supported.
- `onStatus`: receive ready, load, and error status messages.
- `onMetrics`: receive device, resolved renderer mode, requested mode, budget mode, FPS/frame time, active asset, stream, and chunk status.

`loadUrl(url)` accepts single assets and `lod-meta.json` streaming manifests. `loadFile(file)` is intended for single local `.sog`, `.ply`, or `.compressed.ply` inspection.

Runtime transform edits are available without reloading the asset:

```js
viewer.setTransform({
  position: [0, -0.2, 0],
  euler: [0, 0, 180],
  scale: [1.2, 1.2, 1.2]
});

console.log(viewer.getTransform());
```

Camera edits use the same pattern. PlayCanvas accepts orbit-style state or an explicit camera position:

```js
viewer.setCamera({
  distance: 4.4,
  target: [0, 0, 0],
  yaw: 0.55,
  pitch: -0.24,
  fov: 58
});

console.log(viewer.getCamera());
```

Viewer state is serializable JSON. It captures shareable asset URL metadata, renderer options, model transform, and camera state:

```js
const state = viewer.getState();
localStorage.setItem('playcanvas-view-state', JSON.stringify(state));

await viewer.applyState(JSON.parse(localStorage.getItem('playcanvas-view-state')), {
  load: true
});
```

`applyState(..., { load: true })` reloads `state.source.url` when the state came from a shareable URL asset. Local `File` sources intentionally serialize as `source: null`.

Both viewers expose `viewer.getBounds()` when the loaded resource can report an AABB. The upload page (`public/viewer.js`) uses it with `editor.frameBounds(...)` to frame a newly loaded scene; callers can also pass the result to `frameSelection` or their own camera logic.

## Spark Viewer

Create a viewer with a canvas and then load a URL or local file:

```js
import { createSparkGsplatViewer } from '@web3dgs/core/spark';

const viewer = await createSparkGsplatViewer({
  canvas,
  lodMode: 'auto',
  renderScale: 1,
  splatBudget: 2500000
});

await viewer.loadUrl('/assets/sample.sog');
```

Useful options:

- `lodMode`: `auto`, `generated`, `paged`, or `off`.
- `renderMode`: `continuous` or `on-demand` (render only when controls, LOD, or loads mark the scene dirty).
- `splatBudget`: target Spark renderer `lodSplatCount`.
- `lodScale`: Spark renderer and mesh LOD scale.
- `renderScale`: Spark renderer `lodRenderScale`.
- `lodTraverseMode`: `dynamic` (faster traversal) or `standard`.
- `numLodFetchers`: parallel LOD chunk fetchers (1-4).
- `maxPagedSplats`: fixed virtual-splat page allocation, rounded up to a 65536 multiple.
- `extSplats`: use Spark extended splat encoding.
- `autoRotate`: rotate the loaded model in the render loop.
- `splatPosition` / `splatQuaternion` / `splatScale`: initial model transform.
- `onStatus`: receive load, ready, and error status messages.
- `onMetrics`: receive renderer, active asset, splat count, LOD status, render mode, budget, and FPS.

`loadUrl(url)` is best for hosted assets. Use it for paged `.rad` scenes so Spark can issue range requests and resolve relative chunk URLs. `loadFile(file)` reads the file into `fileBytes`, so it can be safely reloaded when LOD mode or extended splat settings change; it is intended for single-file assets.
When `lodMode` is `auto`, URL-backed `.rad` sources use Spark's paged path and other supported single-file assets use generated LOD. Local `.rad` files are rejected with an explicit error because chunked RAD scenes need URL loading for range requests and relative chunk resolution.

Spark transform edits mirror the PlayCanvas viewer shape:

```js
viewer.setTransform({
  position: [0, -0.35, -1.8],
  quaternion: [1, 0, 0, 0],
  scale: [1.1, 1.1, 1.1]
});
```

Spark camera edits map to the Three.js camera and OrbitControls target:

```js
viewer.setCamera({
  position: [0, 0.1, 4.2],
  target: [0, -0.15, -1.8],
  fov: 58
});
```

Spark exposes the same state pattern:

```js
const state = viewer.getState();
await viewer.applyState(state, { load: true });
```

## Viewer State History

Use the shared history helper when building editor controls, preset panels, or undo/redo stacks:

```js
import { createViewerStateHistory } from '@web3dgs/core/state-history';

const history = createViewerStateHistory({ limit: 80 });

history.captureFrom(viewer);
viewer.setCamera({ position: [0, 1, 4], target: [0, 0, 0] });
history.captureFrom(viewer);

await history.undo(viewer);
await history.redo(viewer);
```

`captureFrom(viewer)` calls `viewer.getState()`. `undo(viewer)` and `redo(viewer)` call `viewer.applyState(...)`, so the helper stays renderer-agnostic and can be reused across PlayCanvas and Spark hosts.

## Shareable State

Use share helpers when a host app needs URL-based handoff, saved workspace links, or review links:

```js
import {
  createViewerShareUrl,
  hasViewerShareState,
  readViewerShareState,
  removeViewerShareState
} from '@web3dgs/core/share';

const shareUrl = createViewerShareUrl(session.export(), {
  param: 'session',
  url: window.location.href
});

if (hasViewerShareState(window.location.href, { param: 'session' })) {
  const sharedSession = readViewerShareState(window.location.href, {
    param: 'session'
  });
  await session.import(sharedSession, { load: true });
}

window.history.replaceState(null, '', removeViewerShareState(window.location.href, {
  param: 'session'
}));
```

`encodeViewerShareState(...)` and `decodeViewerShareState(...)` convert any JSON-serializable viewer or session payload to and from a URL-safe token. `createViewerShareUrl(...)`, `readViewerShareState(...)`, `hasViewerShareState(...)`, and `removeViewerShareState(...)` operate on URLs or `URLSearchParams`, preserve unrelated query parameters and hashes, and accept custom parameter names. The helpers are intentionally renderer-agnostic and do not call `applyState()` or mutate browser history for the application.

## Editor Controller

Use the editor controller when an application needs command-style model and camera edits plus undo/redo in one place:

```js
import { createViewerEditor } from '@web3dgs/core/editor';

const editor = createViewerEditor(viewer, {
  historyLimit: 80,
  snapping: {
    cameraStep: 0.5,
    positionStep: 0.25,
    rotationStep: 15,
    scaleStep: 0.1
  }
});

await editor.loadInput('/assets/model.sog', {
  renderer: 'playcanvas'
});
editor.translate([0, 0.1, 0], { snap: true });
editor.rotateEuler([0, 15, 0], { snap: true });
editor.setScale([1.2, 1.2, 1.2], { snap: true });
editor.moveCamera([0, 0, -0.5], { snap: true });
editor.frameSelection({ center: [0, 0, 0], size: [2, 2, 2] });
editor.setOptions({ splatBudget: 1500000 });

await editor.transaction('place-model', async (batch) => {
  batch.translate([0.25, 0, 0]);
  batch.rotateEuler([0, 20, 0]);
  await batch.reload();
});

await editor.undo();
await editor.redo();
```

The controller expects the viewer to expose the shared editing surface: `getState()`, `applyState()`, `getTransform()`, `setTransform()`, `getCamera()`, `setCamera()`, and `setOptions()`. Both bundled viewers implement that surface, plus `load()`, `loadUrl()`, `loadFile()`, and `reload()` for load-aware commands. `loadInput(...)` accepts a URL or `File`, calls the shared load planner, applies recommended viewer options, loads the planned source, returns the plan, and captures the load in history. `setRotation()` and `rotateEuler()` accept editor-friendly Euler degrees and adapt to PlayCanvas `euler` or Spark `quaternion` transform state. Pass `{ capture: false }` to command methods for transient drags or slider previews that should not create a history entry until the interaction is committed. Pass `{ snap: true }` or snap override options to transform and camera command methods when editor-level snapping is configured. `transaction(label, action)` and `batch(label, action)` keep command events visible while deferring history capture until the outer transaction completes, producing one undo entry for multi-step edits. They group history; they do not automatically roll back viewer mutations if the action throws. Use `beginEditSession(label)` or `createEditSession(label)` for gesture-style edits that need rollback: `preview((editor) => editor.translate(delta, { snap: true }))` applies transient updates without history, `commit()` captures one undo entry, and `cancel()` applies the initial viewer state without capturing. `getEditSessionState()` and `session.getState().editSession` expose active gesture state to framework UIs. Undo/redo uses `{ load: true }` automatically when the target history state has a different URL-backed asset.

## Edit Gestures

Use edit gesture controllers when an application wants reusable transform handles without owning projection, preview, history, and snapping policy:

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
  direction: [1, 0, 0],
  label: 'scale-model',
  sensitivity: 0.5,
  snap: true
});

const rotateDrag = createViewerTransformRotateDragController(editor, interaction, {
  axis: 'y',
  degreesPerUnit: 45,
  direction: [1, 0, 0],
  label: 'rotate-model-y',
  snap: true
});

const handles = DEFAULT_VIEWER_TRANSFORM_HANDLES;
const handleDrag = createViewerTransformGestureController(editor, interaction, 'scale-uniform', {
  sensitivity: 0.5,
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
const standaloneProjection = createViewerTransformHandleProjectionModel(interaction, {
  model: handleModel,
  origin: [0, 0, 0],
  size: 1.5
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

`ViewerTransformDragController` expects a `ViewerEditorController` and `ViewerInteractionController`. `start(pointer)` projects the pointer onto the configured interaction plane, captures the current model position, and opens an editor edit session. `move(pointer)` projects the next pointer, computes a world-space delta, applies optional `axis` constraints (`x`, `y`, `z`, or a vector mask), and previews `setTransform({ position })` without history capture. `commit()` captures one undo entry; `cancel()` restores the starting viewer state. `dispose({ cancel: false })` keeps the current preview without adding history and closes the edit session. `ViewerTransformScaleDragController` follows the same lifecycle for scale handles: it derives a scale factor from pointer movement along a configurable `direction`, applies it uniformly or to selected scale axes, supports `minFactor`, and previews `setTransform({ scale })` with snapping. `ViewerTransformRotateDragController` captures the starting Euler rotation, derives an angle from projected pointer movement and `degreesPerUnit`, then previews absolute `setRotation({ euler })` updates so high-frequency move events do not compound. `DEFAULT_VIEWER_TRANSFORM_HANDLES` lists stable, UI-free handle descriptors for translate, scale, and rotate axes; `createViewerTransformGestureController(...)` turns those descriptors or ids into the matching controller, so apps can build gizmo handles without duplicating controller selection. `createViewerTransformHandleCommand(...)` maps those same handle descriptors to `nudge-model`, `scale-model`, or `rotate-model` command bindings for shortcut-driven edits, with axis-specific scale commands supported by the command layer. `createViewerTransformHandleModel(...)`, `createViewerTransformHandleCommandModel(...)`, and `ViewerTransformHandleController` provide grouped handle render models, active, focused, hovered, disabled, command-enabled, command-disabled, `ariaPressed`, and `ariaDisabled` handle state with optional disabled reasons, custom handle ids, projection via `project(...)`, screen hit testing via `hitTest(...)`, pointer-to-hover updates via `updateHoveredHandleFromPointer(...)`, focused-handle lookup, focused-handle command helpers, keyboard focus updates via `setFocusedHandleId(...)` / `focusAdjacentHandle(...)`, per-handle and batched availability via `setHandleDisabled(...)` / `setHandlesDisabled(...)`, and a `bindInput(...)` helper for hit layers. Adjacent focus movement skips disabled handles, wraps by default, and clamps at the enabled handle boundary when `wrap: false` is passed. `ViewerTransformHandleKeyboardBinding` maps arrow keys, Tab / Shift+Tab, or custom shortcuts onto that same focus model while skipping editable targets. `canRunFocusedHandleCommand(...)`, `runFocusedHandleCommand(...)`, `getCommandModel(...)`, and `ViewerTransformHandleCommandKeyboardBinding` let focused handles execute through a host command controller while the host still owns keyboard layout. `createViewerTransformHandleProjectionModel(...)` is the standalone projection helper: it maps handles from a model, transform position, or explicit origin through `interaction.projectWorldToScreen(...)` and returns world anchor points, axis vectors, screen coordinates, ARIA state, focus and hover state, and visibility flags. `findViewerTransformHandleScreenHit(...)` picks the nearest visible, enabled projected handle within a configurable screen radius, with opt-ins for disabled or off-viewport handles when an application needs custom policy. Bound handle input also treats disabled descriptors as unavailable, so disabled DOM targets do not start transform gestures. `setHoveredHandleId(...)` updates the render model and emits a `hover` change without drawing a gizmo, so app code still owns DOM, canvas, WebGL meshes, hit target size, styling, and occlusion policy. `ViewerTransformDragInputBinding` is the optional DOM layer for one controller. `ViewerTransformGestureInputBinding` sits below the handle controller for multi-handle hit layers: it resolves a handle from `data-transform-handle` or a custom callback, creates the matching controller for the active pointer, supports per-handle controller and pointer options, and keeps pointer capture, Escape-to-cancel, pointer-cancel rollback, editable-target keyboard guards, and `dispose()` cleanup without adding gizmo visuals or layout assumptions.

## Snapping

Use snapping helpers when editor panels, keyboard nudges, or gizmo commits need consistent precision rules without owning renderer-specific state:

```js
import {
  createViewerSnapController,
  snapCamera
} from '@web3dgs/core/snapping';

const snapping = createViewerSnapController({
  positionStep: 0.25,
  rotationStep: 15,
  scaleStep: 0.1
});

editor.transaction('snap-form-values', (batch) => {
  batch.setSnapping(snapping);
  batch.setTransform({
    euler: [3, 17, 0],
    position: [0.33, 1.12, -0.08],
    scale: [1.04, 1.04, 1.04]
  }, { snap: true });
  batch.setCamera(snapCamera(viewer.getCamera(), {
    cameraStep: 0.5,
    fovStep: 5
  }));
});
```

`snapNumber(...)` supports `nearest`, `floor`, and `ceil` modes with optional origins. `snapVector3(...)` supports a shared step or per-axis step. `snapTransform(...)` handles `position`, `euler`, and `scale` fields while preserving unknown metadata, and `snapCamera(...)` handles `position`, `target`, `distance`, and `fov`. `ViewerSnapController` stores reusable settings, supports `setEnabled(false)`, and emits `change` events when snapping UI toggles or step settings change. `ViewerEditorController` can own the same controller through `createViewerEditor(viewer, { snapping })`, `editor.setSnapping(...)`, `editor.setSnapSettings(...)`, and `editor.setSnapEnabled(...)`; `session.getState().snapping` exposes that state for framework toolbars.

## Quality Profiles

Use quality profiles when a host app wants startup defaults that respond to the current asset and device instead of hard-coded renderer options:

```js
import { createViewerQualityProfile } from '@web3dgs/core/quality';

const profile = createViewerQualityProfile('/assets/city.rad', {
  preference: 'auto',
  renderer: 'spark'
});

console.log(profile.quality, profile.viewerOptions, profile.warnings);
```

`preference` accepts `auto`, `performance`, `balanced`, or `quality`. `auto` chooses `performance` when capability signals indicate constrained mobile, memory, CPU, or canvas limits; otherwise it chooses `balanced`. The returned profile includes the capability report, renderer-specific `playcanvas` and `spark` options, the selected renderer, flattened `viewerOptions`, and deduplicated warnings.

`createViewerRuntime(...)` can apply the same recommendations during startup:

```js
const runtime = await createViewerRuntime({
  canvas,
  input: '/assets/city.rad',
  quality: 'auto',
  spark: {
    renderScale: 1
  }
});
```

Runtime quality is opt-in. Recommendations are merged before explicit `playcanvas` or `spark` options and before load-plan streaming defaults, so app-level choices and required `.rad` / `lod-meta.json` settings remain authoritative.

## Interaction Controller

Use the interaction controller when an application needs to turn pointer events into portable editor data:

```js
import { createViewerAnnotationStore } from '@web3dgs/core/annotations';
import { createViewerInteractionController } from '@web3dgs/core/interactions';
import { createViewerMeasurementStore } from '@web3dgs/core/measurements';
import { createViewerSelectionStore } from '@web3dgs/core/selections';

const annotations = createViewerAnnotationStore();
const measurements = createViewerMeasurementStore();
const selections = createViewerSelectionStore();
const interaction = createViewerInteractionController(viewer, {
  annotationStore: annotations,
  measurementStore: measurements,
  plane: {
    normal: [0, 1, 0],
    point: [0, 0, 0]
  },
  selectionStore: selections,
  viewport: canvas
});

const note = interaction.annotatePoint(pointerEvent, {
  annotation: {
    status: 'open',
    tags: ['qa'],
    title: 'Surface note'
  }
});

const distance = interaction.measureDistance(startEvent, endEvent, {
  measurement: {
    id: 'ground-distance',
    unit: 'm'
  }
});

const region = interaction.selectBounds(startEvent, endEvent, {
  padding: [0.1, 0.1, 0.1],
  selection: {
    id: 'picked-region'
  }
});

const overlay = interaction.projectAnnotationToScreen(note);
if (overlay?.screen.visible) {
  label.style.transform = `translate(${overlay.screen.x}px, ${overlay.screen.y}px)`;
}
```

The helper uses `viewer.getCamera()` plus the configured viewport to produce pointer rays, then intersects those rays with a configurable plane. `annotatePoint(...)`, `measureDistance(...)`, `measurePolyline(...)`, and `selectBounds(...)` write into the shared Stores, so UI components can focus on gestures, affordances, and styling instead of duplicating projection and data-normalization logic. `projectWorldToScreen(...)`, `projectMeasurementToScreen(...)`, and `projectAnnotationToScreen(...)` provide the reverse path for labels, measurement readouts, and review overlays. For true per-splat or mesh picking, host applications can still provide their own hit point and use the same Store APIs directly.

## Viewer Tools

Use the tool controller when an application wants reusable canvas gesture state above the interaction controller:

```js
import { createViewerToolInputBinding } from '@web3dgs/core/tool-bindings';
import { createViewerToolController } from '@web3dgs/core/tools';

const tools = createViewerToolController(interaction, {
  activeTool: 'inspect'
});

const binding = createViewerToolInputBinding(tools, {
  target: canvas,
  toolShortcuts: {
    a: {
      tool: 'annotate',
      options: {
        annotation: {
          tags: ['qa']
        }
      }
    },
    d: 'measure-distance',
    p: 'measure-polyline',
    r: 'select-bounds'
  },
  pointerOptions: (event, action) => {
    if (action !== 'click') {
      return undefined;
    }

    return {
      annotation: {
        title: 'Surface issue'
      }
    };
  }
});

tools.setTool('measure-distance', {
  measurement: {
    id: 'ground-distance',
    unit: 'm'
  }
});
tools.pointerClick(startEvent);
tools.pointerClick(endEvent);

tools.setTool('measure-polyline');
tools.pointerClick(firstEvent);
tools.pointerClick(nextEvent);
const path = tools.completePolyline({
  measurement: {
    id: 'inspection-path'
  }
});
```

`ViewerToolController` supports `inspect`, `annotate`, `measure-distance`, `measure-polyline`, and `select-bounds`. It emits `change` events when the active tool or pending pointer state changes, and `complete` events after it creates an annotation, measurement, or selection. `ViewerToolInputBinding` is the DOM adapter for canvas clicks, drag selection, Enter-to-finish polyline, Escape-to-cancel, keyboard tool shortcuts, editable-target guards, pointer capture, and cleanup through `dispose()`. Both layers stay renderer-agnostic: app UI owns buttons and shortcuts while picking, projection, and Store writes remain in `ViewerInteractionController`.

## Viewer Toolbar

Use the toolbar controller when a host app needs button models, active state, disabled state, pending counts, and keyboard shortcuts from the same source of truth:

```js
import { createViewerToolbarController } from '@web3dgs/core/toolbar';

const toolbar = createViewerToolbarController(tools, {
  items: [
    { id: 'inspect', label: 'Inspect', shortcut: 'i', tool: 'inspect' },
    { id: 'annotate', label: 'Annotate', shortcut: 'a', tool: 'annotate' },
    { id: 'distance', label: 'Distance', shortcut: 'd', tool: 'measure-distance' }
  ]
});

toolbar.addEventListener('change', (event) => {
  renderToolbar(event.detail.model.items);
});

toolbar.activate('distance', {
  measurement: {
    unit: 'm'
  }
});

const binding = toolbar.bindInput(canvas);
```

`createViewerToolbarModel(...)` returns plain JSON for any UI framework: item ids, labels, groups, shortcuts, `active`, `disabled`, `pending`, `pendingCount`, and `ariaPressed`. `ViewerToolbarController` wraps that model, calls `tools.setTool(...)` for button activation, and creates `ViewerToolInputBinding` with a shortcut map derived from enabled toolbar items.

## Viewer Overlays

Use the overlay projector when a host application needs DOM labels, review badges, or side-panel rows that track 3D Store entries:

```js
import { createViewerOverlayProjector } from '@web3dgs/core/overlays';

const overlays = createViewerOverlayProjector(interaction, {
  visibleOnly: true
});

overlays.addEventListener('change', (event) => {
  renderOverlayLayer(event.detail.state);
});

const state = overlays.project({
  include: {
    annotations: true,
    measurements: true,
    selections: true
  }
});

for (const annotation of state.annotations) {
  label.style.transform = `translate(${annotation.screen.x}px, ${annotation.screen.y}px)`;
}

for (const selection of state.selections) {
  drawRegionOutline(selection.screenBounds, selection.corners);
}
```

`ViewerOverlayProjector` projects annotation, measurement, and selection stores through the interaction controller. Annotation overlays include linked measurement data when the annotation targets a measurement id, measurement overlays use the shared measurement anchor point, and selection overlays include projected corners plus a screen-space bounds box. Pass `{ visibleOnly: true }` to keep only overlays currently in front of the camera and inside the viewport. Use `dispose()` when the application owns projector lifecycle and wants to remove Store listeners.

## Viewer Session

Use the session controller when an application wants the standard editing workspace without hand-wiring every module:

```js
import { createViewerSession } from '@web3dgs/core/session';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const session = createViewerSession(viewer, {
  storage: createViewerJsonStorage({
    prefix: 'my-3dgs-app:'
  }),
  viewport: canvas
});

const unsubscribeLoad = session.loadState.subscribe(({ state }) => {
  renderLoadStatus(state);
}, { emitCurrent: true });

const unsubscribe = session.events.subscribe(({ source, action, snapshot }) => {
  renderWorkspace(snapshot);
  console.log(source, action);
}, { emitCurrent: true });

session.interaction.annotatePoint(pointerEvent, {
  annotation: {
    title: 'Surface issue',
    tags: ['qa']
  }
});

session.interaction.measureDistance(startEvent, endEvent, {
  measurement: {
    id: 'ground-distance',
    unit: 'm'
  }
});

session.tools.setTool('select-bounds', {
  selection: {
    id: 'focus-region'
  }
});
const transformHandleModel = session.transformHandles.getModel();
session.commands.run('save-preset', {
  id: 'inspection-start',
  name: 'Inspection start'
});

const overlays = session.overlays.project({
  visibleOnly: true
});

const exported = session.export();
await session.import(exported, {
  load: true
});
unsubscribe();
unsubscribeLoad();
```

`createViewerSession(...)` creates a `ViewerEditorController`, `ViewerInteractionController`, `ViewerLoadStateController`, `ViewerSessionEventHub`, `ViewerToolController`, `ViewerToolbarController`, `ViewerTransformHandleController`, `ViewerCommandController`, `ViewerOverlayProjector`, asset catalog, camera path store/player, preset store, selection store, annotation store, and measurement store. Pass `storage` or `storageOptions` to bind those stores plus editor snapping settings to `ViewerJsonStorage`, or pass existing stores/controllers when a host app owns part of the lifecycle. `getState()` includes active edit-session state and `transformHandles` for gesture-aware UI controls. `session.transformHandles` can project handles, hit-test pointer positions, track focused and hovered handles, and attach custom gizmo hit layers to the same editor and interaction controllers. `export()` returns one portable session payload containing viewer state, shared Store collections, and editor snapping settings; `import(...)` restores those collections and can apply the viewer snapshot through the editor command path.

## Viewer Commands

Use the command controller when menus, shortcut systems, command palettes, or framework action bars need to share one source of truth for workspace operations:

```js
import {
  createViewerCommandController,
  createViewerCommandInputBinding
} from '@web3dgs/core/commands';

const commands = createViewerCommandController(session);
const binding = createViewerCommandInputBinding(commands, {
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

renderCommandPalette(commands.list());

commands.addEventListener('change', (event) => {
  renderCommandPalette(event.detail.state.commands);
});

await commands.run('load-active-asset');
commands.run('save-preset', {
  id: 'review-start',
  name: 'Review start'
});
commands.run('frame-active-selection', {
  capture: false
});
commands.run('nudge-model', {
  axis: 'x',
  snap: true
});
commands.run('nudge-camera', {
  direction: -1,
  snap: true
});
binding.dispose();
```

`DEFAULT_VIEWER_COMMANDS` includes undo, redo, save preset, frame active selection, snap-aware model nudge/rotate/scale, camera nudge, active edit-session commit/cancel, load active asset, apply/play/pause camera path, cancel pending tool gestures, and export session. Edit commands accept options such as `axis`, `direction`, `amount`, `delta`, `factor`, `capture`, and `snap`; when snapping is configured, default edit amounts come from the editor snapping state, and `scale-model` can constrain scalar factors to one scale axis. Each command returns a plain model with `id`, `label`, `group`, `shortcut`, `enabled`, `disabled`, and `disabledReason`. `ViewerCommandController` emits `before-run`, `run`, and `error` events around execution and supports `register(...)` / `unregister(...)` for host-specific actions. `ViewerCommandInputBinding` maps enabled command shortcuts to keyboard events, understands `mod` as Command or Control, supports custom `shortcuts` entries that run a command with fixed options, skips editable targets by default, and disconnects through `dispose()`. `session.commands` is the default controller inside a session, and `session.getState().commands` gives UI code a snapshot-ready command list.

## Load State

Use the load state controller when an application needs a framework-friendly status object for progress bars, streaming badges, metrics panels, or error toasts:

```js
import { createViewerLoadStateController } from '@web3dgs/core/load-state';

const loadState = createViewerLoadStateController(viewer);

const unsubscribe = loadState.subscribe(({ state }) => {
  renderProgress({
    message: state.message,
    phase: state.phase,
    progress: state.progress?.label,
    source: state.source?.displayName
  });
});
```

`ViewerLoadStateController` listens to viewer `status`, `progress`, `metrics`, `load`, and `error` events. Its snapshot includes `{ phase, message, progress, source, metrics, error, updatedAt }`, with progress normalized to `{ loaded, total, percent, label }`. PlayCanvas and Spark viewers emit structured `progress` details during asset loads, while session workspaces expose the same controller as `session.loadState` and include its state under `session.getState().load`.

## Session Events

Use the event hub when a host app needs one subscription for editing state, tool state, asset changes, and renderer lifecycle events:

```js
import { createViewerSessionEventHub } from '@web3dgs/core/events';

const events = createViewerSessionEventHub(session, {
  sources: [
    'session',
    'annotations',
    'measurements',
    'tools',
    'toolbar',
    {
      eventTypes: ['progress'],
      name: 'stream',
      target: streamLoader,
      getState: (loader) => loader.getProgress()
    }
  ]
});

const unsubscribe = events.subscribe(({ source, action, state, snapshot }) => {
  renderWorkspace(snapshot);
  renderStatus(source, action, state);
});
```

The default `session.events` listens to the session itself, viewer `load/status/metrics/error`, load state, editor, interaction, command, annotation, asset, measurement, overlay, preset, selection, tool, transform handle, and toolbar controllers. Each forwarded event carries the original `detail`, a source-specific `state`, and a full session `snapshot`; custom sources can provide their own event types and state reader for streaming loaders or collaboration transports.

## Asset Catalog

Use the asset catalog when an application needs a reusable model library, recent-capture list, or curated scene picker:

```js
import { createViewerAssetCatalog } from '@web3dgs/core/catalog';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const assets = createViewerAssetCatalog({
  assets: [
    { id: 'sample', name: 'Sample SOG', tags: ['demo'], url: '/assets/sample.sog' },
    { id: 'city', name: 'City RAD', tags: ['streaming'], url: '/assets/city.rad' }
  ],
  activeId: 'city'
});

const storage = createViewerJsonStorage({ prefix: 'my-3dgs-app:' });
storage.bindAssetCatalog(assets);

const sparkAssets = assets.list({ renderer: 'spark' });
const plan = await assets.createLoadPlan('city');
await assets.loadActive(session, { capture: true });
```

`ViewerAssetCatalog` normalizes entries into `{ id, name, url, profile, renderer, tags, metadata }`, derives profile data with `getSplatAssetProfile(...)`, and recommends PlayCanvas or Spark using the same rules as the load planner. It emits `change` events, supports `import()` / `export()`, persists through `ViewerJsonStorage`, and integrates with sessions through `session.assets` and `session.loadAsset(...)`.

## Viewer Runtime

Use the runtime factory when application startup should be driven by an input asset instead of a hard-coded renderer choice:

```js
import { createViewerRuntime } from '@web3dgs/core/runtime';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const runtime = await createViewerRuntime({
  canvas,
  input: '/assets/city.rad',
  renderer: 'auto',
  spark: {
    splatBudget: 2500000
  },
  playcanvas: {
    splatBudget: 4000000
  },
  sessionOptions: {
    storage: createViewerJsonStorage({
      prefix: 'my-3dgs-app:'
    })
  }
});

runtime.session.tools.setTool('annotate');
runtime.editor.setOptions({ splatBudget: 1800000 });
```

`createViewerRuntime(...)` calls `createSplatLoadPlan(...)`, chooses PlayCanvas or Spark from the resolved plan, merges renderer-specific options with planned viewer options, creates the viewer, and creates a `ViewerSessionController` by default. The result contains `{ viewer, session, editor, renderer, plan, quality, capabilities, warnings }`. Pass `load: false` to create the viewer/session without executing the plan yet, or `session: false` when a host app wants only the low-level viewer lifecycle.

## Rotation Helpers

Use shared rotation helpers when host tools need to bridge editor Euler controls and renderer quaternion state:

```js
import {
  eulerDegreesToQuaternion,
  quaternionToEulerDegrees,
  rotateQuaternionByEuler
} from '@web3dgs/core/rotation';

const quaternion = eulerDegreesToQuaternion([0, 45, 0]);
const nextQuaternion = rotateQuaternionByEuler(quaternion, [0, 15, 0]);
console.log(quaternionToEulerDegrees(nextQuaternion));
```

## Bounds and Framing

Use bounds helpers to normalize selections, compute transformed model extents, or derive camera states for fit-to-view controls:

```js
import {
  getFrameCamera,
  getTransformedBounds,
  normalizeBounds
} from '@web3dgs/core/bounds';

const localBounds = normalizeBounds({
  center: [0, 0, 0],
  size: [2, 2, 2]
});
const worldBounds = getTransformedBounds(localBounds, viewer.getTransform());

viewer.setCamera(getFrameCamera(worldBounds, {
  direction: [0, 0.2, 1],
  padding: 1.25
}));
```

`getFrameCamera(...)` returns `{ position, target, distance, fov }`, which both bundled viewers can consume through `setCamera(...)`. The editor controller exposes the same behavior through `frameBounds(...)` and `frameSelection(...)`, so toolbars can add fit-to-model or fit-to-selection without renderer-specific math.

## Viewer Selections

Use selection stores when an application needs named regions for inspection, annotation, crop planning, or review workflows:

```js
import { createViewerSelectionStore } from '@web3dgs/core/selections';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const selections = createViewerSelectionStore();
const storage = createViewerJsonStorage({
  prefix: 'my-3dgs-app:'
});

storage.bindSelectionStore(selections, 'selections');

selections.set({
  id: 'roofline',
  name: 'Roofline',
  bounds: {
    center: [0, 2, 0],
    size: [4, 1, 2]
  },
  metadata: {
    color: '#ffcc00'
  }
});

selections.frameActive(editor, {
  camera: {
    padding: 1.4
  }
});
```

Each selection stores normalized `{ min, max, center, size }` bounds and optional metadata. `setActive(id)` changes the active region, `frameActive(editor)` delegates to `editor.frameSelection(...)`, and `export()` / `import()` make selection collections portable across sessions.

## Viewer Annotations

Use annotation stores when an application needs QA notes, issue markers, review comments, or workflow status anchored to scene locations:

```js
import { createViewerAnnotationStore } from '@web3dgs/core/annotations';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const annotations = createViewerAnnotationStore();
const storage = createViewerJsonStorage({
  prefix: 'my-3dgs-app:'
});

storage.bindAnnotationStore(annotations, 'annotations');

annotations.addPoint([1, 2, 3], {
  body: 'Door frame is slightly shifted.',
  id: 'door-frame-note',
  status: 'open',
  tags: ['qa', 'geometry'],
  title: 'Door frame alignment'
});

annotations.addBounds({
  center: [0, 0, 0],
  size: [2, 2, 2]
}, {
  id: 'facade-region-note'
});

annotations.addMeasurement('door-width', {
  title: 'Measurement needs verification'
});

const openQaNotes = annotations.list({ status: 'open', tag: 'qa' });
```

Each annotation stores an anchor, title, body, status, tags, optional metadata, and timestamps. Anchors can target a point, normalized bounds, or a measurement id, so host apps can connect notes to picks, regions, and measurement rows without coupling comments to a specific renderer or DOM widget.

## Viewer Measurements

Use measurement stores for inspection panels, QA review, and engineering-style scene notes:

```js
import { createViewerMeasurementStore } from '@web3dgs/core/measurements';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const measurements = createViewerMeasurementStore();
const storage = createViewerJsonStorage({
  prefix: 'my-3dgs-app:'
});

storage.bindMeasurementStore(measurements, 'measurements');

measurements.measureDistance([[0, 0, 0], [3, 4, 0]], {
  id: 'door-width',
  name: 'Door width',
  unit: 'm'
});

measurements.measurePolyline([
  [0, 0, 0],
  [3, 4, 0],
  [3, 4, 12]
], {
  id: 'inspection-path'
});

measurements.measureBounds({
  center: [0, 0, 0],
  size: [2, 4, 6]
}, {
  id: 'asset-extents'
});
```

Distance measurements use the first and last point, polyline measurements sum every segment, and bounds measurements store width, height, depth, and diagonal. Measurement entries support optional metadata, import/export, and `ViewerJsonStorage` persistence. Use annotation measurement anchors when a note should stay linked to a measurement row instead of a scene point.

## Viewer Presets

Use preset stores when an application needs named saved views, story beats, review checkpoints, or portable editing sessions:

```js
import { createViewerPresetStore } from '@web3dgs/core/presets';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const presets = createViewerPresetStore();
const storage = createViewerJsonStorage({
  prefix: 'my-3dgs-app:'
});

storage.bindPresetStore(presets, 'presets');

presets.saveFrom(viewer, {
  id: 'inspection',
  name: 'Inspection view'
});

await presets.applyTo(viewer, 'inspection');
const serialized = presets.export();

presets.import(serialized, { replace: true });
```

Each preset stores a cloned viewer state. `applyTo(viewer, id)` delegates to `viewer.applyState(...)` and automatically enables `{ load: true }` when the current state and preset state reference different URL-backed assets. Local file states remain app-local because bundled viewers serialize local sources as `source: null`.

## Camera Paths

Use camera paths when a 3DGS application needs reusable tours, comparison flythroughs, demo sequences, or review checkpoints without taking a dependency on a specific renderer:

```js
import {
  createViewerCameraPathPlayer,
  createViewerCameraPathStore,
  sampleCameraPath
} from '@web3dgs/core/camera-paths';
import { createViewerJsonStorage } from '@web3dgs/core/storage';

const cameraPaths = createViewerCameraPathStore({
  defaultSegmentDuration: 2
});
const storage = createViewerJsonStorage({
  prefix: 'my-3dgs-app:'
});

storage.bindCameraPathStore(cameraPaths, 'camera-paths');

cameraPaths.saveFrom(viewer, {
  id: 'review-tour',
  name: 'Review tour'
});
viewer.setCamera({ position: [4, 2, 3], target: [0, 0, 0], fov: 52 });
cameraPaths.appendFrom(viewer, 'review-tour', {
  easing: 'easeInOut'
});

viewer.setCamera(sampleCameraPath(cameraPaths.get('review-tour'), 1));

const player = createViewerCameraPathPlayer(viewer, {
  pathId: 'review-tour',
  store: cameraPaths
});

player.addEventListener('change', (event) => {
  renderPlaybackTimeline(event.detail.state);
});
player.play({ rate: 0.75 });
```

`ViewerCameraPathStore` stores named paths with normalized keyframes, metadata, active path state, import/export, and change events. `sampleCameraPath(...)` interpolates numeric camera fields and vector fields such as `position`, `target`, and `up`; unsupported fields are carried from the current or next keyframe. Segment easing supports `linear`, `easeIn`, `easeOut`, and `easeInOut`. `ViewerCameraPathPlayer` adds `play()`, `pause()`, `stop()`, `seek()`, `tick()`, loop, and playback-rate controls. It defaults to `requestAnimationFrame`, but accepts injected `clock`, `requestFrame`, and `cancelFrame` adapters for deterministic tests, media-synchronized playback, or host-owned render loops. Sessions expose the same capability through `session.cameraPaths`, `session.cameraPlayer`, `session.saveCameraPath(...)`, `session.appendCameraPath(...)`, and `session.applyCameraPath(...)`, with optional history capture through the editor.

## View Sync

Use view sync when an application renders the same 3DGS asset in multiple panes, compares PlayCanvas and Spark output, shows before/after edits, or keeps a review viewport aligned with a primary editing viewport:

```js
import { createViewerViewSyncController } from '@web3dgs/core/view-sync';

const sync = createViewerViewSyncController({
  direction: 'two-way',
  eventTypes: ['camera', 'change'],
  mode: 'camera',
  viewers: [
    { id: 'primary', role: 'primary', viewer: mainViewer },
    { id: 'comparison', viewer: comparisonViewer }
  ]
});

sync.syncPrimary();
```

`mode: 'camera'` requires each viewer to expose `getCamera()` and `setCamera(...)`. `mode: 'state'` requires `getState()` and `applyState(...)`, and forwards `applyOptions` from the controller or per-call options:

```js
const stateSync = createViewerViewSyncController({
  applyOptions: { load: false },
  mode: 'state',
  viewers: [
    { id: 'source', role: 'primary', viewer: sourceViewer },
    { id: 'target', viewer: targetViewer }
  ]
});

stateSync.syncPrimary();
```

One-way sync only reacts to the primary endpoint. Two-way sync reacts to any endpoint and keeps an internal `syncing` guard active until synchronous or asynchronous target applications settle, so viewer `camera` or `change` events raised during application do not produce feedback loops. Call `setPrimary(id)`, `setEnabled(false)`, `addViewer(...)`, `removeViewer(id)`, or `dispose()` as split-view UI state changes.

`createViewerJsonStorage({ storage })` defaults to browser `localStorage`, but accepts any adapter with `getItem`, `setItem`, and `removeItem`. Use `bindPresetStore(...)`, `bindCameraPathStore(...)`, `bindSelectionStore(...)`, `bindAnnotationStore(...)`, `bindMeasurementStore(...)`, or the generic `bindStore(...)` for custom stores that expose `export()`, `import()`, and `change` events. Sessions also use the same storage adapter for asset catalogs and editor snapping settings. Use `createMemoryStorage()` for tests, previews, or applications that want to supply their own persistence backend later.

## Events

`SparkGsplatViewer` extends `EventTarget`.

- `status`: emitted for ready, loading, loaded, and error phases.
- `metrics`: emitted when display metrics change.
- `load`: emitted after a splat mesh is initialized and attached.
- `error`: emitted when a load fails.

## Format Helpers

Use the shared helpers to keep host UIs consistent:

```js
import {
  SPARK_SPLAT_EXTENSIONS,
  createSplatLoadPlan,
  getRecommendedRenderer,
  getSplatAssetProfile,
  isStreamingSplatAsset,
  isSupportedSplatFile
} from '@web3dgs/core';

const plan = await editor.loadInput('/assets/city.rad', {
  renderer: 'spark'
});
const profile = getSplatAssetProfile('/assets/city.rad');
const renderer = getRecommendedRenderer('/assets/city.rad');
```

The extension arrays are ordered with compound extensions first, so `.compressed.ply` is recognized before `.ply`.
`getSplatAssetProfile(...)` classifies `lod-meta.json` as PlayCanvas streaming, `.rad` as Spark paged streaming, shared splat extensions as single-file assets, and unsupported inputs as `unknown`. `getRecommendedRenderer(...)` gives host applications a conservative default runtime, while `isStreamingSplatAsset(...)` lets upload flows and inspectors distinguish URL-backed streaming scenes from local single-file inspection. `createSplatLoadPlan(...)` accepts a URL or `File`, validates the requested renderer, creates the correct source object, returns renderer-specific viewer options such as `{}` for the PlayCanvas defaults or `{ lodMode: 'paged' }` for Spark RAD, and rejects local streaming manifests or local `.rad` files that must be served over HTTP. Prefer `editor.loadInput(...)` or `session.load(...)` in application UI code when the plan should be executed and captured in history.

## Capability Reports

Use capability reports before creating a viewer when the host app needs a clear route for renderer choice, fallback messaging, or low-end device warnings:

```js
import { createViewerCapabilityReport } from '@web3dgs/core/capabilities';

const report = createViewerCapabilityReport('/assets/city.rad', {
  renderer: 'auto'
});

if (report.supported) {
  renderWarnings(report.warnings);
  await createViewerRuntime({
    canvas,
    input: '/assets/city.rad',
    renderer: report.renderer
  });
} else {
  renderUnsupported(report.blockers);
}
```

`detectViewerEnvironment(...)` reads or accepts explicit WebGPU, WebGL2, memory, CPU, mobile, secure-context, and canvas-limit signals. `createViewerCapabilityReport(...)` combines those signals with `getSplatAssetProfile(...)`, returns support records for both PlayCanvas and Spark, and surfaces blockers such as `asset-not-supported`, `webgl2-unavailable`, `graphics-backend-unavailable`, `local-streaming-manifest`, or `local-rad-streaming`.

## Subpath Exports

The package exposes smaller import surfaces for application bundles:

```js
import { createSparkGsplatViewer } from '@web3dgs/core/spark';
import { createPlayCanvasGsplatViewer } from '@web3dgs/core/playcanvas';
import { SPARK_SPLAT_EXTENSIONS, createSplatLoadPlan, getSplatAssetProfile } from '@web3dgs/core/assets';
import { createViewerCapabilityReport } from '@web3dgs/core/capabilities';
import { createViewerCameraPathStore } from '@web3dgs/core/camera-paths';
import { createViewerViewSyncController } from '@web3dgs/core/view-sync';
import { createViewerSnapController } from '@web3dgs/core/snapping';
import { createViewerStateHistory } from '@web3dgs/core/state-history';
import { createViewerEditor } from '@web3dgs/core/editor';
import { createViewerInteractionController } from '@web3dgs/core/interactions';
import { createViewerToolController } from '@web3dgs/core/tools';
import { createViewerToolInputBinding } from '@web3dgs/core/tool-bindings';
import { createViewerOverlayProjector } from '@web3dgs/core/overlays';
import { createViewerSessionEventHub } from '@web3dgs/core/events';
import { createViewerLoadStateController } from '@web3dgs/core/load-state';
import { createViewerSession } from '@web3dgs/core/session';
import { createViewerShareUrl } from '@web3dgs/core/share';
import { getFrameCamera } from '@web3dgs/core/bounds';
import { eulerDegreesToQuaternion } from '@web3dgs/core/rotation';
import { createViewerSelectionStore } from '@web3dgs/core/selections';
import { createViewerAnnotationStore } from '@web3dgs/core/annotations';
import { createViewerMeasurementStore } from '@web3dgs/core/measurements';
import { createViewerPresetStore } from '@web3dgs/core/presets';
import { createViewerJsonStorage } from '@web3dgs/core/storage';
```

## Demo Contract

The demo pages must remain thin adapters around the library layer. UI code can own DOM state, form controls, query parameters, browser history calls, and styling. Renderer lifecycle, loading, format detection, asset profiling, renderer recommendation, metrics, history, editor commands, share-state encoding, interaction projection, tool mode state, common canvas/keyboard tool bindings, overlay projection, session composition, camera paths, view sync, snapping, presets, selections, annotations, measurements, storage adapters, and frame-selection math should stay in `src/`.

## Verification Gates

`npm run verify` is the shared local and CI gate. It checks JavaScript syntax, runs the Node test suite, prepares and validates the static GitHub Pages vendor assets, and performs an npm dry-run package audit.

# PlayCanvas + SuperSplat/SOG Architecture

## Decision

Use PlayCanvas Engine plus SOG/SOGS as the main Web 3DGS route. Keep the project interface narrow enough that a future WebGPU-only renderer or Three.js/Spark adapter can be swapped in behind the same asset and viewer contract.

Spark 2.4 is now included as that Three.js adapter path. It is exposed in a
separate runtime page so PlayCanvas/SOG behavior stays stable while Spark-specific
capabilities can be exercised directly.

## Runtime boundary

The runtime should accept only browser-ready assets:

- `.sog` for single-scene delivery.
- `lod-meta.json` plus chunked SOG/SOGS data for large-scene LOD streaming.
- Local `.ply` / `.compressed.ply` file selection for convenient inspection.

Raw `.ply` or training outputs stay outside the published delivery path. They are source assets for conversion, inspection, cleanup, and archival. The local upload path is a browser-only convenience and does not persist user files to the site.

## Viewer contract

The PlayCanvas library adapter exposes a minimal viewer contract:

- `assetUrl`: URL to `.sog`, `.ply`, or `lod-meta.json`.
- `localFile`: optional user-selected `.sog`, `.ply`, or `.compressed.ply` file.
- `rendererMode`: automatic, WebGPU compute, WebGPU GPU-sort, or CPU-sort preference.
- `splatBudget` / `splatBudgetMode`: active-splat budget and whether it is a target or a limit.
- `minContribution` / `minPixelSize`: culling thresholds for renderer-side work.
- `splatPosition` / `splatEuler` / `splatScale`: model transform controls.
- `camera` / `orbit`: camera lens and view controls.
- `highQualitySH`: use higher-quality spherical harmonics when supported.

The Spark runtime uses a related contract:

- `assetUrl`: URL to `.ply`, `.compressed.ply`, `.sog`, `.splat`, `.spz`, `.ksplat`, or `.rad`.
- `localFile`: optional local splat file in the same formats.
- `lodMode`: automatic, generated LOD, paged RAD, or off.
- `splatBudget`: Spark renderer `lodSplatCount`.
- `lodScale`: Spark renderer and mesh LOD scale.
- `renderScale`: Spark renderer `lodRenderScale`.
- `extSplats`: use Spark extended splat encoding where appropriate.
- `splatPosition` / `splatQuaternion` / `splatScale`: model transform controls.
- `camera`: Three.js camera position, target, and field of view.

This is intentionally separate from the UI so the same contract can later drive an embedded viewer, a comparison tool, or automated screenshots.

## Viewer state contract

Both runtime adapters expose serializable viewer state:

- `version`: state schema version.
- `renderer`: `playcanvas` or `spark`, used to reject the wrong runtime target.
- `source`: shareable URL asset metadata, or `null` for local files.
- `options`: renderer-specific quality, LOD, and budget settings.
- `transform`: model position, rotation, and scale.
- `camera`: active view state.

Use `getState()` to capture presets, share links, editor history entries, or screenshot fixtures. Use `applyState(state, { load: true })` when the state should reload its shareable URL asset.

`ViewerStateHistory` is intentionally a separate utility layered on top of
`getState()` / `applyState()`. It owns bounded undo/redo stacks for host
editors without coupling history policy to either renderer adapter.

Share helpers are intentionally pure utilities layered on top of the same JSON
state contract. They encode viewer states or portable session payloads into
URL-safe tokens, read them back from URLs or `URLSearchParams`, and leave browser
history mutation plus state application to host apps.

`ViewerEditorController` sits one level higher. It turns the shared state,
transform, camera, and options APIs into reusable editor commands such as
load, translate, scale, rotate, frame selection, move camera, apply state,
undo, and redo. It also supports history transactions so multi-step tool commits
can become one undo entry without changing the lower-level history store.
Edit sessions build on the same surface for gesture workflows: gizmos and
sliders can preview renderer-agnostic edits without history churn, then commit
one undo entry or cancel back to the captured starting state. Session snapshots
and built-in commands expose active edit-session state so framework UIs can wire
menus and Escape handling without knowing the gesture implementation.
`ViewerTransformDragController` composes editor sessions with interaction
projection for reusable transform handles: host apps provide DOM pointer events
and visuals, while the library owns world-space deltas, snapping, rollback, and
history capture.
`ViewerTransformScaleDragController` uses the same contract for uniform and
axis-constrained scale handles, deriving scale factors from projected pointer
movement without requiring a renderer-specific gizmo implementation.
`ViewerTransformRotateDragController` extends the same pattern to rotation
handles by turning projected pointer movement into absolute Euler previews,
which avoids per-move accumulation drift while preserving snapping and history.
`DEFAULT_VIEWER_TRANSFORM_HANDLES` and
`createViewerTransformGestureController` sit above the individual controllers as
a small UI-free handle registry, so applications can build transform gizmos from
stable ids without reimplementing mode-to-controller selection.
`ViewerTransformDragInputBinding` is the optional DOM edge for that gesture
layer. It owns pointer down/move/up wiring, active pointer filtering, pointer
capture, Escape and pointer-cancel rollback, and cleanup, while keeping gizmo
meshes, handle hit targets, and layout in application code.
`ViewerTransformGestureInputBinding` adds a multi-handle DOM edge for custom
gizmo hit layers: it resolves a stable handle id from `data-transform-handle` or
an application callback, creates the matching controller for the active pointer,
and keeps the same cancel/rollback guarantees without drawing any UI.
`ViewerTransformHandleController` is the higher-level UI-free coordinator for
that layer. It normalizes default or custom handles into grouped render models,
tracks the active handle exposed by bound input, tracks keyboard focus and
hover separately, provides adjacent focus movement across enabled handles,
exposes ARIA pressed/disabled state, and lets applications bind custom gizmo
hit targets without duplicating handle lookup or lifecycle code. Its projection
model maps those handles through
`ViewerInteractionController` screen projection, returning world anchor points,
normalized axis vectors, screen positions, focus and hover state, and visibility
flags that app-owned DOM or canvas gizmos can layout from. A paired screen
hit-test helper finds the nearest projected handle
inside a radius while respecting visibility and disabled state by default. The
controller also exposes hovered handle state in the same grouped render model
as active state, plus a pointer-to-hover helper so applications can highlight
handles consistently after a hit-test. Handles can also be disabled
individually or in batches without rebuilding the whole handle list, which
keeps mode-specific or selection-specific constraints and user-facing disabled
reasons close to the same render model. Disabled handles are skipped by both
hit testing and the handle-controller input binding, while the projection,
hit-test, hover, and availability layers deliberately stop before rendering so
visual handles, meshes, hit target size, occlusion policy, and styling remain
host-app decisions rather than core library assumptions.
`ViewerTransformHandleKeyboardBinding` is the optional DOM keyboard edge for
the same model. It maps arrow keys, Tab / Shift+Tab, or application shortcuts to
adjacent focus movement, skips editable targets, and still leaves roving
tabindex, DOM focus, meshes, and styling to host code.
`createViewerTransformHandleCommand` bridges that focus model to the session
command layer by turning translate, rotate, and scale handle descriptors into
`nudge-model`, `rotate-model`, or axis-aware `scale-model` command bindings.
`createViewerTransformHandleCommandModel` and
`ViewerTransformHandleController#getCommandModel` combine the handle render
model with command availability, labels, options, and disabled reasons so
toolbars, command palettes, and gizmo affordances can share one source of truth.
`ViewerTransformHandleCommandKeyboardBinding` is the optional DOM edge for
application-defined shortcuts that should run the currently focused handle
through the host command controller, with editable-target guards and command
availability checks but no fixed keyboard layout. Demo pages use the command
helpers as thin adapters, while production applications can attach the same
command surface to toolbars, inspectors, shortcuts, or collaborative editing
flows. URL-backed history entries are load-aware, so
undo/redo can restore the model asset as well as its view and edit state.

Snapping helpers sit beside the editor layer. They quantize numbers, vectors,
transforms, and camera fields for grid, angle, scale, and property-panel edits
without requiring renderer-specific gizmo code. Editors and sessions can own the
same snap controller, so UI toggles and command execution share one snapping
state.

`ViewerInteractionController` bridges pointer gestures and portable app data. It
uses `getCamera()` plus a viewport to build camera rays, projects them onto a
configurable plane, and writes the resulting picks into annotation, measurement,
or selection stores. It also projects world points, measurements, and
annotations back to screen coordinates so DOM overlays can share the same
camera math. It is a shared interaction baseline rather than a renderer-specific
GPU picking layer, so apps can replace the hit-test source while keeping the
same Store APIs.

`ViewerToolController` sits above the interaction layer. It owns the active tool
mode, pending pointer list, and completion events for common operations such as
point annotations, two-click distances, explicit polyline measurements, and
drag-created bounds selections. It lets app UIs wire buttons, shortcuts, and
canvas events without reimplementing the Store bridge or tying tool state to
PlayCanvas, Spark, or a specific DOM layout.

`ViewerToolInputBinding` is the optional DOM edge for the same tool layer. It
binds canvas clicks, drag selection, pointer capture, Enter-to-finish polyline,
Escape-to-cancel, keyboard tool shortcuts, and teardown semantics to a
`ViewerToolController`, while leaving visual controls and layout in the host
application.

`ViewerCommandController` sits beside the tool and toolbar layers for
application actions that are not pointer modes. It exposes menu-ready command
models for undo, redo, save preset, frame active selection, load active asset,
cancel pending tool gestures, and export session. Host applications can add
their own commands while keeping enabled/disabled state, shortcuts, execution
events, and errors outside renderer adapters and UI framework code.

`ViewerCommandInputBinding` is the optional DOM edge for commands. It maps
enabled command shortcuts such as `mod+z`, `mod+s`, `f`, and `escape` to the
same controller used by menus and command palettes, skips editable fields by
default, and tears down with `dispose()`.

`ViewerOverlayProjector` sits beside the tool layer for read-side UI. It turns
annotation, measurement, and selection stores into screen overlay models with
visibility flags, anchor points, selection corners, and screen-space bounds. It
keeps DOM label and review-panel rendering outside the renderer adapters while
still sharing the same projection math as pointer interactions.

Rotation helpers bridge editor-friendly Euler degrees and renderer-native
quaternion state. PlayCanvas can keep `splatEuler`, while Spark can keep
`splatQuaternion`, without forcing host UIs to own conversion math.

Bounds helpers stay renderer-agnostic: they normalize local bounds, apply the
current model scale and translation, and produce camera states that both
bundled viewers can consume. This keeps common fit-to-model and
fit-to-selection behavior out of individual app UIs.

`ViewerSelectionStore` owns named normalized bounds for focus regions, review
areas, crop candidates, and annotation anchors. It can frame the active region
through `ViewerEditorController`, but remains separate from renderer adapters
and UI storage policy.

`ViewerAnnotationStore` owns portable notes anchored to points, normalized
bounds, or measurement ids. It gives QA, review, issue tracking, and handoff
flows a shared data model without tying comments to PlayCanvas entities, Spark
objects, or DOM overlays.

`ViewerMeasurementStore` owns portable distance, polyline, and bounds-dimension
measurements. It gives review and engineering workflows a shared data layer
without coupling measurement math to PlayCanvas, Spark, or DOM widgets.

`ViewerPresetStore` owns named state snapshots for saved views, review
checkpoints, story beats, or portable app sessions. It stays independent from
renderers and UI storage, but applies presets through the same `applyState()`
contract and preserves URL-backed asset reload behavior.

`ViewerSessionController` is the convenience composition layer for applications
that want the standard editing workspace. It owns the editor controller,
interaction controller, preset store, selection store, annotation store,
measurement store, load state controller, tool controller, toolbar controller,
command controller, overlay projector, optional storage binding, and a portable
session export. It keeps renderer adapters small while giving app authors a
higher-level starting point than wiring every Store manually.

`ViewerToolbarController` converts tool state into plain button models and
keyboard shortcut maps. It stays DOM- and framework-agnostic while keeping
toolbar buttons, pending measurement state, accessibility pressed state, and
canvas shortcut bindings aligned with the same `ViewerToolController`.

`ViewerSessionEventHub` is the read-side event bus for this workspace layer. It
listens to the session, viewer lifecycle events, load state, editor,
interaction, stores, commands, tools, transform handles, toolbar, and overlays,
then forwards normalized `{ source, action, state, snapshot }` records. Host UIs can subscribe
once for panels, inspectors, command palettes, and streaming status indicators
while still accessing the original event detail when they need lower-level data.

`ViewerLoadStateController` is the status model for that read side. It consumes
viewer `status`, `progress`, `metrics`, `load`, and `error` events and exposes a
plain `{ phase, message, progress, source, metrics, error }` snapshot. This keeps
progress bars, stream health badges, and diagnostics panels out of renderer
adapters while still giving host UIs structured loading data.

`ViewerJsonStorage` is the persistence adapter for this state layer. It can
bind preset, selection, annotation, and measurement stores to browser
`localStorage` or a host-provided key/value backend, keeping persistence policy
outside renderer adapters and demo UI code.

## Asset pipeline

1. Keep the original training output as the source of truth.
2. Open or import the scene in SuperSplat for visual inspection.
3. Remove obvious floaters, crop invalid geometry, and normalize scene scale.
4. Export SOG/SOGS for browser delivery.
5. For large captures, generate LOD metadata and chunks instead of one monolithic file.
6. Publish the result under `public/assets/` for local testing, then behind CDN/object storage for production.

## Streaming contract

PlayCanvas routes a `gsplat` asset named `lod-meta.json` to its built-in
GSplat octree parser. The manifest should contain:

- `lodLevels`: number of LOD tiers.
- `filenames`: relative or absolute SOG/SOGS chunk URLs.
- `environment`: optional low-detail background asset.
- `tree.bound`: root bounds in scene coordinates.
- `tree.lods`: leaf node file, offset, and count records, or nested `children`.

Chunk URLs are resolved relative to the manifest. The viewer auto-enables the
streamed LOD path, exposes LOD base distance, multiplier, and range controls,
and keeps the local file picker limited to single-file inspection.

## Spark 2.4 contract

Spark 2.4 runs through Three.js and `@sparkjsdev/spark`:

- `SparkRenderer` is attached to the Three.js scene and drives splat sorting,
  LOD updates, and paged chunk fetching.
- `SplatMesh({ url, lod: true })` loads a single splat asset and generates LOD.
- `SplatMesh({ url, paged: true })` loads a hosted prebuilt `.rad` asset with
  paged streaming, range requests, and relative chunk fetching.
- `lodSplatCount`, `lodSplatScale`, `lodRenderScale`, `lodTraverseMode`,
  `numLodFetchers`, `maxPagedSplats`, and `pagedExtSplats` map directly to Spark
  renderer settings.
- `renderMode: 'on-demand'` uses Spark's `onDirty` callback and OrbitControls
  changes to render only when the scene is dirty.

Use Spark mode when the source asset is already in Spark-supported formats or
when Three.js scene composition and Spark's dynamic splat APIs are more important
than the PlayCanvas SOG octree path.

The shared asset helpers expose this distinction through `getSplatAssetProfile()`:
`lod-meta.json` maps to PlayCanvas streaming, `.rad` maps to Spark paged
streaming, and shared `.sog` / `.ply` / `.compressed.ply` style inputs map to
single-file loading. Host applications should use URL-backed `.rad` sources for
Spark paged loading because local RAD files cannot resolve external chunks or
HTTP range requests from a `File` object.

`createSplatLoadPlan()` is the application-facing bridge over those profiles. It
accepts a URL or `File`, validates the requested renderer, produces the matching
PlayCanvas or Spark source object, and returns viewer options that keep streaming
paths enabled by default. This keeps renderer selection and unsupported local
streaming cases in the library instead of duplicating them in every demo or host
application.

`createViewerCapabilityReport()` is the preflight companion to the load planner.
It combines the asset profile with environment signals such as WebGPU, WebGL2,
device memory, CPU concurrency, mobile user agents, and canvas limits. Host apps
can use its renderer matrix, blockers, and warnings to show unsupported states or
select lower-cost defaults before starting a renderer.

`createViewerQualityProfile()` is the policy layer above capability reports. It
maps `performance`, `balanced`, `quality`, or `auto` preferences to PlayCanvas
and Spark viewer options such as splat budgets, SH quality, LOD scale, render
scale, and streaming-friendly LOD modes. Auto mode selects conservative defaults
for constrained mobile, memory, CPU, or canvas-limit signals while leaving
explicit host options and load-plan streaming requirements in control.

`ViewerEditorController.loadInput()` and `ViewerSessionController.load()` execute
those plans for application UI code. They apply planned viewer options before
loading the source and keep the operation inside the shared history/session
surface, so demos and host applications do not need to hand-roll the planner
execution step.

`ViewerAssetCatalog` is the persistent URL-backed library layer above profiles.
It stores curated assets with derived profiles, recommended renderers, tags, and
active asset state, then loads the active entry through the same editor/session
planning path. This keeps model pickers and recent-capture lists portable across
host applications instead of baking asset selection into demo UI code.

`createViewerRuntime()` is the startup-level convenience wrapper over the same
contracts. It accepts a canvas plus optional input, resolves the renderer from
the load plan, merges renderer-specific options with planned streaming defaults,
optionally applies a quality profile, creates the PlayCanvas or Spark viewer, and
creates a `ViewerSessionController` by default. This gives new host applications
a one-call path into the standard viewer, editor, and review workspace without
copying demo initialization code.

## Render path

Preferred runtime path:

1. Request WebGPU first.
2. Use PlayCanvas GSplat renderer auto selection.
3. Enable compute/tiled rendering when the device supports it.
4. Fall back to WebGL2 GPU-sort or CPU-sort paths where needed.
5. Reduce splat budget, SH quality, and canvas scale on low-end devices.

## Fallback strategy

The fallback is not a different product. It is the same viewer contract with lower limits:

- Smaller splat budgets.
- Lower SH quality.
- Less aggressive LOD distance.
- WebGL2 renderer modes.
- Explicit user-visible status when the asset or backend fails.

## Production hardening checklist

- Add a real SOG sample asset to `public/assets/`.
- Add a Playwright smoke test that loads the sample and asserts nonblank canvas pixels.
- Cache SOG/SOGS chunks with immutable CDN headers.
- Record asset metadata: source capture, converter version, splat count, bounding box, SH degree, and compression settings.
- Add a GPU capability matrix for target machines and mobile devices.
- Track frame time, splat count, renderer mode, and load latency in the viewer.

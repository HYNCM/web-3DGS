# Developer API

This project is intended to be a library first and a demo second. Application code should import from `@web3dgs/core` instead of copying code from `public/`.

## Runtime Layers

- `src/assets.js`: format constants, URL/file helpers, and small display formatters.
- `src/spark-viewer.js`: Spark 2.0 + Three.js viewer lifecycle.
- `src/index.js`: stable public entry point.
- `public/*.js`: demo-only UI adapters.

## Spark Viewer

Create a viewer with a canvas and then load a URL or local file:

```js
import { createSparkGsplatViewer } from '@web3dgs/core';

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
- `splatBudget`: target Spark renderer splat count.
- `lodScale`: Spark renderer and mesh LOD scale.
- `renderScale`: Spark renderer LOD render scale.
- `extSplats`: use Spark extended splat encoding.
- `autoRotate`: rotate the loaded model in the render loop.
- `onStatus`: receive load, ready, and error status messages.
- `onMetrics`: receive renderer, active asset, splat count, and LOD status.

`loadUrl(url)` is best for hosted assets. Use it for paged `.rad` scenes so Spark can issue range requests and resolve relative chunk URLs. `loadFile(file)` reads the file into `fileBytes`, so it can be safely reloaded when LOD mode or extended splat settings change; it is intended for single-file assets.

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
  isSupportedSplatFile,
  createSparkSourceFromUrl
} from '@web3dgs/core';
```

The extension arrays are ordered with compound extensions first, so `.compressed.ply` is recognized before `.ply`.

## Subpath Exports

The package exposes smaller import surfaces for application bundles:

```js
import { createSparkGsplatViewer } from '@web3dgs/core/spark';
import { SPARK_SPLAT_EXTENSIONS } from '@web3dgs/core/assets';
```

## Demo Contract

The demo pages must remain thin adapters around the library layer. UI code can own DOM state, form controls, query parameters, and styling. Renderer lifecycle, loading, format detection, and metrics should stay in `src/`.

## Verification Gates

`npm run verify` is the shared local and CI gate. It checks JavaScript syntax, runs the Node test suite, prepares and validates the static GitHub Pages vendor assets, and performs an npm dry-run package audit.

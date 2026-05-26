# PlayCanvas + SuperSplat/SOG Architecture

## Decision

Use PlayCanvas Engine plus SOG/SOGS as the main Web 3DGS route. Keep the project interface narrow enough that a future WebGPU-only renderer or Three.js/Spark adapter can be swapped in behind the same asset and viewer contract.

## Runtime boundary

The runtime should accept only browser-ready assets:

- `.sog` for single-scene delivery.
- `lod-meta.json` plus chunked SOG/SOGS data for large-scene LOD streaming.
- Local `.ply` / `.compressed.ply` file selection for convenient inspection.

Raw `.ply` or training outputs stay outside the published delivery path. They are source assets for conversion, inspection, cleanup, and archival. The local upload path is a browser-only convenience and does not persist user files to the site.

## Viewer contract

The first implementation exposes a minimal viewer contract:

- `assetUrl`: URL to `.sog`, `.ply`, or `lod-meta.json`.
- `localFile`: optional user-selected `.sog`, `.ply`, or `.compressed.ply` file.
- `renderer`: automatic, compute, GPU-sort, or CPU-sort preference.
- `splatBudget`: upper bound for active splats.
- `minContribution`: contribution threshold for renderer-side culling.
- `unified`: enable PlayCanvas unified GSplat renderer for LOD/streaming assets.
- `highQualitySH`: use higher-quality spherical harmonics when supported.

This is intentionally separate from the UI so the same contract can later drive an embedded viewer, a comparison tool, or automated screenshots.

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
unified renderer for this path, exposes LOD base distance and multiplier controls,
and keeps the local file picker limited to single-file inspection.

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

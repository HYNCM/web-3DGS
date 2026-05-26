# Web 3DGS PlayCanvas/SOG Prototype

This workspace is a first runnable slice for a Web 3D Gaussian Splatting stack based on PlayCanvas Engine, SuperSplat, and SOG/SOGS assets.

## Run

```bash
npm start
```

The server prints the local URL, normally:

```text
http://127.0.0.1:5173
```

## Asset layout

Put browser-ready assets under `public/assets/`.

Recommended targets:

- Single scene: `public/assets/sample.sog`
- LOD scene: `public/assets/sample/lod-meta.json`

Then open the app and load one of these URLs:

```text
assets/sample.sog
assets/sample/lod-meta.json
```

The viewer also accepts a query parameter:

```text
http://127.0.0.1:5173/?asset=assets/sample.sog
```

## Pipeline choice

The chosen direction is:

1. PlayCanvas Engine for the runtime renderer.
2. SOG/SOGS as the browser delivery format.
3. SuperSplat for inspection, cleaning, conversion, and packaging.
4. WebGPU compute path when available, with WebGL2 fallback.
5. LOD streaming for large scenes instead of sending raw PLY to the browser.

See `docs/playcanvas-sog-architecture.md` for the implementation notes.

## Checks

```bash
npm run check
```

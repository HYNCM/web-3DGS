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

The viewer loads the bundled sample by default. Visitors can also choose a local
`.sog`, `.ply`, or `.compressed.ply` file in the browser; the file is not
uploaded to any server.

## GitHub Pages hosting

This project is ready to publish as a static GitHub Pages site. The app runs
entirely from `public/`, with PlayCanvas copied into `public/vendor/` during the
Pages build.

1. Push this repository to GitHub.
2. In the GitHub repository, open **Settings -> Pages** and set **Source** to
   **GitHub Actions**.
3. Push to `main`, or run the **Deploy GitHub Pages** workflow manually.
4. Share the Pages URL that GitHub shows after deployment.

For a local copy of the same static output, run:

```bash
npm run prepare:pages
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

Remote `asset` URLs must allow browser CORS access. Local file loading avoids
that requirement because the selected model stays on the visitor's machine.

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

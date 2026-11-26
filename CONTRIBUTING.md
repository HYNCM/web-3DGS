# Contributing

Web 3DGS Core is a library-first project. Demo code should stay thin, while reusable loading, runtime, metrics, and format behavior belongs under `src/`.

## Local Setup

```bash
npm install
npm start
```

The local server normally prints `http://127.0.0.1:5173`. Use `/` for the PlayCanvas path and `/spark.html` for the Spark 2.4 path.

## Project Boundaries

- Keep public APIs in `src/index.js` and matching `.d.ts` files.
- Keep DOM wiring, form state, and demo-only behavior in `public/`.
- Prefer browser-ready assets in `public/assets/`.
- Do not commit generated `public/vendor/`; it is prepared by `npm run prepare:pages`.
- Document new runtime behavior in `docs/` and README examples.

## Validation

Run these before opening a pull request:

```bash
npm run verify
```

Or run the gates individually:

```bash
npm run check
npm test
npm run prepare:pages
npm run verify:pages
npm run pack:dry
```

When changing renderer behavior, also run the relevant demo in a browser and verify that the canvas renders a nonblank model, controls respond, and loading errors are visible to users.

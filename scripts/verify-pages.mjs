import { access, readFile, readdir, stat } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const publicRoot = resolve(root, 'public');

const requiredFiles = [
  'index.html',
  'workbench.html',
  'spark.html',
  'app.js',
  'spark-app.js',
  'viewer.js',
  'viewer.css',
  'styles.css',
  'assets/sample.sog',
  'vendor/playcanvas/playcanvas.min.mjs',
  'vendor/three/three.module.js',
  'vendor/three/three.core.js',
  'vendor/three/addons/controls/OrbitControls.js',
  'vendor/three/addons/postprocessing/Pass.js',
  'vendor/spark/spark.module.js',
  'vendor/spark/spark.module.js.map',
  'vendor/web3dgs/index.js',
  'vendor/web3dgs/annotations.js',
  'vendor/web3dgs/assets.js',
  'vendor/web3dgs/bounds.js',
  'vendor/web3dgs/capabilities.js',
  'vendor/web3dgs/camera-paths.js',
  'vendor/web3dgs/catalog.js',
  'vendor/web3dgs/commands.js',
  'vendor/web3dgs/editor.js',
  'vendor/web3dgs/events.js',
  'vendor/web3dgs/interactions.js',
  'vendor/web3dgs/load-state.js',
  'vendor/web3dgs/measurements.js',
  'vendor/web3dgs/overlays.js',
  'vendor/web3dgs/playcanvas-viewer.js',
  'vendor/web3dgs/presets.js',
  'vendor/web3dgs/quality.js',
  'vendor/web3dgs/rotation.js',
  'vendor/web3dgs/runtime.js',
  'vendor/web3dgs/selections.js',
  'vendor/web3dgs/session.js',
  'vendor/web3dgs/share.js',
  'vendor/web3dgs/snapping.js',
  'vendor/web3dgs/spark-viewer.js',
  'vendor/web3dgs/storage.js',
  'vendor/web3dgs/state-history.js',
  'vendor/web3dgs/tools.js',
  'vendor/web3dgs/tool-bindings.js',
  'vendor/web3dgs/toolbar.js',
  'vendor/web3dgs/view-sync.js'
];

const sparkAssetsSource = resolve(root, 'node_modules', '@sparkjsdev', 'spark', 'dist', 'assets');
const sparkAssetNames = await readdir(sparkAssetsSource).catch(() => []);
const requiredSparkAssets = sparkAssetNames
  .filter((name) => extname(name) === '.js' || extname(name) === '.map')
  .map((name) => `vendor/spark/assets/${name}`);

async function assertFile(relativePath) {
  const absolutePath = resolve(publicRoot, relativePath);
  const fileStat = await stat(absolutePath);

  if (!fileStat.isFile()) {
    throw new Error(`Expected file at ${relativePath}`);
  }

  if (fileStat.size === 0 && !relativePath.endsWith('.nojekyll')) {
    throw new Error(`Expected non-empty file at ${relativePath}`);
  }
}

function parseImportMap(html, fileName) {
  const match = /<script\s+type="importmap">\s*([\s\S]*?)\s*<\/script>/i.exec(html);

  if (!match) {
    throw new Error(`${fileName} is missing an import map.`);
  }

  return JSON.parse(match[1]);
}

function assertImport(importMap, specifier, expectedUrl, fileName) {
  const actualUrl = importMap.imports?.[specifier];

  if (actualUrl !== expectedUrl) {
    throw new Error(`${fileName} maps ${specifier} to ${actualUrl ?? 'nothing'}, expected ${expectedUrl}.`);
  }
}

function isBareSpecifier(specifier) {
  return !specifier.startsWith('./')
    && !specifier.startsWith('../')
    && !specifier.startsWith('/')
    && !/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(specifier);
}

function getStaticModuleSpecifiers(source) {
  const specifiers = [];
  const patterns = [
    /^\s*import\s*\(\s*['"]([^'"]+)['"]\s*\)/gm,
    /^\s*import\s+['"]([^'"]+)['"]\s*;?/gm,
    /^\s*import\s+[\s\S]*?\s+from\s+['"]([^'"]+)['"]\s*;?/gm,
    /^\s*export\s+[\s\S]*?\s+from\s+['"]([^'"]+)['"]\s*;?/gm
  ];

  for (const pattern of patterns) {
    let match = pattern.exec(source);

    while (match) {
      specifiers.push(match[1]);
      match = pattern.exec(source);
    }
  }

  return Array.from(new Set(specifiers));
}

function resolveImportMapSpecifier(specifier, importMap, fileName) {
  const imports = importMap.imports ?? {};
  const exact = imports[specifier];

  if (exact) {
    return exact;
  }

  const prefix = Object.keys(imports)
    .filter((key) => key.endsWith('/') && specifier.startsWith(key))
    .sort((left, right) => right.length - left.length)[0];

  if (prefix) {
    return `${imports[prefix]}${specifier.slice(prefix.length)}`;
  }

  if (isBareSpecifier(specifier)) {
    throw new Error(`${fileName} imports bare specifier "${specifier}" without an import-map entry.`);
  }

  return specifier;
}

function resolveModulePath(specifier, importerPath, importMap, fileName) {
  const mappedSpecifier = resolveImportMapSpecifier(specifier, importMap, fileName);

  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(mappedSpecifier)) {
    return null;
  }

  if (mappedSpecifier.startsWith('/')) {
    return resolve(publicRoot, mappedSpecifier.slice(1));
  }

  if (mappedSpecifier.startsWith('./') || mappedSpecifier.startsWith('../')) {
    const base = mappedSpecifier === specifier ? dirname(importerPath) : publicRoot;
    return resolve(base, mappedSpecifier);
  }

  return null;
}

async function verifyStaticModuleGraph(entryPath, importMap, fileName) {
  const pending = [resolve(publicRoot, entryPath)];
  const visited = new Set();

  while (pending.length > 0) {
    const modulePath = pending.pop();

    if (!modulePath || visited.has(modulePath)) {
      continue;
    }

    visited.add(modulePath);

    if (!['.js', '.mjs'].includes(extname(modulePath))) {
      continue;
    }

    const source = await readFile(modulePath, 'utf8');

    for (const specifier of getStaticModuleSpecifiers(source)) {
      const resolved = resolveModulePath(specifier, modulePath, importMap, fileName);

      if (resolved) {
        await assertFile(resolved.slice(publicRoot.length + 1));
        pending.push(resolved);
      }
    }
  }
}

async function verifyImportMaps() {
  const viewerHtml = await readFile(resolve(publicRoot, 'index.html'), 'utf8');
  const workbenchHtml = await readFile(resolve(publicRoot, 'workbench.html'), 'utf8');
  const sparkHtml = await readFile(resolve(publicRoot, 'spark.html'), 'utf8');
  const viewerImportMap = parseImportMap(viewerHtml, 'index.html');
  const workbenchImportMap = parseImportMap(workbenchHtml, 'workbench.html');
  const sparkImportMap = parseImportMap(sparkHtml, 'spark.html');

  assertImport(viewerImportMap, 'playcanvas', './vendor/playcanvas/playcanvas.min.mjs', 'index.html');
  assertImport(viewerImportMap, 'three', './vendor/three/three.module.js', 'index.html');
  assertImport(viewerImportMap, 'three/addons/', './vendor/three/addons/', 'index.html');
  assertImport(viewerImportMap, '@sparkjsdev/spark', './vendor/spark/spark.module.js', 'index.html');
  assertImport(viewerImportMap, '@web3dgs/core/assets', './vendor/web3dgs/assets.js', 'index.html');
  assertImport(viewerImportMap, '@web3dgs/core/runtime', './vendor/web3dgs/runtime.js', 'index.html');

  assertImport(workbenchImportMap, 'playcanvas', './vendor/playcanvas/playcanvas.min.mjs', 'workbench.html');
  assertImport(workbenchImportMap, '@web3dgs/core/assets', './vendor/web3dgs/assets.js', 'workbench.html');
  assertImport(workbenchImportMap, '@web3dgs/core/editor', './vendor/web3dgs/editor.js', 'workbench.html');
  assertImport(workbenchImportMap, '@web3dgs/core/playcanvas', './vendor/web3dgs/playcanvas-viewer.js', 'workbench.html');
  assertImport(workbenchImportMap, '@web3dgs/core/presets', './vendor/web3dgs/presets.js', 'workbench.html');
  assertImport(workbenchImportMap, '@web3dgs/core/storage', './vendor/web3dgs/storage.js', 'workbench.html');

  assertImport(sparkImportMap, 'three', './vendor/three/three.module.js', 'spark.html');
  assertImport(sparkImportMap, 'three/addons/', './vendor/three/addons/', 'spark.html');
  assertImport(sparkImportMap, '@sparkjsdev/spark', './vendor/spark/spark.module.js', 'spark.html');
  assertImport(sparkImportMap, '@web3dgs/core/assets', './vendor/web3dgs/assets.js', 'spark.html');
  assertImport(sparkImportMap, '@web3dgs/core/editor', './vendor/web3dgs/editor.js', 'spark.html');
  assertImport(sparkImportMap, '@web3dgs/core/presets', './vendor/web3dgs/presets.js', 'spark.html');
  assertImport(sparkImportMap, '@web3dgs/core/rotation', './vendor/web3dgs/rotation.js', 'spark.html');
  assertImport(sparkImportMap, '@web3dgs/core/spark', './vendor/web3dgs/spark-viewer.js', 'spark.html');
  assertImport(sparkImportMap, '@web3dgs/core/storage', './vendor/web3dgs/storage.js', 'spark.html');

  await verifyStaticModuleGraph('viewer.js', viewerImportMap, 'index.html');
  await verifyStaticModuleGraph('app.js', workbenchImportMap, 'workbench.html');
  await verifyStaticModuleGraph('spark-app.js', sparkImportMap, 'spark.html');
}

async function verifyEntrypoints() {
  const viewerSource = await readFile(resolve(publicRoot, 'viewer.js'), 'utf8');
  const playcanvasAppSource = await readFile(resolve(publicRoot, 'app.js'), 'utf8');
  const appSource = await readFile(resolve(publicRoot, 'spark-app.js'), 'utf8');
  const librarySource = await readFile(resolve(publicRoot, 'vendor', 'web3dgs', 'index.js'), 'utf8');

  if (viewerSource.includes("from '@web3dgs/core'")) {
    throw new Error('viewer.js must use the focused runtime subpath.');
  }

  if (!viewerSource.includes("'@web3dgs/core/runtime'")) {
    throw new Error('viewer.js must import createViewerRuntime from its subpath.');
  }

  if (!viewerSource.includes('createViewerRuntime') || !viewerSource.includes('loadPlan')) {
    throw new Error('viewer.js must create a runtime and load the planned scene.');
  }

  if (playcanvasAppSource.includes("from '@web3dgs/core'")) {
    throw new Error('app.js must use focused subpath imports to avoid eager renderer dependencies.');
  }

  if (!playcanvasAppSource.includes("from '@web3dgs/core/playcanvas'")) {
    throw new Error('app.js must import the PlayCanvas viewer from its subpath.');
  }

  if (!playcanvasAppSource.includes('viewer.getState()') || !playcanvasAppSource.includes('editor.applyState')) {
    throw new Error('app.js must expose viewer state through the library API.');
  }

  if (!playcanvasAppSource.includes('createViewerEditor')) {
    throw new Error('app.js must use the shared viewer editor helper.');
  }

  if (!playcanvasAppSource.includes('createViewerPresetStore')) {
    throw new Error('app.js must use the shared viewer preset helper.');
  }

  if (!playcanvasAppSource.includes('createViewerJsonStorage')) {
    throw new Error('app.js must persist presets with the shared storage helper.');
  }

  if (!playcanvasAppSource.includes('frameSelection')) {
    throw new Error('app.js must expose the shared frame-selection helper.');
  }

  if (!playcanvasAppSource.includes('editor.loadInput')) {
    throw new Error('app.js must use the shared editor load input helper.');
  }

  if (appSource.includes("from '@web3dgs/core'")) {
    throw new Error('spark-app.js must use focused subpath imports to avoid eager PlayCanvas dependencies.');
  }

  if (!appSource.includes("from '@web3dgs/core/spark'")) {
    throw new Error('spark-app.js must import the Spark viewer from its subpath.');
  }

  if (!appSource.includes('viewer.getState()') || !appSource.includes('editor.applyState')) {
    throw new Error('spark-app.js must expose viewer state through the library API.');
  }

  if (!appSource.includes('createViewerEditor')) {
    throw new Error('spark-app.js must use the shared viewer editor helper.');
  }

  if (!appSource.includes('createViewerPresetStore')) {
    throw new Error('spark-app.js must use the shared viewer preset helper.');
  }

  if (!appSource.includes('createViewerJsonStorage')) {
    throw new Error('spark-app.js must persist presets with the shared storage helper.');
  }

  if (!appSource.includes('frameSelection')) {
    throw new Error('spark-app.js must expose the shared frame-selection helper.');
  }

  if (!appSource.includes('editor.loadInput')) {
    throw new Error('spark-app.js must use the shared editor load input helper.');
  }

  if (!librarySource.includes('createSplatLoadPlan')) {
    throw new Error('Prepared Web 3DGS library entry is missing the load planner export.');
  }

  if (!librarySource.includes("from './playcanvas-viewer.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the PlayCanvas re-export.');
  }

  if (!librarySource.includes("from './spark-viewer.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the Spark re-export.');
  }

  if (!librarySource.includes("from './state-history.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the state history re-export.');
  }

  if (!librarySource.includes("from './snapping.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the snapping re-export.');
  }

  if (!librarySource.includes("from './editor.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the editor re-export.');
  }

  if (!librarySource.includes("from './bounds.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the bounds re-export.');
  }

  if (!librarySource.includes("from './presets.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the presets re-export.');
  }

  if (!librarySource.includes("from './storage.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the storage re-export.');
  }

  if (!librarySource.includes("from './share.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the share re-export.');
  }

  if (!librarySource.includes("from './rotation.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the rotation re-export.');
  }

  if (!librarySource.includes("from './selections.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the selections re-export.');
  }

  if (!librarySource.includes("from './measurements.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the measurements re-export.');
  }

  if (!librarySource.includes("from './annotations.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the annotations re-export.');
  }

  if (!librarySource.includes("from './catalog.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the catalog re-export.');
  }

  if (!librarySource.includes("from './camera-paths.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the camera path re-export.');
  }

  if (!librarySource.includes('createViewerCameraPathPlayer')) {
    throw new Error('Prepared Web 3DGS library entry is missing the camera path player export.');
  }

  if (!librarySource.includes("from './view-sync.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the view sync re-export.');
  }

  if (!librarySource.includes("from './commands.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the commands re-export.');
  }

  if (!librarySource.includes("from './capabilities.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the capabilities re-export.');
  }

  if (!librarySource.includes("from './quality.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the quality re-export.');
  }

  if (!librarySource.includes("from './interactions.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the interactions re-export.');
  }

  if (!librarySource.includes("from './events.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the events re-export.');
  }

  if (!librarySource.includes("from './load-state.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the load state re-export.');
  }

  if (!librarySource.includes("from './session.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the session re-export.');
  }

  if (!librarySource.includes("from './runtime.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the runtime re-export.');
  }

  if (!librarySource.includes("from './tools.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the tools re-export.');
  }

  if (!librarySource.includes("from './tool-bindings.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the tool bindings re-export.');
  }

  if (!librarySource.includes("from './toolbar.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the toolbar re-export.');
  }

  if (!librarySource.includes("from './overlays.js'")) {
    throw new Error('Prepared Web 3DGS library entry is missing the overlays re-export.');
  }
}

await access(publicRoot);

for (const relativePath of [...requiredFiles, ...requiredSparkAssets]) {
  await assertFile(relativePath);
}

await verifyImportMaps();
await verifyEntrypoints();

console.log(`Verified GitHub Pages static output in ${publicRoot}`);

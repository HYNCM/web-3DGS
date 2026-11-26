import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const playcanvasSource = resolve(root, 'node_modules', 'playcanvas', 'build', 'playcanvas.min.mjs');
const vendorDir = resolve(root, 'public', 'vendor', 'playcanvas');
const playcanvasTarget = resolve(vendorDir, 'playcanvas.min.mjs');
const threeSource = resolve(root, 'node_modules', 'three', 'build', 'three.module.js');
const threeCoreSource = resolve(root, 'node_modules', 'three', 'build', 'three.core.js');
const threeVendorDir = resolve(root, 'public', 'vendor', 'three');
const threeTarget = resolve(threeVendorDir, 'three.module.js');
const threeCoreTarget = resolve(threeVendorDir, 'three.core.js');
const orbitControlsSource = resolve(root, 'node_modules', 'three', 'examples', 'jsm', 'controls', 'OrbitControls.js');
const orbitControlsVendorDir = resolve(threeVendorDir, 'addons', 'controls');
const orbitControlsTarget = resolve(orbitControlsVendorDir, 'OrbitControls.js');
const passSource = resolve(root, 'node_modules', 'three', 'examples', 'jsm', 'postprocessing', 'Pass.js');
const passVendorDir = resolve(threeVendorDir, 'addons', 'postprocessing');
const passTarget = resolve(passVendorDir, 'Pass.js');
const sparkSource = resolve(root, 'node_modules', '@sparkjsdev', 'spark', 'dist', 'spark.module.js');
const sparkSourceMap = resolve(root, 'node_modules', '@sparkjsdev', 'spark', 'dist', 'spark.module.js.map');
const sparkAssetsSourceDir = resolve(root, 'node_modules', '@sparkjsdev', 'spark', 'dist', 'assets');
const sparkVendorDir = resolve(root, 'public', 'vendor', 'spark');
const sparkAssetsVendorDir = resolve(sparkVendorDir, 'assets');
const sparkTarget = resolve(sparkVendorDir, 'spark.module.js');
const sparkSourceMapTarget = resolve(sparkVendorDir, 'spark.module.js.map');
const sourceDir = resolve(root, 'src');
const libraryVendorDir = resolve(root, 'public', 'vendor', 'web3dgs');

async function copyJavaScriptTree(sourceDirectory, targetDirectory) {
  await mkdir(targetDirectory, { recursive: true });

  const entries = await readdir(sourceDirectory, { withFileTypes: true });
  await Promise.all(entries.map(async (entry) => {
    const sourcePath = resolve(sourceDirectory, entry.name);
    const targetPath = resolve(targetDirectory, entry.name);

    if (entry.isDirectory()) {
      await copyJavaScriptTree(sourcePath, targetPath);
      return;
    }

    if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts'))) {
      await copyFile(sourcePath, targetPath);
    }
  }));
}

async function copyFilesByExtension(sourceDirectory, targetDirectory, extensions) {
  await mkdir(targetDirectory, { recursive: true });

  const entries = await readdir(sourceDirectory, { withFileTypes: true });
  await Promise.all(entries.map(async (entry) => {
    const sourcePath = resolve(sourceDirectory, entry.name);
    const targetPath = resolve(targetDirectory, entry.name);

    if (entry.isDirectory()) {
      await copyFilesByExtension(sourcePath, targetPath, extensions);
      return;
    }

    if (entry.isFile() && extensions.has(extname(entry.name))) {
      await copyFile(sourcePath, targetPath);
    }
  }));
}

await mkdir(vendorDir, { recursive: true });
await copyFile(playcanvasSource, playcanvasTarget);
await mkdir(threeVendorDir, { recursive: true });
await copyFile(threeSource, threeTarget);
await copyFile(threeCoreSource, threeCoreTarget);
await mkdir(orbitControlsVendorDir, { recursive: true });
await copyFile(orbitControlsSource, orbitControlsTarget);
await mkdir(passVendorDir, { recursive: true });
await copyFile(passSource, passTarget);
await mkdir(sparkVendorDir, { recursive: true });
await copyFile(sparkSource, sparkTarget);
await copyFile(sparkSourceMap, sparkSourceMapTarget);
await copyFilesByExtension(sparkAssetsSourceDir, sparkAssetsVendorDir, new Set(['.js', '.map']));
await copyJavaScriptTree(sourceDir, libraryVendorDir);

console.log(`Prepared GitHub Pages vendor asset: ${playcanvasTarget}`);
console.log(`Prepared GitHub Pages vendor asset: ${threeTarget}`);
console.log(`Prepared GitHub Pages vendor asset: ${threeCoreTarget}`);
console.log(`Prepared GitHub Pages vendor asset: ${orbitControlsTarget}`);
console.log(`Prepared GitHub Pages vendor asset: ${passTarget}`);
console.log(`Prepared GitHub Pages vendor asset: ${sparkTarget}`);
console.log(`Prepared GitHub Pages vendor asset: ${sparkSourceMapTarget}`);
console.log(`Prepared GitHub Pages Spark worker assets: ${sparkAssetsVendorDir}`);
console.log(`Prepared GitHub Pages library source: ${libraryVendorDir}`);

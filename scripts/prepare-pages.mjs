import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const playcanvasSource = resolve(root, 'node_modules', 'playcanvas', 'build', 'playcanvas.min.mjs');
const vendorDir = resolve(root, 'public', 'vendor', 'playcanvas');
const playcanvasTarget = resolve(vendorDir, 'playcanvas.min.mjs');

await mkdir(vendorDir, { recursive: true });
await copyFile(playcanvasSource, playcanvasTarget);

console.log(`Prepared GitHub Pages vendor asset: ${playcanvasTarget}`);

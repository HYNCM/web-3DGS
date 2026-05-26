import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(__dirname, '..', 'public');
const vendorRoot = resolve(__dirname, '..', 'node_modules', 'playcanvas', 'build');
const preferredPort = Number.parseInt(process.env.PORT ?? '5173', 10);
const host = process.env.HOST ?? '127.0.0.1';

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.wasm', 'application/wasm'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.svg', 'image/svg+xml; charset=utf-8'],
  ['.ply', 'application/octet-stream'],
  ['.sog', 'application/octet-stream'],
  ['.compressed.ply', 'application/octet-stream']
]);

function resolvePublicPath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);

  if (decoded.startsWith('/vendor/playcanvas/')) {
    const vendorPath = decoded.slice('/vendor/playcanvas/'.length);
    const absoluteVendorPath = normalize(join(vendorRoot, vendorPath));

    if (!absoluteVendorPath.startsWith(vendorRoot)) {
      return null;
    }

    return absoluteVendorPath;
  }

  const cleanPath = decoded === '/' ? '/index.html' : decoded;
  const absolutePath = normalize(join(root, cleanPath));

  if (!absolutePath.startsWith(root)) {
    return null;
  }

  return absolutePath;
}

async function handleRequest(request, response) {
  const filePath = resolvePublicPath(request.url ?? '/');

  if (!filePath) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  try {
    const fileStat = await stat(filePath);

    if (!fileStat.isFile()) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }

    const contentType = mimeTypes.get(extname(filePath)) ?? 'application/octet-stream';

    response.writeHead(200, {
      'Cache-Control': 'no-store',
      'Content-Length': fileStat.size,
      'Content-Type': contentType,
      'Cross-Origin-Embedder-Policy': 'credentialless',
      'Cross-Origin-Opener-Policy': 'same-origin'
    });

    if (request.method === 'HEAD') {
      response.end();
      return;
    }

    createReadStream(filePath).pipe(response);
  } catch (error) {
    response.writeHead(404);
    response.end('Not found');
  }
}

function createStaticServer() {
  return createServer((request, response) => {
    handleRequest(request, response).catch((error) => {
      console.error(error);
      response.writeHead(500);
      response.end('Internal server error');
    });
  });
}

async function listen(port) {
  const server = createStaticServer();

  return new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(port, host, () => {
      server.off('error', rejectListen);
      resolveListen(server);
    });
  });
}

let server;
let port = preferredPort;

for (; port < preferredPort + 20; port += 1) {
  try {
    server = await listen(port);
    break;
  } catch (error) {
    if (error.code !== 'EADDRINUSE') {
      throw error;
    }
  }
}

if (!server) {
  throw new Error(`No available port found from ${preferredPort} to ${preferredPort + 19}.`);
}

console.log(`Web 3DGS prototype running at http://${host}:${port}`);

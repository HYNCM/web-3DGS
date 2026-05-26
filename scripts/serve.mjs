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
  ['.sogs', 'application/octet-stream'],
  ['.compressed.ply', 'application/octet-stream']
]);

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader) {
    return null;
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!match) {
    return { error: true };
  }

  let start = match[1] === '' ? null : Number.parseInt(match[1], 10);
  let end = match[2] === '' ? null : Number.parseInt(match[2], 10);

  if (start === null && end === null) {
    return { error: true };
  }

  if (start === null) {
    const suffixLength = end;
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
      return { error: true };
    }
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    if (!Number.isFinite(start) || start < 0) {
      return { error: true };
    }
    if (end === null || end >= size) {
      end = size - 1;
    }
  }

  if (!Number.isFinite(end) || start >= size || end < start) {
    return { error: true };
  }

  return { start, end };
}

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
    const range = parseByteRange(request.headers.range, fileStat.size);

    if (range?.error) {
      response.writeHead(416, {
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes */${fileStat.size}`
      });
      response.end();
      return;
    }

    const start = range?.start ?? 0;
    const end = range?.end ?? fileStat.size - 1;
    const contentLength = end - start + 1;
    const headers = {
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      'Content-Length': contentLength,
      'Content-Type': contentType,
      'Cross-Origin-Embedder-Policy': 'credentialless',
      'Cross-Origin-Opener-Policy': 'same-origin'
    };

    if (range) {
      headers['Content-Range'] = `bytes ${start}-${end}/${fileStat.size}`;
    }

    response.writeHead(range ? 206 : 200, headers);

    if (request.method === 'HEAD') {
      response.end();
      return;
    }

    createReadStream(filePath, { start, end }).pipe(response);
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

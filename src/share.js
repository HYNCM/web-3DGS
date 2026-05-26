export const VIEWER_SHARE_PARAM = 'state';

function getBuffer() {
  return globalThis.Buffer;
}

function getBaseUrl() {
  return globalThis.location?.href ?? 'http://localhost/';
}

function normalizeParam(param = VIEWER_SHARE_PARAM) {
  const normalized = `${param ?? ''}`.trim();

  if (!normalized) {
    throw new Error('Viewer share state requires a non-empty query parameter name.');
  }

  return normalized;
}

function stringifyState(value) {
  try {
    const text = JSON.stringify(value);

    if (text === undefined) {
      throw new Error('State is undefined.');
    }

    return text;
  } catch (error) {
    throw new Error('Viewer share state must be JSON serializable.', { cause: error });
  }
}

function bytesToBase64(bytes) {
  const buffer = getBuffer();

  if (typeof buffer?.from === 'function') {
    return buffer.from(bytes).toString('base64');
  }

  if (typeof globalThis.btoa !== 'function') {
    throw new Error('Viewer share state requires Buffer or btoa().');
  }

  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return globalThis.btoa(binary);
}

function base64ToBytes(base64) {
  const buffer = getBuffer();

  if (typeof buffer?.from === 'function') {
    return new Uint8Array(buffer.from(base64, 'base64'));
  }

  if (typeof globalThis.atob !== 'function') {
    throw new Error('Viewer share state requires Buffer or atob().');
  }

  const binary = globalThis.atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function encodeUtf8(text) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text);
  }

  const buffer = getBuffer();

  if (typeof buffer?.from === 'function') {
    return new Uint8Array(buffer.from(text, 'utf8'));
  }

  throw new Error('Viewer share state requires TextEncoder or Buffer.');
}

function decodeUtf8(bytes) {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder().decode(bytes);
  }

  const buffer = getBuffer();

  if (typeof buffer?.from === 'function') {
    return buffer.from(bytes).toString('utf8');
  }

  throw new Error('Viewer share state requires TextDecoder or Buffer.');
}

function toBase64Url(base64) {
  return base64
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/u, '');
}

function fromBase64Url(value) {
  const normalized = `${value ?? ''}`.trim();

  if (!normalized) {
    throw new Error('Viewer share state token is empty.');
  }

  const base64 = normalized
    .replaceAll('-', '+')
    .replaceAll('_', '/');
  return base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
}

function resolveUrl(source = getBaseUrl()) {
  if (source instanceof URL) {
    return new URL(source.href);
  }

  return new URL(`${source ?? getBaseUrl()}`, getBaseUrl());
}

function getSearchParams(source) {
  if (source instanceof URLSearchParams) {
    return source;
  }

  if (source?.searchParams instanceof URLSearchParams) {
    return source.searchParams;
  }

  if (typeof source?.search === 'string' && source.href === undefined) {
    return new URLSearchParams(source.search);
  }

  return resolveUrl(source).searchParams;
}

export function encodeViewerShareState(value) {
  return toBase64Url(bytesToBase64(encodeUtf8(stringifyState(value))));
}

export function decodeViewerShareState(token) {
  try {
    return JSON.parse(decodeUtf8(base64ToBytes(fromBase64Url(token))));
  } catch (error) {
    if (/token is empty/u.test(error?.message ?? '')) {
      throw error;
    }

    throw new Error('Viewer share state could not be decoded.', { cause: error });
  }
}

export function createViewerShareUrl(value, {
  param = VIEWER_SHARE_PARAM,
  url
} = {}) {
  const nextUrl = resolveUrl(url);
  nextUrl.searchParams.set(normalizeParam(param), encodeViewerShareState(value));
  return nextUrl.toString();
}

export function hasViewerShareState(source = getBaseUrl(), {
  param = VIEWER_SHARE_PARAM
} = {}) {
  return getSearchParams(source).has(normalizeParam(param));
}

export function readViewerShareState(source = getBaseUrl(), {
  fallback = null,
  param = VIEWER_SHARE_PARAM
} = {}) {
  const token = getSearchParams(source).get(normalizeParam(param));
  return token ? decodeViewerShareState(token) : fallback;
}

export function removeViewerShareState(source = getBaseUrl(), {
  param = VIEWER_SHARE_PARAM
} = {}) {
  const nextUrl = resolveUrl(source);
  nextUrl.searchParams.delete(normalizeParam(param));
  return nextUrl.toString();
}

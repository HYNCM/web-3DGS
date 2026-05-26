export const PLAYCANVAS_SPLAT_EXTENSIONS = ['.compressed.ply', '.sog', '.ply'];
export const PLAYCANVAS_STREAMING_MANIFEST = 'lod-meta.json';
export const SPARK_SPLAT_EXTENSIONS = ['.compressed.ply', '.sog', '.ply', '.splat', '.spz', '.ksplat', '.rad'];
export const WEB3DGS_ASSET_PROFILES = ['playcanvas-streaming', 'spark-paged', 'single-file', 'unknown'];

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / (1024 ** exponent);
  const precision = exponent === 0 || value >= 100 ? 0 : 1;
  return `${value.toFixed(precision)} ${units[exponent]}`;
}

export function formatCount(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return '-';
  }

  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(2)}M`;
  }

  return value >= 1000 ? `${Math.round(value / 1000)}K` : `${value}`;
}

export function formatSplatBudget(value) {
  const numberValue = Number.parseInt(value, 10);
  return numberValue >= 1000000
    ? `${(numberValue / 1000000).toFixed(1)}M`
    : `${Math.round(numberValue / 1000)}K`;
}

export function sanitizeAssetUrl(url) {
  return `${url ?? ''}`.trim();
}

export function getAssetNameFromUrl(url, fallback = 'gsplat') {
  try {
    const parsed = new URL(url, globalThis.location?.href ?? 'http://localhost/');
    return decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() ?? fallback);
  } catch {
    return `${url}`.split('?')[0].split('/').pop() || fallback;
  }
}

export function getFileExtension(name, extensions) {
  const lowerName = getAssetNameFromUrl(name, `${name ?? ''}`).toLowerCase();
  return extensions.find((extension) => lowerName.endsWith(extension)) ?? '';
}

export function isSupportedSplatFile(file, extensions) {
  return !!file && extensions.includes(getFileExtension(file.name, extensions));
}

export function isPlayCanvasStreamingManifest(urlOrName) {
  return getAssetNameFromUrl(urlOrName, '').toLowerCase() === PLAYCANVAS_STREAMING_MANIFEST;
}

export function isRadAsset(urlOrName) {
  return getFileExtension(urlOrName, SPARK_SPLAT_EXTENSIONS) === '.rad';
}

export function getSplatAssetProfile(urlOrName) {
  const name = getAssetNameFromUrl(urlOrName, '');
  const playcanvasExtension = getFileExtension(name, PLAYCANVAS_SPLAT_EXTENSIONS);
  const sparkExtension = getFileExtension(name, SPARK_SPLAT_EXTENSIONS);

  if (isPlayCanvasStreamingManifest(name)) {
    return {
      extension: '',
      kind: 'playcanvas-streaming',
      name,
      playcanvas: {
        kind: 'streaming',
        supported: true
      },
      spark: {
        kind: 'unsupported',
        lodMode: 'off',
        supported: false
      },
      streaming: true
    };
  }

  if (sparkExtension === '.rad') {
    return {
      extension: sparkExtension,
      kind: 'spark-paged',
      name,
      playcanvas: {
        kind: 'unsupported',
        supported: false
      },
      spark: {
        kind: 'paged',
        lodMode: 'paged',
        supported: true
      },
      streaming: true
    };
  }

  if (playcanvasExtension || sparkExtension) {
    return {
      extension: sparkExtension || playcanvasExtension,
      kind: 'single-file',
      name,
      playcanvas: {
        kind: playcanvasExtension ? 'single' : 'unsupported',
        supported: !!playcanvasExtension
      },
      spark: {
        kind: sparkExtension ? 'single' : 'unsupported',
        lodMode: sparkExtension ? 'generated' : 'off',
        supported: !!sparkExtension
      },
      streaming: false
    };
  }

  return {
    extension: '',
    kind: 'unknown',
    name,
    playcanvas: {
      kind: 'unsupported',
      supported: false
    },
    spark: {
      kind: 'unsupported',
      lodMode: 'off',
      supported: false
    },
    streaming: false
  };
}

export function isStreamingSplatAsset(urlOrName) {
  return getSplatAssetProfile(urlOrName).streaming;
}

export function getRecommendedRenderer(urlOrName) {
  const profile = getSplatAssetProfile(urlOrName);

  if (profile.kind === 'playcanvas-streaming') {
    return 'playcanvas';
  }

  if (profile.spark.supported && !profile.playcanvas.supported) {
    return 'spark';
  }

  if (profile.playcanvas.supported) {
    return 'playcanvas';
  }

  return null;
}

export function createPlayCanvasSourceFromFile(file) {
  return {
    displayName: `${file.name} (${formatBytes(file.size)})`,
    file: {
      contents: new Response(file),
      filename: file.name,
      url: file.name
    },
    kind: 'local',
    name: file.name,
    shareable: false
  };
}

export function createPlayCanvasSourceFromUrl(url) {
  const cleanUrl = sanitizeAssetUrl(url);
  const name = getAssetNameFromUrl(cleanUrl, 'gsplat');
  const profile = getSplatAssetProfile(cleanUrl);

  return {
    displayName: cleanUrl,
    file: {
      filename: name,
      url: cleanUrl
    },
    kind: profile.playcanvas.kind === 'streaming' ? 'streaming' : 'single',
    name,
    shareable: true,
    url: cleanUrl
  };
}

export async function createSparkSourceFromFile(file) {
  const profile = getSplatAssetProfile(file.name);

  return {
    displayName: `${file.name} (${formatBytes(file.size)})`,
    fileBytes: new Uint8Array(await file.arrayBuffer()),
    kind: profile.spark.kind === 'paged' ? 'single' : profile.spark.kind,
    name: file.name,
    shareable: false
  };
}

export function createSparkSourceFromUrl(url) {
  const cleanUrl = sanitizeAssetUrl(url);
  const profile = getSplatAssetProfile(cleanUrl);

  return {
    displayName: cleanUrl,
    kind: profile.spark.kind,
    name: getAssetNameFromUrl(cleanUrl, 'spark-splat'),
    shareable: true,
    url: cleanUrl
  };
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PLAYCANVAS_SPLAT_EXTENSIONS,
  PLAYCANVAS_STREAMING_MANIFEST,
  SPARK_SPLAT_EXTENSIONS,
  WEB3DGS_ASSET_PROFILES,
  WEB3DGS_RENDERERS,
  createPlayCanvasSourceFromFile,
  createPlayCanvasSourceFromUrl,
  createSparkSourceFromFile,
  createSparkSourceFromUrl,
  createSplatLoadPlan,
  formatBytes,
  formatCount,
  formatSplatBudget,
  getAssetNameFromUrl,
  getFileExtension,
  getRecommendedRenderer,
  getSplatAssetProfile,
  isPlayCanvasStreamingManifest,
  isRadAsset,
  isStreamingSplatAsset,
  isSupportedSplatFile,
  sanitizeAssetUrl
} from '../src/assets.js';

test('extension lists keep compound splat extensions before shorter suffixes', () => {
  assert.equal(PLAYCANVAS_SPLAT_EXTENSIONS[0], '.compressed.ply');
  assert.equal(PLAYCANVAS_STREAMING_MANIFEST, 'lod-meta.json');
  assert.equal(SPARK_SPLAT_EXTENSIONS[0], '.compressed.ply');
  assert.deepEqual(WEB3DGS_RENDERERS, ['playcanvas', 'spark']);
  assert.equal(getFileExtension('capture.compressed.ply', SPARK_SPLAT_EXTENSIONS), '.compressed.ply');
  assert.equal(getFileExtension('capture.PLY', SPARK_SPLAT_EXTENSIONS), '.ply');
  assert.equal(getFileExtension('capture.unknown', SPARK_SPLAT_EXTENSIONS), '');
});

test('asset URL helpers sanitize labels and derive readable names', () => {
  assert.equal(sanitizeAssetUrl('  assets/city.rad?lod=1  '), 'assets/city.rad?lod=1');
  assert.equal(getAssetNameFromUrl('/assets/city%20block.rad?lod=1'), 'city block.rad');
  assert.equal(getAssetNameFromUrl('', 'fallback.sog'), 'fallback.sog');

  assert.deepEqual(createSparkSourceFromUrl('  /assets/city.rad?lod=1  '), {
    displayName: '/assets/city.rad?lod=1',
    kind: 'paged',
    name: 'city.rad',
    shareable: true,
    url: '/assets/city.rad?lod=1'
  });
});

test('asset profiles classify streaming, paged, single-file, and unknown assets', () => {
  assert.deepEqual(WEB3DGS_ASSET_PROFILES, ['playcanvas-streaming', 'spark-paged', 'single-file', 'unknown']);
  assert.deepEqual(getSplatAssetProfile('/assets/world/lod-meta.json?version=1'), {
    extension: '',
    kind: 'playcanvas-streaming',
    name: 'lod-meta.json',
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
  });
  assert.deepEqual(getSplatAssetProfile('/assets/city.rad?version=2'), {
    extension: '.rad',
    kind: 'spark-paged',
    name: 'city.rad',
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
  });
  assert.deepEqual(getSplatAssetProfile('/assets/sample.sog'), {
    extension: '.sog',
    kind: 'single-file',
    name: 'sample.sog',
    playcanvas: {
      kind: 'single',
      supported: true
    },
    spark: {
      kind: 'single',
      lodMode: 'generated',
      supported: true
    },
    streaming: false
  });
  assert.deepEqual(getSplatAssetProfile('/assets/notes.txt'), {
    extension: '',
    kind: 'unknown',
    name: 'notes.txt',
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
  });

  assert.equal(isStreamingSplatAsset('/assets/world/lod-meta.json'), true);
  assert.equal(isStreamingSplatAsset('/assets/city.rad'), true);
  assert.equal(isStreamingSplatAsset('/assets/sample.sog'), false);
  assert.equal(getRecommendedRenderer('/assets/world/lod-meta.json'), 'playcanvas');
  assert.equal(getRecommendedRenderer('/assets/city.rad'), 'spark');
  assert.equal(getRecommendedRenderer('/assets/sample.sog'), 'playcanvas');
  assert.equal(getRecommendedRenderer('/assets/notes.txt'), null);
});

test('splat load plans pick renderer, source, and viewer options for URLs', async () => {
  assert.deepEqual(await createSplatLoadPlan('/assets/world/lod-meta.json?version=1'), {
    inputType: 'url',
    profile: getSplatAssetProfile('/assets/world/lod-meta.json?version=1'),
    renderer: 'playcanvas',
    requestedRenderer: 'auto',
    shareable: true,
    source: createPlayCanvasSourceFromUrl('/assets/world/lod-meta.json?version=1'),
    streaming: true,
    url: '/assets/world/lod-meta.json?version=1',
    viewerOptions: {},
    warnings: [
      'PlayCanvas streaming manifests must serve referenced chunk files with browser CORS access.'
    ]
  });

  assert.deepEqual(await createSplatLoadPlan('/assets/city.rad'), {
    inputType: 'url',
    profile: getSplatAssetProfile('/assets/city.rad'),
    renderer: 'spark',
    requestedRenderer: 'auto',
    shareable: true,
    source: createSparkSourceFromUrl('/assets/city.rad'),
    streaming: true,
    url: '/assets/city.rad',
    viewerOptions: {
      lodMode: 'paged'
    },
    warnings: [
      'Spark RAD assets should be served over HTTP with range request support.'
    ]
  });

  assert.deepEqual(await createSplatLoadPlan('/assets/sample.sog', { renderer: 'spark' }), {
    inputType: 'url',
    profile: getSplatAssetProfile('/assets/sample.sog'),
    renderer: 'spark',
    requestedRenderer: 'spark',
    shareable: true,
    source: createSparkSourceFromUrl('/assets/sample.sog'),
    streaming: false,
    url: '/assets/sample.sog',
    viewerOptions: {
      lodMode: 'generated'
    },
    warnings: []
  });
});

test('splat load plans create local file sources and reject local streaming inputs', async () => {
  const playcanvasFile = new File([new Uint8Array([1, 2, 3])], 'room.sog');
  const sparkFile = new File([new Uint8Array([4, 5])], 'scan.spz');

  const playcanvasPlan = await createSplatLoadPlan(playcanvasFile);
  assert.equal(playcanvasPlan.inputType, 'file');
  assert.equal(playcanvasPlan.renderer, 'playcanvas');
  assert.equal(playcanvasPlan.shareable, false);
  assert.equal(playcanvasPlan.source.kind, 'local');
  assert.equal(playcanvasPlan.source.name, 'room.sog');
  assert.equal(playcanvasPlan.source.shareable, false);
  assert.deepEqual(playcanvasPlan.viewerOptions, {});
  assert.deepEqual(playcanvasPlan.warnings, []);

  const sparkPlan = await createSplatLoadPlan(sparkFile, { renderer: 'spark' });
  assert.equal(sparkPlan.inputType, 'file');
  assert.equal(sparkPlan.renderer, 'spark');
  assert.equal(sparkPlan.source.kind, 'single');
  assert.equal(sparkPlan.source.name, 'scan.spz');
  assert.deepEqual([...sparkPlan.source.fileBytes], [4, 5]);
  assert.deepEqual(sparkPlan.viewerOptions, { lodMode: 'generated' });
  assert.deepEqual(sparkPlan.warnings, [
    'Local Spark file loading is intended for single-file assets; streamed scenes should be URL-backed.'
  ]);

  await assert.rejects(
    () => createSplatLoadPlan(new File(['{}'], 'lod-meta.json')),
    /Local PlayCanvas streaming manifests require URL loading/
  );

  await assert.rejects(
    () => createSplatLoadPlan(new File([new Uint8Array([82, 65, 68, 48])], 'city.rad')),
    /Local RAD files require URL loading/
  );
});

test('splat load plans report unsupported renderer choices clearly', async () => {
  await assert.rejects(
    () => createSplatLoadPlan('/assets/city.rad', { renderer: 'playcanvas' }),
    /not supported by the PlayCanvas loader/
  );
  await assert.rejects(
    () => createSplatLoadPlan('/assets/world/lod-meta.json', { renderer: 'spark' }),
    /not supported by the Spark loader/
  );
  await assert.rejects(
    () => createSplatLoadPlan('/assets/notes.txt'),
    /Unsupported 3DGS asset type/
  );
  await assert.rejects(
    () => createSplatLoadPlan('/assets/sample.sog', { renderer: 'webgpu' }),
    /Unsupported renderer preference/
  );
});

test('PlayCanvas source helpers classify single, streaming, and local assets', () => {
  assert.equal(isPlayCanvasStreamingManifest('/assets/world/lod-meta.json?version=1'), true);
  assert.equal(isPlayCanvasStreamingManifest('/assets/world/sample.sog'), false);

  assert.deepEqual(createPlayCanvasSourceFromUrl('  /assets/sample.sog  '), {
    displayName: '/assets/sample.sog',
    file: {
      filename: 'sample.sog',
      url: '/assets/sample.sog'
    },
    kind: 'single',
    name: 'sample.sog',
    shareable: true,
    url: '/assets/sample.sog'
  });

  assert.deepEqual(createPlayCanvasSourceFromUrl('/assets/world/lod-meta.json?version=1'), {
    displayName: '/assets/world/lod-meta.json?version=1',
    file: {
      filename: 'lod-meta.json',
      url: '/assets/world/lod-meta.json?version=1'
    },
    kind: 'streaming',
    name: 'lod-meta.json',
    shareable: true,
    url: '/assets/world/lod-meta.json?version=1'
  });
});

test('format helpers produce compact user-facing labels', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');

  assert.equal(formatCount(0), '-');
  assert.equal(formatCount(1250), '1K');
  assert.equal(formatCount(2750000), '2.75M');

  assert.equal(formatSplatBudget(250000), '250K');
  assert.equal(formatSplatBudget('2500000'), '2.5M');
});

test('Spark file helpers validate supported assets and preserve local bytes', async () => {
  const file = new File([new Uint8Array([1, 2, 3, 4])], 'scan.SPZ');

  assert.equal(isSupportedSplatFile(file, SPARK_SPLAT_EXTENSIONS), true);
  assert.equal(isSupportedSplatFile(new File([], 'notes.txt'), SPARK_SPLAT_EXTENSIONS), false);
  assert.equal(isRadAsset('https://cdn.example.com/city.rad?version=2'), true);

  const source = await createSparkSourceFromFile(file);
  assert.equal(source.displayName, 'scan.SPZ (4 B)');
  assert.deepEqual([...source.fileBytes], [1, 2, 3, 4]);
  assert.equal(source.kind, 'single');
  assert.equal(source.name, 'scan.SPZ');
  assert.equal(source.shareable, false);
});

test('PlayCanvas file helpers validate supported files and preserve local file handles', () => {
  const file = new File([new Uint8Array([5, 6])], 'local.sog');
  const source = createPlayCanvasSourceFromFile(file);

  assert.equal(isSupportedSplatFile(file, PLAYCANVAS_SPLAT_EXTENSIONS), true);
  assert.equal(isSupportedSplatFile(new File([], 'scene.ksplat'), PLAYCANVAS_SPLAT_EXTENSIONS), false);
  assert.equal(source.displayName, 'local.sog (2 B)');
  assert.equal(source.file.filename, 'local.sog');
  assert.equal(source.file.url, 'local.sog');
  assert.equal(source.file.contents instanceof Response, true);
  assert.equal(source.blob, file);
  assert.equal(source.kind, 'local');
  assert.equal(source.name, 'local.sog');
  assert.equal(source.shareable, false);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PLAYCANVAS_SPLAT_EXTENSIONS,
  PLAYCANVAS_STREAMING_MANIFEST,
  SPARK_SPLAT_EXTENSIONS,
  createPlayCanvasSourceFromFile,
  createPlayCanvasSourceFromUrl,
  createSparkSourceFromFile,
  createSparkSourceFromUrl,
  formatBytes,
  formatCount,
  formatSplatBudget,
  getAssetNameFromUrl,
  getFileExtension,
  isPlayCanvasStreamingManifest,
  isRadAsset,
  isSupportedSplatFile,
  sanitizeAssetUrl
} from '../src/assets.js';

test('extension lists keep compound splat extensions before shorter suffixes', () => {
  assert.equal(PLAYCANVAS_SPLAT_EXTENSIONS[0], '.compressed.ply');
  assert.equal(PLAYCANVAS_STREAMING_MANIFEST, 'lod-meta.json');
  assert.equal(SPARK_SPLAT_EXTENSIONS[0], '.compressed.ply');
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
    name: 'city.rad',
    shareable: true,
    url: '/assets/city.rad?lod=1'
  });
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
  assert.equal(source.kind, 'local');
  assert.equal(source.name, 'local.sog');
  assert.equal(source.shareable, false);
});

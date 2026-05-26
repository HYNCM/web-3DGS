import assert from 'node:assert/strict';
import test from 'node:test';

test('package root exposes stable library entry points', async () => {
  const api = await import('@web3dgs/core');

  assert.deepEqual(Object.keys(api).sort(), [
    'PLAYCANVAS_SPLAT_EXTENSIONS',
    'SPARK_LOD_MODES',
    'SPARK_SPLAT_EXTENSIONS',
    'SparkGsplatViewer',
    'createSparkGsplatViewer',
    'createSparkSourceFromFile',
    'createSparkSourceFromUrl',
    'formatBytes',
    'formatCount',
    'formatSplatBudget',
    'getAssetNameFromUrl',
    'getFileExtension',
    'isRadAsset',
    'isSupportedSplatFile',
    'sanitizeAssetUrl'
  ]);
});

test('subpath exports expose focused API surfaces', async () => {
  const spark = await import('@web3dgs/core/spark');
  const assets = await import('@web3dgs/core/assets');

  assert.deepEqual(Object.keys(spark).sort(), [
    'SPARK_LOD_MODES',
    'SparkGsplatViewer',
    'createSparkGsplatViewer'
  ]);

  assert.equal('SparkGsplatViewer' in assets, false);
  assert.equal('SPARK_SPLAT_EXTENSIONS' in assets, true);
  assert.equal('createSparkSourceFromUrl' in assets, true);
});

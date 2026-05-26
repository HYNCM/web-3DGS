import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VIEWER_SHARE_PARAM,
  createViewerShareUrl,
  decodeViewerShareState,
  encodeViewerShareState,
  hasViewerShareState,
  readViewerShareState,
  removeViewerShareState
} from '../src/share.js';

const sampleState = {
  annotations: {
    annotations: [{
      id: 'note',
      title: '门口',
      anchor: {
        point: [1, 2, 3],
        type: 'point'
      }
    }],
    version: 1
  },
  viewer: {
    camera: {
      fov: 58,
      target: [0, 0, 0]
    },
    source: {
      url: 'assets/sample.sog'
    }
  },
  version: 1
};

test('viewer share state encodes and decodes JSON as URL-safe tokens', () => {
  const token = encodeViewerShareState(sampleState);

  assert.match(token, /^[A-Za-z0-9_-]+$/u);
  assert.deepEqual(decodeViewerShareState(token), sampleState);
  assert.equal(VIEWER_SHARE_PARAM, 'state');
});

test('viewer share state creates, reads, detects, and removes URL params', () => {
  const url = createViewerShareUrl(sampleState, {
    url: 'https://example.test/workbench?asset=sample.sog#view'
  });
  const parsed = new URL(url);

  assert.equal(parsed.origin, 'https://example.test');
  assert.equal(parsed.pathname, '/workbench');
  assert.equal(parsed.searchParams.get('asset'), 'sample.sog');
  assert.equal(parsed.hash, '#view');
  assert.equal(hasViewerShareState(url), true);
  assert.deepEqual(readViewerShareState(url), sampleState);

  const withoutState = removeViewerShareState(url);

  assert.equal(hasViewerShareState(withoutState), false);
  assert.equal(new URL(withoutState).searchParams.get('asset'), 'sample.sog');
});

test('viewer share state supports custom params and URLSearchParams', () => {
  const url = createViewerShareUrl(sampleState, {
    param: 'session',
    url: 'https://example.test/viewer'
  });
  const params = new URL(url).searchParams;

  assert.equal(hasViewerShareState(params, { param: 'session' }), true);
  assert.deepEqual(readViewerShareState(params, { param: 'session' }), sampleState);
  assert.deepEqual(readViewerShareState(params, { fallback: { empty: true } }), { empty: true });
});

test('viewer share state reports invalid input clearly', () => {
  assert.throws(() => encodeViewerShareState(undefined), /JSON serializable/);
  assert.throws(() => createViewerShareUrl(sampleState, { param: '' }), /non-empty query parameter/);
  assert.throws(() => decodeViewerShareState(''), /token is empty/);
  assert.throws(() => decodeViewerShareState('not-json'), /could not be decoded/);
});

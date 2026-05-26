import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewerRuntime } from '../src/runtime.js';

function cloneValue(value) {
  return typeof globalThis.structuredClone === 'function'
    ? globalThis.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function createCanvas() {
  return {
    getBoundingClientRect() {
      return {
        height: 100,
        left: 0,
        top: 0,
        width: 200
      };
    }
  };
}

function createEnvironment(overrides = {}) {
  return {
    canvasLimits: {
      maxHeight: 4096,
      maxPixels: 4096 * 4096,
      maxWidth: 4096
    },
    deviceMemory: 8,
    hardwareConcurrency: 8,
    mobile: false,
    secureContext: true,
    userAgent: 'Runtime test',
    webgl2: true,
    webgpu: true,
    ...overrides
  };
}

function createPlan({
  renderer = 'playcanvas',
  source = {
    displayName: 'Sample',
    name: 'sample.sog',
    url: '/assets/sample.sog'
  },
  viewerOptions = {}
} = {}) {
  return {
    inputType: 'url',
    profile: {
      kind: renderer === 'spark' ? 'spark-paged' : 'single-file'
    },
    renderer,
    requestedRenderer: 'auto',
    shareable: true,
    source,
    streaming: renderer === 'spark',
    url: source.url,
    viewerOptions,
    warnings: renderer === 'spark' ? ['Spark RAD assets should be served over HTTP with range request support.'] : []
  };
}

function createFakeViewer(renderer, options) {
  const { canvas, ...viewerOptions } = options;
  const state = {
    camera: {
      fov: 60,
      position: [0, 1, 4],
      target: [0, 0, 0]
    },
    options: cloneValue(viewerOptions),
    renderer,
    transform: {
      position: [0, 0, 0],
      scale: [1, 1, 1]
    },
    version: 1
  };

  return {
    appliedStates: [],
    canvas,
    loadedSources: [],
    options: {
      canvas,
      ...cloneValue(viewerOptions)
    },
    async applyState(nextState, applyOptions) {
      this.appliedStates.push({
        options: cloneValue(applyOptions),
        state: cloneValue(nextState)
      });
      Object.assign(state, cloneValue(nextState));
      return this.getState();
    },
    getCamera() {
      return cloneValue(state.camera);
    },
    getState() {
      return cloneValue(state);
    },
    getTransform() {
      return cloneValue(state.transform);
    },
    async load(source) {
      this.loadedSources.push(cloneValue(source));
      state.source = cloneValue(source);
      return source;
    },
    setCamera(camera) {
      state.camera = {
        ...state.camera,
        ...cloneValue(camera)
      };
      return this;
    },
    setOptions(nextOptions) {
      const { canvas: nextCanvas, ...nextViewerOptions } = nextOptions;
      this.options = {
        ...this.options,
        ...cloneValue(nextViewerOptions),
        canvas: nextCanvas ?? this.options.canvas
      };
      state.options = {
        ...state.options,
        ...cloneValue(nextViewerOptions)
      };
      return this;
    },
    setTransform(transform) {
      state.transform = {
        ...state.transform,
        ...cloneValue(transform)
      };
      return this;
    }
  };
}

test('viewer runtime creates the planned renderer and session workspace', async () => {
  const canvas = createCanvas();
  const calls = [];
  const plan = createPlan({
    renderer: 'spark',
    source: {
      displayName: 'City RAD',
      kind: 'paged',
      name: 'city.rad',
      url: '/assets/city.rad'
    },
    viewerOptions: {
      lodMode: 'paged'
    }
  });

  const runtime = await createViewerRuntime({
    canvas,
    input: '/assets/city.rad',
    environment: createEnvironment(),
    playcanvas: {
      splatBudget: 4000000
    },
    spark: {
      splatBudget: 2000000
    },
    planner: async (input, options) => {
      calls.push({ input, options });
      return plan;
    },
    createPlayCanvasViewer: async () => {
      throw new Error('PlayCanvas viewer should not be created for Spark plans.');
    },
    createSparkViewer: async (options) => createFakeViewer('spark', options)
  });

  assert.deepEqual(calls, [
    {
      input: '/assets/city.rad',
      options: {
        renderer: 'auto'
      }
    }
  ]);
  assert.equal(runtime.renderer, 'spark');
  assert.equal(runtime.capabilities.renderer, 'spark');
  assert.equal(runtime.capabilities.supported, true);
  assert.equal(runtime.plan, plan);
  assert.equal(runtime.quality, null);
  assert.equal(runtime.session.viewer, runtime.viewer);
  assert.equal(runtime.editor, runtime.session.editor);
  assert.deepEqual(runtime.warnings, plan.warnings);
  assert.deepEqual(runtime.viewer.options, {
    canvas,
    lodMode: 'paged',
    splatBudget: 2000000
  });
  assert.deepEqual(runtime.viewer.loadedSources, [plan.source]);
  assert.equal(runtime.session.getState().history.canUndo, true);
});

test('viewer runtime can create an unloaded explicit renderer without a session', async () => {
  const canvas = createCanvas();
  const runtime = await createViewerRuntime({
    canvas,
    renderer: 'playcanvas',
    session: false,
    playcanvas: {
      rendererMode: 'gpu'
    },
    createPlayCanvasViewer: async (options) => createFakeViewer('playcanvas', options),
    createSparkViewer: async () => {
      throw new Error('Spark viewer should not be created for explicit PlayCanvas runtime.');
    }
  });

  assert.equal(runtime.renderer, 'playcanvas');
  assert.equal(runtime.capabilities, null);
  assert.equal(runtime.plan, null);
  assert.equal(runtime.quality, null);
  assert.equal(runtime.session, null);
  assert.equal(runtime.editor, null);
  assert.deepEqual(runtime.warnings, []);
  assert.deepEqual(runtime.viewer.options, {
    canvas,
    rendererMode: 'gpu'
  });
  assert.deepEqual(runtime.viewer.loadedSources, []);
});

test('viewer runtime can defer planned loading', async () => {
  const canvas = createCanvas();
  const plan = createPlan({
    renderer: 'playcanvas',
    viewerOptions: {
      unified: true
    }
  });

  const runtime = await createViewerRuntime({
    canvas,
    input: '/assets/sample.sog',
    environment: createEnvironment(),
    load: false,
    planner: async () => plan,
    createPlayCanvasViewer: async (options) => createFakeViewer('playcanvas', options)
  });

  assert.equal(runtime.renderer, 'playcanvas');
  assert.equal(runtime.capabilities.renderer, 'playcanvas');
  assert.equal(runtime.quality, null);
  assert.deepEqual(runtime.viewer.options, {
    canvas,
    unified: true
  });
  assert.deepEqual(runtime.viewer.loadedSources, []);
  assert.equal(runtime.session.getState().history.canUndo, false);
});

test('viewer runtime applies opt-in quality options before explicit renderer and plan options', async () => {
  const canvas = createCanvas();
  const plan = createPlan({
    renderer: 'spark',
    source: {
      displayName: 'City RAD',
      kind: 'paged',
      name: 'city.rad',
      url: '/assets/city.rad'
    },
    viewerOptions: {
      lodMode: 'paged'
    }
  });

  const runtime = await createViewerRuntime({
    canvas,
    input: '/assets/city.rad',
    environment: createEnvironment({
      deviceMemory: 4,
      hardwareConcurrency: 4,
      mobile: true
    }),
    quality: 'auto',
    spark: {
      renderScale: 0.9,
      splatBudget: 1500000
    },
    planner: async () => plan,
    createSparkViewer: async (options) => createFakeViewer('spark', options)
  });

  assert.equal(runtime.quality.requestedQuality, 'auto');
  assert.equal(runtime.quality.quality, 'performance');
  assert.equal(runtime.quality.renderer, 'spark');
  assert.ok(runtime.warnings.some((warning) => warning.includes('Auto quality selected performance')));
  assert.deepEqual(runtime.viewer.options, {
    canvas,
    lodMode: 'paged',
    lodScale: 0.85,
    renderScale: 0.9,
    splatBudget: 1500000
  });
});

test('viewer runtime reports missing or unsupported renderer choices clearly', async () => {
  await assert.rejects(
    () => createViewerRuntime(),
    /requires a canvas/
  );

  await assert.rejects(
    () => createViewerRuntime({
      canvas: createCanvas()
    }),
    /requires input when renderer is auto/
  );

  await assert.rejects(
    () => createViewerRuntime({
      canvas: createCanvas(),
      renderer: 'webgpu'
    }),
    /Unsupported runtime renderer/
  );
});

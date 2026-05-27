function getStorageItem(storage, key) {
  if (typeof storage?.getItem === 'function') {
    return storage.getItem(key);
  }

  return storage?.[key] ?? null;
}

function setStorageItem(storage, key, value) {
  if (typeof storage?.setItem === 'function') {
    storage.setItem(key, value);
    return;
  }

  storage[key] = value;
}

function removeStorageItem(storage, key) {
  if (typeof storage?.removeItem === 'function') {
    storage.removeItem(key);
    return;
  }

  delete storage[key];
}

function resolveStorage(storage) {
  if (storage) {
    return storage;
  }

  if (typeof globalThis.localStorage !== 'undefined') {
    return globalThis.localStorage;
  }

  throw new Error('Viewer storage requires a storage adapter or global localStorage.');
}

export function createMemoryStorage(initialEntries = {}) {
  const entries = new Map(
    Object.entries(initialEntries).map(([key, value]) => [key, `${value}`])
  );

  return {
    getItem(key) {
      return entries.has(key) ? entries.get(key) : null;
    },
    removeItem(key) {
      entries.delete(key);
    },
    setItem(key, value) {
      entries.set(key, `${value}`);
    }
  };
}

export class ViewerJsonStorage {
  constructor({
    prefix = 'web3dgs:',
    storage
  } = {}) {
    this.prefix = prefix;
    this.storage = resolveStorage(storage);
  }

  getKey(key) {
    return `${this.prefix}${key}`;
  }

  load(key, fallback = null) {
    const raw = getStorageItem(this.storage, this.getKey(key));

    if (raw === null || raw === undefined || raw === '') {
      return fallback;
    }

    return JSON.parse(raw);
  }

  save(key, value) {
    setStorageItem(this.storage, this.getKey(key), JSON.stringify(value));
    return value;
  }

  remove(key) {
    removeStorageItem(this.storage, this.getKey(key));
  }

  bindStore(store, key) {
    const stored = this.load(key);

    if (stored) {
      store.import(stored, { replace: true });
    }

    const save = () => this.save(key, store.export());
    store.addEventListener('change', save);
    save();

    return () => store.removeEventListener('change', save);
  }

  bindPresetStore(store, key = 'presets') {
    return this.bindStore(store, key);
  }

  bindSelectionStore(store, key = 'selections') {
    return this.bindStore(store, key);
  }

  bindMeasurementStore(store, key = 'measurements') {
    return this.bindStore(store, key);
  }

  bindAnnotationStore(store, key = 'annotations') {
    return this.bindStore(store, key);
  }

  bindAssetCatalog(store, key = 'assets') {
    return this.bindStore(store, key);
  }

  bindCameraPathStore(store, key = 'camera-paths') {
    return this.bindStore(store, key);
  }
}

export function createViewerJsonStorage(options) {
  return new ViewerJsonStorage(options);
}

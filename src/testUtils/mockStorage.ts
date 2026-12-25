/**
 * Shared in-memory Storage and mock `window` helpers for Node `node:test` suites.
 */

export interface MemoryStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  key: (idx: number) => string | null;
  readonly length: number;
}

export function createMemoryStorage(): MemoryStorage {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    get length() {
      return store.size;
    },
  };
}

/**
 * Temporarily installs a minimal `globalThis.window` with an isolated in-memory
 * `localStorage`, timers, and stub `location`/`history`, restoring the previous
 * global value even if the callback throws or rejects.
 */
export async function withMockLocalStorage<T>(
  fn: (localStorage: MemoryStorage, sessionStorage: MemoryStorage) => T | Promise<T>
): Promise<T> {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  (globalThis as { window?: unknown }).window = {
    localStorage,
    sessionStorage,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    location: { hash: '', origin: 'http://localhost:3000', pathname: '/', search: '' },
    history: { replaceState: () => {} },
  };
  try {
    return await fn(localStorage, sessionStorage);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
}

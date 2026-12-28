const STALE_CHUNK_RELOAD_KEY = 'rbw.staleChunkReloadAt';
const STALE_CHUNK_RELOAD_COOLDOWN_MS = 15_000;
const SW_CONTROLLER_RELOAD_KEY = 'rbw.swControllerReloadAt';
const SW_CONTROLLER_RELOAD_COOLDOWN_MS = 15_000;
export const SW_FRESH_LOAD_GRACE_MS = 10_000;

const STALE_CHUNK_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'error loading dynamically imported module',
  'chunkloaderror',
  'loading chunk',
  'unable to preload css',
] as const;

let preloadErrorListenerInstalled = false;

export interface SwControllerContainerLike {
  readonly controller: unknown;
  addEventListener(type: 'controllerchange', listener: () => void): void;
}

function defaultReload(): void {
  if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
    window.location.reload();
  }
}

function extractErrorText(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) {
    return `${error.name} ${error.message}`;
  }
  if (error && typeof error === 'object') {
    const record = error as { name?: unknown; message?: unknown };
    const name = typeof record.name === 'string' ? record.name : '';
    const message = typeof record.message === 'string' ? record.message : '';
    return `${name} ${message}`.trim();
  }
  return '';
}

/**
 * Detects Vite, browser ESM, and bundler dynamic-import / CSS preload failures
 * typically caused by deploy skew when a cached index.html references an old hash.
 */
export function isStaleChunkLoadError(error: unknown): boolean {
  const text = extractErrorText(error).toLowerCase();
  if (!text) return false;
  return STALE_CHUNK_ERROR_PATTERNS.some((pattern) => text.includes(pattern));
}

function resolveDefaultStorage(): Storage | undefined {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Restricted storage environment (e.g. sandboxed iframe or private mode)
  }
  return undefined;
}

function tryCooldownedReload(
  storageKey: string,
  cooldownMs: number,
  storage: Storage | undefined,
  nowMs: number,
  reload: () => void
): boolean {
  if (!storage) return false;

  try {
    const rawLastReload = storage.getItem(storageKey);
    if (rawLastReload !== null) {
      const lastReloadAt = Number(rawLastReload);
      if (
        Number.isFinite(lastReloadAt) &&
        nowMs - lastReloadAt >= 0 &&
        nowMs - lastReloadAt < cooldownMs
      ) {
        return false;
      }
    }

    storage.setItem(storageKey, String(nowMs));
  } catch {
    // If sessionStorage cannot persist the cooldown guard, do not risk a reload loop.
    return false;
  }

  reload();
  return true;
}

/**
 * Performs a loop-safe page reload to recover from stale hashed chunks.
 * Uses a sessionStorage cooldown timestamp so it reloads at most once per 15s,
 * preventing infinite reload loops when the user is genuinely offline.
 */
export function tryRecoverStaleChunkReload(
  storage: Storage | undefined = resolveDefaultStorage(),
  nowMs: number = Date.now(),
  reload: () => void = defaultReload
): boolean {
  return tryCooldownedReload(
    STALE_CHUNK_RELOAD_KEY,
    STALE_CHUNK_RELOAD_COOLDOWN_MS,
    storage,
    nowMs,
    reload
  );
}

function resolveDefaultPageAgeMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : SW_FRESH_LOAD_GRACE_MS;
}

/**
 * Performs a one-shot, loop-safe page reload when an updated Service Worker
 * replaces an already-active controller (`hadController === true`).
 * Never reloads on first visit (`hadController === false`), skips reloading
 * during the fresh-load grace window (`pageAgeMs < SW_FRESH_LOAD_GRACE_MS`)
 * since navigation requests are network-first, and enforces a 15s
 * sessionStorage cooldown (`rbw.swControllerReloadAt`).
 */
export function tryReloadOnSwControllerChange(
  hadController: boolean,
  storage: Storage | undefined = resolveDefaultStorage(),
  nowMs: number = Date.now(),
  reload: () => void = defaultReload,
  pageAgeMs: number = resolveDefaultPageAgeMs()
): boolean {
  if (!hadController) return false;
  if (typeof pageAgeMs === 'number' && pageAgeMs < SW_FRESH_LOAD_GRACE_MS) {
    return false;
  }
  return tryCooldownedReload(
    SW_CONTROLLER_RELOAD_KEY,
    SW_CONTROLLER_RELOAD_COOLDOWN_MS,
    storage,
    nowMs,
    reload
  );
}

/**
 * Attaches a loop-safe `controllerchange` listener to a ServiceWorkerContainer
 * so newly deployed Service Workers hand off cleanly without reloading on first visit
 * or double-reloading immediately after a fresh network-first navigation.
 */
export function attachSwControllerChangeReload(
  serviceWorker: SwControllerContainerLike,
  options?: {
    storage?: Storage | undefined;
    now?: () => number;
    reload?: () => void;
    getPageAgeMs?: () => number;
  }
): void {
  const hadController = Boolean(serviceWorker.controller);
  const getPageAgeMs = options?.getPageAgeMs ?? resolveDefaultPageAgeMs;
  let reloaded = false;

  serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    const didReload = tryReloadOnSwControllerChange(
      hadController,
      options && 'storage' in options ? options.storage : resolveDefaultStorage(),
      options?.now ? options.now() : Date.now(),
      options?.reload ?? defaultReload,
      getPageAgeMs()
    );
    if (didReload) {
      reloaded = true;
    }
  });
}

/**
 * Registers Vite's global `vite:preloadError` listener once at app startup so
 * stale dynamic imports or CSS preloads self-heal automatically on first hit.
 */
export function installVitePreloadErrorRecovery(): void {
  if (preloadErrorListenerInstalled || typeof window === 'undefined') return;
  preloadErrorListenerInstalled = true;

  window.addEventListener('vite:preloadError', (event) => {
    if (tryRecoverStaleChunkReload()) {
      event.preventDefault();
    }
  });
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  attachSwControllerChangeReload,
  isStaleChunkLoadError,
  SW_FRESH_LOAD_GRACE_MS,
  tryRecoverStaleChunkReload,
  tryReloadOnSwControllerChange,
} from './chunkLoadRecovery.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('isStaleChunkLoadError detects Chrome, Safari, Firefox, bundler, and CSS preload chunk failures', () => {
  assert.equal(
    isStaleChunkLoadError(
      new TypeError('Failed to fetch dynamically imported module: https://app.example/assets/Foo-abc123.js')
    ),
    true
  );
  assert.equal(
    isStaleChunkLoadError(new TypeError('Importing a module script failed.')),
    true
  );
  assert.equal(
    isStaleChunkLoadError(
      new TypeError('error loading dynamically imported module: https://app.example/assets/Bar-def456.js')
    ),
    true
  );
  assert.equal(
    isStaleChunkLoadError(new Error('Unable to preload CSS for /assets/style-123456.css')),
    true
  );

  const chunkErr = new Error('Loading chunk 42 failed.');
  chunkErr.name = 'ChunkLoadError';
  assert.equal(isStaleChunkLoadError(chunkErr), true);
  assert.equal(isStaleChunkLoadError({ name: 'ChunkLoadError', message: 'timeout' }), true);
});

test('isStaleChunkLoadError returns false for unrelated runtime errors and non-errors', () => {
  assert.equal(isStaleChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'id')")), false);
  assert.equal(isStaleChunkLoadError(new SyntaxError('Unexpected token < in JSON at position 0')), false);
  assert.equal(isStaleChunkLoadError(new ReferenceError('foo is not defined')), false);
  assert.equal(isStaleChunkLoadError(null), false);
  assert.equal(isStaleChunkLoadError(undefined), false);
  assert.equal(isStaleChunkLoadError({}), false);
});

test('tryRecoverStaleChunkReload reloads once, blocks within 15s cooldown, and allows reload after 15s', () => {
  const storage = createMemoryStorage();
  let reloadCount = 0;
  const triggerReload = () => {
    reloadCount += 1;
  };

  assert.equal(tryRecoverStaleChunkReload(storage, 100_000, triggerReload), true);
  assert.equal(reloadCount, 1);
  assert.equal(storage.getItem('rbw.staleChunkReloadAt'), '100000');

  // Blocked immediately and right before the 15s cooldown expires
  assert.equal(tryRecoverStaleChunkReload(storage, 100_001, triggerReload), false);
  assert.equal(tryRecoverStaleChunkReload(storage, 114_999, triggerReload), false);
  assert.equal(reloadCount, 1);

  // Allowed again once 15s has elapsed
  assert.equal(tryRecoverStaleChunkReload(storage, 115_000, triggerReload), true);
  assert.equal(reloadCount, 2);
  assert.equal(storage.getItem('rbw.staleChunkReloadAt'), '115000');
});

test('tryRecoverStaleChunkReload returns false safely when storage is unavailable', () => {
  let reloadCount = 0;
  assert.equal(
    tryRecoverStaleChunkReload(undefined, 100_000, () => {
      reloadCount += 1;
    }),
    false
  );
  assert.equal(reloadCount, 0);
});

test('tryReloadOnSwControllerChange never reloads on first visit, reloads once on update, and enforces 15s cooldown', () => {
  const storage = createMemoryStorage();
  let reloadCount = 0;
  const triggerReload = () => {
    reloadCount += 1;
  };

  // First visit (no prior controller): never reloads and does not write cooldown key
  assert.equal(tryReloadOnSwControllerChange(false, storage, 200_000, triggerReload), false);
  assert.equal(reloadCount, 0);
  assert.equal(storage.getItem('rbw.swControllerReloadAt'), null);

  // Returning tab with existing controller: reloads once and persists timestamp
  const stalePageAgeMs = SW_FRESH_LOAD_GRACE_MS + 1000;
  assert.equal(tryReloadOnSwControllerChange(true, storage, 200_000, triggerReload, stalePageAgeMs), true);
  assert.equal(reloadCount, 1);
  assert.equal(storage.getItem('rbw.swControllerReloadAt'), '200000');

  // Loop-safe within 15s cooldown
  assert.equal(tryReloadOnSwControllerChange(true, storage, 200_500, triggerReload, stalePageAgeMs), false);
  assert.equal(tryReloadOnSwControllerChange(true, storage, 214_999, triggerReload, stalePageAgeMs), false);
  assert.equal(reloadCount, 1);

  // Allowed again once 15s has elapsed
  assert.equal(tryReloadOnSwControllerChange(true, storage, 215_000, triggerReload, stalePageAgeMs), true);
  assert.equal(reloadCount, 2);
  assert.equal(storage.getItem('rbw.swControllerReloadAt'), '215000');

  // Fails safely when storage is unavailable
  assert.equal(tryReloadOnSwControllerChange(true, undefined, 230_000, triggerReload, stalePageAgeMs), false);
  assert.equal(reloadCount, 2);
});

test('tryReloadOnSwControllerChange skips reload during fresh-load grace window and reloads stale tabs', () => {
  const storage = createMemoryStorage();
  let reloadCount = 0;
  const triggerReload = () => {
    reloadCount += 1;
  };

  // Freshly loaded tab (e.g. 1.2s after user pressed F5): skip redundant second reload
  assert.equal(tryReloadOnSwControllerChange(true, storage, 300_000, triggerReload, 1_200), false);
  assert.equal(reloadCount, 0);
  assert.equal(storage.getItem('rbw.swControllerReloadAt'), null);

  // Stale tab (30s old): reload once and respect 15s cooldown
  assert.equal(tryReloadOnSwControllerChange(true, storage, 300_000, triggerReload, 30_000), true);
  assert.equal(reloadCount, 1);
  assert.equal(storage.getItem('rbw.swControllerReloadAt'), '300000');
  assert.equal(tryReloadOnSwControllerChange(true, storage, 310_000, triggerReload, 30_000), false);
  assert.equal(reloadCount, 1);
});

test('attachSwControllerChangeReload is one-shot per page and ignores controllerchange on first visit', () => {
  // First visit: controller is null at registration time
  const firstVisitListeners: Array<() => void> = [];
  const firstVisitStorage = createMemoryStorage();
  let firstVisitReloads = 0;
  attachSwControllerChangeReload(
    {
      controller: null,
      addEventListener: (_type, listener) => firstVisitListeners.push(listener),
    },
    {
      storage: firstVisitStorage,
      now: () => 500_000,
      reload: () => {
        firstVisitReloads += 1;
      },
    }
  );
  assert.equal(firstVisitListeners.length, 1);
  firstVisitListeners[0]();
  assert.equal(firstVisitReloads, 0);

  // Update handoff: controller was already active, multiple controllerchange events still reload once
  const updateListeners: Array<() => void> = [];
  const updateStorage = createMemoryStorage();
  let updateReloads = 0;
  let now = 600_000;
  attachSwControllerChangeReload(
    {
      controller: { scriptURL: '/sw.js' },
      addEventListener: (_type, listener) => updateListeners.push(listener),
    },
    {
      storage: updateStorage,
      now: () => now,
      reload: () => {
        updateReloads += 1;
      },
      getPageAgeMs: () => SW_FRESH_LOAD_GRACE_MS + 1000,
    }
  );
  assert.equal(updateListeners.length, 1);
  updateListeners[0]();
  now += 60_000;
  updateListeners[0]();
  assert.equal(updateReloads, 1);
});

test('usePwaInstallUpdate wires attachSwControllerChangeReload before registering /sw.js', () => {
  const hookPath = path.join(process.cwd(), 'src', 'hooks', 'usePwaInstallUpdate.ts');
  const source = fs.readFileSync(hookPath, 'utf8');
  assert.match(source, /attachSwControllerChangeReload\(navigator\.serviceWorker\)/);
  assert.match(source, /navigator\.serviceWorker\.register\('\/sw\.js'\)/);
});

test('public/sw.js guards /assets/ against text/html SPA fallback poisoning on both cache hits and network fetches', () => {
  const swPath = path.join(process.cwd(), 'public', 'sw.js');
  const sw = fs.readFileSync(swPath, 'utf8');

  assert.match(sw, /const contentType = \(res\.headers\.get\('content-type'\) \|\| ''\)\.toLowerCase\(\);/);
  assert.match(sw, /url\.pathname\.startsWith\('\/assets\/'\)\s*&&\s*contentType\.includes\('text\/html'\)/);
  assert.match(sw, /new Response\('Stale asset not found',\s*\{[\s\S]*status:\s*404/);
  assert.match(sw, /cachedContentType\.includes\('text\/html'\)/);
  assert.match(sw, /cache\.delete\(request\)/);
});

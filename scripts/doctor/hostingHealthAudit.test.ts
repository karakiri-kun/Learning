import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  HOSTING_MAX_SINGLE_ASSET_BYTES,
  auditEdgeAiHandlerLaw,
  auditHostingAndServerHealth,
  auditIndexedDbRegistryCompleteness,
  auditProgressIndexedDbDurability,
} from './hostingHealthAudit.ts';
import { createRepoSnapshot } from './repoSnapshot.ts';

function createTempRepo(files: Record<string, string | Buffer>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-hosting-audit-'));
  for (const [relPath, content] of Object.entries(files)) {
    const full = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return dir;
}

const VALID_WRANGLER = JSON.stringify({
  name: 'mastery-workbench',
  main: 'worker/index.ts',
  assets: {
    directory: './dist',
    not_found_handling: 'single-page-application',
    binding: 'ASSETS',
    run_worker_first: ['/api/*'],
  },
  observability: { enabled: true },
});

const VALID_WORKER_INDEX = `
  import { createWorkerRateLimiter } from './rateLimit.ts';
  import { isSameOriginRequest } from './types.ts';
  export function createWorkerHandler() {
    const limiter = createWorkerRateLimiter({ windowMs: 1000, maxRequests: 10 });
    return {
      async fetch(req: Request) {
        if (req.url.endsWith('/api/health')) {
          return new Response('{}', { headers: { 'Cache-Control': 'no-store' } });
        }
        if (!isSameOriginRequest(req)) return new Response('', { status: 403 });
        if (!limiter.check('ip').allowed) return new Response('', { status: 429 });
        return new Response('ok');
      },
    };
  }
`;

const VALID_SERVER_HEALTH = `
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, ready: true });
  });
`;

test('auditHostingAndServerHealth passes against the live repository', () => {
  const result = auditHostingAndServerHealth(process.cwd());
  assert.deepEqual(result.issues, []);
});

test('auditHostingAndServerHealth catches a dist asset exceeding 10 MiB', () => {
  const tempDir = createTempRepo({
    'wrangler.jsonc': VALID_WRANGLER,
    'worker/index.ts': VALID_WORKER_INDEX,
    'server.ts': VALID_SERVER_HEALTH,
    'dist/assets/huge.wasm': Buffer.alloc(HOSTING_MAX_SINGLE_ASSET_BYTES + 1024),
  });
  try {
    const result = auditHostingAndServerHealth(tempDir);
    assert.equal(result.checkedDistFiles, 1);
    assert.ok(result.issues.some((i) => i.includes('dist/assets/huge.wasm')));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('auditHostingAndServerHealth catches broken wrangler.jsonc config', () => {
  const tempDir = createTempRepo({
    'wrangler.jsonc': JSON.stringify({
      main: 'worker/index.ts',
      assets: {
        directory: './dist',
        not_found_handling: 'none',
        run_worker_first: [],
      },
      observability: { enabled: false },
    }),
    'worker/index.ts': VALID_WORKER_INDEX,
    'server.ts': VALID_SERVER_HEALTH,
  });
  try {
    const result = auditHostingAndServerHealth(tempDir);
    assert.ok(result.issues.some((i) => i.includes('not_found_handling')));
    assert.ok(result.issues.some((i) => i.includes('run_worker_first')));
    assert.ok(result.issues.some((i) => i.includes('observability.enabled')));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('auditHostingAndServerHealth catches worker handler calling fetchImpl without AbortSignal', () => {
  const tempDir = createTempRepo({
    'wrangler.jsonc': VALID_WRANGLER,
    'worker/index.ts': VALID_WORKER_INDEX,
    'worker/leakyHandler.ts': `export async function callUpstream(fetchImpl: typeof fetch) { return fetchImpl('https://example.com'); }`,
    'server.ts': VALID_SERVER_HEALTH,
  });
  try {
    const result = auditHostingAndServerHealth(tempDir);
    assert.ok(result.issues.some((i) => i.includes('worker/leakyHandler.ts')));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('auditHostingAndServerHealth catches client src/utils/ fetch without timeout and allows AbortSignal.timeout', () => {
  const leakyDir = createTempRepo({
    'wrangler.jsonc': VALID_WRANGLER,
    'worker/index.ts': VALID_WORKER_INDEX,
    'server.ts': VALID_SERVER_HEALTH,
    'src/utils/leakyClient.ts': `export async function load() { return fetch('https://example.com'); }`,
  });
  const safeDir = createTempRepo({
    'wrangler.jsonc': VALID_WRANGLER,
    'worker/index.ts': VALID_WORKER_INDEX,
    'server.ts': VALID_SERVER_HEALTH,
    'src/utils/safeClient.ts': `export async function load() { return fetch('https://example.com', { signal: AbortSignal.timeout(5000) }); }`,
  });
  try {
    const leaky = auditHostingAndServerHealth(leakyDir);
    assert.ok(leaky.issues.some((i) => i.includes('src/utils/leakyClient.ts')));
    const safe = auditHostingAndServerHealth(safeDir);
    assert.deepEqual(safe.issues, []);
  } finally {
    fs.rmSync(leakyDir, { recursive: true, force: true });
    fs.rmSync(safeDir, { recursive: true, force: true });
  }
});

test('auditHostingAndServerHealth catches missing no-store on /api/health', () => {
  const tempDir = createTempRepo({
    'wrangler.jsonc': VALID_WRANGLER,
    'worker/index.ts': VALID_WORKER_INDEX.replace('no-store', 'public, max-age=60'),
    'server.ts': VALID_SERVER_HEALTH,
  });
  try {
    const result = auditHostingAndServerHealth(tempDir);
    assert.ok(result.issues.some((i) => i.includes('no-store')));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('auditHostingAndServerHealth enforces Worker terminate() disposal in src/', () => {
  const leakyDir = createTempRepo({
    'wrangler.jsonc': VALID_WRANGLER,
    'worker/index.ts': VALID_WORKER_INDEX,
    'server.ts': VALID_SERVER_HEALTH,
    'src/utils/leakyWorker.ts': `export function start() { return new Worker('./w.js'); }`,
  });
  const safeDir = createTempRepo({
    'wrangler.jsonc': VALID_WRANGLER,
    'worker/index.ts': VALID_WORKER_INDEX,
    'server.ts': VALID_SERVER_HEALTH,
    'src/utils/safeWorker.ts': `export function start() { const w = new Worker('./w.js'); return () => w.terminate(); }`,
  });
  try {
    const leaky = auditHostingAndServerHealth(leakyDir);
    assert.ok(leaky.issues.some((i) => i.includes('src/utils/leakyWorker.ts')));
    const safe = auditHostingAndServerHealth(safeDir);
    assert.deepEqual(safe.issues, []);
  } finally {
    fs.rmSync(leakyDir, { recursive: true, force: true });
    fs.rmSync(safeDir, { recursive: true, force: true });
  }
});

test('auditEdgeAiHandlerLaw rejects missing 503 or 429/3021 handling and passes when present', () => {
  const missing503Dir = createTempRepo({
    'worker/aiHandler.ts': `
      const MAX_BODY_BYTES = 32 * 1024;
      export async function handleAi(fetchImpl: typeof fetch) {
        await fetchImpl('https://barlmjebqylivgtqsury.supabase.co/auth/v1/user', { signal: AbortSignal.timeout(5000) });
        return new Response('rate limited', { status: 429 });
      }
    `,
  });
  const missingQuotaDir = createTempRepo({
    'worker/aiHandler.ts': `
      const MAX_BODY_BYTES = 32 * 1024;
      export async function handleAi(fetchImpl: typeof fetch) {
        await fetchImpl('https://barlmjebqylivgtqsury.supabase.co/auth/v1/user', { signal: AbortSignal.timeout(5000) });
        return new Response('unavailable', { status: 503 });
      }
    `,
  });
  const validDir = createTempRepo({
    'worker/aiHandler.ts': `
      const MAX_BODY_BYTES = 32 * 1024;
      export async function handleAi(env: { AI?: unknown }, fetchImpl: typeof fetch) {
        if (!env.AI) return new Response('unavailable', { status: 503 });
        await fetchImpl('https://barlmjebqylivgtqsury.supabase.co/auth/v1/user', { signal: AbortSignal.timeout(5000) });
        return new Response('quota exceeded 3021', { status: 429 });
      }
    `,
  });
  try {
    const missing503 = auditEdgeAiHandlerLaw(createRepoSnapshot(missing503Dir));
    assert.ok(missing503.some((i) => i.includes('503')));
    const missingQuota = auditEdgeAiHandlerLaw(createRepoSnapshot(missingQuotaDir));
    assert.ok(missingQuota.some((i) => i.includes('3021 / 429')));
    const valid = auditEdgeAiHandlerLaw(createRepoSnapshot(validDir));
    assert.deepEqual(valid, []);
  } finally {
    fs.rmSync(missing503Dir, { recursive: true, force: true });
    fs.rmSync(missingQuotaDir, { recursive: true, force: true });
    fs.rmSync(validDir, { recursive: true, force: true });
  }
});

test('auditIndexedDbRegistryCompleteness catches unregistered shadow databases and passes registered ones', () => {
  const shadowDir = createTempRepo({
    'src/utils/storageRegistry.ts': `
      export const STORAGE_REGISTRY = [
        { key: 'registered-db', backend: 'indexedDB', category: 'progress', owner: 'testDb' },
      ] as const;
    `,
    'src/utils/shadowDb.ts': `
      export function openShadow() {
        return indexedDB.open('shadow-db', 1);
      }
    `,
  });
  const validDir = createTempRepo({
    'src/utils/storageRegistry.ts': `
      export const STORAGE_REGISTRY = [
        { key: 'registered-db', backend: 'indexedDB', category: 'progress', owner: 'testDb' },
      ] as const;
    `,
    'src/utils/goodDb.ts': `
      const DB_NAME = 'registered-db';
      export function openGood() {
        return indexedDB.open(DB_NAME, 1);
      }
    `,
  });
  try {
    const shadowIssues = auditIndexedDbRegistryCompleteness(createRepoSnapshot(shadowDir));
    assert.ok(shadowIssues.some((i) => i.includes('Zero-Shadow Storage violation') && i.includes('shadow-db')));
    const validIssues = auditIndexedDbRegistryCompleteness(createRepoSnapshot(validDir));
    assert.deepEqual(validIssues, []);
  } finally {
    fs.rmSync(shadowDir, { recursive: true, force: true });
    fs.rmSync(validDir, { recursive: true, force: true });
  }
});

test('auditHostingAndServerHealth discovers data-network-dependent components and requires useNetworkStatus', () => {
  const tempDir = createTempRepo({
    'wrangler.jsonc': VALID_WRANGLER,
    'worker/index.ts': VALID_WORKER_INDEX,
    'server.ts': VALID_SERVER_HEALTH,
    'src/hooks/useNetworkStatus.ts': `export function useNetworkStatus() { return { isOffline: false }; }`,
    'src/components/demo/NewOnlinePanel.tsx': `export const NewOnlinePanel = () => <div data-network-dependent="true">online</div>;`,
  });
  try {
    const result = auditHostingAndServerHealth(tempDir);
    assert.ok(result.issues.some((i) => i.includes('NewOnlinePanel.tsx') && i.includes('useNetworkStatus')));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('auditProgressIndexedDbDurability enforces persist, tx.onabort, and non-silent catches', () => {
  const registry = `
    export const STORAGE_REGISTRY = [
      { key: 'user-progress-db', backend: 'indexedDB', category: 'progress', owner: 'testDb' },
    ] as const;
  `;
  const missingPersistDir = createTempRepo({
    'src/utils/storageRegistry.ts': registry,
    'src/utils/badPersistDb.ts': `
      const DB_NAME = 'user-progress-db';
      export async function save(v: unknown) {
        const db = await indexedDB.open(DB_NAME, 1);
        const tx = db.transaction('s', 'readwrite');
        tx.objectStore('s').put(v);
        tx.onabort = () => {};
      }
    `,
  });
  const missingAbortDir = createTempRepo({
    'src/utils/storageRegistry.ts': registry,
    'src/utils/badAbortDb.ts': `
      const DB_NAME = 'user-progress-db';
      export async function save(v: unknown) {
        void navigator.storage?.persist?.();
        const db = await indexedDB.open(DB_NAME, 1);
        const tx = db.transaction('s', 'readwrite');
        tx.objectStore('s').put(v);
      }
    `,
  });
  const silentCatchDir = createTempRepo({
    'src/utils/storageRegistry.ts': registry,
    'src/utils/badCatchDb.ts': `
      const DB_NAME = 'user-progress-db';
      export async function save(v: unknown) {
        void navigator.storage?.persist?.();
        try {
          const db = await indexedDB.open(DB_NAME, 1);
          const tx = db.transaction('s', 'readwrite');
          tx.objectStore('s').put(v);
          tx.onabort = () => {};
        } catch {
          // swallowed
        }
      }
    `,
  });
  const validDir = createTempRepo({
    'src/utils/storageRegistry.ts': registry,
    'src/utils/goodDb.ts': `
      const DB_NAME = 'user-progress-db';
      export async function save(v: unknown) {
        void navigator.storage?.persist?.();
        const db = await indexedDB.open(DB_NAME, 1);
        const tx = db.transaction('s', 'readwrite');
        tx.objectStore('s').put(v);
        tx.onerror = () => {};
        tx.onabort = () => {};
      }
    `,
  });
  try {
    assert.ok(auditProgressIndexedDbDurability(createRepoSnapshot(missingPersistDir)).some((i) => i.includes('navigator.storage?.persist')));
    assert.ok(auditProgressIndexedDbDurability(createRepoSnapshot(missingAbortDir)).some((i) => i.includes('tx.onabort')));
    assert.ok(auditProgressIndexedDbDurability(createRepoSnapshot(silentCatchDir)).some((i) => i.includes('empty catch block')));
    assert.deepEqual(auditProgressIndexedDbDurability(createRepoSnapshot(validDir)), []);
  } finally {
    fs.rmSync(missingPersistDir, { recursive: true, force: true });
    fs.rmSync(missingAbortDir, { recursive: true, force: true });
    fs.rmSync(silentCatchDir, { recursive: true, force: true });
    fs.rmSync(validDir, { recursive: true, force: true });
  }
});

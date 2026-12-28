import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  HOSTING_MAX_SINGLE_ASSET_BYTES,
  auditHostingAndServerHealth,
} from './hostingHealthAudit.ts';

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

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CODE_COVERAGE_MANIFEST,
  runPlatformRuntimeAudit,
} from './platformRuntimeAudit.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-platform-runtime-audit-'));
  try {
    setup(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function writeFile(root: string, relPath: string, content: string): void {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

function seedValidPlatformRepo(dir: string): void {
  writeFile(
    dir,
    'scripts/curriculum-doctor.mjs',
    Array.from({ length: 20 }, (_, i) => `console.log(\`  [${i}] Check ${i}: PASS\`);`).join('\n')
  );
  writeFile(dir, 'docs/DESIGN_STANDARD.md', '# Design Standard\n');
  writeFile(dir, 'docs/PLATFORM_RUNTIME_STANDARD.md', '# Platform Standard\n');
  writeFile(dir, 'docs/CODE_ARCHITECTURE_STANDARD.md', '# Code Architecture Standard\n');
  writeFile(dir, 'src/utils/helper.ts', 'export const ok = true;\n');
  writeFile(
    dir,
    'src/utils/storageRegistry.ts',
    "export const STORAGE_REGISTRY = [{ key: 'rbw.activeCourseId.v1', backend: 'localStorage', category: 'progress', owner: 'useCourseHub' }, { key: 'rbw_ai_capability_metrics_v1', backend: 'localStorage', category: 'progress', owner: 'src/utils/ai/aiCapabilityMetrics.ts' }] as const;\n"
  );
  writeFile(
    dir,
    'src/utils/ai/aiCapabilityMetrics.ts',
    'export function recordAiCapabilitySample() {}\nexport function summarizeAiCapabilities() {}\n'
  );
  writeFile(
    dir,
    'src/utils/ai/localLlmClient.ts',
    "export const DEFAULT_LOCAL_AI_CONFIG = { mode: 'auto' } as const;\n"
  );
  writeFile(
    dir,
    'src/utils/ai/aiCoachRouter.ts',
    'export function resolveAutoAiRouteChain() { return ["edge"]; }\n'
  );
  writeFile(
    dir,
    'src/utils/ai/webGpuLlmClient.ts',
    "export const WEBGPU_MAX_CONTEXT_TOKENS = 4096;\nexport const WEBGPU_MODEL_TIERS = { e2b: { modelId: 'onnx-community/gemma-4-E2B-it-ONNX' }, e4b: { modelId: 'onnx-community/gemma-4-E4B-it-ONNX' } };\nexport async function clearWebGpuModelCache() { return { cleared: false, deletedEntries: 0 }; }\n"
  );
  writeFile(
    dir,
    'src/utils/ai/webGpuWorkerClient.ts',
    "import { probeWebGpuCapability, registerWebGpuRuntime } from './webGpuLlmClient.ts';\nexport async function init() { await probeWebGpuCapability(); registerWebGpuRuntime(null); }\n"
  );
  writeFile(
    dir,
    'supabase/migrations/001_init.sql',
    [
      'create table if not exists public.user_profiles (id uuid primary key);',
      'alter table public.user_profiles enable row level security;',
      'create or replace function public.is_member() returns boolean language sql security definer set search_path = \'\' as $$ select true; $$;',
    ].join('\n')
  );
  writeFile(
    dir,
    'public/_headers',
    '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=()\n'
  );
  writeFile(
    dir,
    'public/sw.js',
    'if (url.pathname.startsWith("/assets/") && contentType.includes("text/html")) { return new Response("", { status: 404 }); }\n'
  );
  writeFile(
    dir,
    'wrangler.jsonc',
    JSON.stringify({
      main: 'worker/index.ts',
      assets: {
        directory: './dist',
        not_found_handling: 'single-page-application',
        run_worker_first: ['/api/*'],
      },
      observability: { enabled: true },
    })
  );
  writeFile(
    dir,
    'worker/aiHandler.ts',
    [
      'export const MAX_BODY_BYTES = 32_768;',
      'export const MAX_TOTAL_CHARS = 6_000;',
      'export const GUEST_MAX_TOKENS = 600;',
      'export const AUTH_MAX_TOKENS = 900;',
      'export function handle(env: { AI?: unknown }) { if (!env.AI) return 503; if (env.AI === "quota") return 429; const headers = { "X-Prompt-Truncated": "1" }; void headers; return { chat_template_kwargs: { enable_thinking: false } }; /* 3021 max_tokens */ }',
    ].join('\n') + '\n'
  );
  writeFile(
    dir,
    'shared/openAiStream.ts',
    "export async function readOpenAiSseStream(body: ReadableStream<Uint8Array>) { const reader = body.getReader(); try { return 'finish_reason'; } finally { reader.releaseLock(); } }\n"
  );
  writeFile(
    dir,
    'worker/index.ts',
    [
      'export function route(pathname: string) {',
      '  if (!pathname.startsWith("/api/")) return;',
      '  if (pathname === "/api/health") return { status: 200, cache: "no-store" };',
      '  if (!isSameOriginRequest()) return { status: 403 };',
      '  if (!createWorkerRateLimiter()) return { status: 429 };',
      '}',
    ].join('\n')
  );
  writeFile(
    dir,
    'server/routes/runtimeRoute.ts',
    'router.get("/api/health", (_req, res) => { res.setHeader("Cache-Control", "no-store"); res.json({ ok: true, ready: true }); });\n'
  );
  writeFile(
    dir,
    'server/routes/rustRoutes.ts',
    'router.use("/api/rust", guard); router.post("/api/rust/execute", handler);\n'
  );
}

test('runPlatformRuntimeAudit passes on the live repository with 100% directory coverage', () => {
  const result = runPlatformRuntimeAudit(REPO_ROOT);
  assert.deepEqual(result.issues, [], result.issues.join('\n'));
  assert.equal(result.uncoveredDirCount, 0);
  assert.ok(result.coveredDirCount >= Object.keys(CODE_COVERAGE_MANIFEST).length);
  assert.ok(result.auditedTableCount >= 14);
  assert.ok(result.auditedSecurityDefinerCount >= 4);
  assert.ok(result.checkedApiRouteCount >= 6);
  assert.equal(result.workerBoundaryViolationCount, 0);
  assert.ok(result.registeredStorageKeyCount >= 80);
  assert.equal(result.unregisteredStorageKeyCount, 0);
});

test('runPlatformRuntimeAudit flags uncovered code directories under src/ or repo root', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(dir, 'src/rogue/orphan.ts', 'export const x = 1;\n');
    writeFile(dir, 'edge-tools/cli.ts', 'export const y = 2;\n');

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.uncoveredDirCount, 2);
    assert.ok(result.issues.some((m) => m.includes('Uncovered code directory "src/rogue"')));
    assert.ok(result.issues.some((m) => m.includes('Uncovered code directory "edge-tools"')));
  });
});

test('runPlatformRuntimeAudit enforces RLS on public tables and search_path on security definer functions', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(
      dir,
      'supabase/migrations/002_bad.sql',
      [
        'create table public.unprotected_notes (id uuid primary key);',
        'create table internal.private_queue (id uuid primary key);',
        'create or replace function public.bad_fn() returns void language plpgsql security definer as $$ begin end; $$;',
      ].join('\n')
    );

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.issues.length, 2);
    assert.ok(result.issues.some((m) => m.includes('public.unprotected_notes') && m.includes('enable row level security')));
    assert.ok(result.issues.some((m) => m.includes('public.bad_fn') && m.includes('search_path')));
  });
});

test('runPlatformRuntimeAudit enforces public/_headers security headers and public/sw.js cache-poisoning guard', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(dir, 'public/_headers', '/*\n  X-Content-Type-Options: nosniff\n');
    writeFile(dir, 'public/sw.js', 'self.addEventListener("fetch", () => {});\n');

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.issues.length, 3);
    assert.ok(result.issues.some((m) => m.includes('Referrer-Policy')));
    assert.ok(result.issues.some((m) => m.includes('Permissions-Policy')));
    assert.ok(result.issues.some((m) => m.includes('public/sw.js') && m.includes('text/html')));
  });
});

test('runPlatformRuntimeAudit flags self.skipWaiting() inside install in public/sw.js', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(
      dir,
      'public/sw.js',
      [
        "self.addEventListener('install', (event) => { event.waitUntil(Promise.resolve().then(() => self.skipWaiting())); });",
        "self.addEventListener('activate', () => {});",
        'if (url.pathname.startsWith("/assets/") && contentType.includes("text/html")) { return new Response("", { status: 404 }); }',
      ].join('\n')
    );

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.ok(result.issues[0].includes('skipWaiting'));
    assert.ok(result.issues[0].includes('public/sw.js'));
  });
});

test('runPlatformRuntimeAudit flags unregistered /api routes and worker imports from src/ or server/', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(
      dir,
      'worker/index.ts',
      [
        "import { foo } from '../src/utils/helper.ts';",
        "import { bar } from '../server/routes/rustRoutes.ts';",
        'if (pathname === "/api/health") return { status: 200, cache: "no-store" };',
        'if (!isSameOriginRequest()) return { status: 403 };',
        'if (!createWorkerRateLimiter()) return { status: 429 };',
        'if (pathname === "/api/shadow/secret") return { foo, bar };',
      ].join('\n')
    );
    writeFile(
      dir,
      'server/routes/extraRoute.ts',
      'router.get("/api/undocumented/debug", (_req, res) => res.json({}));\n'
    );

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.workerBoundaryViolationCount, 2);
    assert.equal(result.issues.length, 4);
    assert.ok(result.issues.some((m) => m.includes('/api/shadow/secret')));
    assert.ok(result.issues.some((m) => m.includes('/api/undocumented/debug')));
    assert.ok(result.issues.some((m) => m.includes('../src/utils/helper.ts')));
    assert.ok(result.issues.some((m) => m.includes('../server/routes/rustRoutes.ts')));
  });
});

test('runPlatformRuntimeAudit flags unregistered browser storage keys in src/ while ignoring dynamic prefixes', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(
      dir,
      'src/utils/newFeatureStorage.ts',
      [
        "export const REGISTERED = 'rbw.activeCourseId.v1';",
        "export const SECRET = 'rbw.secretNewKey.v1';",
        "export const DYNAMIC_PREFIX = 'rbw.courseProgress.';",
        "export const CRAM_CFG = { storagePrefix: 'rbw_prob' };",
      ].join('\n')
    );

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.unregisteredStorageKeyCount, 1);
    assert.equal(result.issues.length, 1);
    assert.ok(result.issues[0].includes('rbw.secretNewKey.v1'));
    assert.ok(result.issues[0].includes('src/utils/storageRegistry.ts'));
  });
});

test('runPlatformRuntimeAudit enforces on-device AI worker isolation and forbids unsafe-eval in _headers', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(
      dir,
      'src/utils/ai/badMainThread.ts',
      "import { pipeline } from '@huggingface/transformers';\nexport { pipeline };\n"
    );
    writeFile(
      dir,
      'src/utils/ai/goodWorker.worker.ts',
      "import { pipeline } from '@huggingface/transformers';\nexport { pipeline };\n"
    );
    writeFile(
      dir,
      'public/_headers',
      "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=()\n  Content-Security-Policy: script-src 'self' 'unsafe-eval'\n"
    );

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.issues.length, 2);
    assert.ok(result.issues.some((m) => m.includes('badMainThread.ts') && m.includes('*.worker.ts')));
    assert.ok(result.issues.some((m) => m.includes("never contain 'unsafe-eval'")));
  });
});

test('runPlatformRuntimeAudit enforces zero-stub WebGPU runtime registration', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    fs.rmSync(path.join(dir, 'src/utils/ai/webGpuWorkerClient.ts'));

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.ok(result.issues[0].includes('Zero-stub WebGPU violation'));
  });
});

test('runPlatformRuntimeAudit enforces single AI router (no direct webGpuLlmClient imports outside ai/ and rules/)', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(
      dir,
      'src/utils/chess/badDirectImport.ts',
      "import { streamWebGpuLlmChat } from '../ai/webGpuLlmClient.ts';\nexport { streamWebGpuLlmChat };\n"
    );

    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.ok(result.issues[0].includes('Single AI Router violation'));
    assert.ok(result.issues[0].includes('badDirectImport.ts'));
  });
});

test('runPlatformRuntimeAudit enforces jsDelivr /+esm endpoints over raw .js/.mjs URLs', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(
      dir,
      'src/utils/ai/goodCdn.ts',
      "export const GOOD_URL = 'https://cdn.jsdelivr.net/npm/pkg@1.0.0/+esm';\n"
    );
    assert.deepEqual(runPlatformRuntimeAudit(dir).issues, []);

    writeFile(
      dir,
      'src/utils/ai/badCdn.ts',
      "export const BAD_URL = 'https://cdn.jsdelivr.net/npm/pkg@1.0.0/dist/index.min.js';\n"
    );
    const result = runPlatformRuntimeAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.ok(result.issues[0].includes('CDN runtime ESM violation'));
    assert.ok(result.issues[0].includes('badCdn.ts'));
  });
});

test('runPlatformRuntimeAudit rejects sub-1B unapproved model tokens (negative proof)', () => {
  withTempRepo((dir) => {
    seedValidPlatformRepo(dir);
    writeFile(
      dir,
      'src/utils/ai/webGpuLlmClient.ts',
      "export const WEBGPU_MAX_CONTEXT_TOKENS = 4096;\nexport const WEBGPU_MODEL_TIERS = { lite: { modelId: 'onnx-community/Qwen3-0.6B-ONNX' }, e2b: { modelId: 'onnx-community/gemma-4-E2B-it-ONNX' }, e4b: { modelId: 'onnx-community/gemma-4-E4B-it-ONNX' } };\nexport async function clearWebGpuModelCache() { return { cleared: false, deletedEntries: 0 }; }\n"
    );

    const result = runPlatformRuntimeAudit(dir);
    assert.ok(
      result.issues.some((m) => m.includes('LLM Model Capability Floor violation')),
      `Expected capability floor violation, got: ${result.issues.join('; ')}`
    );
  });
});

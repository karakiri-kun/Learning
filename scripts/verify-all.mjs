/**
 * One-command full verification suite for Rust Beginner Workbench (`npm run verify`).
 *
 * Chains:
 *  1. `npm run doctor`  — curriculum & offline solvability integrity check
 *  2. `npm test`        — all TypeScript unit & server integration tests
 *  3. `npm run lint`    — strict TypeScript typecheck (`tsc --noEmit`)
 *  4. `npm run build`   — production Vite bundle check
 *  5. Server freshness check + `npm run test:e2e` (unless `--skip-e2e` is passed)
 *
 * Flags:
 *  --skip-e2e      Skip the live browser E2E step
 *  --require-e2e   Fail if no dev server is listening on E2E_BASE_URL (default http://localhost:3000)
 *  --allow-stale   Proceed with E2E even if the running DISABLE_HMR dev server predates source edits
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';
const ARGS = new Set(process.argv.slice(2));
const SKIP_E2E = ARGS.has('--skip-e2e');
const REQUIRE_E2E = ARGS.has('--require-e2e');
const ALLOW_STALE = ARGS.has('--allow-stale');

const SOURCE_WATCH_ROOTS = ['src', 'server', 'shared', 'server.ts', 'index.html'];

function findLatestSourceMtime(rootPaths) {
  let latestMs = 0;
  let latestRelPath = '';

  function walk(targetPath) {
    if (!fs.existsSync(targetPath)) return;
    const stat = fs.statSync(targetPath);
    if (stat.isFile()) {
      if (stat.mtimeMs > latestMs) {
        latestMs = stat.mtimeMs;
        latestRelPath = path.relative(REPO_ROOT, targetPath).replace(/\\/g, '/');
      }
      return;
    }
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) {
          continue;
        }
        walk(path.join(targetPath, entry.name));
      }
    }
  }

  for (const rel of rootPaths) {
    walk(path.join(REPO_ROOT, rel));
  }
  return { latestMs, latestRelPath };
}

function resolveBin(cmd) {
  return process.platform === 'win32' && (cmd === 'npm' || cmd === 'npx') ? `${cmd}.cmd` : cmd;
}

function runStep(label, cmd, args) {
  const startedAt = Date.now();
  console.log(`\n==> [verify] ${label}`);
  const result = spawnSync(resolveBin(cmd), args, {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: process.env,
    shell: process.platform === 'win32',
  });
  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  if (result.status !== 0) {
    console.error(`\n[verify] FAILED: ${label} (${elapsedSec}s, exit ${result.status ?? 'signal'})`);
    process.exit(result.status ?? 1);
  }
  console.log(`[verify] PASSED: ${label} (${elapsedSec}s)`);
}

async function probeHealth() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3_000);
  try {
    const res = await fetch(`${BASE_URL}/api/health`, { signal: controller.signal });
    if (!res.ok) return { ok: false, status: res.status };
    const body = await res.json();
    return { ok: true, body };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  const totalStart = Date.now();

  runStep('TypeScript Lint', 'npm', ['run', 'lint']);
  runStep('Firestore Security Rules Lint', 'npm', ['run', 'lint:rules']);
  runStep('Production Build', 'npm', ['run', 'build']);
  runStep('Curriculum Doctor (incl. post-build dist/ quarantine)', 'npm', ['run', 'doctor']);
  runStep('Unit & Integration Tests', 'npm', ['test']);
  runStep('AlphaEvolve Multi-Objective Fitness Check', 'npm', ['run', 'evolve', '--', '--check']);

  if (SKIP_E2E) {
    console.log('\n[verify] Skipping browser E2E (--skip-e2e).');
  } else {
    console.log(`\n==> [verify] Checking dev server freshness at ${BASE_URL}/api/health`);
    const probe = await probeHealth();
    if (!probe.ok) {
      const msg = `[verify] Dev server not reachable at ${BASE_URL}/api/health (${probe.error || `HTTP ${probe.status}`}).`;
      if (REQUIRE_E2E) {
        console.error(`${msg} Failing because --require-e2e was specified.`);
        process.exit(1);
      }
      console.log(`${msg} Skipping browser E2E (start dev server or pass --require-e2e to enforce).`);
    } else {
      const { latestMs, latestRelPath } = findLatestSourceMtime(SOURCE_WATCH_ROOTS);
      const serverStartedMs =
        typeof probe.body?.startedAtMs === 'number'
          ? probe.body.startedAtMs
          : typeof probe.body?.startedAt === 'string'
            ? Date.parse(probe.body.startedAt)
            : NaN;

      if (!Number.isFinite(serverStartedMs)) {
        console.warn(
          '[verify] WARNING: Running dev server did not report `startedAt` in /api/health. Restart the dev server so it serves the latest build.'
        );
        if (!ALLOW_STALE) {
          console.error('[verify] Failing freshness check (restart dev server or pass --allow-stale).');
          process.exit(1);
        }
      } else if (latestMs > serverStartedMs + 1_000) {
        const lagSec = ((latestMs - serverStartedMs) / 1000).toFixed(1);
        console.warn(
          `[verify] WARNING: Source file "${latestRelPath}" was modified ${lagSec}s AFTER the dev server started (${probe.body.startedAt}).`
        );
        console.warn(
          '[verify] When DISABLE_HMR=true, Vite caches modules in memory until the dev server restarts.'
        );
        if (!ALLOW_STALE) {
          console.error('[verify] Failing freshness check (restart dev server or pass --allow-stale).');
          process.exit(1);
        }
      } else {
        console.log(
          `[verify] Dev server is fresh (started ${probe.body.startedAt}; latest source edit: ${latestRelPath}).`
        );
      }

      runStep('Full-Loop Browser E2E', 'npm', ['run', 'test:e2e']);
    }
  }

  const totalSec = ((Date.now() - totalStart) / 1000).toFixed(2);
  console.log(`\n[verify] ALL CHECKS PASSED in ${totalSec}s.`);
}

main().catch((err) => {
  console.error('[verify] Unexpected failure:', err);
  process.exit(1);
});

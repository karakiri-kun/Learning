/**
 * Automatic cross-platform test discovery runner (`scripts/run-tests.mjs`).
 *
 * Recursively discovers all `*.test.{ts,tsx,mjs}` files under `src/`, `server/`,
 * `worker/`, `shared/`, and `scripts/` (ignoring `node_modules` and `dist`) so `package.json`
 * never maintains a fragile hardcoded test file list.
 *
 * Usage:
 *   npm test                                  # run all discovered test files
 *   npm test -- src/utils/apiGateway.test.ts  # run matching file(s)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TEST_ROOT_DIRS = ['src', 'server', 'worker', 'shared', 'scripts'];
const IGNORED_DIRS = new Set(['node_modules', 'dist']);
const TEST_FILE_RE = /\.test\.(?:ts|tsx|mjs)$/;

/**
 * Recursively discovers all `*.test.{ts,tsx,mjs}` files under `src/`, `server/`,
 * `worker/`, `shared/`, and `scripts/`, returning sorted forward-slash relative paths.
 *
 * @param {string} rootDir
 * @returns {string[]}
 */
export function discoverTestFiles(rootDir) {
  /** @type {string[]} */
  const results = [];

  /** @param {string} dir */
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && TEST_FILE_RE.test(entry.name)) {
        results.push(path.relative(rootDir, fullPath).replace(/\\/g, '/'));
      }
    }
  };

  for (const relRoot of TEST_ROOT_DIRS) {
    walk(path.join(rootDir, relRoot));
  }

  return results.sort((a, b) => a.localeCompare(b));
}

/**
 * Resolves the local `tsx` invocation cleanly across Windows and POSIX.
 * Prefers invoking `node_modules/tsx/dist/cli.mjs` directly via `process.execPath`
 * with `shell: false` so Node.js never emits `[DEP0190]` deprecation warnings.
 *
 * @param {string} rootDir
 * @returns {{ bin: string; prefixArgs: string[]; shell: boolean }}
 */
export function resolveTsxExecutable(rootDir) {
  const cliEntry = path.join(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  if (fs.existsSync(cliEntry)) {
    return {
      bin: process.execPath,
      prefixArgs: [cliEntry],
      shell: false,
    };
  }

  const isWin = process.platform === 'win32';
  const binName = isWin ? 'tsx.cmd' : 'tsx';
  const binPath = path.join(rootDir, 'node_modules', '.bin', binName);
  return {
    bin: isWin && binPath.includes(' ') ? `"${binPath}"` : binPath,
    prefixArgs: [],
    shell: isWin,
  };
}

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const allTests = discoverTestFiles(repoRoot);
  const filters = process.argv.slice(2).map((arg) => arg.replace(/\\/g, '/').replace(/^\.\//, ''));

  const selected =
    filters.length === 0
      ? allTests
      : allTests.filter((file) => {
          const lower = file.toLowerCase();
          return filters.some((filter) => lower.includes(filter.toLowerCase()));
        });

  if (selected.length === 0) {
    console.error(
      `[run-tests] No test files matched filter(s): ${filters.join(', ')} (${allTests.length} total discovered).`
    );
    process.exit(1);
  }

  const { bin, prefixArgs, shell } = resolveTsxExecutable(repoRoot);
  console.log(`[run-tests] Running ${selected.length} of ${allTests.length} discovered test files...`);

  const child = spawn(bin, [...prefixArgs, '--test', ...selected], {
    cwd: repoRoot,
    stdio: 'inherit',
    shell,
  });

  child.on('error', (err) => {
    console.error(`[run-tests] Failed to launch tsx: ${err.message}`);
    process.exit(1);
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 1);
  });
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  main();
}

import { execFile as execFileCallback } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFileCallback);

export type SupportedRustEdition = '2018' | '2021' | '2024';

const ALLOWED_EDITIONS = new Set<SupportedRustEdition>(['2018', '2021', '2024']);
const DEFAULT_COMPILE_TIMEOUT_MS = 10_000;
const DEFAULT_RUN_TIMEOUT_MS = 4_000;
const COMPILE_MAX_BUFFER = 256 * 1024;
const RUN_MAX_BUFFER = 64 * 1024;

export interface LocalRustcResult {
  available: boolean;
  success: boolean;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
}

export type ExecFileFn = (
  file: string,
  args: readonly string[],
  options: {
    cwd?: string;
    timeout?: number;
    maxBuffer?: number;
    signal?: AbortSignal;
    env?: NodeJS.ProcessEnv;
    windowsHide?: boolean;
  }
) => Promise<{ stdout: string; stderr: string }>;

/**
 * Local `rustc` execution is strictly opt-in via `RUST_LOCAL_EXECUTION=true`
 * so hosted/shared servers never execute arbitrary submitted code on the host.
 */
export function isLocalRustcEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env.RUST_LOCAL_EXECUTION?.trim().toLowerCase();
  return raw === 'true' || raw === '1';
}

/**
 * Resolves `RUST_EDITION` against an explicit allowlist, defaulting to `2021`.
 */
export function resolveRustEdition(env: NodeJS.ProcessEnv = process.env): SupportedRustEdition {
  const raw = env.RUST_EDITION?.trim();
  if (raw && ALLOWED_EDITIONS.has(raw as SupportedRustEdition)) {
    return raw as SupportedRustEdition;
  }
  return '2021';
}

interface ExecErrorLike {
  code?: string | number;
  killed?: boolean;
  signal?: string | null;
  stdout?: string | Buffer;
  stderr?: string | Buffer;
  name?: string;
  message?: string;
}

function asText(value: string | Buffer | undefined): string {
  if (typeof value === 'string') return value;
  if (Buffer.isBuffer(value)) return value.toString('utf8');
  return '';
}

function isMissingBinaryError(err: ExecErrorLike): boolean {
  return err.code === 'ENOENT' || err.code === 'EACCES';
}

const HOST_SPAWN_ERROR_CODES = new Set([
  'ENOENT',
  'EACCES',
  'EPERM',
  'EAGAIN',
  'ENOMEM',
  'EMFILE',
  'ENFILE',
]);

// Windows NTSTATUS loader/DLL init crash codes (e.g. STATUS_DLL_NOT_FOUND / STATUS_DLL_INIT_FAILED)
const WINDOWS_LOADER_EXIT_CODES = new Set([
  3221225781, // 0xC0000135
  -1073741515,
  3221225794, // 0xC0000142
  -1073741502,
  3221225595, // 0xC000007B
  -1073741701,
]);

/**
 * Identifies host/OS-level spawn or Windows DLL-loader failures that are NOT caused by the
 * learner's Rust program, so callers fall back to play.rust-lang.org and never cache them.
 */
export function isHostEnvironmentFailure(err: ExecErrorLike): boolean {
  if (typeof err.code === 'string' && HOST_SPAWN_ERROR_CODES.has(err.code)) {
    return true;
  }
  if (typeof err.code === 'number' && WINDOWS_LOADER_EXIT_CODES.has(err.code)) {
    return true;
  }
  const combined = `${asText(err.stderr)}\n${err.message ?? ''}`;
  return /STATUS_DLL_INIT_FAILED|STATUS_DLL_NOT_FOUND|0xc0000135|0xc0000142/i.test(combined);
}

/**
 * Constructs a minimal child-process environment for executing compiled Rust binaries:
 * - POSIX: completely empty `{}` so host secrets (`GEMINI_API_KEY`, `HOME`, `PATH`) never leak.
 * - Windows: forwards ONLY `SYSTEMROOT`/`SystemRoot`/`WINDIR` so Win32 CRT DLLs initialize cleanly
 *   without exposing any user/server secrets.
 */
export function buildSafeChildEnv(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform
): NodeJS.ProcessEnv {
  if (platform !== 'win32') {
    return {};
  }
  const safe: NodeJS.ProcessEnv = {};
  const systemRoot = env.SYSTEMROOT ?? env.SystemRoot;
  if (systemRoot) {
    safe.SYSTEMROOT = systemRoot;
    safe.SystemRoot = systemRoot;
  }
  if (env.WINDIR) {
    safe.WINDIR = env.WINDIR;
  }
  return safe;
}

function stripRustCommentsForHostCheck(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ');
}

const UNSAFE_LOCAL_HOST_PATTERNS: RegExp[] = [
  /\b(?:std|core)\s*::\s*(?:fs|process|net|env|os|ffi|path)\b/,
  /\b(?:include_str|include_bytes|include|env|option_env)\s*!/,
  /#\s*\[\s*link\b/,
  /\bextern\s+(?:"|crate\b)/,
];

/**
 * Defense-in-depth check: detects Rust constructs that access the host filesystem,
 * environment, network, FFI, or compile-time file inclusion (`include_str!`, `std::fs`,
 * `std::process`, etc.) so those snippets automatically fall back to the sandboxed
 * official Rust Playground instead of running directly on the host OS.
 */
export function containsUnsafeLocalHostOps(code: string): boolean {
  const stripped = stripRustCommentsForHostCheck(code);
  return UNSAFE_LOCAL_HOST_PATTERNS.some((re) => re.test(stripped));
}

function isTimeoutError(err: ExecErrorLike): boolean {
  return Boolean(err.killed || err.signal === 'SIGTERM' || err.signal === 'SIGKILL');
}

function defaultExecFile(
  file: string,
  args: readonly string[],
  options: {
    cwd?: string;
    timeout?: number;
    maxBuffer?: number;
    signal?: AbortSignal;
    env?: NodeJS.ProcessEnv;
    windowsHide?: boolean;
  }
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync(file, [...args], {
    ...options,
    encoding: 'utf8',
    shell: false,
  });
}

/**
 * Compiles and runs Rust source in an isolated temporary directory using local `rustc`.
 * - Never invokes a shell (`execFile` with fixed args and `shell: false`).
 * - Defers host-escape constructs (`std::fs`, `std::process`, `include_str!`, etc.) to
 *   the sandboxed `play.rust-lang.org` container by returning `{ available: false }`.
 * - Runs the compiled binary with `buildSafeChildEnv()` (empty on POSIX; Windows system root only)
 *   so server secrets such as `GEMINI_API_KEY` are never exposed to user code.
 * - Cleans up the temporary workspace unconditionally in `finally`.
 * - Returns `{ available: false }` if `rustc` is unavailable or hits an OS/DLL-loader failure
 *   so callers fall back to `play.rust-lang.org` without caching host-environment failures.
 */
export async function executeWithLocalRustc(
  code: string,
  options?: {
    edition?: SupportedRustEdition;
    compileTimeoutMs?: number;
    runTimeoutMs?: number;
    signal?: AbortSignal;
    execFileImpl?: ExecFileFn;
    platform?: NodeJS.Platform;
    env?: NodeJS.ProcessEnv;
  }
): Promise<LocalRustcResult> {
  if (containsUnsafeLocalHostOps(code)) {
    return {
      available: false,
      success: false,
      stdout: '',
      stderr: '',
    };
  }

  const edition = options?.edition ?? resolveRustEdition();
  const compileTimeoutMs = Math.max(1_000, options?.compileTimeoutMs ?? DEFAULT_COMPILE_TIMEOUT_MS);
  const runTimeoutMs = Math.max(500, options?.runTimeoutMs ?? DEFAULT_RUN_TIMEOUT_MS);
  const execFileImpl = options?.execFileImpl ?? defaultExecFile;
  const targetPlatform = options?.platform ?? process.platform;
  const childEnv = buildSafeChildEnv(options?.env ?? process.env, targetPlatform);

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'rust-wb-'));
  const sourcePath = path.join(tempDir, 'main.rs');
  const binaryName = targetPlatform === 'win32' ? 'main.exe' : 'main';
  const binaryPath = path.join(tempDir, binaryName);

  try {
    await writeFile(sourcePath, code, 'utf8');

    // Step 1: Compile with local rustc (debug mode, color disabled for clean parser output)
    let compileStderr = '';
    try {
      const compiled = await execFileImpl(
        'rustc',
        ['--edition', edition, '--color', 'never', '-o', binaryPath, sourcePath],
        {
          cwd: tempDir,
          timeout: compileTimeoutMs,
          maxBuffer: COMPILE_MAX_BUFFER,
          signal: options?.signal,
          windowsHide: true,
        }
      );
      compileStderr = compiled.stderr ?? '';
    } catch (err) {
      const e = err as ExecErrorLike;
      if (options?.signal?.aborted || e.name === 'AbortError') {
        throw err;
      }
      if (isMissingBinaryError(e) || isHostEnvironmentFailure(e)) {
        return {
          available: false,
          success: false,
          stdout: '',
          stderr: '',
        };
      }
      if (isTimeoutError(e)) {
        return {
          available: true,
          success: false,
          stdout: asText(e.stdout),
          stderr:
            asText(e.stderr) ||
            `Local rustc compilation timed out after ${Math.round(compileTimeoutMs / 1000)}s.`,
          timedOut: true,
        };
      }
      return {
        available: true,
        success: false,
        stdout: asText(e.stdout),
        stderr: asText(e.stderr) || e.message || 'Local rustc compilation failed.',
      };
    }

    // Step 2: Execute compiled binary with minimal non-secret environment
    try {
      const ran = await execFileImpl(binaryPath, [], {
        cwd: tempDir,
        timeout: runTimeoutMs,
        maxBuffer: RUN_MAX_BUFFER,
        signal: options?.signal,
        env: childEnv,
        windowsHide: true,
      });
      const combinedStderr = [compileStderr, ran.stderr ?? ''].filter(Boolean).join('\n');
      return {
        available: true,
        success: true,
        stdout: ran.stdout ?? '',
        stderr: combinedStderr,
      };
    } catch (err) {
      const e = err as ExecErrorLike;
      if (options?.signal?.aborted || e.name === 'AbortError') {
        throw err;
      }
      if (isHostEnvironmentFailure(e)) {
        return {
          available: false,
          success: false,
          stdout: '',
          stderr: '',
        };
      }
      if (isTimeoutError(e)) {
        return {
          available: true,
          success: false,
          stdout: asText(e.stdout),
          stderr:
            asText(e.stderr) ||
            `Program execution timed out after ${Math.round(runTimeoutMs / 1000)}s.`,
          timedOut: true,
        };
      }
      const runtimeStderr = [compileStderr, asText(e.stderr)].filter(Boolean).join('\n');
      return {
        available: true,
        success: false,
        stdout: asText(e.stdout),
        stderr: runtimeStderr || e.message || 'Program exited with a non-zero status.',
      };
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

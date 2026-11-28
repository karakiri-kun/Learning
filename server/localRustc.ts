import { execFile as execFileCallback, spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { getCachedRustTokens } from '../src/utils/rustLexer.ts';
import { stripRustComments } from '../src/utils/specGuard.ts';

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

const UNSAFE_MODULE_IDENTIFIERS = new Set([
  'fs',
  'process',
  'net',
  'env',
  'os',
  'ffi',
  'path',
  'ptr',
  'thread',
  'arch',
  'intrinsics',
  'libc',
  'unix',
  'windows',
]);

const UNSAFE_MACRO_NAMES = new Set([
  'include_str!',
  'include_bytes!',
  'include!',
  'env!',
  'option_env!',
  'asm!',
  'global_asm!',
  'llvm_asm!',
]);

const UNSAFE_LOCAL_HOST_PATTERNS: RegExp[] = [
  // Direct or grouped std/core/alloc host/FFI/pointer/arch paths (including `use std::{fs}`, `std::arch::asm!`)
  /\b(?:std|core|alloc)\s*::\s*\{?[^;]*\b(?:fs|process|net|env|os|ffi|path|ptr|thread|arch|intrinsics)\b/,
  // Compile-time file/env inclusion & inline assembly macros
  /\b(?:include_str|include_bytes|include|env|option_env|asm|global_asm|llvm_asm)\s*!/,
  // Low-level linker/symbol attributes (`#[link...]`, `#[export_name...]`, `#[no_mangle]`, `#[link_section...]`)
  /#\s*!?\s*\[\s*(?:link|link_name|link_section|export_name|no_mangle)\b/,
  // FFI extern blocks, functions, or crates
  /\bextern\b/,
  // Raw `unsafe` blocks, functions, traits, or impls
  /\bunsafe\b/,
  // Wildcard imports from std or core (`use std::*;`)
  /\buse\s+(?:::\s*)?(?:std|core)\s*::\s*\*/,
];

/**
 * Defense-in-depth heuristic check (paired with opt-in `RUST_LOCAL_EXECUTION=true` and loopback-only
 * access): inspects both the lexer token stream and stripped source to detect Rust constructs that
 * access the host filesystem, environment, network, threads, raw pointers, inline assembly, FFI,
 * linker symbols, or compile-time file inclusion (`use std::{fs}`, `include_str!`, `asm!`, `unsafe`,
 * `#[export_name]`, etc.) so those snippets defer to the sandboxed official Rust Playground.
 */
export function containsUnsafeLocalHostOps(code: string): boolean {
  const tokens = getCachedRustTokens(code);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type === 'comment' || tok.type === 'string' || tok.type === 'char') {
      continue;
    }
    if (tok.type === 'macro' && UNSAFE_MACRO_NAMES.has(tok.value)) {
      return true;
    }
    if (
      (tok.type === 'keyword' || tok.type === 'plain') &&
      (tok.value === 'unsafe' || tok.value === 'extern')
    ) {
      return true;
    }
    // Check if any identifier in a `use` or `::` path references an unsafe host module
    if (tok.type === 'plain' && UNSAFE_MODULE_IDENTIFIERS.has(tok.value)) {
      // Look behind or ahead for `::` or `{` in a `std`/`core` path
      let prevIdx = i - 1;
      while (prevIdx >= 0 && (tokens[prevIdx].type === 'comment' || /^\s+$/.test(tokens[prevIdx].value))) {
        prevIdx--;
      }
      const prevVal = prevIdx >= 0 ? tokens[prevIdx].value.trim() : '';
      if (prevVal.endsWith('::') || prevVal.endsWith('{') || prevVal.endsWith(',')) {
        return true;
      }
    }
  }

  const stripped = stripRustComments(code);
  return UNSAFE_LOCAL_HOST_PATTERNS.some((re) => re.test(stripped));
}

function isTimeoutError(err: ExecErrorLike): boolean {
  return Boolean(err.killed || err.signal === 'SIGTERM' || err.signal === 'SIGKILL');
}

function killProcessTree(pid: number | undefined, platform: NodeJS.Platform): void {
  if (!pid || pid <= 0) return;
  if (platform === 'win32') {
    try {
      execFileCallback('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }, () => {});
    } catch {
      // ignore cleanup errors
    }
    return;
  }
  try {
    // Negative PID kills the entire POSIX process group when spawned with detached: true
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // already exited
    }
  }
}

/**
 * Default process runner using `spawn` with POSIX process-group isolation (`detached: true` on non-Windows)
 * so timeouts, output-buffer overflows, or caller aborts deterministically kill the child process and any
 * grandchildren (`process.kill(-pid, 'SIGKILL')` / `taskkill /T /F`).
 */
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
  const platform = process.platform;
  if (platform === 'win32') {
    return execFileAsync(file, [...args], {
      ...options,
      encoding: 'utf8',
      shell: false,
    });
  }

  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      const abortErr = new Error('The operation was aborted') as ExecErrorLike;
      abortErr.name = 'AbortError';
      reject(abortErr);
      return;
    }

    const maxBuffer = options.maxBuffer ?? RUN_MAX_BUFFER;
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(file, [...args], {
        cwd: options.cwd,
        env: options.env,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: options.windowsHide ?? true,
      });
    } catch (err) {
      reject(err);
      return;
    }

    let stdout = '';
    let stderr = '';
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;
    let timedOut = false;

    const finish = (err?: ExecErrorLike, result?: { stdout: string; stderr: string }) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (options.signal && onAbort) {
        options.signal.removeEventListener('abort', onAbort);
      }
      if (err) {
        reject(err);
      } else if (result) {
        resolve(result);
      }
    };

    const timer =
      options.timeout && options.timeout > 0
        ? setTimeout(() => {
            timedOut = true;
            killProcessTree(child.pid, platform);
            const err = new Error(`Process timed out after ${options.timeout}ms`) as ExecErrorLike;
            err.killed = true;
            err.signal = 'SIGKILL';
            err.stdout = stdout;
            err.stderr = stderr;
            finish(err);
          }, options.timeout)
        : null;

    const onAbort = () => {
      killProcessTree(child.pid, platform);
      const abortErr = new Error('The operation was aborted') as ExecErrorLike;
      abortErr.name = 'AbortError';
      finish(abortErr);
    };

    options.signal?.addEventListener('abort', onAbort, { once: true });

    child.stdout?.on('data', (chunk: Buffer) => {
      stdoutBytes += chunk.byteLength;
      if (stdoutBytes <= maxBuffer) {
        stdout += chunk.toString('utf8');
      } else {
        killProcessTree(child.pid, platform);
        const err = new Error('stdout maxBuffer length exceeded') as ExecErrorLike;
        err.code = 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
        err.stdout = stdout;
        err.stderr = stderr;
        finish(err);
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      stderrBytes += chunk.byteLength;
      if (stderrBytes <= maxBuffer) {
        stderr += chunk.toString('utf8');
      } else {
        killProcessTree(child.pid, platform);
        const err = new Error('stderr maxBuffer length exceeded') as ExecErrorLike;
        err.code = 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
        err.stdout = stdout;
        err.stderr = stderr;
        finish(err);
      }
    });

    child.on('error', (err: ExecErrorLike) => {
      finish(err);
    });

    child.on('close', (code, signal) => {
      if (settled) return;
      if (code === 0 && !timedOut) {
        finish(undefined, { stdout, stderr });
        return;
      }
      const err = new Error(
        `Command failed: ${file} (exit code ${code ?? 'null'}, signal ${signal ?? 'null'})`
      ) as ExecErrorLike;
      err.code = code ?? undefined;
      err.signal = signal;
      err.killed = timedOut || Boolean(signal);
      err.stdout = stdout;
      err.stderr = stderr;
      finish(err);
    });
  });
}

/**
 * Compiles and runs Rust source in an isolated temporary directory using local `rustc`.
 * - Never invokes a shell (`shell: false`).
 * - Defers host-escape constructs (`std::fs`, `use std::{fs}`, `std::process`, `include_str!`,
 *   `asm!`, `unsafe`, `#[export_name]`, etc.) to the sandboxed `play.rust-lang.org` container
 *   by returning `{ available: false }`.
 * - Runs the compiled binary with `buildSafeChildEnv()` (empty on POSIX; Windows system root only)
 *   and process-group termination (`killProcessTree`) so server secrets never leak and runaway
 *   child process trees are killed cleanly.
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

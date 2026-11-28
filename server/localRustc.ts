import { execFile as execFileCallback, spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { getCachedRustTokens } from '../src/utils/rustLexer.ts';
import { stripRustComments } from '../src/utils/specGuard.ts';

export type SupportedRustEdition = '2018' | '2021' | '2024';

const ALLOWED_EDITIONS = new Set<SupportedRustEdition>(['2018', '2021', '2024']);
const DEFAULT_COMPILE_TIMEOUT_MS = 10_000;
const DEFAULT_RUN_TIMEOUT_MS = 4_000;
const COMPILE_MAX_BUFFER = 256 * 1024;
const RUN_MAX_BUFFER = 64 * 1024;
const TASKKILL_TIMEOUT_MS = 1_500;
const CHILD_CLOSE_DRAIN_MS = 150;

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

const COMPILER_ENV_ALLOWLIST = [
  'PATH',
  'Path',
  'PATHEXT',
  'SYSTEMROOT',
  'SystemRoot',
  'WINDIR',
  'windir',
  'COMSPEC',
  'ComSpec',
  'TEMP',
  'TMP',
  'TMPDIR',
  'HOME',
  'USERPROFILE',
  'LOCALAPPDATA',
  'APPDATA',
  'PROGRAMFILES',
  'ProgramFiles',
  'ProgramFiles(x86)',
  'CommonProgramFiles',
  'RUSTUP_HOME',
  'CARGO_HOME',
  'RUSTUP_TOOLCHAIN',
  'LD_LIBRARY_PATH',
  'DYLD_LIBRARY_PATH',
  'VCINSTALLDIR',
  'VSINSTALLDIR',
  'WindowsSdkDir',
  'WindowsSDKVersion',
  'LIB',
  'LIBPATH',
  'INCLUDE',
  'LANG',
  'LC_ALL',
  'TERM',
] as const;

/**
 * Constructs a sanitized environment for `rustc` itself (Step 1 compilation).
 * Preserves only toolchain/linker/OS paths needed to locate `rustc` and link binaries,
 * while stripping all application secrets (`GEMINI_API_KEY`, tokens) and dangerous
 * compiler/loader injection hooks (`RUSTC_WRAPPER`, `RUSTFLAGS`, `LD_PRELOAD`, `DYLD_INSERT_LIBRARIES`).
 */
export function buildSafeCompilerEnv(
  env: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  const safe: NodeJS.ProcessEnv = {};
  for (const key of COMPILER_ENV_ALLOWLIST) {
    const val = env[key];
    if (typeof val === 'string' && val.length > 0) {
      safe[key] = val;
    }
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
  'macro_rules!',
  'concat!',
]);

const UNSAFE_LOCAL_HOST_PATTERNS: RegExp[] = [
  // Direct or grouped std/core/alloc host/FFI/pointer/arch/mem paths (including `use std::{fs}`, `::std::arch::asm!`)
  /\b(?:std|core|alloc)\s*::\s*\{?[^;]*\b(?:fs|process|net|env|os|ffi|path|ptr|thread|arch|intrinsics|mem)\b/,
  // Compile-time file/env inclusion, inline assembly, token-pasting, and custom macro definitions (macro bombs / bypasses)
  /\b(?:include_str|include_bytes|include|env|option_env|asm|global_asm|llvm_asm|macro_rules|concat)\s*!/,
  // Low-level linker/symbol, recursion/type-length exhaustion, or file-path attributes
  /#\s*!?\s*\[\s*(?:link|link_name|link_section|export_name|no_mangle|path|proc_macro|macro_export|recursion_limit|type_length_limit)\b/,
  /#\s*!?\s*\[[^\]]*\b(?:path|export_name|link_section|link_name|no_mangle|recursion_limit|type_length_limit)\s*[=(,\]]/,
  // External module declarations (`mod foo;`) that cause rustc to load other files from disk
  /\bmod\s+[a-zA-Z_][a-zA-Z0-9_]*\s*;/,
  // Crate/root aliasing (`use std as s;`, `use core as c;`)
  /\buse\s+(?:::\s*)?(?:std|core|alloc)\s+as\b/,
  // FFI extern blocks, functions, or crates
  /\bextern\b/,
  // Raw `unsafe` blocks, functions, traits, or impls
  /\bunsafe\b/,
  // Wildcard imports from std, core, or alloc (`use std::*;`)
  /\buse\s+(?:::\s*)?(?:std|core|alloc)\s*::\s*\*/,
];

/**
 * Defense-in-depth heuristic check (paired with opt-in `RUST_LOCAL_EXECUTION=true` and loopback-only
 * access): inspects both the lexer token stream and stripped source to detect Rust constructs that
 * access the host filesystem, environment, network, threads, raw pointers, inline assembly, FFI,
 * linker symbols, external module files (`#[path = "..."]`, `mod foo;`), or compile-time file inclusion
 * (`use std::{fs}`, `include_str!`, `asm!`, `unsafe`, `#[export_name]`, etc.) so those snippets defer
 * to the sandboxed official Rust Playground.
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

export interface KillProcessTreeDeps {
  execTaskkill?: (
    file: string,
    args: readonly string[],
    options: { windowsHide?: boolean; timeout?: number },
    callback: (err: Error | null) => void
  ) => void;
  killFn?: (pid: number, signal?: NodeJS.Signals | number) => boolean;
}

/**
 * Terminates a child process and its entire descendant tree across both Windows and POSIX:
 * - Windows (`win32`): runs `taskkill /pid <pid> /T /F` and awaits completion (bounded by
 *   `TASKKILL_TIMEOUT_MS`) so Windows releases file locks on `main.exe` before temp dir cleanup,
 *   falling back to `process.kill(pid, 'SIGKILL')` if `taskkill` fails or is unavailable.
 * - POSIX: sends `SIGKILL` to the negative process group ID (`-pid`, created via `detached: true`),
 *   falling back to `process.kill(pid, 'SIGKILL')`.
 */
export async function killProcessTree(
  pid: number | undefined,
  platform: NodeJS.Platform = process.platform,
  deps?: KillProcessTreeDeps
): Promise<void> {
  if (!pid || pid <= 0) return;
  const killFn = deps?.killFn ?? process.kill.bind(process);
  const execTaskkill = deps?.execTaskkill ?? execFileCallback;

  if (platform === 'win32') {
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = (fallbackDirectKill: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(guardTimer);
        if (fallbackDirectKill) {
          try {
            killFn(pid, 'SIGKILL');
          } catch {
            // process already exited
          }
        }
        resolve();
      };

      const guardTimer = setTimeout(() => finish(true), TASKKILL_TIMEOUT_MS);
      guardTimer.unref?.();

      try {
        execTaskkill(
          'taskkill',
          ['/pid', String(pid), '/T', '/F'],
          { windowsHide: true, timeout: TASKKILL_TIMEOUT_MS },
          (err) => {
            finish(Boolean(err));
          }
        );
      } catch {
        finish(true);
      }
    });
    return;
  }

  try {
    // Negative PID kills the entire POSIX process group when spawned with detached: true
    killFn(-pid, 'SIGKILL');
  } catch {
    try {
      killFn(pid, 'SIGKILL');
    } catch {
      // already exited
    }
  }
}

/**
 * Cross-platform process runner using `spawn` (`shell: false`, `detached: platform !== 'win32'`)
 * with lossless `StringDecoder('utf8')` pipe decoding and awaited process-tree termination
 * (`killProcessTree`) on timeout, output-buffer overflow, or caller `AbortSignal`.
 */
export function defaultExecFile(
  file: string,
  args: readonly string[],
  options: {
    cwd?: string;
    timeout?: number;
    maxBuffer?: number;
    signal?: AbortSignal;
    env?: NodeJS.ProcessEnv;
    windowsHide?: boolean;
    platform?: NodeJS.Platform;
    killTreeImpl?: (pid: number | undefined, platform: NodeJS.Platform) => Promise<void>;
  }
): Promise<{ stdout: string; stderr: string }> {
  const platform = options.platform ?? process.platform;
  const killTree = options.killTreeImpl ?? killProcessTree;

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
        // On POSIX, detached: true creates a new process group leader (-pid) for tree kill.
        // On Windows, detached: false + windowsHide: true prevents console window popups while taskkill /T /F kills the tree.
        detached: platform !== 'win32',
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: options.windowsHide ?? true,
      });
    } catch (err) {
      reject(err);
      return;
    }

    const stdoutDecoder = new StringDecoder('utf8');
    const stderrDecoder = new StringDecoder('utf8');
    let stdout = '';
    let stderr = '';
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;
    let terminating = false;
    let timedOut = false;
    let childClosed = false;
    const closeWaiters: Array<() => void> = [];

    const markChildClosed = () => {
      if (childClosed) return;
      childClosed = true;
      while (closeWaiters.length > 0) {
        closeWaiters.pop()?.();
      }
    };

    const waitForChildCloseBounded = (): Promise<void> => {
      if (childClosed) return Promise.resolve();
      return new Promise<void>((res) => {
        const t = setTimeout(res, CHILD_CLOSE_DRAIN_MS);
        t.unref?.();
        closeWaiters.push(() => {
          clearTimeout(t);
          res();
        });
      });
    };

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

    const terminateAndFinish = (buildError: () => ExecErrorLike) => {
      if (settled || terminating) return;
      terminating = true;
      if (timer) clearTimeout(timer);
      void (async () => {
        await killTree(child.pid, platform);
        await waitForChildCloseBounded();
        finish(buildError());
      })();
    };

    const timer =
      options.timeout && options.timeout > 0
        ? setTimeout(() => {
            timedOut = true;
            terminateAndFinish(() => {
              const err = new Error(
                `Process timed out after ${options.timeout}ms`
              ) as ExecErrorLike;
              err.killed = true;
              err.signal = 'SIGKILL';
              err.stdout = stdout;
              err.stderr = stderr;
              return err;
            });
          }, options.timeout)
        : null;

    const onAbort = () => {
      terminateAndFinish(() => {
        const abortErr = new Error('The operation was aborted') as ExecErrorLike;
        abortErr.name = 'AbortError';
        return abortErr;
      });
    };

    options.signal?.addEventListener('abort', onAbort, { once: true });

    child.stdout?.on('data', (chunk: Buffer) => {
      if (settled || terminating) return;
      stdoutBytes += chunk.byteLength;
      if (stdoutBytes <= maxBuffer) {
        stdout += stdoutDecoder.write(chunk);
      } else {
        terminateAndFinish(() => {
          const err = new Error('stdout maxBuffer length exceeded') as ExecErrorLike;
          err.code = 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
          err.stdout = stdout;
          err.stderr = stderr;
          return err;
        });
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      if (settled || terminating) return;
      stderrBytes += chunk.byteLength;
      if (stderrBytes <= maxBuffer) {
        stderr += stderrDecoder.write(chunk);
      } else {
        terminateAndFinish(() => {
          const err = new Error('stderr maxBuffer length exceeded') as ExecErrorLike;
          err.code = 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
          err.stdout = stdout;
          err.stderr = stderr;
          return err;
        });
      }
    });

    child.on('error', (err: ExecErrorLike) => {
      markChildClosed();
      if (terminating) return;
      finish(err);
    });

    child.on('close', (code, signal) => {
      stdout += stdoutDecoder.end();
      stderr += stderrDecoder.end();
      markChildClosed();
      if (settled || terminating) return;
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
 *   `asm!`, `unsafe`, `#[export_name]`, `#[path = "..."]`, `mod foo;`, etc.) to the sandboxed
 *   `play.rust-lang.org` container by returning `{ available: false }`.
 * - Sanitizes `rustc`'s compiler environment (`buildSafeCompilerEnv`) and runs the compiled
 *   binary with `buildSafeChildEnv()` (empty on POSIX; Windows system root only) and cross-platform
 *   process-tree termination (`killProcessTree`) so server secrets never leak and runaway child
 *   process trees are killed cleanly before temporary directory cleanup.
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
  const hostEnv = options?.env ?? process.env;
  const compilerEnv = buildSafeCompilerEnv(hostEnv);
  const childEnv = buildSafeChildEnv(hostEnv, targetPlatform);

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'rust-wb-'));
  const sourcePath = path.join(tempDir, 'main.rs');
  const binaryName = targetPlatform === 'win32' ? 'main.exe' : 'main';
  const binaryPath = path.join(tempDir, binaryName);

  try {
    await writeFile(sourcePath, code, 'utf8');

    // Step 1: Compile with local rustc (debug mode, color disabled, sanitized compiler environment)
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
          env: compilerEnv,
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
    await rm(tempDir, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 50,
    }).catch(() => {});
  }
}

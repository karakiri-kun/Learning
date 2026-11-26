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
 * - Runs the compiled binary with an empty environment (`env: {}`) so server secrets
 *   such as `GEMINI_API_KEY` are never exposed to user code.
 * - Cleans up the temporary workspace unconditionally in `finally`.
 * - Returns `{ available: false }` if `rustc` is not installed so callers can fall back
 *   to `play.rust-lang.org`.
 */
export async function executeWithLocalRustc(
  code: string,
  options?: {
    edition?: SupportedRustEdition;
    compileTimeoutMs?: number;
    runTimeoutMs?: number;
    signal?: AbortSignal;
    execFileImpl?: ExecFileFn;
  }
): Promise<LocalRustcResult> {
  const edition = options?.edition ?? resolveRustEdition();
  const compileTimeoutMs = Math.max(1_000, options?.compileTimeoutMs ?? DEFAULT_COMPILE_TIMEOUT_MS);
  const runTimeoutMs = Math.max(500, options?.runTimeoutMs ?? DEFAULT_RUN_TIMEOUT_MS);
  const execFileImpl = options?.execFileImpl ?? defaultExecFile;

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'rust-wb-'));
  const sourcePath = path.join(tempDir, 'main.rs');
  const binaryName = process.platform === 'win32' ? 'main.exe' : 'main';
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
      if (isMissingBinaryError(e)) {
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

    // Step 2: Execute compiled binary with empty environment (prevents leaking host secrets)
    try {
      const ran = await execFileImpl(binaryPath, [], {
        cwd: tempDir,
        timeout: runTimeoutMs,
        maxBuffer: RUN_MAX_BUFFER,
        signal: options?.signal,
        env: {},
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

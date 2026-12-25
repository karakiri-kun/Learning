import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { resolveRustEdition, type SupportedRustEdition } from '../shared/rustEdition.ts';
import {
  asText,
  buildSafeChildEnv,
  buildSafeCompilerEnv,
  containsUnsafeLocalHostOps,
  defaultExecFile,
  isHostEnvironmentFailure,
  isMissingBinaryError,
  isTimeoutError,
  killProcessTree,
  MAX_COMPILED_BINARY_BYTES,
  RUN_MAX_BUFFER,
  RUN_MAX_MEMORY_MB,
  type ExecErrorLike,
  type KillProcessTreeDeps,
} from './localRustcSandbox.ts';

import {
  buildDockerRustcArgs,
  isDockerAvailable,
  isUnsandboxedCiOnlyAllowed,
  resolveDockerSandboxImage,
  runLocalRustInDocker,
} from './localRustcDocker.ts';

export {
  buildDockerRustcArgs,
  buildSafeChildEnv,
  buildSafeCompilerEnv,
  containsUnsafeLocalHostOps,
  defaultExecFile,
  isDockerAvailable,
  isHostEnvironmentFailure,
  isUnsandboxedCiOnlyAllowed,
  killProcessTree,
  resolveDockerSandboxImage,
  resolveRustEdition,
  type KillProcessTreeDeps,
  type SupportedRustEdition,
};

const DEFAULT_COMPILE_TIMEOUT_MS = 10_000;
const DEFAULT_RUN_TIMEOUT_MS = 4_000;
const COMPILE_MAX_BUFFER = 256 * 1024;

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
 * Compiles and runs Rust source locally when `RUST_LOCAL_EXECUTION=true`.
 * - Real OS isolation is enforced by ephemeral Docker containers (`runLocalRustInDocker`).
 * - Fails closed (`{ available: false }`, seamlessly falling back to `play.rust-lang.org`)
 *   when Docker is unavailable, unless `RUST_LOCAL_UNSANDBOXED_CI_ONLY=true` is explicitly set
 *   inside an ephemeral CI runner VM.
 * - `containsUnsafeLocalHostOps` is an optional accidental-footgun lint only (NOT a security boundary).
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
    dockerAvailableOverride?: boolean;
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

  const hostEnv = options?.env ?? process.env;
  const edition = options?.edition ?? resolveRustEdition(hostEnv);
  const compileTimeoutMs = Math.max(1_000, options?.compileTimeoutMs ?? DEFAULT_COMPILE_TIMEOUT_MS);
  const runTimeoutMs = Math.max(500, options?.runTimeoutMs ?? DEFAULT_RUN_TIMEOUT_MS);
  const execFileImpl = options?.execFileImpl ?? defaultExecFile;

  if (!isUnsandboxedCiOnlyAllowed(hostEnv)) {
    const dockerReady =
      options?.dockerAvailableOverride !== undefined
        ? options.dockerAvailableOverride
        : await isDockerAvailable(execFileImpl, {
            bypassCache: Boolean(options?.execFileImpl),
          });
    if (!dockerReady) {
      return {
        available: false,
        success: false,
        stdout: '',
        stderr: '',
      };
    }
    return runLocalRustInDocker(code, {
      edition,
      timeoutMs: compileTimeoutMs + runTimeoutMs,
      signal: options?.signal,
      execFileImpl,
      env: hostEnv,
    });
  }

  const targetPlatform = options?.platform ?? process.platform;
  const compilerEnv = buildSafeCompilerEnv(hostEnv);
  const childEnv = buildSafeChildEnv(hostEnv, targetPlatform);

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'rust-wb-'));
  const sourcePath = path.join(tempDir, 'main.rs');
  const binaryName = targetPlatform === 'win32' ? 'main.exe' : 'main';
  const binaryPath = path.join(tempDir, binaryName);

  try {
    await writeFile(sourcePath, code, 'utf8');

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

    try {
      const binStat = await stat(binaryPath).catch(() => null);
      if (binStat && binStat.size > MAX_COMPILED_BINARY_BYTES) {
        return {
          available: true,
          success: false,
          stdout: '',
          stderr: `Compiled binary exceeded the ${Math.round(MAX_COMPILED_BINARY_BYTES / (1024 * 1024))} MB local execution safety limit.`,
        };
      }
      const ran = await execFileImpl(binaryPath, [], {
        cwd: tempDir,
        timeout: runTimeoutMs,
        maxBuffer: RUN_MAX_BUFFER,
        maxMemoryMb: RUN_MAX_MEMORY_MB,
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

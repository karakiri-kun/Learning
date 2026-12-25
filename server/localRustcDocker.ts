import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { SupportedRustEdition } from '../shared/rustEdition.ts';
import {
  asText,
  buildSafeCompilerEnv,
  defaultExecFile,
  isMissingBinaryError,
  isTimeoutError,
  RUN_MAX_BUFFER,
  type ExecErrorLike,
} from './localRustcSandbox.ts';
import type { ExecFileFn, LocalRustcResult } from './localRustc.ts';

export const DEFAULT_RUST_SANDBOX_DOCKER_IMAGE = 'rust:1.85-slim';

const DOCKER_INFO_TIMEOUT_MS = 3_000;
const DOCKER_SAFE_IMAGE_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/:@-]{0,127}$/;

let cachedDockerAvailable: boolean | null = null;

export interface DockerRustcArgsOptions {
  workDir: string;
  edition: SupportedRustEdition;
  image?: string;
}

/**
 * Resolves the Docker image used for OS-containerized local `rustc` execution.
 * Rejects whitespace/shell metacharacters and falls back to `rust:1.85-slim`.
 */
export function resolveDockerSandboxImage(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.RUST_SANDBOX_DOCKER_IMAGE?.trim();
  if (raw && DOCKER_SAFE_IMAGE_RE.test(raw)) {
    return raw;
  }
  return DEFAULT_RUST_SANDBOX_DOCKER_IMAGE;
}

/**
 * Explicit CI-only escape hatch allowing unsandboxed host `rustc` inside ephemeral CI VMs.
 * Must NEVER be enabled on developer laptops or shared hosts.
 */
export function isUnsandboxedCiOnlyAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.RUST_LOCAL_UNSANDBOXED_CI_ONLY?.trim().toLowerCase() === 'true';
}

/**
 * Builds hardened `docker run` arguments that compile and execute `main.rs` inside a single
 * ephemeral container with no network, read-only rootfs, dropped Linux capabilities,
 * non-root nobody UID/GID, PID/memory/CPU limits, read-only source mount, and a bounded
 * `/tmp` tmpfs for the compiled binary.
 */
export function buildDockerRustcArgs(options: DockerRustcArgsOptions): string[] {
  const image =
    options.image?.trim() && DOCKER_SAFE_IMAGE_RE.test(options.image.trim())
      ? options.image.trim()
      : DEFAULT_RUST_SANDBOX_DOCKER_IMAGE;

  return [
    'run',
    '--rm',
    '--network=none',
    '--read-only',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges',
    '--pids-limit=64',
    '--memory=256m',
    '--cpus=0.5',
    '--user=65534:65534',
    '--tmpfs',
    '/tmp:rw,nosuid,nodev,size=64m',
    '-v',
    `${options.workDir}:/work:ro`,
    '-w',
    '/work',
    image,
    '/bin/sh',
    '-c',
    `rustc --edition ${options.edition} --color never main.rs -o /tmp/main_bin && chmod +x /tmp/main_bin && /tmp/main_bin`,
  ];
}

/**
 * Probes whether the Docker CLI and daemon are reachable on the host (cached per process).
 */
export async function isDockerAvailable(
  execFileImpl: ExecFileFn = defaultExecFile,
  options?: { bypassCache?: boolean }
): Promise<boolean> {
  if (!options?.bypassCache && cachedDockerAvailable !== null) {
    return cachedDockerAvailable;
  }
  try {
    await execFileImpl('docker', ['info'], {
      timeout: DOCKER_INFO_TIMEOUT_MS,
      maxBuffer: RUN_MAX_BUFFER,
      windowsHide: true,
    });
    if (!options?.bypassCache) {
      cachedDockerAvailable = true;
    }
    return true;
  } catch {
    if (!options?.bypassCache) {
      cachedDockerAvailable = false;
    }
    return false;
  }
}

function isDockerInfraFailure(err: ExecErrorLike): boolean {
  if (isMissingBinaryError(err)) return true;
  const combined = `${asText(err.stderr)}\n${err.message ?? ''}`;
  return /Cannot connect to the Docker daemon|docker daemon is not running|Unable to find image|pull access denied|No such image|error during connect/i.test(
    combined
  );
}

/**
 * Compiles and executes Rust source inside an ephemeral, network-isolated Docker container.
 * Fails closed (`available: false`) if Docker or the sandbox image is unavailable so the
 * caller seamlessly falls back to the remote sandboxed `play.rust-lang.org` backend.
 */
export async function runLocalRustInDocker(
  code: string,
  options: {
    edition: SupportedRustEdition;
    timeoutMs: number;
    signal?: AbortSignal;
    execFileImpl?: ExecFileFn;
    env?: NodeJS.ProcessEnv;
  }
): Promise<LocalRustcResult> {
  const hostEnv = options.env ?? process.env;
  const execFileImpl = options.execFileImpl ?? defaultExecFile;
  const image = resolveDockerSandboxImage(hostEnv);
  const compilerEnv = buildSafeCompilerEnv(hostEnv);

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'rust-wb-docker-'));
  const sourcePath = path.join(tempDir, 'main.rs');

  try {
    await writeFile(sourcePath, code, 'utf8');
    const args = buildDockerRustcArgs({
      workDir: tempDir,
      edition: options.edition,
      image,
    });

    const ran = await execFileImpl('docker', args, {
      cwd: tempDir,
      timeout: Math.max(2_000, options.timeoutMs),
      maxBuffer: RUN_MAX_BUFFER,
      signal: options.signal,
      env: compilerEnv,
      windowsHide: true,
    });

    return {
      available: true,
      success: true,
      stdout: ran.stdout ?? '',
      stderr: ran.stderr ?? '',
    };
  } catch (err) {
    const e = err as ExecErrorLike;
    if (options.signal?.aborted || e.name === 'AbortError') {
      throw err;
    }
    if (isDockerInfraFailure(e)) {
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
          `Docker rustc execution timed out after ${Math.round(options.timeoutMs / 1000)}s.`,
        timedOut: true,
      };
    }
    return {
      available: true,
      success: false,
      stdout: asText(e.stdout),
      stderr: asText(e.stderr) || e.message || 'Docker rustc compilation or execution failed.',
    };
  } finally {
    await rm(tempDir, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 50,
    }).catch(() => {});
  }
}

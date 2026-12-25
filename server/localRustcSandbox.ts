import { execFile as execFileCallback, spawn } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { getCachedRustTokens, stripRustComments } from '../shared/verifiers.ts';

export const RUN_MAX_BUFFER = 64 * 1024;
const TASKKILL_TIMEOUT_MS = 1_500;
const CHILD_CLOSE_DRAIN_MS = 150;

export interface ExecErrorLike {
  code?: string | number;
  killed?: boolean;
  signal?: string | null;
  stdout?: string | Buffer;
  stderr?: string | Buffer;
  name?: string;
  message?: string;
}

export function asText(value: string | Buffer | undefined): string {
  if (typeof value === 'string') return value;
  if (Buffer.isBuffer(value)) return value.toString('utf8');
  return '';
}

export function isMissingBinaryError(err: ExecErrorLike): boolean {
  return err.code === 'ENOENT' || err.code === 'EACCES';
}

export function isTimeoutError(err: ExecErrorLike): boolean {
  return Boolean(err.killed || err.signal === 'SIGTERM' || err.signal === 'SIGKILL');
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

const WINDOWS_LOADER_EXIT_CODES = new Set([
  3221225781, // 0xC0000135
  -1073741515,
  3221225794, // 0xC0000142
  -1073741502,
  3221225595, // 0xC000007B
  -1073741701,
]);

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

export const RUN_MAX_MEMORY_MB = 256;
export const MAX_COMPILED_BINARY_BYTES = 16 * 1024 * 1024;

const UNSAFE_LOCAL_HOST_PATTERNS: RegExp[] = [
  /\b(?:std|core|alloc)\s*::\s*\{?[^;]*\b(?:fs|process|net|env|os|ffi|path|ptr|thread|arch|intrinsics|mem)\b/,
  /\b(?:include_str|include_bytes|include|env|option_env|asm|global_asm|llvm_asm|macro_rules|concat)\s*!/,
  /#\s*!?\s*\[\s*(?:link|link_name|link_section|export_name|no_mangle|path|proc_macro|macro_export|recursion_limit|type_length_limit)\b/,
  /#\s*!?\s*\[[^\]]*\b(?:path|export_name|link_section|link_name|no_mangle|recursion_limit|type_length_limit)\s*[=(,\]]/,
  /\bmod\s+(?:r#)?[a-zA-Z_][a-zA-Z0-9_]*\s*;/,
  /\buse\b[^;]*\b(?:std|core|alloc)\s+as\b/,
  /\bextern\b/,
  /\bunsafe\b/,
  /\buse\b[^;]*::\s*\*/,
  // Guard against trivial local-host OOM bombs (`vec![0; 1 << 30]`, `[0u8; 100_000_000]`, `with_capacity(1 << 28)`)
  /(?:vec!\s*\[[^;\]]*;|\[[^;\]]*;|\bwith_capacity\s*\()\s*(?:1\s*<<\s*(?:2[5-9]|[3-9]\d)|[1-9]\d{7,}|[1-9]\d{1,2}(?:_\d{3}){2,})/,
];

/**
 * Best-effort defense-in-depth for accidental footguns only — NOT an OS or container
 * security boundary against adversarial code (trusted solo local dev only).
 */
export function containsUnsafeLocalHostOps(code: string): boolean {
  const tokens = getCachedRustTokens(code);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type === 'comment' || tok.type === 'string' || tok.type === 'char') {
      continue;
    }
    const trimmed = tok.value.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/).map((w) => (w.startsWith('r#') ? w.slice(2) : w));
    if (tok.type === 'macro' && UNSAFE_MACRO_NAMES.has(words[0])) return true;
    if ((tok.type === 'keyword' || tok.type === 'plain') && words.some((w) => w === 'unsafe' || w === 'extern')) {
      return true;
    }
    const firstUnsafe = tok.type === 'plain' && UNSAFE_MODULE_IDENTIFIERS.has(words[0]);
    const lastUnsafe = tok.type === 'plain' && UNSAFE_MODULE_IDENTIFIERS.has(words[words.length - 1]);
    if (firstUnsafe || lastUnsafe) {
      let prevIdx = i - 1;
      while (prevIdx >= 0 && (tokens[prevIdx].type === 'comment' || /^\s+$/.test(tokens[prevIdx].value))) prevIdx--;
      const prevVal = prevIdx >= 0 ? tokens[prevIdx].value.trim() : '';
      let nextIdx = i + 1;
      while (nextIdx < tokens.length && (tokens[nextIdx].type === 'comment' || /^\s+$/.test(tokens[nextIdx].value))) nextIdx++;
      const nextVal = nextIdx < tokens.length ? tokens[nextIdx].value.trim() : '';
      if ((firstUnsafe && (prevVal.endsWith('::') || prevVal.endsWith('{') || prevVal.endsWith(','))) || (lastUnsafe && nextVal.startsWith('::'))) {
        return true;
      }
    }
  }

  const stripped = stripRustComments(code);
  return UNSAFE_LOCAL_HOST_PATTERNS.some((re) => re.test(stripped));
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
    killFn(-pid, 'SIGKILL');
  } catch {
    try {
      killFn(pid, 'SIGKILL');
    } catch {
      // already exited
    }
  }
}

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
    maxMemoryMb?: number;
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
    const usePosixMemLimit =
      platform !== 'win32' &&
      typeof options.maxMemoryMb === 'number' &&
      Number.isFinite(options.maxMemoryMb) &&
      options.maxMemoryMb >= 32;
    const spawnFile = usePosixMemLimit ? '/bin/sh' : file;
    const spawnArgs = usePosixMemLimit
      ? [
          '-c',
          `ulimit -v ${Math.floor(options.maxMemoryMb! * 1024)} -f 2048 2>/dev/null || true; exec "$@"`,
          '_',
          file,
          ...args,
        ]
      : [...args];

    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(spawnFile, spawnArgs, {
        cwd: options.cwd,
        env: options.env,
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

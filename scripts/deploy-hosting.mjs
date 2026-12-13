#!/usr/bin/env node
/**
 * Resilient Firebase Hosting deployment & auth persistence helper.
 *
 * Why previous CLI sessions vanished on container restarts:
 *  - Cloud sandbox containers wipe `/root/.config/configstore/firebase-tools.json` on recycle.
 *  - Earlier caching wrote `.firebase/firebase-tools.json` as `root:root` mode `0600`, which
 *    prevented the `appuser` workspace snapshotter from reading and preserving it (unlike
 *    `hosting.ZGlzdA.cache`, which was readable by `appuser` and survived).
 *
 * Permanent fixes implemented here:
 *  1. Supports non-expiring Service Account auth (`GOOGLE_APPLICATION_CREDENTIALS` env var
 *     or git-ignored `.firebase/service-account.json`) and `FIREBASE_TOKEN` env var.
 *  2. Aligns `.firebase/` and cached auth file ownership with the workspace root owner
 *     (`appuser:appuser`, mode `0600`) so workspace snapshots can read & preserve them while
 *     keeping files private and strictly git-ignored + excluded from Hosting uploads.
 *  3. Provides durable 2-step PKCE OAuth CLI login (`--login-start` / `--login-complete <code>`)
 *     using `firebase-tools`'s official remote OAuth flow so non-interactive sessions never
 *     lose the PKCE verifier between turns.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function resolveHostingAuthPaths(options = {}) {
  const repoRoot = options.repoRoot ?? DEFAULT_REPO_ROOT;
  const homeDir = options.homeDir ?? os.homedir();
  const workspaceCacheDir = path.join(repoRoot, '.firebase');
  return {
    repoRoot,
    workspaceCacheDir,
    workspaceAuthCache: path.join(workspaceCacheDir, 'firebase-tools.json'),
    workspaceServiceAccount: path.join(workspaceCacheDir, 'service-account.json'),
    pendingOauthFile: path.join(workspaceCacheDir, '.pending-oauth.json'),
    globalConfigDir: path.join(homeDir, '.config', 'configstore'),
    globalAuthFile: path.join(homeDir, '.config', 'configstore', 'firebase-tools.json'),
  };
}

export function hasAuthenticatedCliSession(filePath) {
  try {
    if (!fs.existsSync(filePath)) return false;
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Boolean(
      (data && data.tokens && data.tokens.refresh_token) ||
        (Array.isArray(data?.activeAccounts) && data.activeAccounts.length > 0) ||
        data?.user
    );
  } catch {
    return false;
  }
}

export function parseServiceAccountJson(rawValue) {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  const candidates = [trimmed];
  if (!trimmed.startsWith('{')) {
    try {
      candidates.push(Buffer.from(trimmed, 'base64').toString('utf8').trim());
    } catch {
      // Ignore invalid base64
    }
  }
  for (const text of candidates) {
    try {
      const data = JSON.parse(text);
      if (
        data?.type === 'service_account' &&
        typeof data?.client_email === 'string' &&
        typeof data?.private_key === 'string' &&
        data.private_key.includes('PRIVATE KEY')
      ) {
        return JSON.stringify(data);
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export function readDefaultFirebaseProjectId(repoRoot) {
  try {
    const rcPath = path.join(repoRoot, '.firebaserc');
    if (!fs.existsSync(rcPath)) return null;
    const rc = JSON.parse(fs.readFileSync(rcPath, 'utf8'));
    const projectId = rc?.projects?.default;
    return typeof projectId === 'string' && projectId.trim().length > 0 ? projectId.trim() : null;
  } catch {
    return null;
  }
}

export function findPersistedArtifactServiceAccount(repoRoot, maxDepth = 8) {
  const artifactsRoot = path.join(repoRoot, '.aistudio', 'artifacts');
  if (!fs.existsSync(artifactsRoot)) return null;

  const expectedProjectId = readDefaultFirebaseProjectId(repoRoot);
  let bestMatch = null;

  function visit(dir, depth) {
    if (depth > maxDepth) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        visit(fullPath, depth + 1);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;

      try {
        const stat = fs.statSync(fullPath);
        if (stat.size === 0 || stat.size > 32768) continue;
        const normalized = parseServiceAccountJson(fs.readFileSync(fullPath, 'utf8'));
        if (!normalized) continue;

        const parsed = JSON.parse(normalized);
        const matchesProject = Boolean(expectedProjectId && parsed?.project_id === expectedProjectId);
        const rank = matchesProject ? 2 : expectedProjectId ? 1 : 2;
        if (
          !bestMatch ||
          rank > bestMatch.rank ||
          (rank === bestMatch.rank && stat.mtimeMs > bestMatch.mtimeMs)
        ) {
          bestMatch = { filePath: fullPath, rank, mtimeMs: stat.mtimeMs };
        }
      } catch {
        // Ignore unreadable or non-JSON files
      }
    }
  }

  visit(artifactsRoot, 0);
  return bestMatch?.filePath ?? null;
}

export function isValidServiceAccountFile(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return false;
    return parseServiceAccountJson(fs.readFileSync(filePath, 'utf8')) !== null;
  } catch {
    return false;
  }
}

/**
 * Ensures workspace-cached auth files match the owner (uid/gid) of `repoRoot`
 * (e.g. `appuser:appuser` in sandbox containers where shell commands run as `root`),
 * so the workspace persistence layer can read and preserve them across restarts.
 */
export function alignWorkspaceOwnership(targetPath, repoRoot, mode = 0o600) {
  if (!fs.existsSync(targetPath)) return;
  try {
    fs.chmodSync(targetPath, mode);
  } catch {
    // Ignore on filesystems that disallow chmod
  }
  try {
    if (typeof process.getuid === 'function' && process.getuid() === 0) {
      const repoStat = fs.statSync(repoRoot);
      fs.chownSync(targetPath, repoStat.uid, repoStat.gid);
    }
  } catch {
    // Non-fatal on environments without chown support
  }
}

export function syncFirebaseCliAuthCache(options = {}) {
  const paths = resolveHostingAuthPaths(options);
  const globalHasAuth = hasAuthenticatedCliSession(paths.globalAuthFile);
  const workspaceHasAuth = hasAuthenticatedCliSession(paths.workspaceAuthCache);

  if (globalHasAuth) {
    fs.mkdirSync(paths.workspaceCacheDir, { recursive: true });
    alignWorkspaceOwnership(paths.workspaceCacheDir, paths.repoRoot, 0o755);
    fs.copyFileSync(paths.globalAuthFile, paths.workspaceAuthCache);
    alignWorkspaceOwnership(paths.workspaceAuthCache, paths.repoRoot, 0o600);
    return 'backed-up';
  }

  if (!globalHasAuth && workspaceHasAuth) {
    fs.mkdirSync(paths.globalConfigDir, { recursive: true });
    fs.copyFileSync(paths.workspaceAuthCache, paths.globalAuthFile);
    try {
      fs.chmodSync(paths.globalAuthFile, 0o600);
    } catch {
      // Ignore chmod errors
    }
    // Also repair ownership on the workspace cache in case an older run left it root:root 0600
    alignWorkspaceOwnership(paths.workspaceCacheDir, paths.repoRoot, 0o755);
    alignWorkspaceOwnership(paths.workspaceAuthCache, paths.repoRoot, 0o600);
    return 'restored';
  }

  return 'none';
}

export function resolveDeployAuth(options = {}) {
  const env = options.env ?? process.env;
  const paths = resolveHostingAuthPaths(options);

  const rawJsonSecret =
    env.FIREBASE_SERVICE_ACCOUNT_JSON ??
    env.FIREBASE_SERVICE_ACCOUNT ??
    env.FIREBASE_SERVICE_ACCOUNT_GEN_LANG_CLIENT_0356877739;
  const normalizedSaJson = parseServiceAccountJson(rawJsonSecret);
  if (normalizedSaJson) {
    const tmpFile = path.join(os.tmpdir(), `firebase-sa-${process.pid}-${Date.now()}.json`);
    fs.writeFileSync(tmpFile, normalizedSaJson, { encoding: 'utf8', mode: 0o600 });
    return {
      mode: 'service-account-json-env',
      envPatch: { GOOGLE_APPLICATION_CREDENTIALS: tmpFile },
      cleanup: () => {
        try {
          fs.rmSync(tmpFile, { force: true });
        } catch {
          // Ignore cleanup errors
        }
      },
    };
  }

  if (env.GOOGLE_APPLICATION_CREDENTIALS && isValidServiceAccountFile(env.GOOGLE_APPLICATION_CREDENTIALS)) {
    return {
      mode: 'service-account-env',
      envPatch: { GOOGLE_APPLICATION_CREDENTIALS: env.GOOGLE_APPLICATION_CREDENTIALS },
    };
  }

  if (isValidServiceAccountFile(paths.workspaceServiceAccount)) {
    alignWorkspaceOwnership(paths.workspaceCacheDir, paths.repoRoot, 0o755);
    alignWorkspaceOwnership(paths.workspaceServiceAccount, paths.repoRoot, 0o600);
    return {
      mode: 'service-account-file',
      envPatch: { GOOGLE_APPLICATION_CREDENTIALS: paths.workspaceServiceAccount },
    };
  }

  const persistedArtifactSa = findPersistedArtifactServiceAccount(paths.repoRoot);
  if (persistedArtifactSa) {
    return {
      mode: 'service-account-artifact',
      envPatch: { GOOGLE_APPLICATION_CREDENTIALS: persistedArtifactSa },
    };
  }

  if (env.FIREBASE_TOKEN && env.FIREBASE_TOKEN.trim().length > 0) {
    return {
      mode: 'firebase-token-env',
      envPatch: { FIREBASE_TOKEN: env.FIREBASE_TOKEN.trim() },
    };
  }

  const cacheStatus = syncFirebaseCliAuthCache(options);
  if (cacheStatus === 'backed-up' || cacheStatus === 'restored') {
    return {
      mode: 'cli-cache',
      cacheStatus,
      envPatch: {},
    };
  }

  return { mode: 'none', envPatch: {} };
}

function loadGlobalFirebaseToolsAuth() {
  const require = createRequire(import.meta.url);
  const candidates = [
    '/usr/local/lib/node_modules/firebase-tools/lib/auth.js',
    path.join(path.dirname(fs.realpathSync('/usr/local/bin/firebase')), '..', 'auth.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return require(candidate);
    }
  }
  throw new Error('Could not locate global firebase-tools auth module.');
}

async function runLoginStart(options = {}) {
  const paths = resolveHostingAuthPaths(options);
  const fbAuth = loadGlobalFirebaseToolsAuth();
  const { sessionId, sessionIdPrefix, loginUrl, codeVerifier } = await fbAuth.loginRemotelyStart();

  fs.mkdirSync(paths.workspaceCacheDir, { recursive: true });
  alignWorkspaceOwnership(paths.workspaceCacheDir, paths.repoRoot, 0o755);
  fs.writeFileSync(
    paths.pendingOauthFile,
    JSON.stringify({ sessionId, sessionIdPrefix, codeVerifier, createdAt: new Date().toISOString() }, null, 2),
    'utf8'
  );
  alignWorkspaceOwnership(paths.pendingOauthFile, paths.repoRoot, 0o600);

  console.log(JSON.stringify({ sessionIdPrefix, loginUrl }, null, 2));
}

async function runLoginComplete(code, options = {}) {
  const trimmedCode = String(code ?? '').trim();
  if (!trimmedCode) {
    console.error('[deploy:hosting] Missing authorization code for --login-complete.');
    process.exit(1);
  }
  const paths = resolveHostingAuthPaths(options);
  if (!fs.existsSync(paths.pendingOauthFile)) {
    console.error('[deploy:hosting] No pending OAuth session found. Run --login-start first.');
    process.exit(1);
  }
  const pending = JSON.parse(fs.readFileSync(paths.pendingOauthFile, 'utf8'));
  const fbAuth = loadGlobalFirebaseToolsAuth();
  const creds = await fbAuth.loginRemotelyComplete(trimmedCode, pending.codeVerifier);
  fbAuth.recordCredentials(creds);
  try {
    fs.unlinkSync(paths.pendingOauthFile);
  } catch {
    // Ignore cleanup errors
  }

  const syncStatus = syncFirebaseCliAuthCache(options);
  console.log(
    `[deploy:hosting] Authenticated as ${creds.user?.email ?? 'Firebase user'} and persisted workspace cache (${syncStatus}).`
  );
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--login-start')) {
    await runLoginStart();
    return;
  }

  const completeIdx = args.indexOf('--login-complete');
  if (completeIdx !== -1) {
    const code = args[completeIdx + 1];
    await runLoginComplete(code);
    if (!args.includes('--deploy')) {
      return;
    }
  }

  const auth = resolveDeployAuth();

  try {
    if (args.includes('--status')) {
      console.log(JSON.stringify({ authMode: auth.mode, cacheStatus: auth.cacheStatus ?? null }));
      return;
    }

    if (args.includes('--sync-only')) {
      console.log(`[deploy:hosting] Auth sync complete (mode=${auth.mode}).`);
      return;
    }

    if (auth.mode === 'none') {
      console.error(
        '[deploy:hosting] No Firebase Hosting credentials found. Either:\n' +
          '  1. Set FIREBASE_SERVICE_ACCOUNT_JSON env secret (raw or base64 service account JSON), OR\n' +
          '  2. Place a GCP service account JSON at .firebase/service-account.json (or set GOOGLE_APPLICATION_CREDENTIALS), OR\n' +
          '  3. Run `node scripts/deploy-hosting.mjs --login-start`, authorize once, then `--login-complete <code> --deploy`.'
      );
      process.exit(1);
    }

    console.log(`[deploy:hosting] Using auth mode: ${auth.mode}`);
    const buildRes = spawnSync('npm', ['run', 'build'], {
      cwd: DEFAULT_REPO_ROOT,
      stdio: 'inherit',
      env: process.env,
    });
    if (buildRes.status !== 0) {
      process.exit(buildRes.status ?? 1);
    }

    const deployRes = spawnSync('firebase', ['deploy', '--only', 'hosting'], {
      cwd: DEFAULT_REPO_ROOT,
      stdio: 'inherit',
      env: { ...process.env, ...auth.envPatch, NO_COLOR: '1' },
    });
    syncFirebaseCliAuthCache();
    if (deployRes.status !== 0) {
      process.exit(deployRes.status ?? 1);
    }
  } finally {
    auth.cleanup?.();
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error('[deploy:hosting] Failed:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}

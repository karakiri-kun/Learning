import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  hasAuthenticatedCliSession,
  isValidServiceAccountFile,
  resolveDeployAuth,
  resolveHostingAuthPaths,
  syncFirebaseCliAuthCache,
} from './deploy-hosting.mjs';

test('syncFirebaseCliAuthCache backs up and restores CLI session across container resets', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-hosting-test-'));
  const repoRoot = path.join(tmpRoot, 'repo');
  const homeDir = path.join(tmpRoot, 'home');
  fs.mkdirSync(repoRoot, { recursive: true });
  fs.mkdirSync(homeDir, { recursive: true });

  try {
    const paths = resolveHostingAuthPaths({ repoRoot, homeDir });
    fs.mkdirSync(paths.globalConfigDir, { recursive: true });
    fs.writeFileSync(
      paths.globalAuthFile,
      JSON.stringify({ user: { email: 'dev@example.com' }, tokens: { refresh_token: 'rt-123' } }),
      'utf8'
    );

    assert.equal(hasAuthenticatedCliSession(paths.globalAuthFile), true);
    assert.equal(syncFirebaseCliAuthCache({ repoRoot, homeDir }), 'backed-up');
    assert.equal(hasAuthenticatedCliSession(paths.workspaceAuthCache), true);

    // Simulate container restart wiping homeDir configstore
    fs.rmSync(paths.globalAuthFile, { force: true });
    assert.equal(hasAuthenticatedCliSession(paths.globalAuthFile), false);

    assert.equal(syncFirebaseCliAuthCache({ repoRoot, homeDir }), 'restored');
    assert.equal(hasAuthenticatedCliSession(paths.globalAuthFile), true);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('resolveDeployAuth prioritizes Service Account over CLI cache and detects missing auth cleanly', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-hosting-auth-'));
  const repoRoot = path.join(tmpRoot, 'repo');
  const homeDir = path.join(tmpRoot, 'home');
  fs.mkdirSync(repoRoot, { recursive: true });
  fs.mkdirSync(homeDir, { recursive: true });

  try {
    const paths = resolveHostingAuthPaths({ repoRoot, homeDir });

    // No credentials anywhere
    const noneAuth = resolveDeployAuth({ repoRoot, homeDir, env: {} });
    assert.equal(noneAuth.mode, 'none');

    // Workspace service account JSON
    fs.mkdirSync(paths.workspaceCacheDir, { recursive: true });
    fs.writeFileSync(
      paths.workspaceServiceAccount,
      JSON.stringify({
        type: 'service_account',
        client_email: 'deployer@gen-lang-client-0356877739.iam.gserviceaccount.com',
        private_key: '-----BEGIN PRIVATE KEY-----\nTEST\n-----END PRIVATE KEY-----\n',
      }),
      'utf8'
    );
    assert.equal(isValidServiceAccountFile(paths.workspaceServiceAccount), true);

    const saAuth = resolveDeployAuth({ repoRoot, homeDir, env: {} });
    assert.equal(saAuth.mode, 'service-account-file');
    assert.equal(saAuth.envPatch.GOOGLE_APPLICATION_CREDENTIALS, paths.workspaceServiceAccount);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('resolveDeployAuth supports raw and base64 FIREBASE_SERVICE_ACCOUNT_JSON env secrets with cleanup', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-hosting-json-env-'));
  const repoRoot = path.join(tmpRoot, 'repo');
  const homeDir = path.join(tmpRoot, 'home');
  fs.mkdirSync(repoRoot, { recursive: true });
  fs.mkdirSync(homeDir, { recursive: true });

  const sampleSa = JSON.stringify({
    type: 'service_account',
    client_email: 'deployer@gen-lang-client-0356877739.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\nTEST\n-----END PRIVATE KEY-----\n',
  });

  try {
    const rawAuth = resolveDeployAuth({
      repoRoot,
      homeDir,
      env: { FIREBASE_SERVICE_ACCOUNT_JSON: sampleSa },
    });
    assert.equal(rawAuth.mode, 'service-account-json-env');
    assert.equal(isValidServiceAccountFile(rawAuth.envPatch.GOOGLE_APPLICATION_CREDENTIALS), true);
    rawAuth.cleanup?.();
    assert.equal(fs.existsSync(rawAuth.envPatch.GOOGLE_APPLICATION_CREDENTIALS), false);

    const b64Auth = resolveDeployAuth({
      repoRoot,
      homeDir,
      env: { FIREBASE_SERVICE_ACCOUNT_JSON: Buffer.from(sampleSa, 'utf8').toString('base64') },
    });
    assert.equal(b64Auth.mode, 'service-account-json-env');
    assert.equal(isValidServiceAccountFile(b64Auth.envPatch.GOOGLE_APPLICATION_CREDENTIALS), true);
    b64Auth.cleanup?.();
    assert.equal(fs.existsSync(b64Auth.envPatch.GOOGLE_APPLICATION_CREDENTIALS), false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('resolveDeployAuth discovers persisted service account JSON in .aistudio/artifacts matching .firebaserc', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-hosting-artifact-'));
  const repoRoot = path.join(tmpRoot, 'repo');
  const homeDir = path.join(tmpRoot, 'home');
  const mediaDir = path.join(repoRoot, '.aistudio', 'artifacts', 'brain', 'sess-1', 'media');
  fs.mkdirSync(mediaDir, { recursive: true });
  fs.mkdirSync(homeDir, { recursive: true });

  try {
    fs.writeFileSync(
      path.join(repoRoot, '.firebaserc'),
      JSON.stringify({ projects: { default: 'target-project-123' } }),
      'utf8'
    );
    const otherSaPath = path.join(mediaDir, 'other.json');
    const matchingSaPath = path.join(mediaDir, 'matching.json');
    fs.writeFileSync(
      otherSaPath,
      JSON.stringify({
        type: 'service_account',
        project_id: 'other-project-999',
        client_email: 'other@other-project-999.iam.gserviceaccount.com',
        private_key: '-----BEGIN PRIVATE KEY-----\nOTHER\n-----END PRIVATE KEY-----\n',
      }),
      'utf8'
    );
    fs.writeFileSync(
      matchingSaPath,
      JSON.stringify({
        type: 'service_account',
        project_id: 'target-project-123',
        client_email: 'deployer@target-project-123.iam.gserviceaccount.com',
        private_key: '-----BEGIN PRIVATE KEY-----\nTARGET\n-----END PRIVATE KEY-----\n',
      }),
      'utf8'
    );

    const auth = resolveDeployAuth({ repoRoot, homeDir, env: {} });
    assert.equal(auth.mode, 'service-account-artifact');
    assert.equal(auth.envPatch.GOOGLE_APPLICATION_CREDENTIALS, matchingSaPath);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('.firebase and .aistudio stay strictly git-ignored and excluded from Firebase Hosting uploads', () => {
  const repoRoot = process.cwd();
  const gitignore = fs.readFileSync(path.join(repoRoot, '.gitignore'), 'utf8');
  assert.match(gitignore, /^\.firebase\/$/m);
  assert.match(gitignore, /^\.aistudio\/$/m);

  const firebaseJson = JSON.parse(fs.readFileSync(path.join(repoRoot, 'firebase.json'), 'utf8'));
  assert.ok(Array.isArray(firebaseJson.hosting?.ignore));
  assert.ok(firebaseJson.hosting.ignore.includes('**/.*'));
});

test('Cloudflare Pages hosting config defines required headers, SPA redirect, and .npmrc', () => {
  const repoRoot = process.cwd();

  const headersPath = path.join(repoRoot, 'public', '_headers');
  assert.equal(fs.existsSync(headersPath), true);
  const headers = fs.readFileSync(headersPath, 'utf8');
  assert.match(headers, /X-Content-Type-Options:\s*nosniff/);
  assert.match(headers, /X-Frame-Options:\s*SAMEORIGIN/);
  assert.match(headers, /Referrer-Policy:\s*strict-origin-when-cross-origin/);
  assert.match(headers, /Permissions-Policy:\s*camera=\(\),\s*microphone=\(\),\s*geolocation=\(\)/);
  assert.match(headers, /\/assets\/\*\r?\n\s+Cache-Control:\s*public,\s*max-age=31536000,\s*immutable/);
  assert.match(headers, /\/index\.html\r?\n\s+Cache-Control:\s*no-cache/);
  assert.match(headers, /\/sw\.js\r?\n\s+Cache-Control:\s*no-cache/);
  assert.match(headers, /\/manifest\.webmanifest\r?\n\s+Cache-Control:\s*no-cache/);

  const redirectsPath = path.join(repoRoot, 'public', '_redirects');
  assert.equal(fs.existsSync(redirectsPath), true);
  const redirects = fs.readFileSync(redirectsPath, 'utf8');
  assert.match(redirects, /^\/\* \/index\.html 200$/m);

  const npmrcPath = path.join(repoRoot, '.npmrc');
  assert.equal(fs.existsSync(npmrcPath), true);
  const npmrc = fs.readFileSync(npmrcPath, 'utf8');
  assert.match(npmrc, /^legacy-peer-deps=true$/m);

  const wranglerPath = path.join(repoRoot, 'wrangler.jsonc');
  assert.equal(fs.existsSync(wranglerPath), true);
  const wranglerConfig = JSON.parse(fs.readFileSync(wranglerPath, 'utf8'));
  assert.equal(wranglerConfig.name, 'mastery-workbench');
  assert.equal(wranglerConfig.assets?.directory, './dist');
  assert.equal(wranglerConfig.assets?.not_found_handling, 'single-page-application');
  assert.equal(wranglerConfig.observability?.enabled, true);
  assert.equal(wranglerConfig.observability?.traces?.enabled, true);
  assert.equal(typeof wranglerConfig.previews === 'object' && wranglerConfig.previews !== null, true);

  assert.equal(fs.existsSync(path.join(repoRoot, 'bun.lock')), false);
});

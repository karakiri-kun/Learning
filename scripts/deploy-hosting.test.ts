import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { selectCoreShellPrecacheUrls } from './vitePwaPrecachePlugin.ts';

test('Cloudflare Workers Static Assets config defines required headers, .npmrc, and removes legacy Firebase artifacts', () => {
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

  assert.equal(fs.existsSync(path.join(repoRoot, 'public', '_redirects')), false);

  const npmrcPath = path.join(repoRoot, '.npmrc');
  assert.equal(fs.existsSync(npmrcPath), true);
  const npmrc = fs.readFileSync(npmrcPath, 'utf8');
  assert.match(npmrc, /^legacy-peer-deps=true$/m);

  const wranglerPath = path.join(repoRoot, 'wrangler.jsonc');
  assert.equal(fs.existsSync(wranglerPath), true);
  const wranglerConfig = JSON.parse(fs.readFileSync(wranglerPath, 'utf8'));
  assert.equal(wranglerConfig.name, 'mastery-workbench');
  assert.equal(wranglerConfig.main, 'worker/index.ts');
  assert.equal(wranglerConfig.assets?.directory, './dist');
  assert.equal(wranglerConfig.assets?.not_found_handling, 'single-page-application');
  assert.equal(wranglerConfig.assets?.binding, 'ASSETS');
  assert.equal(Array.isArray(wranglerConfig.assets?.run_worker_first), true);
  assert.equal(wranglerConfig.assets?.run_worker_first.includes('/api/*'), true);
  assert.equal(wranglerConfig.observability?.enabled, true);
  assert.equal(wranglerConfig.observability?.traces?.enabled, true);
  assert.equal(typeof wranglerConfig.previews === 'object' && wranglerConfig.previews !== null, true);

  assert.equal(fs.existsSync(path.join(repoRoot, 'bun.lock')), false);

  // Confirm legacy Firebase config and hosting artifacts remain deleted
  const removedFirebaseFiles = [
    'firebase.json',
    '.firebaserc',
    'firebase-applet-config.json',
    'firebase-blueprint.json',
    'firestore.rules',
    'scripts/deploy-hosting.mjs',
    '.github/workflows/firebase-hosting-deploy.yml',
  ];
  for (const rel of removedFirebaseFiles) {
    assert.equal(
      fs.existsSync(path.join(repoRoot, rel)),
      false,
      `Legacy Firebase file "${rel}" must not exist after cutover to Cloudflare Workers + Supabase.`
    );
  }
});

test('.aistudio remains strictly git-ignored', () => {
  const repoRoot = process.cwd();
  const gitignore = fs.readFileSync(path.join(repoRoot, '.gitignore'), 'utf8');
  assert.match(gitignore, /^\.aistudio\/$/m);
});

test('selectCoreShellPrecacheUrls includes only core app shell assets and excludes heavy on-demand assets', () => {
  const input = [
    'index-abc123.js',
    'index-def456.css',
    'react-vendor-ghi789.js',
    'icons-jkl012.js',
    'rolldown-runtime-mno345.js',
    'math-ieee754-data-pqr678.js',
    'curriculum-lessons-stu901.js',
    'codemirror-view-vwx234.js',
    'katex-vendor-yza567.js',
    'KaTeX_Main-Regular-bcd890.woff2',
  ];

  const selected = selectCoreShellPrecacheUrls(input);
  assert.deepEqual(selected, [
    '/assets/icons-jkl012.js',
    '/assets/index-abc123.js',
    '/assets/index-def456.css',
    '/assets/react-vendor-ghi789.js',
    '/assets/rolldown-runtime-mno345.js',
  ]);
});

test('index.html loads Google Fonts non-blocking without inline onload handlers or UTF-8 mojibake', () => {
  const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.equal(html.includes('â€”'), false, 'index.html must not contain UTF-8 mojibake');
  assert.match(html, /id="google-fonts-css"/);
  assert.match(html, /media="print"/);
  assert.match(html, /<noscript>[\s\S]*fonts\.googleapis\.com[\s\S]*<\/noscript>/);
  assert.equal(/onload\s*=/i.test(html), false, 'index.html must not contain inline onload handlers');
});

test('built dist/index.html does not eagerly preload heavy Math course data, Cram data, math-engine, or KaTeX', (t) => {
  const distIndexPath = path.join(process.cwd(), 'dist', 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    t.skip('dist/index.html not built yet');
    return;
  }
  const html = fs.readFileSync(distIndexPath, 'utf8');
  const eagerHrefs = [
    ...html.matchAll(/<link[^>]+rel=["'](?:modulepreload|stylesheet)["'][^>]+href=["']([^"']+)["']/g),
  ].map((m) => m[1]);

  const forbiddenPrefixes = [
    'math-ieee754-data-',
    'math-probability-data-',
    'math-signals-data-',
    'math-linalg-data-',
    'math-engmath-data-',
    'math-microprocessor-data-',
    'math-cram-data-',
    'math-cram-engine-',
    'math-simulators-',
    'math-eval-core-',
    'math-engine-',
    'katex-vendor-',
    'mastery-engine-',
    'planner-state-',
    'curriculum-meta-',
    'retention-engine-',
    'RustWorkbenchRuntime-',
    'StudyPlannerRuntime-',
  ];

  for (const href of eagerHrefs) {
    for (const prefix of forbiddenPrefixes) {
      assert.equal(
        href.includes(prefix),
        false,
        `dist/index.html must not eagerly preload "${href}" (matches forbidden "${prefix}")`
      );
    }
  }
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_REPO_DOCS,
  MAX_REPO_DOC_LINES,
  runDocsStandardAudit,
} from './docsStandardAudit.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-docs-standard-'));
  try {
    setup(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function writeFile(root: string, relPath: string, content: string): void {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

function seedMinimalValidRepo(dir: string): void {
  writeFile(
    dir,
    'package.json',
    JSON.stringify({ scripts: { dev: 'tsx server.ts', doctor: 'tsx scripts/curriculum-doctor.mjs' } })
  );
  writeFile(dir, '.env.example', 'PORT=3000\n# RUST_EDITION="2021"\nAPP_URL="http://localhost:3000"\n');
  writeFile(dir, 'src/index.ts', 'export const ok = true;\n');
  for (const rel of ALLOWED_REPO_DOCS) {
    writeFile(dir, rel, `# ${rel}\n\nUses \`src/index.ts\`, \`/api/health\`, \`npm run dev\`, and \`PORT\`.\n`);
  }
  // Immutable reference specs outside ALLOWED_REPO_DOCS are ignored.
  writeFile(dir, 'docs/reference/Spec.md', Array.from({ length: 260 }, () => 'spec line').join('\n'));
}

test('runDocsStandardAudit passes on the live repository', () => {
  const result = runDocsStandardAudit(REPO_ROOT);
  assert.deepEqual(result.issues, [], result.issues.join('\n'));
  assert.equal(result.registeredDocCount, ALLOWED_REPO_DOCS.length);
  assert.equal(result.unregisteredDocCount, 0);
  assert.equal(result.oversizedDocCount, 0);
  assert.ok(result.checkedPathCount > 0);
  assert.ok(result.checkedScriptCount > 0);
});

test('runDocsStandardAudit flags unregistered markdown files outside docs/reference/', () => {
  withTempRepo((dir) => {
    seedMinimalValidRepo(dir);
    writeFile(dir, 'STRAY_NOTES.md', '# Stray\n');
    const result = runDocsStandardAudit(dir);
    assert.equal(result.unregisteredDocCount, 1);
    assert.match(result.issues[0], /Unregistered Markdown file "STRAY_NOTES\.md"/);
  });
});

test('runDocsStandardAudit flags missing repo file paths and ignores wildcards/placeholders', () => {
  withTempRepo((dir) => {
    seedMinimalValidRepo(dir);
    writeFile(
      dir,
      'README.md',
      [
        '# README',
        'Valid wildcard: `src/data/*.ts` and placeholder `src/data/<course>/index.ts`.',
        'Dead path: `src/missing/ghost.ts` and `legacy.rules`.',
      ].join('\n')
    );
    const result = runDocsStandardAudit(dir);
    assert.equal(result.issues.length, 2);
    assert.match(result.issues[0], /src\/missing\/ghost\.ts/);
    assert.match(result.issues[1], /legacy\.rules/);
  });
});

test('runDocsStandardAudit flags non-existent /api/... routes and ignores wildcards', () => {
  withTempRepo((dir) => {
    seedMinimalValidRepo(dir);
    writeFile(
      dir,
      'docs/ARCHITECTURE.md',
      'Live: `/api/rust/execute`, wildcard: `/api/rust/*`, dead: `/api/imaginary/stream`.\n'
    );
    const result = runDocsStandardAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /\/api\/imaginary\/stream/);
  });
});

test('runDocsStandardAudit flags unknown npm run scripts', () => {
  withTempRepo((dir) => {
    seedMinimalValidRepo(dir);
    writeFile(dir, 'CONTRIBUTING.md', 'Run `npm run dev` and `npm run does-not-exist -- --flag`.\n');
    const result = runDocsStandardAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /npm run does-not-exist/);
  });
});

test('runDocsStandardAudit flags unknown env vars while allowing .env.example and runtime defaults', () => {
  withTempRepo((dir) => {
    seedMinimalValidRepo(dir);
    writeFile(
      dir,
      'AGENTS.md',
      'Allowed: `APP_URL`, `RUST_EDITION`, `E2E_BASE_URL`, `NODE_ENV`. Unknown: `CLOUD_LLM_API_KEY`.\n'
    );
    const result = runDocsStandardAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /CLOUD_LLM_API_KEY/);
  });
});

test('runDocsStandardAudit flags registered docs exceeding the 220-line conciseness cap', () => {
  withTempRepo((dir) => {
    seedMinimalValidRepo(dir);
    const bloated = Array.from({ length: MAX_REPO_DOC_LINES + 5 }, (_, i) => `line ${i + 1}`).join('\n');
    writeFile(dir, 'README.md', bloated);
    const result = runDocsStandardAudit(dir);
    assert.equal(result.oversizedDocCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /README\.md: 225 lines \(max 220\)/);
  });
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { discoverTestFiles } from '../run-tests.mjs';
import {
  LEGACY_OVERSIZED_TEST_ALLOWLIST,
  MAX_TEST_FILE_LINES,
  STANDARD_TEST_COVERAGE_MANIFEST,
  runTestSuiteAudit,
} from './testSuiteAudit.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-test-audit-'));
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

test('discoverTestFiles finds sorted forward-slash test files and ignores node_modules/dist', () => {
  const liveFiles = discoverTestFiles(REPO_ROOT);
  assert.ok(liveFiles.length >= 50, `Expected >= 50 live test files, found ${liveFiles.length}`);
  assert.ok(liveFiles.includes('scripts/doctor/testSuiteAudit.test.ts'));
  assert.ok(liveFiles.includes('worker/worker.test.ts'));
  assert.ok(liveFiles.every((f) => !f.includes('\\')));
  const sorted = [...liveFiles].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(liveFiles, sorted);

  withTempRepo((dir) => {
    writeFile(dir, 'src/b.test.ts', '');
    writeFile(dir, 'src/a.test.tsx', '');
    writeFile(dir, 'scripts/c.test.mjs', '');
    writeFile(dir, 'node_modules/pkg/ignored.test.ts', '');
    writeFile(dir, 'dist/ignored.test.ts', '');
    writeFile(dir, 'src/notATest.ts', '');
    assert.deepEqual(discoverTestFiles(dir), [
      'scripts/c.test.mjs',
      'src/a.test.tsx',
      'src/b.test.ts',
    ]);
  });
});

test('runTestSuiteAudit passes with 0 issues, 8 covered standards, 0 bypasses, and zero oversized exemptions on the live repository', () => {
  const result = runTestSuiteAudit(REPO_ROOT);
  assert.deepEqual(result.issues, [], result.issues.join('\n'));
  assert.ok(result.testFileCount >= 58);
  assert.ok(result.dependencyCount >= 15);
  assert.equal(LEGACY_OVERSIZED_TEST_ALLOWLIST.size, 0);
  assert.equal(result.oversizedLegacyCount, 0);
  assert.equal(Object.keys(STANDARD_TEST_COVERAGE_MANIFEST).length, 8);
  assert.equal(result.coveredStandardCount, 8);
  assert.equal(result.bypassViolationCount, 0);
});

test('runTestSuiteAudit flags unused dependencies and ignores @types/* and typescript', () => {
  withTempRepo((dir) => {
    writeFile(
      dir,
      'package.json',
      JSON.stringify({
        dependencies: {
          'used-lib': '^1.0.0',
          'unused-sdk': '^2.0.0',
        },
        devDependencies: {
          '@types/node': '^22.0.0',
          typescript: '^5.0.0',
        },
        scripts: {
          test: 'node scripts/run-tests.mjs',
        },
      })
    );
    writeFile(dir, 'src/index.ts', "import { x } from 'used-lib';\nexport { x };\n");
    writeFile(dir, 'src/index.test.ts', "import assert from 'node:assert/strict';\nimport 'unused-sdk';\nassert.ok(true);\n");

    const result = runTestSuiteAudit(dir, { allowlist: new Set() });
    assert.equal(result.dependencyCount, 2);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Unused dependency: "unused-sdk"/);
  });
});

test('runTestSuiteAudit enforces MAX_TEST_FILE_LINES and ratchets allowlist down', () => {
  withTempRepo((dir) => {
    writeFile(dir, 'package.json', JSON.stringify({ dependencies: {}, devDependencies: {} }));
    const bigBody = [
      "import assert from 'node:assert/strict';",
      'assert.ok(true);',
      ...Array.from({ length: MAX_TEST_FILE_LINES + 5 }, (_, i) => `// line ${i}`),
    ].join('\n');
    const smallBody = [
      "import assert from 'node:assert/strict';",
      'assert.ok(true);',
      ...Array.from({ length: 10 }, (_, i) => `// line ${i}`),
    ].join('\n');
    writeFile(dir, 'src/newBig.test.ts', bigBody);
    writeFile(dir, 'src/legacyShrunk.test.ts', smallBody);

    const result = runTestSuiteAudit(dir, {
      allowlist: new Set(['src/legacyShrunk.test.ts', 'src/legacyMissing.test.ts']),
    });
    assert.ok(result.issues.some((m) => m.includes('Oversized test file: src/newBig.test.ts')));
    assert.ok(result.issues.some((m) => m.includes('Ratchet win ready: "src/legacyShrunk.test.ts"')));
    assert.ok(result.issues.some((m) => m.includes('Stale test allowlist entry: "src/legacyMissing.test.ts"')));
  });
});

test('runTestSuiteAudit flags stale GEMINI_API_KEY and non-404 obsolete routes while allowing explicit 404 tests', () => {
  withTempRepo((dir) => {
    writeFile(dir, 'package.json', JSON.stringify({ dependencies: {}, devDependencies: {} }));
    writeFile(
      dir,
      'src/stale.test.ts',
      [
        "import test from 'node:test';",
        "import assert from 'node:assert/strict';",
        "test('stale env and route', () => {",
        "  const env = { GEMINI_API_KEY: 'abc' };",
        "  fetch('/api/tutor/stream');",
        '  assert.ok(env);',
        '});',
        "test('returns 404 JSON for purged routes', () => {",
        "  const res = { status: 404, error: 'API route not found.' };",
        "  const route = '/api/mentor/stream';",
        '  assert.equal(res.status, 404);',
        '  assert.ok(route);',
        '});',
      ].join('\n')
    );

    const result = runTestSuiteAudit(dir, { allowlist: new Set() });
    assert.equal(result.issues.length, 2, result.issues.join('\n'));
    assert.ok(result.issues.some((m) => m.includes('GEMINI_API_KEY')));
    assert.ok(result.issues.some((m) => m.includes('/api/tutor')));
  });
});

test('runTestSuiteAudit flags unmapped docs/*_STANDARD.md and missing mapped test files', () => {
  withTempRepo((dir) => {
    writeFile(dir, 'package.json', JSON.stringify({ dependencies: {}, devDependencies: {} }));
    writeFile(dir, 'docs/NEW_STANDARD.md', '# New Standard\n');
    writeFile(dir, 'docs/TESTING_STANDARD.md', '# Testing Standard\n');

    const result = runTestSuiteAudit(dir, { allowlist: new Set() });
    assert.ok(
      result.issues.some((m) => m.includes('Unmapped Standard doc: "docs/NEW_STANDARD.md"')),
      result.issues.join('\n')
    );
    assert.ok(
      result.issues.some((m) => m.includes('Missing mapped test file: "scripts/doctor/testSuiteAudit.test.ts"')),
      result.issues.join('\n')
    );
  });
});

test('runTestSuiteAudit flags .skip, .only, .todo, and zero-assertion test files', () => {
  withTempRepo((dir) => {
    writeFile(dir, 'package.json', JSON.stringify({ dependencies: {}, devDependencies: {} }));
    writeFile(
      dir,
      'src/skipped.test.ts',
      "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest.skip('x', () => { assert.ok(true); });\n"
    );
    writeFile(
      dir,
      'src/focused.test.ts',
      "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('x', { only: true }, () => { assert.ok(true); });\n"
    );
    writeFile(
      dir,
      'src/todo.test.ts',
      "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest.todo('x');\nassert.ok(true);\n"
    );
    writeFile(
      dir,
      'src/empty.test.ts',
      "import test from 'node:test';\ntest('no assertions', () => { const x = 1 + 1; void x; });\n"
    );

    const result = runTestSuiteAudit(dir, { allowlist: new Set() });
    assert.equal(result.bypassViolationCount, 4, result.issues.join('\n'));
    assert.ok(result.issues.some((m) => m.includes('.skip') && m.includes('src/skipped.test.ts')));
    assert.ok(result.issues.some((m) => m.includes('.only') && m.includes('src/focused.test.ts')));
    assert.ok(result.issues.some((m) => m.includes('.todo') && m.includes('src/todo.test.ts')));
    assert.ok(result.issues.some((m) => m.includes('zero assertions') && m.includes('src/empty.test.ts')));
  });
});

test('runTestSuiteAudit flags happy-path-only Doctor audit tests and passes once a negative-proof assertion is added', () => {
  withTempRepo((dir) => {
    writeFile(dir, 'package.json', JSON.stringify({ dependencies: {}, devDependencies: {} }));
    writeFile(
      dir,
      'scripts/doctor/dummyAudit.test.ts',
      [
        "import test from 'node:test';",
        "import assert from 'node:assert/strict';",
        "test('happy path only', () => {",
        '  const issues: string[] = [];',
        '  assert.equal(issues.length, 0);',
        '});',
      ].join('\n')
    );

    const failResult = runTestSuiteAudit(dir, { allowlist: new Set() });
    assert.ok(
      failResult.issues.some(
        (m) => m.includes('missing negative-proof') && m.includes('scripts/doctor/dummyAudit.test.ts')
      ),
      failResult.issues.join('\n')
    );

    writeFile(
      dir,
      'scripts/doctor/dummyAudit.test.ts',
      [
        "import test from 'node:test';",
        "import assert from 'node:assert/strict';",
        "test('happy and negative path', () => {",
        "  const issues: string[] = ['violation'];",
        '  assert.ok(issues.length > 0);',
        "  assert.ok(issues.some((m) => m.includes('violation')));",
        '});',
      ].join('\n')
    );

    const passResult = runTestSuiteAudit(dir, { allowlist: new Set() });
    assert.equal(passResult.bypassViolationCount, 0, passResult.issues.join('\n'));
  });
});

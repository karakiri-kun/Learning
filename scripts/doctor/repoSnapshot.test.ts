import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRepoSnapshot } from './repoSnapshot.ts';

function withTempRepo(files: Record<string, string>, fn: (rootDir: string) => void): void {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-snapshot-'));
  try {
    for (const [relPath, content] of Object.entries(files)) {
      const fullPath = path.join(rootDir, relPath);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content, 'utf8');
    }
    fn(rootDir);
  } finally {
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
}

test('createRepoSnapshot walks repo once, ignores node_modules/dist/.git, and caches content + lines', () => {
  withTempRepo(
    {
      'README.md': '# Title\nLine 2\n',
      'src/app.ts': '// comment\nexport const x = 1;\n',
      'src/app.test.ts': 'export const t = 1;\n',
      'scripts/tool.mjs': 'console.log(1);\n',
      'node_modules/pkg/index.js': 'ignored',
      'dist/bundle.js': 'ignored',
      '.git/HEAD': 'ref: refs/heads/main',
    },
    (rootDir) => {
      const snap = createRepoSnapshot(rootDir);

      assert.deepEqual(snap.allRelPaths, [
        'README.md',
        'scripts/tool.mjs',
        'src/app.test.ts',
        'src/app.ts',
      ]);
      assert.equal(snap.hasFile('src/app.ts'), true);
      assert.equal(snap.hasFile(path.join(rootDir, 'src', 'app.ts')), true);
      assert.equal(snap.hasFile('node_modules/pkg/index.js'), false);
      assert.equal(snap.hasFile('dist/bundle.js'), false);

      const first = snap.getFile('src/app.ts');
      assert.ok(first);
      assert.equal(first.relPath, 'src/app.ts');
      assert.equal(first.absPath, path.resolve(rootDir, 'src/app.ts'));
      assert.deepEqual(first.lines, ['// comment', 'export const x = 1;', '']);

      // Overwrite on disk to prove subsequent reads hit the in-memory cache
      fs.writeFileSync(path.join(rootDir, 'src/app.ts'), 'MUTATED', 'utf8');
      const second = snap.getFile(path.join(rootDir, 'src/app.ts'));
      assert.equal(second, first);
      assert.equal(second?.content, '// comment\nexport const x = 1;\n');

      const stripped = snap.getStrippedContent('src/app.ts');
      assert.ok(stripped && !stripped.includes('// comment') && stripped.includes('export const x = 1;'));
    }
  );
});

test('RepoSnapshot getRelPaths and getFiles support dir, dirs, exts, includeTests, onlyTests, and shallow filters', () => {
  withTempRepo(
    {
      'README.md': '# Root',
      'docs/ARCHITECTURE.md': '# Arch',
      'src/index.ts': 'export const a = 1;',
      'src/nested/util.ts': 'export const b = 2;',
      'src/nested/util.test.ts': 'export const c = 3;',
      'server/api.ts': 'export const d = 4;',
    },
    (rootDir) => {
      const snap = createRepoSnapshot(rootDir);

      assert.deepEqual(
        snap.getRelPaths({ dir: 'src', exts: ['.ts'], includeTests: false }),
        ['src/index.ts', 'src/nested/util.ts']
      );
      assert.deepEqual(
        snap.getRelPaths({ dir: 'src', exts: ['.ts'], shallow: true }),
        ['src/index.ts']
      );
      assert.deepEqual(
        snap.getRelPaths({ dirs: ['src', 'server'], onlyTests: true }),
        ['src/nested/util.test.ts']
      );
      assert.deepEqual(
        snap.getFiles({ exts: ['.md'] }).map((f) => f.relPath),
        ['docs/ARCHITECTURE.md', 'README.md']
      );
    }
  );
});

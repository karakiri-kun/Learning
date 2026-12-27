import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { discoverTestFiles, resolveTsxExecutable } from './run-tests.mjs';

test('resolveTsxExecutable uses process.execPath + tsx/dist/cli.mjs with shell: false when present', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'run-tests-cli-'));
  try {
    const cliEntry = path.join(tmpRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs');
    fs.mkdirSync(path.dirname(cliEntry), { recursive: true });
    fs.writeFileSync(cliEntry, '// stub tsx cli\n', 'utf8');

    const resolved = resolveTsxExecutable(tmpRoot);
    assert.equal(resolved.bin, process.execPath);
    assert.deepEqual(resolved.prefixArgs, [cliEntry]);
    assert.equal(resolved.shell, false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('resolveTsxExecutable falls back to node_modules/.bin/tsx when dist/cli.mjs is absent', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'run-tests-fallback-'));
  try {
    const resolved = resolveTsxExecutable(tmpRoot);
    assert.deepEqual(resolved.prefixArgs, []);
    assert.equal(resolved.shell, process.platform === 'win32');
    assert.ok(resolved.bin.includes(path.join('node_modules', '.bin', 'tsx')));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('discoverTestFiles finds .test.{ts,tsx,mjs} files and ignores node_modules and dist', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'run-tests-discover-'));
  try {
    for (const rel of [
      'src/a.test.ts',
      'shared/c.test.ts',
      'scripts/b.test.mjs',
      'src/node_modules/x.test.ts',
      'src/dist/y.test.ts',
    ]) {
      const full = path.join(tmpRoot, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, '', 'utf8');
    }

    assert.deepEqual(discoverTestFiles(tmpRoot), [
      'scripts/b.test.mjs',
      'shared/c.test.ts',
      'src/a.test.ts',
    ]);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

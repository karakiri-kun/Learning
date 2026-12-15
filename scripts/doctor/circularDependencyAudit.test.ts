import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditSourceImportCycles } from './circularDependencyAudit.ts';
import { findImportCycles } from './cycleGraph.ts';
import { getCachedRustTokens } from '../../src/utils/rustLexer.ts';
import { stripRustComments } from '../../src/utils/specGuard.ts';
import { findChunkImportCycles } from '../viteChunkCycleGuard.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('source import audit detects static and dynamic runtime cycles but ignores type-only cycles', () => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-import-cycle-'));
  const srcDir = path.join(fixtureRoot, 'src');
  fs.mkdirSync(srcDir, { recursive: true });
  try {
    fs.writeFileSync(path.join(srcDir, 'static-a.ts'), "import { b } from './static-b'; export const a = b;\n");
    fs.writeFileSync(path.join(srcDir, 'static-b.ts'), "import { a } from './static-a'; export const b = a;\n");
    fs.writeFileSync(path.join(srcDir, 'dynamic-a.ts'), "export const loadB = () => import('./dynamic-b');\n");
    fs.writeFileSync(path.join(srcDir, 'dynamic-b.ts'), "export const loadA = () => import('./dynamic-a');\n");
    fs.writeFileSync(path.join(srcDir, 'type-a.ts'), "import type { TypeB } from './type-b'; export interface TypeA extends TypeB {}\n");
    fs.writeFileSync(path.join(srcDir, 'type-b.ts'), "import type { TypeA } from './type-a'; export interface TypeB extends TypeA {}\n");

    const issues = auditSourceImportCycles(fixtureRoot);
    assert.equal(issues.length, 2, issues.join('\n'));
    assert.ok(issues.some((issue) => issue.includes('src/static-a.ts -> src/static-b.ts -> src/static-a.ts')));
    assert.ok(issues.some((issue) => issue.includes('src/dynamic-a.ts -> src/dynamic-b.ts -> src/dynamic-a.ts')));
  } finally {
    fs.rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test('source import audit passes for this repository', () => {
  assert.deepEqual(auditSourceImportCycles(REPO_ROOT), []);
});

test('cycle finder handles acyclic graphs, direct cycles, and self-imports', () => {
  assert.deepEqual(findImportCycles(new Map([['a', ['b']], ['b', ['c']], ['c', []]])), []);
  assert.deepEqual(findImportCycles(new Map([['a', ['b']], ['b', ['a']]])), [['a', 'b', 'a']]);
  assert.deepEqual(findImportCycles(new Map([['self', ['self']]])), [['self', 'self']]);
});

test('production chunk guard detects static chunk cycles', () => {
  assert.deepEqual(
    findChunkImportCycles([
      { fileName: 'entry.js', imports: ['feature.js'] },
      { fileName: 'feature.js', imports: ['entry.js'] },
    ]),
    [['entry.js', 'feature.js', 'entry.js']]
  );
  assert.deepEqual(
    findChunkImportCycles([
      { fileName: 'entry.js', imports: ['feature.js'] },
      { fileName: 'feature.js', imports: [] },
    ]),
    []
  );
});


test('Rust lexer and spec guard initialize and share cached tokenization safely', () => {
  const code = 'fn main() { /* hidden */ println!("ready"); }';
  const stripped = stripRustComments(code);
  assert.ok(stripped.includes('println!'));
  assert.ok(!stripped.includes('hidden'));
  assert.equal(getCachedRustTokens('let value = 7;').map((token) => token.value).join(''), 'let value = 7;');
});

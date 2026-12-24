import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  auditGroundTruthOracleContract,
  REQUIRED_ORACLE_RUST_BANKS,
} from './groundTruthOracleAudit.ts';
import {
  extractExpectedStdoutPrefix,
  parseRustcJsonDiagnostics,
} from './rustcTruthOracle.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-rustc-oracle-test-'));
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

test('parseRustcJsonDiagnostics captures error codes, primary spans, and child help spans', () => {
  const sampleStderr = [
    JSON.stringify({
      $message_type: 'diagnostic',
      level: 'warning',
      code: { code: 'unused_variables' },
      spans: [{ line_start: 2, is_primary: true }],
      children: [],
    }),
    JSON.stringify({
      $message_type: 'diagnostic',
      message: 'mismatched types',
      level: 'error',
      code: { code: 'E0308' },
      spans: [{ line_start: 3, line_end: 6, is_primary: true }],
      children: [
        {
          message: 'remove this semicolon to return this value',
          level: 'help',
          code: null,
          spans: [{ line_start: 5, line_end: 5, is_primary: true }],
          children: [
            {
              message: 'nested note',
              level: 'note',
              code: null,
              spans: [{ line_start: 6, is_primary: false }],
              children: [],
            },
          ],
        },
      ],
    }),
    'non-json trailing line',
    JSON.stringify({
      $message_type: 'diagnostic',
      level: 'error',
      code: null,
      spans: [],
      children: [],
    }),
  ].join('\n');

  const parsed = parseRustcJsonDiagnostics(sampleStderr);
  assert.deepEqual(parsed.errorCodes, ['E0308']);
  assert.deepEqual(parsed.primaryLines, [3]);
  assert.deepEqual(parsed.allErrorSpanLines, [3, 5, 6]);
});

test('extractExpectedStdoutPrefix parses plain, parenthetical, tuple, and multiline labels', () => {
  assert.equal(
    extractExpectedStdoutPrefix('Compiles and prints: 44 (silently keeps the low 8 bits)'),
    '44'
  );
  assert.equal(
    extractExpectedStdoutPrefix('Compiles and prints: true (parsed as a || (b && (!c)))'),
    'true'
  );
  assert.equal(extractExpectedStdoutPrefix('Compiles and prints: 10 15 ()'), '10 15 ()');
  assert.equal(extractExpectedStdoutPrefix('Compiles and prints: (43,) 43'), '(43,) 43');
  assert.equal(
    extractExpectedStdoutPrefix('Compiles and prints: ping then true'),
    'ping\ntrue'
  );
  assert.equal(
    extractExpectedStdoutPrefix("Compiles and prints: 150-'A'-false"),
    "150-'A'-false"
  );
  assert.equal(
    extractExpectedStdoutPrefix('Compile error (E0308): expected u8, found ()'),
    null
  );
});

test('auditGroundTruthOracleContract passes on the live repository', () => {
  const result = auditGroundTruthOracleContract(REPO_ROOT);
  assert.deepEqual(result.issues, [], result.issues.join('\n'));
  assert.equal(result.coveredBankCount, REQUIRED_ORACLE_RUST_BANKS.length);
});

test('auditGroundTruthOracleContract flags missing bank, script, or CI toolchain pairing', () => {
  withTempRepo((dir) => {
    writeFile(dir, 'scripts/doctor/rustcTruthOracle.ts', 'export const banks = [MASTERY_PREDICT_BANK];');
    writeFile(dir, 'package.json', JSON.stringify({ scripts: {} }));
    writeFile(
      dir,
      '.github/workflows/ci-quality-gate.yml',
      [
        'jobs:',
        '  verify:',
        '    steps:',
        '      - run: npm run test:rustc-oracle',
        '  browser-e2e:',
        '    steps:',
        '      - uses: dtolnay/rust-toolchain@stable',
      ].join('\n')
    );

    const result = auditGroundTruthOracleContract(dir);
    assert.equal(result.coveredBankCount, 1);
    assert.ok(result.issues.some((m) => m.includes('DEFAULT_LESSONS')));
    assert.ok(result.issues.some((m) => m.includes('test:rustc-oracle')));
    assert.ok(result.issues.some((m) => m.includes('inside a job that installs')));
  });
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CURRICULUM_BUNDLES } from '../data/curriculumBundles.ts';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import {
  ALL_CURATED_CODING_DRILLS,
  CURATED_BUG_SURGERY,
  CURATED_WRITE_SCRATCH,
} from '../data/mastery/camp/campCuratedCodingDrills.ts';
import {
  buildDeterministicCheckCodeFallback,
  buildDeterministicExplainFallback,
} from '../../server/prompts/offlineFallbacks.ts';
import {
  buildClientOfflineCheckCodeFallback,
  buildClientOfflineExplainFallback,
} from './tutorClientResilience.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function collectTsFiles(dirPath: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

test('public/ directory contains zero unreferenced AI Studio screenshot assets', () => {
  const legacyDir = path.join(REPO_ROOT, 'public/assets/aistudio');
  assert.equal(
    fs.existsSync(legacyDir),
    false,
    'public/assets/aistudio should not exist in public/'
  );

  const movedReferenceDoc = path.join(
    REPO_ROOT,
    'docs/reference/IEEE_Standard_754-2019_Clause3.md'
  );
  assert.equal(
    fs.existsSync(movedReferenceDoc),
    true,
    'IEEE 754 Clause 3 reference markdown should reside in docs/reference/ outside public/'
  );
});

test('server/ production modules import shared domain logic only through /shared/* boundary', () => {
  const serverDir = path.join(REPO_ROOT, 'server');
  const serverFiles = collectTsFiles(serverDir).filter((file) => !file.endsWith('.test.ts'));
  assert.ok(serverFiles.length > 0, 'Expected server production TypeScript files');

  const violations: string[] = [];
  const forbiddenImportPattern = /from\s+['"][^'"]*\/src\//g;

  for (const file of serverFiles) {
    const relPath = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
    const source = fs.readFileSync(file, 'utf8');
    if (forbiddenImportPattern.test(source)) {
      violations.push(relPath);
    }
  }

  assert.deepEqual(
    violations,
    [],
    `server/ production files must import via shared/* instead of reaching into src/*: ${violations.join(', ')}`
  );
});

test('client and server offline fallback helpers delegate to the single shared deterministic engine', () => {
  const lesson1 = DEFAULT_LESSONS[0];
  const sampleStderr =
    'error[E0384]: cannot assign twice to immutable variable `x`\n --> src/main.rs:3:5';

  const serverExplain = buildDeterministicExplainFallback(lesson1, sampleStderr);
  const clientExplain = buildClientOfflineExplainFallback(lesson1, sampleStderr);
  assert.deepEqual(clientExplain, serverExplain);

  const sampleCode = 'fn main() {\n    let flag: bool = true;\n    println!("{flag}");\n}';
  const sampleExec = {
    success: true,
    stdout: 'true\n',
    stderr: '',
    durationMs: 5,
  };
  const activeTask = {
    id: lesson1.miniTasks[0].id,
    stepNumber: lesson1.miniTasks[0].stepNumber,
    title: lesson1.miniTasks[0].title,
    goal: lesson1.miniTasks[0].goal,
    expectedCue: lesson1.miniTasks[0].expectedCue,
    checks: [],
  };

  const serverCheck = buildDeterministicCheckCodeFallback({
    lesson: lesson1,
    code: sampleCode,
    compilerStdout: sampleExec.stdout,
    compilerStderr: sampleExec.stderr,
    compiledCleanly: sampleExec.success,
    activeTask,
  });
  const clientCheck = buildClientOfflineCheckCodeFallback({
    lesson: lesson1,
    code: sampleCode,
    activeTask,
    executeResult: sampleExec,
  });
  assert.deepEqual(clientCheck, serverCheck);
});

test('CURRICULUM_BUNDLES is the single source of truth for curated coding drills across all 3 tracks', () => {
  const bundleDrills = CURRICULUM_BUNDLES.flatMap((b) => b.curatedDrills ?? []);
  assert.equal(bundleDrills.length, ALL_CURATED_CODING_DRILLS.length);
  assert.equal(
    CURATED_BUG_SURGERY.length + CURATED_WRITE_SCRATCH.length,
    ALL_CURATED_CODING_DRILLS.length
  );

  for (const bundle of CURRICULUM_BUNDLES) {
    assert.ok(
      (bundle.curatedDrills ?? []).length > 0,
      `Curriculum bundle "${bundle.id}" must co-locate its curated coding drills`
    );
  }
});

test('split god-files stay within strict modular line-count ceilings', () => {
  const lineCeilings: Array<[string, number]> = [
    ['src/types/workbench.ts', 40],
    ['src/utils/verifiers/helpers.ts', 40],
    ['src/utils/curriculumMigration.ts', 40],
    ['src/data/mastery/camp/campCuratedCodingDrills.ts', 220],
    ['server/routes/tutorStreamRoute.ts', 350],
    ['src/hooks/useTutorCoach.ts', 270],
    ['src/components/mastery/SprintTab.tsx', 450],
    ['src/components/MasteryView.tsx', 410],
  ];

  for (const [relPath, maxLines] of lineCeilings) {
    const fullPath = path.join(REPO_ROOT, relPath);
    const lineCount = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/).length;
    assert.ok(
      lineCount <= maxLines,
      `Expected ${relPath} to stay <= ${maxLines} lines, found ${lineCount} lines`
    );
  }
});

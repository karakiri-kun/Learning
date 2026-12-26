import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderHtml } from '../../testUtils/ssrRender.ts';
import type { MathDerivationCheckpoint, MathProblem } from '../../types/course.ts';
import { MATH_COURSE_REGISTRY } from '../../data/courses/mathCourses.ts';
import {
  auditProblemCheckpoints,
  verifyDerivationCheckpoint,
} from './checkpointVerifier.ts';
import { MathCheckpointsPanel } from '../../components/math/MathCheckpointsPanel.tsx';

const SAMPLE_CHECKPOINT: MathDerivationCheckpoint = {
  id: 'cp-sample',
  label: 'Quarter-circle ratio',
  expected: 0.75,
  tolerance: 0.005,
  hint: 'Divide 3 by 4 to get 0.75.',
};

test('verifyDerivationCheckpoint accepts exact numbers, AST math expressions, and units', () => {
  const exact = verifyDerivationCheckpoint(SAMPLE_CHECKPOINT, '0.75');
  assert.equal(exact.passed, true);
  assert.equal(exact.parsedValue, 0.75);
  assert.match(exact.feedback, /Matches/);

  const frac = verifyDerivationCheckpoint(SAMPLE_CHECKPOINT, '3/4');
  assert.equal(frac.passed, true);
  assert.equal(frac.parsedValue, 0.75);

  const rootCp: MathDerivationCheckpoint = {
    id: 'cp-root',
    label: 'Square root of 4',
    expected: 2,
    tolerance: 0.001,
    hint: 'sqrt(4) = 2.',
    unit: 'V',
  };
  const rootRes = verifyDerivationCheckpoint(rootCp, 'sqrt(4) V');
  assert.equal(rootRes.passed, true);
  assert.equal(rootRes.parsedValue, 2);
  assert.match(rootRes.feedback, /2 V/);

  const negProdCp: MathDerivationCheckpoint = {
    id: 'cp-neg',
    label: 'Compounded outflow',
    expected: -1.21,
    tolerance: 0.005,
    hint: 'Compute -1.1 * 1.1.',
  };
  const negRes = verifyDerivationCheckpoint(negProdCp, '-1.1*1.1');
  assert.equal(negRes.passed, true);
  assert.ok(negRes.parsedValue !== null && Math.abs(negRes.parsedValue + 1.21) < 1e-9);
});

test('verifyDerivationCheckpoint returns hint on out-of-tolerance values and rejects invalid syntax', () => {
  const wrong = verifyDerivationCheckpoint(SAMPLE_CHECKPOINT, '0.5');
  assert.equal(wrong.passed, false);
  assert.equal(wrong.parsedValue, 0.5);
  assert.match(wrong.feedback, /Divide 3 by 4/);

  const empty = verifyDerivationCheckpoint(SAMPLE_CHECKPOINT, '   ');
  assert.equal(empty.passed, false);
  assert.equal(empty.parsedValue, null);

  const syntaxErr = verifyDerivationCheckpoint(SAMPLE_CHECKPOINT, '3 / (4 +');
  assert.equal(syntaxErr.passed, false);
  assert.equal(syntaxErr.parsedValue, null);
  assert.match(syntaxErr.feedback, /parenthesis|Unexpected/i);

  const unknownFn = verifyDerivationCheckpoint(SAMPLE_CHECKPOINT, 'alert(1)');
  assert.equal(unknownFn.passed, false);
  assert.equal(unknownFn.parsedValue, null);
});

test('auditProblemCheckpoints validates 40+ flagship checkpointed problems across all 6 STEM courses', () => {
  const stemCourseIds = [
    'ieee754',
    'microprocessor',
    'linear-algebra',
    'probability',
    'engineering-math',
    'signals-systems',
  ] as const;

  const expectedFlagshipIds = [
    'ieee-m1-p1',
    'ieee-m2-p1',
    'ieee-m6-p2',
    'mp-m1-p1',
    'mp-m5-p1',
    'mp-m9-p2',
    'la-m1-p1',
    'la-m3-p3',
    'prob-m1-p2',
    'prob-m2-p3',
    'em-m1-p2',
    'em-m2-p1',
    'sns-m1-p1',
    'sns-m3-p3',
  ];

  const allProblems: MathProblem[] = [];
  const checkpointedIds = new Set<string>();
  const countsByCourse: Record<string, number> = {};

  for (const [courseId, entry] of Object.entries(MATH_COURSE_REGISTRY)) {
    const courseProblems = entry.spec.modules.flatMap((m) => m.problems);
    allProblems.push(...courseProblems);

    const issues = auditProblemCheckpoints(courseProblems, courseId);
    assert.deepEqual(issues, [], `Unexpected checkpoint audit issues in ${courseId}: ${issues.join('; ')}`);

    let courseCheckpointed = 0;
    for (const p of courseProblems) {
      if (p.checkpoints && p.checkpoints.length > 0) {
        checkpointedIds.add(p.id);
        courseCheckpointed += 1;
      }
    }
    countsByCourse[courseId] = courseCheckpointed;
  }

  for (const id of expectedFlagshipIds) {
    assert.ok(checkpointedIds.has(id), `Expected problem ${id} to have derivation checkpoints`);
  }

  for (const courseId of stemCourseIds) {
    const count = countsByCourse[courseId] ?? 0;
    assert.ok(
      count >= 6,
      `Expected STEM course ${courseId} to have >= 6 checkpointed problems, found ${count}`
    );
  }

  assert.ok(
    checkpointedIds.size >= 40,
    `Expected at least 40 checkpointed problems across MATH_COURSE_REGISTRY, found ${checkpointedIds.size}`
  );

  // Confirm auditor catches a broken checkpoint (huge tolerance that accepts expected + 999)
  const brokenProblem: MathProblem = {
    ...allProblems[0],
    id: 'broken-cp-test',
    checkpoints: [
      {
        id: 'broken-1',
        label: 'Overly loose tolerance',
        expected: 1,
        tolerance: 2000,
        hint: 'Should fail audit.',
      },
    ],
  };
  const brokenIssues = auditProblemCheckpoints([brokenProblem], 'test');
  assert.equal(brokenIssues.length, 1);
  assert.match(brokenIssues[0], /falsely accepted perturbed value/);
});

test('MathCheckpointsPanel SSR renders collapsed toggle for checkpointed problems and null otherwise', () => {
  const bayesProblem = MATH_COURSE_REGISTRY.probability.spec.modules
    .flatMap((m) => m.problems)
    .find((p) => p.id === 'prob-m1-p2');
  assert.ok(bayesProblem, 'Expected prob-m1-p2 to exist');

  const html = renderHtml(React.createElement(MathCheckpointsPanel, { problem: bayesProblem }));
  assert.match(html, /data-testid="toggle-checkpoints-btn"/);
  assert.match(html, /Verify intermediate steps \(3\)/);
  assert.match(html, /aria-expanded="false"/);
  // Collapsed by default: step inputs should not be rendered initially
  assert.doesNotMatch(html, /checkpoint-input-1/);

  const plainProblem: MathProblem = { ...bayesProblem, checkpoints: undefined };
  const emptyHtml = renderHtml(React.createElement(MathCheckpointsPanel, { problem: plainProblem }));
  assert.equal(emptyHtml, '');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import type { MathCourseId } from '../../types/course.ts';
import {
  generateFreshVariantForModule,
  hasFreshVariantSupport,
} from './freshVariantLoader.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';

const COURSE_MODULE_SAMPLES: ReadonlyArray<{
  courseId: MathCourseId;
  moduleId: string;
}> = [
  { courseId: 'ieee754', moduleId: 'ieee-m1' },
  { courseId: 'linear-algebra', moduleId: 'la-m1' },
  { courseId: 'probability', moduleId: 'prob-m1' },
  { courseId: 'engineering-math', moduleId: 'em-m1' },
  { courseId: 'signals-systems', moduleId: 'sns-m1' },
  { courseId: 'microprocessor', moduleId: 'mp-m1' },
  { courseId: 'german-reading', moduleId: 'ger-m1' },
];

test('hasFreshVariantSupport is true for all 7 math courses and false for rust', () => {
  for (const { courseId } of COURSE_MODULE_SAMPLES) {
    assert.equal(hasFreshVariantSupport(courseId), true);
  }
  assert.equal(hasFreshVariantSupport('rust'), false);
});

test('generateFreshVariantForModule produces verifiable MathProblems across all 7 math courses', async () => {
  for (const { courseId, moduleId } of COURSE_MODULE_SAMPLES) {
    const ids = new Set<string>();
    const prompts = new Set<string>();

    for (let seed = 1; seed <= 4; seed++) {
      const problem = await generateFreshVariantForModule(courseId, moduleId, seed);
      assert.ok(problem, `Expected fresh variant for ${courseId}/${moduleId} seed=${seed}`);
      assert.equal(problem.id, `variant:${moduleId}:${seed}`);
      assert.equal(problem.moduleId, moduleId);
      assert.ok(problem.title.includes('Fresh Variant'));
      assert.ok(problem.prompt.trim().length > 10);
      assert.ok(problem.formulaHint.trim().length > 0);
      assert.ok((problem.givenBullets?.length ?? 0) >= 1);
      assert.ok(problem.derivationSteps.length >= 1);

      ids.add(problem.id);
      prompts.add(problem.prompt);

      const spec = problem.answerSpec;
      const canonical =
        spec.kind === 'numeric'
          ? String(spec.expected)
          : spec.kind === 'choice'
            ? spec.correctChoiceId
            : '';
      assert.ok(canonical.length > 0, `Missing canonical answer for ${courseId}/${moduleId}`);

      const passRes = verifyMathProblemAnswer(problem, canonical);
      assert.equal(
        passRes.passed,
        true,
        `Canonical answer "${canonical}" failed for ${courseId}/${moduleId} seed=${seed}: ${passRes.feedback}`
      );

      const wrongInput =
        spec.kind === 'numeric'
          ? String(spec.expected + 999)
          : spec.kind === 'choice'
            ? (spec.choices.find((c) => c.id !== spec.correctChoiceId)?.id ?? 'z')
            : 'wrong';
      const failRes = verifyMathProblemAnswer(problem, wrongInput);
      assert.equal(
        failRes.passed,
        false,
        `Wrong answer "${wrongInput}" unexpectedly passed for ${courseId}/${moduleId} seed=${seed}`
      );
    }

    assert.equal(ids.size, 4, `Expected 4 distinct variant IDs for ${courseId}/${moduleId}`);
    assert.ok(
      prompts.size >= 2,
      `Expected >= 2 distinct prompts across 4 seeds for ${courseId}/${moduleId}, got ${prompts.size}`
    );
  }
});

test('generateFreshVariantForModule falls back cleanly to course pool for unmapped module IDs', async () => {
  const variant = await generateFreshVariantForModule('probability', 'prob-m99-fallback', 7);
  assert.ok(variant, 'Expected fallback variant from course pool');
  assert.equal(variant.id, 'variant:prob-m99-fallback:7');
  assert.equal(variant.moduleId, 'prob-m99-fallback');
  const spec = variant.answerSpec;
  const canonical =
    spec.kind === 'numeric'
      ? String(spec.expected)
      : spec.kind === 'choice'
        ? spec.correctChoiceId
        : '';
  assert.equal(verifyMathProblemAnswer(variant, canonical).passed, true);
});

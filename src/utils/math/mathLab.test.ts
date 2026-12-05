import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURSE_CATALOG,
  getCourseById,
  IEEE_STANDALONE_LESSON_IDS,
  isValidCourseId,
  PROBABILITY_MODULE_IDS,
  PROBABILITY_TOTAL_ITEMS,
} from '../../data/courseCatalog.ts';
import {
  ALL_PROBABILITY_PROBLEMS,
  ALL_PROBABILITY_TRAPS,
  PROBABILITY_MODULES,
} from '../../data/courses/probability/index.ts';
import {
  evaluateCodeCourseGates,
  getCourseDisplayLessonNumber,
  getLessonsForCodeCourse,
  IEEE_STANDALONE_LESSONS,
} from '../../hooks/progress/courseLessonScope.ts';
import { DEFAULT_MASTERY_STATS } from '../masteryEngine.ts';
import { evaluateMathExpression } from './safeMathEvaluator.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';

test('safeMathEvaluator evaluates arithmetic, fractions, powers, combinatorics, and probability helpers without eval', () => {
  const approx = (expr: string, expected: number, tol = 1e-4) => {
    const res = evaluateMathExpression(expr);
    assert.equal(res.ok, true, `Expected "${expr}" to evaluate, got: ${res.ok ? '' : res.error}`);
    assert.ok(
      Math.abs(res.value - expected) <= tol,
      `Expected ${expr} ≈ ${expected}, got ${res.value}`
    );
  };

  approx('1/13', 1 / 13, 1e-9);
  approx('2^3^2', 512, 1e-9); // right-associative exponentiation
  approx('comb(2000, 2)', 1999000, 1e-6);
  approx('C(5, 3)', 10, 1e-9);
  approx('perm(5, 3)', 60, 1e-9);
  approx('fact(10)', 3628800, 1e-6);
  approx('exp(-2.4)', Math.exp(-2.4), 1e-6);
  approx('poisson(2, 2.4)', (Math.exp(-2.4) * 2.4 * 2.4) / 2, 1e-6);
  approx('binom(2, 2000, 0.0012)', 0.261425, 1e-3);
  approx('erlang_cdf(6, 3, 0.5)', 1 - Math.exp(-3) * (1 + 3 + 4.5), 1e-6);
  approx('phi(2)', 0.97725, 1e-4);
  approx('phi(2.326)', 0.99, 5e-4);
  approx('16.67%', 0.1667, 1e-6);
  approx('16,67%', 0.1667, 1e-6);
  approx('(20 + 2.326*3)', 26.978, 1e-4);

  const divZero = evaluateMathExpression('5 / (2 - 2)');
  assert.equal(divZero.ok, false);

  const badSyntax = evaluateMathExpression('process.exit(1)');
  assert.equal(badSyntax.ok, false);
});

test('mathAnswerVerifier accepts canonical answers, equivalent forms, and rejects wrong answers across all 18 Probability problems', () => {
  assert.equal(ALL_PROBABILITY_PROBLEMS.length, 18);
  assert.equal(ALL_PROBABILITY_TRAPS.length, 13);
  assert.equal(
    PROBABILITY_TOTAL_ITEMS,
    ALL_PROBABILITY_PROBLEMS.length + ALL_PROBABILITY_TRAPS.length
  );
  assert.deepEqual(
    PROBABILITY_MODULES.map((m) => m.id),
    [...PROBABILITY_MODULE_IDS]
  );

  for (const problem of ALL_PROBABILITY_PROBLEMS) {
    const spec = problem.answerSpec;
    const sampleCorrect =
      spec.kind === 'numeric'
        ? String(spec.expected)
        : spec.kind === 'choice'
          ? spec.correctChoiceId
          : spec.acceptedAliases[0];

    const passRes = verifyMathProblemAnswer(problem, sampleCorrect);
    assert.equal(
      passRes.passed,
      true,
      `Problem ${problem.id} failed self-verification with "${sampleCorrect}": ${passRes.feedback}`
    );

    if (spec.kind === 'numeric') {
      const wrongVal = String(spec.expected + 999);
      const failRes = verifyMathProblemAnswer(problem, wrongVal);
      assert.equal(
        failRes.passed,
        false,
        `Problem ${problem.id} unexpectedly accepted wrong answer "${wrongVal}"`
      );
    }
  }

  // Spot-check fraction, formula, and percent scale handling
  const medicalBayes = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m1-p2');
  assert.ok(medicalBayes);
  assert.equal(verifyMathProblemAnswer(medicalBayes, '100/6').passed, true);
  assert.equal(verifyMathProblemAnswer(medicalBayes, '16.67%').passed, true);
  assert.equal(verifyMathProblemAnswer(medicalBayes, '16.67').passed, true);
  assert.equal(verifyMathProblemAnswer(medicalBayes, '0.1667').passed, true);
  assert.equal(verifyMathProblemAnswer(medicalBayes, '95').passed, false);

  const cpuTriangle = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m5-p3');
  assert.ok(cpuTriangle);
  assert.equal(verifyMathProblemAnswer(cpuTriangle, '5/6').passed, true);
  assert.equal(verifyMathProblemAnswer(cpuTriangle, '1 - 1/6').passed, true);
  assert.equal(verifyMathProblemAnswer(cpuTriangle, '0.8333').passed, true);
  assert.equal(verifyMathProblemAnswer(cpuTriangle, '0.5').passed, false);
});

test('Multi-course catalog & standalone IEEE 754 course unlock Lesson 11 immediately without Rust prerequisites', () => {
  assert.equal(COURSE_CATALOG.length, 5);
  assert.equal(isValidCourseId('rust'), true);
  assert.equal(isValidCourseId('ieee754'), true);
  assert.equal(isValidCourseId('probability'), true);
  assert.equal(isValidCourseId('linear-algebra'), true);
  assert.equal(isValidCourseId('signals-systems'), true);
  assert.equal(isValidCourseId('unknown-course'), false);
  assert.equal(getCourseById('probability').labMode, 'math');
  assert.equal(getCourseById('ieee754').labMode, 'rustc');
  assert.equal(getCourseById('linear-algebra').labMode, 'coming-soon');
  assert.equal(getLessonsForCodeCourse('ieee754').length, IEEE_STANDALONE_LESSON_IDS.length);
  assert.equal(IEEE_STANDALONE_LESSONS[0].id, 11);
  assert.equal(getCourseDisplayLessonNumber(11, 'ieee754'), 1);
  assert.equal(getCourseDisplayLessonNumber(14, 'ieee754'), 4);
  assert.equal(getCourseDisplayLessonNumber(11, 'rust'), 11);

  const freshGates = evaluateCodeCourseGates({
    activeCourseId: 'ieee754',
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    aiPredictQuestions: [],
  });

  // In full Rust course, Lesson 11 is strictly locked until Lessons 1..10 are verified
  assert.equal(freshGates.fullGateSnapshot.byLessonId[11]?.isUnlocked, false);
  assert.equal(freshGates.fullGateSnapshot.byLessonId[1]?.isUnlocked, true);

  // In standalone IEEE 754 course, Lesson 11 (displayed as Lesson 1/4) is unlocked immediately!
  assert.equal(freshGates.ieeeGateSnapshot.byLessonId[11]?.isUnlocked, true);
  assert.equal(freshGates.ieeeGateSnapshot.byLessonId[12]?.isUnlocked, false);
  assert.deepEqual(freshGates.activeGateSnapshot.unlockedLessonIds, [11]);
});

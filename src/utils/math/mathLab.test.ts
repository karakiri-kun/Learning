import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURSE_CATALOG,
  getCourseById,
  IEEE_STANDALONE_LESSON_IDS,
  isValidCourseId,
  PROBABILITY_MODULE_IDS,
  PROBABILITY_TOTAL_ITEMS,
  SIGNALS_MODULE_IDS,
  SIGNALS_TOTAL_ITEMS,
} from '../../data/courseCatalog.ts';
import {
  ALL_PROBABILITY_PROBLEMS,
  ALL_PROBABILITY_TRAPS,
  PROBABILITY_MODULES,
} from '../../data/courses/probability/index.ts';
import {
  ALL_SIGNALS_PROBLEMS,
  ALL_SIGNALS_TRAPS,
  SIGNALS_MODULES,
} from '../../data/courses/signals/index.ts';
import {
  ALL_MATH_COURSES,
  ALL_MATH_MODULES,
} from '../../data/courses/mathCourses.ts';
import { getMathTopicIntuition } from './mathTopicIntuition.ts';
import {
  evaluateCodeCourseGates,
  getCourseDisplayLessonNumber,
  getLessonsForCodeCourse,
  IEEE_STANDALONE_LESSONS,
} from '../../hooks/progress/courseLessonScope.ts';
import { DEFAULT_MASTERY_STATS } from '../masteryEngine.ts';
import { evaluateMathExpression } from './safeMathEvaluator.ts';
import { evaluateComplexExpression } from './complexMathEvaluator.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';

test('safeMathEvaluator evaluates arithmetic, fractions, powers, combinatorics, probability, and signals helpers without eval', () => {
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

  // Signals & Systems trig, hyperbolic, log2, rounding, and sinc helpers
  approx('cosh(2)*cos(1)', Math.cosh(2) * Math.cos(1), 1e-6);
  approx('sinh(1)', Math.sinh(1), 1e-6);
  approx('sin(pi/6)', 0.5, 1e-6);
  approx('tan(pi/4)', 1, 1e-6);
  approx('atan(1)', Math.PI / 4, 1e-6);
  approx('log2(1024)', 10, 1e-9);
  approx('floor(105/20)', 5, 1e-9);
  approx('ceil(2.1)', 3, 1e-9);
  approx('sinc(0)', 1, 1e-9);
  approx('sinc(0.5)', Math.sin(0.5) / 0.5, 1e-6);

  // Upgraded math functions: implicit multiplication, postfix !, inverse normal, geometric PMF, dB, complex helpers
  approx('2pi', 2 * Math.PI, 1e-6);
  approx('2(3 + 4)', 14, 1e-9);
  approx('(1 + 2)(3 + 4)', 21, 1e-9);
  approx('5!', 120, 1e-9);
  approx('10! / (5! * 3! * 2!)', 2520, 1e-6);
  approx('phi_inv(0.975)', 1.959964, 1e-4);
  approx('norminv(0.5)', 0, 1e-6);
  approx('geom(3, 0.25)', 0.75 * 0.75 * 0.25, 1e-6);
  approx('qfunc(0)', 0.5, 1e-6);
  approx('invphi(0.5)', 0, 1e-5);
  approx('db(1/sqrt(2))', -3.0103, 1e-3);
  approx('cabs(3, 4)', 5, 1e-9);
  approx('carg(1, 1)', Math.PI / 4, 1e-6);
  approx('sinc_norm(0.5)', Math.sin(0.5 * Math.PI) / (0.5 * Math.PI), 1e-6);
  approx('0x7D', 125, 1e-9);
  approx('0b01111101', 125, 1e-9);
  approx('0x7F - 2', 125, 1e-9);
  approx('bias(8)', 127, 1e-9);
  approx('bias(5)', 15, 1e-9);
  approx('exp2(-2)', 0.25, 1e-9);
  approx('ulp(0)', Math.pow(2, -23), 1e-12);

  // Complex / phasor evaluator (rectangular, polar, Euler)
  const rect = evaluateComplexExpression('-2 + 2j');
  assert.equal(rect.ok, true);
  if (rect.ok) {
    assert.ok(Math.abs(rect.re - -2) < 1e-9);
    assert.ok(Math.abs(rect.im - 2) < 1e-9);
  }
  const polar = evaluateComplexExpression('2*sqrt(2)∠135°');
  assert.equal(polar.ok, true);
  if (polar.ok) {
    assert.ok(Math.abs(polar.re - -2) < 1e-6);
    assert.ok(Math.abs(polar.im - 2) < 1e-6);
  }
  // Implicit numeric coefficient on pi (`2pi`, `-3pi/2`) must be interpreted as radians, not degrees
  const polarImplicitPi = evaluateComplexExpression('5∠2pi');
  assert.equal(polarImplicitPi.ok, true);
  if (polarImplicitPi.ok) {
    assert.ok(Math.abs(polarImplicitPi.re - 5) < 1e-6);
    assert.ok(Math.abs(polarImplicitPi.im) < 1e-6);
  }
  // Compound polar arithmetic (both parenthesized and bare inline `5∠0° + 3∠90°`) = 5 + 3j
  const compoundPolar = evaluateComplexExpression('(5∠0°) + (3∠90°)');
  assert.equal(compoundPolar.ok, true);
  if (compoundPolar.ok) {
    assert.ok(Math.abs(compoundPolar.re - 5) < 1e-6);
    assert.ok(Math.abs(compoundPolar.im - 3) < 1e-6);
  }
  const inlinePolar = evaluateComplexExpression('5∠0° + 3∠90°');
  assert.equal(inlinePolar.ok, true);
  if (inlinePolar.ok) {
    assert.ok(Math.abs(inlinePolar.re - 5) < 1e-6);
    assert.ok(Math.abs(inlinePolar.im - 3) < 1e-6);
  }
  // Large-parameter Poisson PMF evaluates in log-space without Infinity/Infinity NaN overflow
  const largePoisson = evaluateMathExpression('poisson(200, 200)');
  assert.equal(largePoisson.ok, true);
  if (largePoisson.ok) {
    assert.ok(Number.isFinite(largePoisson.value) && Math.abs(largePoisson.value - 0.0282035) < 1e-4);
  }
  const euler = evaluateComplexExpression('4 * exp(-j * pi / 2)');
  assert.equal(euler.ok, true);
  if (euler.ok) {
    assert.ok(Math.abs(euler.re) < 1e-6);
    assert.ok(Math.abs(euler.im - -4) < 1e-6);
  }

  const divZero = evaluateMathExpression('5 / (2 - 2)');
  assert.equal(divZero.ok, false);

  const badSyntax = evaluateMathExpression('process.exit(1)');
  assert.equal(badSyntax.ok, false);
});

test('mathAnswerVerifier accepts canonical answers, equivalent forms, and rejects wrong answers across all 39 Probability problems', () => {
  assert.equal(ALL_PROBABILITY_PROBLEMS.length, 39);
  assert.equal(ALL_PROBABILITY_TRAPS.length, 26);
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
        : spec.kind === 'complex'
          ? `${spec.expectedRe} + ${spec.expectedIm}j`
        : spec.kind === 'choice'
          ? spec.correctChoiceId
          : spec.kind === 'design'
            ? JSON.stringify(spec.canonicalSolution)
            : spec.kind === 'flowchart'
              ? JSON.stringify(spec.canonicalSolution)
              : spec.kind === 'diagram'
                ? JSON.stringify(spec.canonicalSolution)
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

  // Spot-check fraction, formula, and percent scale handling across Weeks 1–14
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

  // Week 7 Tower Property (ln(4)) & Poisson sum
  const downloadTower = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m7-p3');
  assert.ok(downloadTower);
  assert.equal(verifyMathProblemAnswer(downloadTower, 'ln(4)').passed, true);
  assert.equal(verifyMathProblemAnswer(downloadTower, '1.3863').passed, true);
  assert.equal(verifyMathProblemAnswer(downloadTower, '1.20').passed, false);

  // Week 9 GPS Conditional Gaussian (accepts both exact Phi and 2-decimal z-table)
  const gpsCond = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m8-p4');
  assert.ok(gpsCond);
  assert.equal(
    verifyMathProblemAnswer(gpsCond, '(phi(1/sqrt(3)) - phi(-3/sqrt(3))) * 100').passed,
    true
  );
  assert.equal(verifyMathProblemAnswer(gpsCond, '67.72%').passed, true);

  // Week 10 Air Quality Calibration Drift (7/6)
  const airDrift = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m9-p4');
  assert.ok(airDrift);
  assert.equal(verifyMathProblemAnswer(airDrift, '7/6').passed, true);
  assert.equal(verifyMathProblemAnswer(airDrift, '0.25').passed, false);

  // Week 14 Markov Chains (3-state p_LT(2) & 2-state closed form)
  const markovServer = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m10-p1');
  assert.ok(markovServer);
  assert.equal(verifyMathProblemAnswer(markovServer, '0.036').passed, true);
  assert.equal(verifyMathProblemAnswer(markovServer, '0.0004').passed, false);

  const markovWireless = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m10-p2');
  assert.ok(markovWireless);
  assert.equal(verifyMathProblemAnswer(markovWireless, '(5/6)*(1 - 0.7^3)').passed, true);
});

test('Multi-course catalog configures IEEE 754 as a pure math course while preserving Rust lesson gates', () => {
  assert.ok(COURSE_CATALOG.length >= 6, `Expected >= 6 registered courses, got ${COURSE_CATALOG.length}`);
  for (const entry of COURSE_CATALOG) {
    assert.equal(isValidCourseId(entry.id), true, `Expected ${entry.id} to be a valid CourseId`);
    assert.equal(getCourseById(entry.id).status, 'active');
  }
  assert.equal(isValidCourseId('unknown-course'), false);
  for (const mathCourse of ALL_MATH_COURSES) {
    assert.equal(getCourseById(mathCourse.courseId).labMode, 'math');
  }
  assert.equal(getLessonsForCodeCourse('rust').length, 14);
  assert.equal(IEEE_STANDALONE_LESSONS[0].id, 11);
  assert.equal(getCourseDisplayLessonNumber(11, 'ieee754'), 1);
  assert.equal(getCourseDisplayLessonNumber(14, 'ieee754'), 4);
  assert.equal(getCourseDisplayLessonNumber(11, 'rust'), 11);

  const freshGates = evaluateCodeCourseGates({
    activeCourseId: 'rust',
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    aiPredictQuestions: [],
  });

  // In full Rust course, Lesson 11 is strictly locked until Lessons 1..10 are verified
  assert.equal(freshGates.fullGateSnapshot.byLessonId[11]?.isUnlocked, false);
  assert.equal(freshGates.fullGateSnapshot.byLessonId[1]?.isUnlocked, true);
});

test('All math course problems never leak expected numeric answers in placeholders', () => {
  const tokenPattern = /-?\b\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?\b/g;
  const exampleExprPattern = /(?:like|e\.g\.)\s+([A-Za-z0-9_.*^/+\-()]+)/gi;

  const allMathProblems = ALL_MATH_COURSES.flatMap((course) =>
    course.modules.flatMap((mod) => mod.problems)
  );
  for (const problem of allMathProblems) {
    if (problem.answerSpec.kind !== 'numeric') continue;
    const { expected, tolerance } = problem.answerSpec;
    const fieldsToInspect = [
      { name: 'inputPlaceholder', text: problem.inputPlaceholder },
      { name: 'unitHint', text: problem.unitHint ?? '' },
    ];

    for (const field of fieldsToInspect) {
      const tokens = field.text.match(tokenPattern) ?? [];
      for (const token of tokens) {
        const evaluated = evaluateMathExpression(token);
        if (!evaluated.ok) continue;
        // Ignore harmless scale range endpoints inside descriptive unitHints
        if (
          field.name === 'unitHint' &&
          (token === '0' || token === '1' || token === '2' || token === '3' || token === '4' || token === '100')
        ) {
          continue;
        }
        const diff = Math.abs(evaluated.value - expected);
        assert.ok(
          diff > Math.max(tolerance * 2, 0.005),
          `Spoiler detected in ${problem.id}.${field.name}: token "${token}" (${evaluated.value}) matches expected ${expected}`
        );
      }

      for (const match of field.text.matchAll(exampleExprPattern)) {
        const candidate = match[1].replace(/[.,;]+$/, '');
        const evaluated = evaluateMathExpression(candidate);
        if (!evaluated.ok) continue;
        const diff = Math.abs(evaluated.value - expected);
        assert.ok(
          diff > Math.max(tolerance * 2, 0.005),
          `Expression spoiler detected in ${problem.id}.${field.name}: "${candidate}" (${evaluated.value}) matches expected ${expected}`
        );
      }
    }
  }
});

test('mathExpressionToLatex provides curated LaTeX for every Probability and Signals formula', async () => {
  const { mathExpressionToLatex, getAllFormulaLatexOverrideIds } = await import(
    './mathExpressionLatex.ts'
  );
  const overrideIds = new Set(getAllFormulaLatexOverrideIds());
  const allFormulas = [...PROBABILITY_MODULES, ...SIGNALS_MODULES].flatMap((m) => m.formulas);
  assert.ok(allFormulas.length >= 80);

  for (const formula of allFormulas) {
    assert.equal(
      overrideIds.has(formula.id),
      true,
      `Formula ${formula.id} should have a curated LaTeX override`
    );
    const latex = mathExpressionToLatex(formula.expression, formula.id);
    assert.ok(latex.length > 0);
  }

  const fallback = mathExpressionToLatex('P(A ∩ B) ≤ P(A) · P(B)');
  assert.match(fallback, /\\cap/);
  assert.match(fallback, /\\le/);
  assert.match(fallback, /\\cdot/);
});

test('every Probability and Signals problem maps to a valid formula in its module and prose conditions are detected', async () => {
  const { getPrimaryFormulaIdForProblem, isProseCondition } = await import(
    './mathExpressionLatex.ts'
  );

  for (const mod of [...PROBABILITY_MODULES, ...SIGNALS_MODULES]) {
    const formulaIds = new Set(mod.formulas.map((f) => f.id));
    for (const problem of mod.problems) {
      const mappedId = getPrimaryFormulaIdForProblem(problem.id);
      assert.ok(mappedId, `Problem ${problem.id} should map to a primary formula ID`);
      assert.equal(
        formulaIds.has(mappedId),
        true,
        `Mapped formula ${mappedId} for ${problem.id} must exist in module ${mod.id}`
      );
    }
  }

  assert.equal(getPrimaryFormulaIdForProblem('prob-m1-p1'), 'm1-f3');
  assert.equal(getPrimaryFormulaIdForProblem('sns-m1-p1'), 'sns-m1-f1');
  assert.equal(isProseCondition('{Bᵢ} is a partition of S'), true);
  assert.equal(isProseCondition('P(B) > 0'), false);
});

test('Signals & Systems covers all 11 modules, 43 self-verifying problems (including DF-II, Pole-Zero & ADC labs), and 25 exam traps', () => {
  assert.equal(SIGNALS_MODULES.length, 11);
  assert.equal(ALL_SIGNALS_PROBLEMS.length, 43);
  assert.equal(ALL_SIGNALS_TRAPS.length, 25);
  assert.equal(
    SIGNALS_TOTAL_ITEMS,
    ALL_SIGNALS_PROBLEMS.length + ALL_SIGNALS_TRAPS.length
  );
  assert.deepEqual(
    SIGNALS_MODULES.map((m) => m.id),
    [...SIGNALS_MODULE_IDS]
  );

  for (const problem of ALL_SIGNALS_PROBLEMS) {
    const spec = problem.answerSpec;
    const sampleCorrect =
      spec.kind === 'numeric'
        ? String(spec.expected)
        : spec.kind === 'complex'
          ? `${spec.expectedRe} + ${spec.expectedIm}j`
        : spec.kind === 'choice'
          ? spec.correctChoiceId
          : spec.kind === 'design'
            ? JSON.stringify(spec.canonicalSolution)
            : spec.kind === 'flowchart'
              ? JSON.stringify(spec.canonicalSolution)
              : spec.kind === 'diagram'
                ? JSON.stringify(spec.canonicalSolution)
                : spec.acceptedAliases[0];

    const passRes = verifyMathProblemAnswer(problem, sampleCorrect);
    assert.equal(
      passRes.passed,
      true,
      `Signals problem ${problem.id} failed self-verification with "${sampleCorrect}": ${passRes.feedback}`
    );

    if (spec.kind === 'numeric') {
      const wrongVal = String(spec.expected + 999);
      const failRes = verifyMathProblemAnswer(problem, wrongVal);
      assert.equal(
        failRes.passed,
        false,
        `Signals problem ${problem.id} unexpectedly accepted wrong answer "${wrongVal}"`
      );
    } else if (spec.kind === 'complex') {
      const failRes = verifyMathProblemAnswer(problem, `${spec.expectedRe + 10} - 9j`);
      assert.equal(failRes.passed, false);
    }
  }

  // Spot-check symbolic and complex/phasor evaluation on key Signals & Systems problems
  const m1p1 = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m1-p1');
  assert.ok(m1p1);
  assert.equal(verifyMathProblemAnswer(m1p1, 'cosh(2)*cos(1)').passed, true);
  assert.equal(verifyMathProblemAnswer(m1p1, '0').passed, false);

  const m6p2 = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m6-p2');
  assert.ok(m6p2);
  assert.equal(verifyMathProblemAnswer(m6p2, '20 / 2^12 * 1000').passed, true);

  const m9p4 = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m9-p4');
  assert.ok(m9p4);
  assert.equal(verifyMathProblemAnswer(m9p4, 'db(1/sqrt(101))').passed, true);

  const m11p3 = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m11-p3');
  assert.ok(m11p3);
  assert.equal(verifyMathProblemAnswer(m11p3, '(2*1024)/log2(1024)').passed, true);

  const m11p4 = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m11-p4');
  assert.ok(m11p4);
  assert.equal(verifyMathProblemAnswer(m11p4, '-2 + 2j').passed, true);
  assert.equal(verifyMathProblemAnswer(m11p4, '2.8284∠135°').passed, true);
  assert.equal(verifyMathProblemAnswer(m11p4, '-2 - 2j').passed, false);
});

test('auditMathCurriculumSolvability and adversarial parser fuzzing guard math, KaTeX, and Rust parsers against malformed inputs', async () => {
  const { auditMathCurriculumSolvability } = await import('./mathAnswerVerifier.ts');
  const { getAllFormulaLatexOverrideIds } = await import('./mathExpressionLatex.ts');
  const { tokenizeMathInlineText } = await import('../../components/math/MathInlineText.tsx');
  const { parseRustcStderr } = await import('../rustcParser.ts');
  const { runRustPreFlightLint } = await import('../rustPreFlight.ts');

  const overrideIds = new Set(getAllFormulaLatexOverrideIds());
  assert.deepEqual(
    auditMathCurriculumSolvability({
      courseId: 'probability',
      modules: PROBABILITY_MODULES,
      formulaLatexOverrideIds: overrideIds,
    }),
    []
  );
  assert.deepEqual(
    auditMathCurriculumSolvability({
      courseId: 'signals-systems',
      modules: SIGNALS_MODULES,
      formulaLatexOverrideIds: overrideIds,
    }),
    []
  );

  // Adversarial / boundary fuzzing on safeMathEvaluator (must never throw or return NaN/Infinity on ok: true)
  const adversarialExpressions = [
    '',
    '   ',
    '0/0',
    '-0/0',
    '1 / (3 - 3)',
    '1 / sin(0)',
    '1e309',
    '-1e309',
    '((((((1 + 2))))))',
    '((1 + 2)',
    '(1 + 2))',
    '1 + * 2',
    '2 ^ ^ 3',
    'fact(-1)',
    'fact(1000)',
    'comb(5, 10)',
    'comb(-2, 1)',
    'perm(3, 9)',
    'ln(0)',
    'ln(-5)',
    'log2(0)',
    'sqrt(-1)',
    '%%',
    '50%%%',
    '__proto__',
    'constructor()',
    '1/1e-308',
  ];

  for (const expr of adversarialExpressions) {
    const res = evaluateMathExpression(expr);
    if (res.ok) {
      assert.equal(
        Number.isFinite(res.value),
        true,
        `evaluateMathExpression("${expr}") returned ok:true with non-finite value ${res.value}`
      );
    } else {
      assert.ok(res.error.length > 0, `Expected descriptive error for "${expr}"`);
    }
  }

  // Adversarial inline math tokenization & Rust preflight/stderr fuzzing (must never throw)
  const fuzzStrings = [
    '',
    'P(A | B) = (((',
    'H(e^{j\\omega}) with unmatched { braces }}} and $100 currency',
    'error[E9999]: synthetic fuzz\n --> src/main.rs:999999:999999\n  |\n1 | fn main() {',
    'fn main() {\n  let raw = r#"unterminated raw string;\n  let x: u8 = 99999999999999999999999999;\n}',
  ];

  for (const sample of fuzzStrings) {
    const mathTokens = tokenizeMathInlineText(sample);
    assert.equal(
      mathTokens.map((t) => t.value).join(''),
      sample,
      'tokenizeMathInlineText must preserve exact input characters losslessly'
    );
    assert.ok(Array.isArray(parseRustcStderr(sample)));
    assert.ok(Array.isArray(runRustPreFlightLint(sample)));
  }
});

test('mathAnswerVerifier diagnoses complement, variance/std-dev, sign-flip, and explicit commonMistakes traps', () => {
  const bayes = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m1-p2')!;
  const bayesTrap = verifyMathProblemAnswer(bayes, '99');
  assert.equal(bayesTrap.passed, false);
  assert.match(bayesTrap.feedback, /P\(\+ \| Sick\)/);

  const bayesComplement = verifyMathProblemAnswer(bayes, '83.33');
  assert.equal(bayesComplement.passed, false);
  assert.match(bayesComplement.feedback, /complement/i);

  const clt = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m9-p2')!;
  const cltUncorrected = verifyMathProblemAnswer(clt, '86.33');
  assert.equal(cltUncorrected.passed, false);
  assert.match(cltUncorrected.feedback, /continuity correction/i);

  const stdDevProb = ALL_PROBABILITY_PROBLEMS.find((p) => p.id === 'prob-m6-p2')!;
  if (stdDevProb.answerSpec.kind === 'numeric') {
    const varianceInstead = verifyMathProblemAnswer(
      stdDevProb,
      String(stdDevProb.answerSpec.expected * stdDevProb.answerSpec.expected)
    );
    assert.equal(varianceInstead.passed, false);
    assert.match(varianceInstead.feedback, /variance/i);

    const signFlip = verifyMathProblemAnswer(stdDevProb, String(-stdDevProb.answerSpec.expected));
    assert.equal(signFlip.passed, false);
    assert.match(signFlip.feedback, /Sign mismatch/i);
  }
});

test('getMathTopicIntuition provides curated concept intuition, symbols, and worked recipe for all registered math modules', () => {
  const expectedModuleCount = ALL_MATH_COURSES.reduce((sum, c) => sum + c.modules.length, 0);
  assert.equal(ALL_MATH_MODULES.length, expectedModuleCount);
  for (const mod of ALL_MATH_MODULES) {
    const intuition = getMathTopicIntuition(mod);
    assert.ok(intuition.coreIdea.trim().length >= 25, `coreIdea missing for ${mod.id}`);
    assert.ok(intuition.variables.length >= 2, `variables missing for ${mod.id}`);
    for (const v of intuition.variables) {
      assert.ok(v.symbol.trim().length > 0 && v.meaning.trim().length > 0);
    }
    assert.ok(intuition.workedRecipe.example.trim().length > 0, `worked example missing for ${mod.id}`);
    assert.ok(intuition.workedRecipe.result.trim().length > 0, `worked result missing for ${mod.id}`);
    assert.ok(intuition.visualPrompt.trim().length > 0, `visualPrompt missing for ${mod.id}`);
  }
});




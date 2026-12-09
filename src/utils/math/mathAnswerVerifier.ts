import type { MathAnswerSpec, MathProblem } from '../../types/course.ts';
import { evaluateComplexExpression, formatComplexNumber } from './complexMathEvaluator.ts';
import { evaluateMathExpression, formatEvalNumber } from './safeMathEvaluator.ts';

export type MathErrorCode =
  | 'common-trap'
  | 'complement'
  | 'sign-flip'
  | 'var-vs-sd'
  | 'unit-scale'
  | 'complex-part'
  | 'wrong-choice'
  | 'numeric-miss'
  | 'parse-error';

export interface MathVerificationResult {
  passed: boolean;
  evaluatedDisplay?: string;
  feedback: string;
  formatTip?: string;
  errorCode?: MathErrorCode;
}

function normalizeKeyword(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .replace(/\s+/g, ' ');
}

type NumericAnswerSpec = Extract<MathAnswerSpec, { kind: 'numeric' }>;

/**
 * Strips common engineering/signals trailing unit suffixes (e.g., `-3 dB`, `45°`, `200 Hz`, `2.5 kHz`, `1.5 rad/s`)
 * only when they appear at the end of a numeric expression after a digit or closing parenthesis.
 */
export function stripTrailingUnitSuffix(raw: string): { cleaned: string; strippedUnit?: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(
    /^(.+?[\d)])\s*(dB(?:\/dec)?|°|deg(?:rees?)?|rad(?:\/s|\/sample)?|kHz|MHz|GHz|Hz|ms|µs|us|ns|mV|mA|mW|kΩ|Ω|Ohm|bits\/s|kbps|bps|bits|samples)\s*$/i
  );
  if (match) {
    return { cleaned: match[1].trim(), strippedUnit: match[2] };
  }
  const spacedSingleUnit = trimmed.match(/^(.+?[\d)])\s+(s|V|A|W|Ω)\s*$/);
  if (spacedSingleUnit) {
    return { cleaned: spacedSingleUnit[1].trim(), strippedUnit: spacedSingleUnit[2] };
  }
  return { cleaned: trimmed };
}

function diagnoseNumericMisconception(
  candidate: number,
  spec: NumericAnswerSpec,
  scale: 'plain' | 'probability' | 'percent',
  isSignalsCourse: boolean,
  isLinalgCourse = false
): { feedback: string; formatTip?: string; errorCode: MathErrorCode } | null {
  if (spec.commonMistakes) {
    for (const mistake of spec.commonMistakes) {
      const tol = mistake.tolerance ?? Math.max(spec.tolerance * 2, 0.01);
      if (Math.abs(candidate - mistake.value) <= tol) {
        return { feedback: mistake.diagnosis, errorCode: 'common-trap' };
      }
    }
  }

  // Complement error: 1 - p (probability scale) or 100 - p (percent scale)
  if (
    scale === 'probability' &&
    candidate >= 0 &&
    candidate <= 1 &&
    Math.abs(spec.expected - 0.5) > 0.05 &&
    Math.abs(candidate - (1 - spec.expected)) <= Math.max(spec.tolerance * 2, 0.005)
  ) {
    return {
      feedback: 'Close — that’s the complement (1 − P)!',
      formatTip: 'Check whether the prompt asks for "at least" vs "none", or subtract your result from 1.',
      errorCode: 'complement',
    };
  }
  if (
    scale === 'percent' &&
    candidate >= 0 &&
    candidate <= 100 &&
    Math.abs(spec.expected - 50) > 2 &&
    Math.abs(candidate - (100 - spec.expected)) <= Math.max(spec.tolerance * 2, 0.25)
  ) {
    return {
      feedback: 'Close — that’s the complement (100% − P)!',
      formatTip: 'Check whether the prompt asks for the opposite event, or subtract your percentage from 100%.',
      errorCode: 'complement',
    };
  }

  // Sign flip (-x ≈ expected)
  if (
    Math.abs(spec.expected) > Math.max(spec.tolerance * 2, 0.05) &&
    Math.abs(candidate + spec.expected) <= Math.max(spec.tolerance * 2, 0.01)
  ) {
    return {
      feedback: 'Sign mismatch — your magnitude is right, but the sign is flipped.',
      formatTip: 'Double-check minus signs, direction of subtraction, or covariance polarity.',
      errorCode: 'sign-flip',
    };
  }

  // Variance vs. Standard Deviation mismatch (Probability plain scale) or |H| vs |H|^2 (Signals plain scale)
  if (!isLinalgCourse && scale === 'plain' && spec.expected > 0 && Math.abs(spec.expected - 1) > 0.08) {
    const sq = spec.expected * spec.expected;
    if (Math.abs(candidate - sq) <= Math.max(spec.tolerance * 4, sq * 0.02)) {
      return isSignalsCourse
        ? {
            feedback: 'That matches the squared magnitude (|H|² or energy) instead of the linear amplitude — take the square root!',
            formatTip: 'Check whether the prompt asks for linear amplitude |H| or power |H|².',
            errorCode: 'var-vs-sd',
          }
        : {
            feedback: 'That matches σ² (variance) instead of σ (standard deviation) — take the square root!',
            formatTip: 'Use sqrt(...) in the Calculator drawer to convert variance to standard deviation.',
            errorCode: 'var-vs-sd',
          };
    }
    const rt = Math.sqrt(spec.expected);
    if (candidate > 0 && Math.abs(candidate - rt) <= Math.max(spec.tolerance * 2, 0.02)) {
      return isSignalsCourse
        ? {
            feedback: 'That matches the square root of the target — check if the prompt asks for squared magnitude / energy!',
            formatTip: 'Square your magnitude if the prompt asks for power or energy.',
            errorCode: 'var-vs-sd',
          }
        : {
            feedback: 'That matches σ (standard deviation) instead of σ² (variance) — square your result!',
            formatTip: 'Variance is σ², not σ.',
            errorCode: 'var-vs-sd',
          };
    }
  }

  // Off by factor of 100 (decimal vs percentage in either direction)
  if (spec.expected !== 0) {
    const tol = Math.max(spec.tolerance * 2, Math.abs(spec.expected) * 0.02);
    if (Math.abs(candidate / 100 - spec.expected) <= tol) {
      return {
        feedback: 'Off by a factor of 100 — divide by 100.',
        formatTip: 'It looks like you entered a percentage (0–100) where a decimal/plain value is expected.',
        errorCode: 'unit-scale',
      };
    }
    if (Math.abs(candidate * 100 - spec.expected) <= tol) {
      return {
        feedback: 'Off by a factor of 100 — multiply by 100.',
        formatTip: 'It looks like you entered a decimal (0–1) where a percentage (0–100) is expected.',
        errorCode: 'unit-scale',
      };
    }
  }

  return null;
}

export function verifyMathProblemAnswer(
  problem: MathProblem,
  rawInput: string
): MathVerificationResult {
  const spec = problem.answerSpec;
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      passed: false,
      feedback: 'Enter an answer before checking.',
    };
  }

  if (spec.kind === 'choice') {
    const passed = trimmed === spec.correctChoiceId;
    return {
      passed,
      ...(passed ? {} : { errorCode: 'wrong-choice' as const }),
      feedback: passed
        ? 'Correct — your reasoning matches the specification.'
        : 'Not quite. Re-check the conditions and try another option.',
    };
  }

  if (spec.kind === 'keyword') {
    const normalizedInput = normalizeKeyword(trimmed);
    const matched = spec.acceptedAliases.some(
      (alias) => normalizeKeyword(alias) === normalizedInput
    );
    return {
      passed: matched,
      ...(matched ? {} : { errorCode: 'wrong-choice' as const }),
      feedback: matched
        ? `Correct — ${spec.canonicalDisplay}.`
        : 'Not a match yet. Check the exact distribution family or rule name.',
    };
  }

  if (spec.kind === 'complex') {
    const complexRes = evaluateComplexExpression(trimmed);
    if (!complexRes.ok) {
      return {
        passed: false,
        errorCode: 'parse-error',
        feedback: complexRes.error,
        formatTip: 'Enter rectangular form (e.g. 8 - 4j), polar (4∠-90°), or Euler form (4*exp(-j*pi/2)).',
      };
    }
    const dist = Math.hypot(complexRes.re - spec.expectedRe, complexRes.im - spec.expectedIm);
    const display = formatComplexNumber(complexRes.re, complexRes.im);
    if (dist <= spec.tolerance) {
      return {
        passed: true,
        evaluatedDisplay: display,
        feedback: `Verified! Exact reference: ${spec.canonicalDisplay}.`,
      };
    }
    return {
      passed: false,
      errorCode: 'complex-part',
      evaluatedDisplay: display,
      feedback: `Evaluated to ${display}, which does not match the expected complex value.`,
      formatTip: 'Check both the real and imaginary parts (sign of j / phase angle).',
    };
  }

  // Numeric verification (supports fractions like 5/6, expressions like 1 - exp(-1), decimals, %, and trailing EE units)
  const isSignalsCourse = problem.id.startsWith('sns-');
  const isLinalgCourse = problem.id.startsWith('la-');
  const { cleaned: numericInput, strippedUnit } = stripTrailingUnitSuffix(trimmed);
  const evalOutcome = evaluateMathExpression(numericInput);
  if (!evalOutcome.ok) {
    return {
      passed: false,
      errorCode: 'parse-error',
      feedback: evalOutcome.error,
      formatTip: isSignalsCourse
        ? 'You can enter a decimal (-3.01), fraction (1/sqrt(2)), or expression like db(0.5) or alias(700, 1000).'
        : 'You can enter a decimal (0.1667), fraction (5/6), or formula like exp(-2.4).',
    };
  }

  const evaluated = evalOutcome.value;
  const scale = spec.scale ?? 'plain';
  const evaluatedDisplay = formatEvalNumber(evaluated);

  if (scale === 'percent') {
    // Canonical expected is on 0..100 scale (e.g. 16.67 for 16.67%).
    // Only scale by 100 when the entire input is a standalone percent (e.g. "16.67%" or "(1/6)%"),
    // not a mixed arithmetic expression like "100 - 25%".
    const strippedParens = rawInput.trim().replace(/^\s*[+\-]/, '').replace(/\([^)]*\)/g, '');
    const isStandalonePercent =
      evalOutcome.hadPercentSuffix &&
      /%\s*$/.test(rawInput) &&
      !/[+\-]/.test(strippedParens);
    const additiveTerms = strippedParens.split(/[+\-]/).map((t) => t.trim()).filter(Boolean);
    const allTermsArePercent =
      evalOutcome.hadPercentSuffix &&
      additiveTerms.length > 1 &&
      additiveTerms.every((t) => t.endsWith('%'));
    const candidatePct = isStandalonePercent || allTermsArePercent ? evaluated * 100 : evaluated;
    if (Math.abs(candidatePct - spec.expected) <= spec.tolerance) {
      return {
        passed: true,
        evaluatedDisplay: `${formatEvalNumber(candidatePct)}%`,
        feedback: `Verified! Exact reference: ${spec.canonicalDisplay}.`,
        ...(evalOutcome.hadPercentSuffix
          ? {
              formatTip:
                'Exam formatting tip: on numeric LMS forms, omit the "%" sign and enter just the number (e.g. 16.67).',
            }
          : {}),
      };
    }

    // Check if they gave a valid 0..1 decimal form (e.g. 0.1667 instead of 16.67)
    if (
      !evalOutcome.hadPercentSuffix &&
      evaluated >= 0 &&
      evaluated <= 1 &&
      Math.abs(evaluated * 100 - spec.expected) <= spec.tolerance
    ) {
      return {
        passed: true,
        evaluatedDisplay: `${evaluatedDisplay} (= ${formatEvalNumber(evaluated * 100)}%)`,
        feedback: `Verified! Exact reference: ${spec.canonicalDisplay}.`,
        formatTip:
          'Your probability value is right! On percentage-scale prompts, remember to multiply by 100 (e.g. 16.67, not 0.1667).',
      };
    }

    const diag = diagnoseNumericMisconception(candidatePct, spec, 'percent', isSignalsCourse);
    if (diag) {
      return {
        passed: false,
        errorCode: diag.errorCode,
        evaluatedDisplay: evalOutcome.hadPercentSuffix
          ? `${formatEvalNumber(candidatePct)}%`
          : evaluatedDisplay,
        feedback: diag.feedback,
        ...(diag.formatTip ? { formatTip: diag.formatTip } : {}),
      };
    }

    return {
      passed: false,
      errorCode: 'numeric-miss',
      evaluatedDisplay: evalOutcome.hadPercentSuffix
        ? `${formatEvalNumber(candidatePct)}%`
        : evaluatedDisplay,
      feedback: `Got ${evalOutcome.hadPercentSuffix ? `${formatEvalNumber(candidatePct)}%` : evaluatedDisplay}, which is outside the tolerance for this step.`,
      formatTip: 'Check whether you used the right denominator, parameter, or complement (1 − P).',
    };
  }

  if (scale === 'probability') {
    // Canonical expected is on 0..1 scale.
    if (Math.abs(evaluated - spec.expected) <= spec.tolerance) {
      return {
        passed: true,
        evaluatedDisplay,
        feedback: `Verified! Exact reference: ${spec.canonicalDisplay}.`,
      };
    }
    if (
      !evalOutcome.hadPercentSuffix &&
      evaluated > 1 &&
      evaluated <= 100 &&
      Math.abs(evaluated / 100 - spec.expected) <= spec.tolerance
    ) {
      return {
        passed: false,
        errorCode: 'unit-scale',
        evaluatedDisplay,
        feedback: 'Looks like a percentage instead of a probability between 0 and 1.',
        formatTip: `Divide by 100 (or add "%" / enter a fraction like 5/6) — probabilities must satisfy 0 ≤ P ≤ 1.`,
      };
    }
    const diag = diagnoseNumericMisconception(evaluated, spec, 'probability', isSignalsCourse);
    if (diag) {
      return {
        passed: false,
        errorCode: diag.errorCode,
        evaluatedDisplay,
        feedback: diag.feedback,
        ...(diag.formatTip ? { formatTip: diag.formatTip } : {}),
      };
    }
    return {
      passed: false,
      errorCode: 'numeric-miss',
      evaluatedDisplay,
      feedback: `Evaluated to ${evaluatedDisplay}, which does not match the target probability.`,
      formatTip: 'Check the limits/support or verify your calculation in the Calculator drawer.',
    };
  }

  // Plain numeric scale
  if (Math.abs(evaluated - spec.expected) <= spec.tolerance) {
    return {
      passed: true,
      evaluatedDisplay: strippedUnit ? `${evaluatedDisplay} ${strippedUnit}` : evaluatedDisplay,
      feedback: `Verified! Exact reference: ${spec.canonicalDisplay}.`,
      ...(strippedUnit
        ? {
            formatTip: `Unit "${strippedUnit}" accepted — on numeric LMS exam forms, enter just the number (${evaluatedDisplay}).`,
          }
        : {}),
    };
  }

  const diag = diagnoseNumericMisconception(evaluated, spec, 'plain', isSignalsCourse, isLinalgCourse);
  if (diag) {
    return {
      passed: false,
      errorCode: diag.errorCode,
      evaluatedDisplay,
      feedback: diag.feedback,
      ...(diag.formatTip ? { formatTip: diag.formatTip } : {}),
    };
  }

  return {
    passed: false,
    errorCode: 'numeric-miss',
    evaluatedDisplay,
    feedback: `Evaluated to ${evaluatedDisplay}, which is not within tolerance of the expected value.`,
    formatTip: isSignalsCourse
      ? 'Double-check units (dB, rad/s, Hz), sign, or transform pairs in the Formulas drawer.'
      : 'Double-check units, variance vs. standard deviation, or formulas in the Formulas drawer.',
  };
}

export interface MathCurriculumAuditInput {
  courseId: string;
  modules: readonly {
    id: string;
    problems: readonly MathProblem[];
    traps: readonly {
      id: string;
      choices: readonly { id: string; label: string }[];
      correctChoiceId: string;
      explanation: string;
    }[];
    formulas: readonly { id: string; expression: string }[];
  }[];
  formulaLatexOverrideIds: ReadonlySet<string>;
}

/**
 * Deterministic Doctor audit for math courses (`probability`, `signals-systems`):
 * verifies every worked problem's canonical answer passes `verifyMathProblemAnswer`,
 * every numeric problem rejects an out-of-tolerance perturbation, every exam trap
 * points to a valid `correctChoiceId`, and every formula has a curated LaTeX override.
 */
export function auditMathCurriculumSolvability(input: MathCurriculumAuditInput): string[] {
  const issues: string[] = [];
  for (const mod of input.modules) {
    for (const problem of mod.problems) {
      const spec = problem.answerSpec;
      const canonical =
        spec.kind === 'numeric'
          ? String(spec.expected)
          : spec.kind === 'complex'
            ? formatComplexNumber(spec.expectedRe, spec.expectedIm)
            : spec.kind === 'choice'
              ? spec.correctChoiceId
              : spec.acceptedAliases[0] ?? '';

      const passOutcome = verifyMathProblemAnswer(problem, canonical);
      if (!passOutcome.passed) {
        issues.push(
          `[${input.courseId}] Problem ${problem.id} in ${mod.id} failed canonical self-verification with "${canonical}": ${passOutcome.feedback}`
        );
      }

      if (spec.kind === 'numeric') {
        const wrongOutcome = verifyMathProblemAnswer(problem, String(spec.expected + 999));
        if (wrongOutcome.passed) {
          issues.push(
            `[${input.courseId}] Problem ${problem.id} in ${mod.id} falsely accepted perturbed wrong answer ${spec.expected + 999}`
          );
        }
      } else if (spec.kind === 'complex') {
        const wrongComplex = formatComplexNumber(spec.expectedRe + 999, spec.expectedIm - 999);
        const wrongOutcome = verifyMathProblemAnswer(problem, wrongComplex);
        if (wrongOutcome.passed) {
          issues.push(
            `[${input.courseId}] Problem ${problem.id} in ${mod.id} falsely accepted perturbed wrong complex answer ${wrongComplex}`
          );
        }
      }
    }

    for (const trap of mod.traps) {
      const hasValidChoice = trap.choices.some((c) => c.id === trap.correctChoiceId);
      if (!hasValidChoice) {
        issues.push(
          `[${input.courseId}] Exam trap ${trap.id} in ${mod.id} has invalid correctChoiceId "${trap.correctChoiceId}"`
        );
      }
      if (!trap.explanation.trim()) {
        issues.push(`[${input.courseId}] Exam trap ${trap.id} in ${mod.id} is missing an explanation`);
      }
    }

    for (const formula of mod.formulas) {
      if (!input.formulaLatexOverrideIds.has(formula.id)) {
        issues.push(
          `[${input.courseId}] Formula ${formula.id} in ${mod.id} is missing a curated LaTeX override in mathExpressionLatex.ts`
        );
      }
    }
  }
  return issues;
}


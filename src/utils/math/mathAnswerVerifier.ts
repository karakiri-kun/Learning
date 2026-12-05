import type { MathProblem } from '../../types/course.ts';
import { evaluateMathExpression, formatEvalNumber } from './safeMathEvaluator.ts';

export interface MathVerificationResult {
  passed: boolean;
  evaluatedDisplay?: string;
  feedback: string;
  formatTip?: string;
}

function normalizeKeyword(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .replace(/\s+/g, ' ');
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
      feedback: matched
        ? `Correct — ${spec.canonicalDisplay}.`
        : 'Not a match yet. Check the exact distribution family or rule name.',
    };
  }

  // Numeric verification (supports fractions like 5/6, expressions like 1 - exp(-1), decimals, and %)
  const evalOutcome = evaluateMathExpression(trimmed);
  if (!evalOutcome.ok) {
    return {
      passed: false,
      feedback: evalOutcome.error,
      formatTip: 'You can enter a decimal (0.1667), fraction (5/6), or formula like exp(-2.4).',
    };
  }

  const evaluated = evalOutcome.value;
  const scale = spec.scale ?? 'plain';
  const evaluatedDisplay = formatEvalNumber(evaluated);

  if (scale === 'percent') {
    // Canonical expected is on 0..100 scale (e.g. 16.67 for 16.67%).
    // If learner typed "16.67%", evaluator returned 0.1667 with hadPercentSuffix = true.
    const candidatePct = evalOutcome.hadPercentSuffix ? evaluated * 100 : evaluated;
    if (Math.abs(candidatePct - spec.expected) <= spec.tolerance) {
      return {
        passed: true,
        evaluatedDisplay: `${formatEvalNumber(candidatePct)}%`,
        feedback: `Verified! Exact reference: ${spec.canonicalDisplay}.`,
        ...(evalOutcome.hadPercentSuffix
          ? {
              formatTip:
                'Note for EMAS3 exams: write percentage answers without the "%" sign (e.g. 16.67).',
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
          'Your probability value is right! Remember on EMAS3 percentage prompts to multiply by 100 (e.g. 16.67, not 0.1667).',
      };
    }

    return {
      passed: false,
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
        evaluatedDisplay,
        feedback: 'Looks like a percentage instead of a probability between 0 and 1.',
        formatTip: `Divide by 100 (or add "%" / enter a fraction like 5/6) — probabilities must satisfy 0 ≤ P ≤ 1.`,
      };
    }
    return {
      passed: false,
      evaluatedDisplay,
      feedback: `Evaluated to ${evaluatedDisplay}, which does not match the target probability.`,
      formatTip: 'Check the limits/support or verify your calculation in the scratchpad below.',
    };
  }

  // Plain numeric scale
  if (Math.abs(evaluated - spec.expected) <= spec.tolerance) {
    return {
      passed: true,
      evaluatedDisplay,
      feedback: `Verified! Exact reference: ${spec.canonicalDisplay}.`,
    };
  }

  return {
    passed: false,
    evaluatedDisplay,
    feedback: `Evaluated to ${evaluatedDisplay}, which is not within tolerance of the expected value.`,
    formatTip: 'Double-check units, variance vs. standard deviation, or formulas in the module reference.',
  };
}

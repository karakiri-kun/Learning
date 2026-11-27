import type {
  PredictOutcomeCategory,
  PredictQuestion,
  RustExecuteResult,
} from '../../types/workbench.ts';

/**
 * Evaluates a learner's locked prediction against the question's ground-truth choice.
 */
export function evaluatePredictionAnswer(
  question: PredictQuestion,
  selectedChoiceId: string
): {
  correct: boolean;
  correctChoiceId: string;
  correctLabel: string;
  propertyTakeaway: string;
} {
  const correctChoice = question.choices.find((c) => c.id === question.correctChoiceId);
  return {
    correct: selectedChoiceId === question.correctChoiceId,
    correctChoiceId: question.correctChoiceId,
    correctLabel: correctChoice?.label ?? '',
    propertyTakeaway: question.propertyTakeaway,
  };
}

/**
 * Classifies a real `rustc` execution result into our 3 empirical outcomes:
 * `compiles`, `compile-error`, or `runtime-panic`.
 */
export function classifyRustcOutcome(
  execResult: Pick<RustExecuteResult, 'success' | 'stderr'>
): PredictOutcomeCategory {
  if (execResult.success) return 'compiles';
  const stderr = execResult.stderr || '';
  if (/\bpanicked at\b|thread 'main' panicked/i.test(stderr)) {
    return 'runtime-panic';
  }
  return 'compile-error';
}

/**
 * Verifies empirically whether a real `rustc` run matches a PredictQuestion's expected outcome.
 */
export function verifyPredictionAgainstRustc(
  expectedOutcome: PredictOutcomeCategory,
  execResult: Pick<RustExecuteResult, 'success' | 'stderr' | 'stdout'>
): {
  actualOutcome: PredictOutcomeCategory;
  matchesExpected: boolean;
  summary: string;
} {
  const actualOutcome = classifyRustcOutcome(execResult);
  const matchesExpected = actualOutcome === expectedOutcome;
  if (actualOutcome === 'compiles') {
    const trimmed = execResult.stdout.trim();
    return {
      actualOutcome,
      matchesExpected,
      summary: trimmed
        ? `rustc compiled and printed: ${trimmed.replace(/\s+/g, ' ')}`
        : 'rustc compiled and ran cleanly with no stdout.',
    };
  }
  if (actualOutcome === 'runtime-panic') {
    return {
      actualOutcome,
      matchesExpected,
      summary: 'rustc compiled the code, then the binary panicked at runtime (as predicted).',
    };
  }
  return {
    actualOutcome,
    matchesExpected,
    summary: 'rustc rejected the snippet at compile time before execution.',
  };
}

/**
 * Empirically reconciles an AI-generated PredictQuestion against a real `rustc` execution result.
 */
export function reconcilePredictionWithRustc(
  question: PredictQuestion,
  execResult: Pick<RustExecuteResult, 'success' | 'stderr' | 'stdout'>
): {
  question: PredictQuestion;
  verified: boolean;
  actualOutcome: PredictOutcomeCategory;
  actualSummary: string;
} {
  const { actualOutcome, summary: actualSummary } = verifyPredictionAgainstRustc(
    question.expectedOutcome,
    execResult
  );
  const matchingCategoryChoices = question.choices.filter((c) => c.category === actualOutcome);

  if (matchingCategoryChoices.length === 0) {
    return {
      question: {
        ...question,
        expectedOutcome: actualOutcome,
        compilerVerified: false,
      },
      verified: false,
      actualOutcome,
      actualSummary,
    };
  }

  const trimmedStdout = execResult.stdout.trim();
  const primaryErrorMatch = (execResult.stderr || '').match(/\b(E\d{4})\b/);
  const primaryErrorCode = primaryErrorMatch ? primaryErrorMatch[1] : null;

  const scoreChoice = (choiceId: string, label: string): number => {
    let score = choiceId === question.correctChoiceId ? 2 : 0;
    if (actualOutcome === 'compiles' && trimmedStdout) {
      const normalizedLabel = label.replace(/\s+/g, ' ').toLowerCase();
      const normalizedOut = trimmedStdout.replace(/\s+/g, ' ').toLowerCase();
      if (normalizedLabel.includes(normalizedOut)) {
        score += 5;
      }
    } else if (actualOutcome === 'compile-error' && primaryErrorCode) {
      if (label.toUpperCase().includes(primaryErrorCode)) {
        score += 4;
      }
    }
    return score;
  };

  const ranked = [...matchingCategoryChoices].sort(
    (a, b) => scoreChoice(b.id, b.label) - scoreChoice(a.id, a.label)
  );
  const bestChoice = ranked[0];

  const hasMultipleCompiles =
    actualOutcome === 'compiles' && matchingCategoryChoices.length > 1 && trimmedStdout.length > 0;
  const bestMatchesStdout =
    !hasMultipleCompiles ||
    bestChoice.label
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .includes(trimmedStdout.replace(/\s+/g, ' ').toLowerCase()) ||
    bestChoice.id === question.correctChoiceId;

  const verified = Boolean(bestChoice) && bestMatchesStdout;

  return {
    question: {
      ...question,
      expectedOutcome: actualOutcome,
      correctChoiceId: bestChoice.id,
      compilerVerified: verified,
    },
    verified,
    actualOutcome,
    actualSummary,
  };
}

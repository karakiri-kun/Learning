import { formatRustCode } from '../../src/utils/rustFormatter.ts';
import { getLessonById, isValidLessonId } from '../../src/data/lessonRegistry.ts';
import { compactRustcStderr } from '../../src/utils/rustcParser.ts';
import {
  detectForbiddenRustConcepts,
  stripRustComments,
  type ForbiddenMatch,
} from '../../src/utils/specGuard.ts';
import { classifyRustcOutcome } from '../../src/utils/masteryEngine.ts';
import { executeOnRustPlayground, type ExecOutcome } from '../rustPlayground.ts';
import type { PredictOutcomeCategory } from '../../src/types/workbench.ts';

export type RustExecVerifier = (
  code: string,
  timeoutMs?: number,
  priority?: 'high' | 'low',
  callerSignal?: AbortSignal
) => Promise<ExecOutcome>;

/**
 * Pure no-spoiler validator for `scratch-challenge` starter templates:
 * confirms `fn main()` exists and rejects templates that already implement the solution
 * (e.g. `println!` calls or >= 2 `let` declarations) instead of `// TODO` guidance.
 */
export function validateScratchStarterTemplate(code: string): {
  valid: boolean;
  reason?: string;
} {
  if (!/\bfn\s+main\s*\(\s*\)/.test(code)) {
    return { valid: false, reason: 'Starter template must include fn main().' };
  }

  const withoutComments = stripRustComments(code);

  const mainStart = withoutComments.indexOf('{');
  const mainEnd = withoutComments.lastIndexOf('}');
  const body =
    mainStart !== -1 && mainEnd > mainStart
      ? withoutComments.slice(mainStart + 1, mainEnd).trim()
      : '';

  if (/\b(?:println|print|eprintln|dbg)!\s*\(/.test(body)) {
    return {
      valid: false,
      reason:
        'Starter template already contains a println! macro call. Keep it a minimal fn main() { // TODO ... } template without giving away the solution.',
    };
  }

  const letCount = (body.match(/\blet\b/g) ?? []).length;
  if (letCount >= 2) {
    return {
      valid: false,
      reason:
        'Starter template already defines multiple let bindings. Replace solution code with // TODO comments so the learner writes the code from scratch.',
    };
  }

  const hasTodo = /\/\/\s*TODO\b/i.test(code);
  if (!hasTodo && body.length > 0) {
    return {
      valid: false,
      reason:
        'Starter template should include clear // TODO comments instead of pre-written solution statements.',
    };
  }

  return { valid: true };
}

function checkSingleLessonTopic(
  lessonId: number,
  stripped: string
): { relevant: boolean; reason?: string } {
  const lesson = getLessonById(lessonId);
  if (!lesson?.topicCheck) {
    return { relevant: true };
  }
  return lesson.topicCheck.match(stripped)
    ? { relevant: true }
    : { relevant: false, reason: lesson.topicCheck.mismatchReason };
}

/**
 * Verifies that a generated `fix-bug` or `predict-quiz` candidate exercises the active lesson's core type
 * (or at least 2 targeted lessons when a multi-lesson synthesis mix is configured).
 */
export function validateLessonTopicRelevance(
  lessonIdOrIds: number | number[],
  code: string
): { relevant: boolean; reason?: string } {
  const stripped = stripRustComments(code);

  const ids = Array.isArray(lessonIdOrIds)
    ? [...new Set(lessonIdOrIds.filter((id) => isValidLessonId(id)))]
    : [lessonIdOrIds];

  if (ids.length <= 1) {
    return checkSingleLessonTopic(ids[0] ?? 1, stripped);
  }

  const matched = ids.filter((id) => checkSingleLessonTopic(id, stripped).relevant);
  const requiredMatches = Math.min(2, ids.length);
  if (matched.length >= requiredMatches) {
    return { relevant: true };
  }
  return {
    relevant: false,
    reason: `Cross-lesson bug drill must combine constructs from at least ${requiredMatches} of the selected lessons (${ids.join(', ')}).`,
  };
}

export type CandidateVerificationResult =
  | {
      ok: false;
      stage: 'empty' | 'missing-main' | 'forbidden-concepts' | 'topic-relevance' | 'scratch-template' | 'exec-error';
      formattedCode: string;
      reason: string;
      violations?: ForbiddenMatch[];
      toolErrorResponse: Record<string, unknown>;
    }
  | {
      ok: true;
      formattedCode: string;
      exec: Extract<ExecOutcome, { ok: true }>;
      outcomeCategory: PredictOutcomeCategory;
      stdoutTrim: string;
      compactStderr: string;
    };

/**
 * Unified server-side candidate verifier shared by `campGenerator.ts`, `predictGenerator.ts`,
 * and `aiRouter.ts` (`fix-bug` & `scratch-challenge`).
 * Runs `formatRustCode` -> `fn main()` / empty check -> `detectForbiddenRustConcepts` ->
 * optional `topicTargetLessons` or `requireScratchTemplate` -> `verifyExec` ->
 * `classifyRustcOutcome` & `compactRustcStderr`.
 */
export async function verifyCandidateRustSnippet(params: {
  rawCode: unknown;
  requireFnMain?: boolean;
  topicTargetLessons?: number | number[];
  requireScratchTemplate?: boolean;
  toolName?: string;
  timeoutMs?: number;
  maxStderrChars?: number;
  abortSignal?: AbortSignal;
  verifyExec?: RustExecVerifier;
}): Promise<CandidateVerificationResult> {
  const {
    rawCode,
    requireFnMain = false,
    topicTargetLessons,
    requireScratchTemplate = false,
    toolName = 'verify_rust_snippet',
    timeoutMs = 4_500,
    maxStderrChars = 700,
    abortSignal,
    verifyExec = executeOnRustPlayground,
  } = params;

  const codeStr = typeof rawCode === 'string' ? rawCode.trim() : '';
  const formattedCode = codeStr ? formatRustCode(codeStr) : '';

  if (!formattedCode) {
    return {
      ok: false,
      stage: 'empty',
      formattedCode: '',
      reason: 'Empty code snippet.',
      toolErrorResponse: { ok: false, reason: 'Empty code snippet.' },
    };
  }

  if (requireFnMain && !/\bfn\s+main\s*\(\s*\)/.test(formattedCode)) {
    return {
      ok: false,
      stage: 'missing-main',
      formattedCode,
      reason: 'Generated snippet missing fn main().',
      toolErrorResponse: {
        ok: false,
        reason: 'Generated snippet missing fn main().',
      },
    };
  }

  const violations = detectForbiddenRustConcepts(formattedCode);
  if (violations.length > 0) {
    const concepts = violations.map((v) => v.concept);
    return {
      ok: false,
      stage: 'forbidden-concepts',
      formattedCode,
      reason: `Generated snippet used forbidden concepts: ${concepts.join(', ')}`,
      violations,
      toolErrorResponse: {
        ok: false,
        specClean: false,
        forbiddenConcepts: concepts,
        instruction: `Remove forbidden concepts and call ${toolName} again.`,
      },
    };
  }

  if (topicTargetLessons !== undefined) {
    const topicCheck = validateLessonTopicRelevance(topicTargetLessons, formattedCode);
    if (!topicCheck.relevant) {
      const targetList = Array.isArray(topicTargetLessons)
        ? topicTargetLessons.join(', ')
        : String(topicTargetLessons);
      return {
        ok: false,
        stage: 'topic-relevance',
        formattedCode,
        reason: topicCheck.reason ?? 'Snippet does not match target lesson topic.',
        toolErrorResponse: {
          ok: false,
          specClean: true,
          topicRelevant: false,
          reason: topicCheck.reason,
          instruction: `Rewrite the snippet to directly test Lesson(s) ${targetList} and call ${toolName} again.`,
        },
      };
    }
  }

  if (requireScratchTemplate) {
    const templateCheck = validateScratchStarterTemplate(formattedCode);
    if (!templateCheck.valid) {
      return {
        ok: false,
        stage: 'scratch-template',
        formattedCode,
        reason: templateCheck.reason ?? 'Invalid starter template.',
        toolErrorResponse: {
          ok: false,
          specClean: true,
          validStarter: false,
          reason: templateCheck.reason,
          instruction: `Revise to a clean fn main() { // TODO ... } template and call ${toolName} again.`,
        },
      };
    }
  }

  const exec = await verifyExec(formattedCode, timeoutMs, 'high', abortSignal);
  if (!exec.ok) {
    return {
      ok: false,
      stage: 'exec-error',
      formattedCode,
      reason: `Could not verify generated snippet with rustc: ${exec.error}`,
      toolErrorResponse: {
        ok: false,
        specClean: true,
        compiles: null,
        error: exec.error,
        compactStderr: exec.error,
      },
    };
  }

  const outcomeCategory = classifyRustcOutcome(exec);
  const stdoutTrim = exec.stdout.trim();
  const compactStderr = exec.success ? '' : compactRustcStderr(exec.stderr, maxStderrChars);

  return {
    ok: true,
    formattedCode,
    exec,
    outcomeCategory,
    stdoutTrim,
    compactStderr,
  };
}

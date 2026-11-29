import {
  buildCheckCodeCacheKey,
  detectForbiddenRustConcepts,
  evaluateDrillWithRustcHarness,
  runDeterministicDrillPreChecks,
  verifyMiniTask,
} from '../../../shared/verifiers.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  LessonSpec,
  TaskSpecCheck,
  TutorResponse,
} from '../../../shared/types.ts';
import { getCachedCheckCode } from '../../ai/cache.ts';
import { resolveTrustedDrillHarness } from '../../ai/harnessSigner.ts';
import type { RustExecVerifier } from '../../ai/rustCandidateVerifier.ts';
import {
  recordCacheHit,
  recordCacheMiss,
  recordDeterministicShortCircuit,
} from '../../ai/telemetry.ts';

export interface CheckCodePreparationOutcome {
  shortCircuited: boolean;
  cached?: boolean;
  response?: TutorResponse;
  checkCodeCacheKey: string | null;
  compilerStdout: string;
  compilerStderr: string;
  compiledCleanly: boolean;
  activeTask: ActiveTaskSpecContext | null;
  drillPreChecks: TaskSpecCheck[];
  deterministicChecks: TaskSpecCheck[];
}

/**
 * Handles deterministic `rustc` compilation, mini-task short-circuiting, drill pre-checks,
 * authoritative `rustc` assertion harness grading, and cache lookup for `check-code` streams.
 */
export async function prepareCheckCodeStream(params: {
  lesson: LessonSpec;
  code: string;
  compilerStdout: string;
  compilerStderr: string;
  compiledCleanly: boolean | undefined;
  needsCompile: boolean;
  activeTask: ActiveTaskSpecContext | null;
  activeDrill: ActiveDrillContext | null;
  rulesHash: string;
  verifyExec: RustExecVerifier;
  upstreamSignal: AbortSignal;
  isClosed: () => boolean;
  sendEvent: (event: Record<string, unknown>) => void;
}): Promise<CheckCodePreparationOutcome> {
  const {
    lesson,
    code,
    needsCompile,
    activeDrill,
    rulesHash,
    verifyExec,
    upstreamSignal,
    isClosed,
    sendEvent,
  } = params;

  let { compilerStdout, compilerStderr, compiledCleanly, activeTask } = params;
  let drillPreChecks: TaskSpecCheck[] = [];
  let deterministicChecks: TaskSpecCheck[] = [];

  if (
    code.trim().length > 0 &&
    (needsCompile ||
      compiledCleanly === undefined ||
      (!compilerStdout.trim() && !compilerStderr.trim()))
  ) {
    sendEvent({ type: 'status', message: 'Compiling your latest code with rustc...' });
    const compileStart = Date.now();
    const freshExec = await verifyExec(code, 10_000, 'high', upstreamSignal);
    if (isClosed()) {
      return {
        shortCircuited: true,
        checkCodeCacheKey: null,
        compilerStdout,
        compilerStderr,
        compiledCleanly: Boolean(compiledCleanly),
        activeTask,
        drillPreChecks,
        deterministicChecks,
      };
    }
    if (freshExec.ok) {
      compilerStdout = freshExec.stdout.slice(0, 4_000);
      compilerStderr = freshExec.stderr.slice(0, 12_000);
      compiledCleanly = freshExec.success;
      sendEvent({
        type: 'exec',
        result: {
          success: freshExec.success,
          stdout: freshExec.stdout,
          stderr: freshExec.stderr,
          durationMs: freshExec.cached ? 1 : Date.now() - compileStart,
          cached: freshExec.cached,
        },
      });
    }
  }

  const freshResult = {
    success: compiledCleanly ?? !/\berror(?:\[E\d{4}\])?:/i.test(compilerStderr),
    stdout: compilerStdout,
    stderr: compilerStderr,
    durationMs: 0,
  };
  const resolvedCompiledCleanly = freshResult.success;

  if (activeTask) {
    const freshVerification = verifyMiniTask(activeTask.id, code, freshResult);
    if (freshVerification) {
      activeTask = { ...activeTask, checks: freshVerification.checks };
      deterministicChecks = freshVerification.checks;

      if (freshVerification.status === 'pass' || !resolvedCompiledCleanly) {
        recordDeterministicShortCircuit();
        const failedItems = freshVerification.checks.filter((c) => !c.passed);
        return {
          shortCircuited: true,
          response: {
            mode: 'check-code',
            title:
              freshVerification.status === 'pass'
                ? `Step ${activeTask.stepNumber} Verified!`
                : `Step ${activeTask.stepNumber}: Fix Compiler Errors First`,
            explanation: freshVerification.message,
            specCitations: lesson.sections,
            checks: freshVerification.checks,
            hints:
              freshVerification.status === 'pass'
                ? ['Ready to continue to the next guided step or try an AI Drill.']
                : failedItems.map((item) => item.detail || item.label).slice(0, 3),
            verdict: freshVerification.status === 'pass' ? 'pass' : 'needs-work',
          },
          checkCodeCacheKey: null,
          compilerStdout,
          compilerStderr,
          compiledCleanly: resolvedCompiledCleanly,
          activeTask,
          drillPreChecks,
          deterministicChecks,
        };
      }
    }
  } else if (activeDrill) {
    const preCheck = runDeterministicDrillPreChecks({
      activeDrill,
      code,
      result: freshResult,
    });
    drillPreChecks = preCheck.checks;
    deterministicChecks = preCheck.checks;

    if (!preCheck.allPreChecksPassed) {
      recordDeterministicShortCircuit();
      const failedItems = preCheck.checks.filter((c) => !c.passed);
      return {
        shortCircuited: true,
        response: {
          mode: 'check-code',
          title: !resolvedCompiledCleanly
            ? 'Fix Compiler Errors Before Full Spec Review'
            : preCheck.isUnmodifiedStarter
              ? 'Starter Code Still Unmodified'
              : 'Drill Pre-Checks Need Attention',
          explanation: !resolvedCompiledCleanly
            ? 'rustc reported a compile or runtime error. Resolve the compiler error first, then re-run to verify every drill requirement.'
            : `Your code compiled, but ${failedItems.length} core pre-check${failedItems.length === 1 ? '' : 's'} still need work before all drill requirements can pass.`,
          specCitations: lesson.sections,
          checks: preCheck.checks,
          hints: failedItems.map((item) => item.detail || item.label).slice(0, 3),
          verdict: 'needs-work',
        },
        checkCodeCacheKey: null,
        compilerStdout,
        compilerStderr,
        compiledCleanly: resolvedCompiledCleanly,
        activeTask,
        drillPreChecks,
        deterministicChecks,
      };
    }

    const trustedHarness = resolveTrustedDrillHarness(activeDrill);
    if (trustedHarness) {
      sendEvent({
        type: 'status',
        message: 'Verifying drill invariants with rustc assertion harness...',
      });
      const harnessEval = await evaluateDrillWithRustcHarness({
        code,
        baseResult: freshResult,
        harness: trustedHarness,
        verifyExec,
        timeoutMs: 8_000,
        abortSignal: upstreamSignal,
      });
      if (isClosed()) {
        return {
          shortCircuited: true,
          checkCodeCacheKey: null,
          compilerStdout,
          compilerStderr,
          compiledCleanly: resolvedCompiledCleanly,
          activeTask,
          drillPreChecks,
          deterministicChecks,
        };
      }

      const combinedChecks = [...preCheck.checks, ...harnessEval.checks];
      deterministicChecks = combinedChecks;
      recordDeterministicShortCircuit();

      const failedHarnessChecks = harnessEval.checks.filter((c) => !c.passed);
      const assertionCount = trustedHarness.rustAssertions?.length ?? 0;
      return {
        shortCircuited: true,
        response: {
          mode: 'check-code',
          title: harnessEval.passed
            ? 'Drill Proven With rustc Assertions!'
            : 'rustc Assertion Harness Found Unmet Requirements',
          explanation: harnessEval.passed
            ? assertionCount > 0
              ? `Your solution compiled cleanly and satisfied all ${assertionCount} compiler-checked rustc binding, type, and output invariants for "${activeDrill.title}".`
              : `Your solution compiled cleanly and matched the exact rustc verification checks for "${activeDrill.title}".`
            : `Your code compiled, but ${failedHarnessChecks.length} compiler-verified drill invariant${
                failedHarnessChecks.length === 1 ? '' : 's'
              } did not pass. Fix the flagged items below and re-run with rustc.`,
          specCitations: lesson.sections,
          checks: combinedChecks,
          hints: harnessEval.passed
            ? ['Ready for the next round or a harder difficulty tier.']
            : failedHarnessChecks.map((item) => item.detail || item.label).slice(0, 3),
          verdict: harnessEval.passed ? 'pass' : 'needs-work',
          compilerVerified: true,
        },
        checkCodeCacheKey: null,
        compilerStdout,
        compilerStderr,
        compiledCleanly: resolvedCompiledCleanly,
        activeTask,
        drillPreChecks,
        deterministicChecks,
      };
    }
  } else {
    const forbidden = detectForbiddenRustConcepts(code);
    const freeChecks: TaskSpecCheck[] = [
      {
        label: 'Compiles cleanly with rustc',
        passed: Boolean(resolvedCompiledCleanly),
        ...(!resolvedCompiledCleanly
          ? { detail: 'Fix the compiler error shown in stderr first.' }
          : {}),
      },
      {
        label: 'Uses only approved beginner syntax',
        passed: forbidden.length === 0,
        ...(forbidden.length > 0
          ? { detail: `Avoid ${forbidden.map((f) => f.concept).join(', ')}` }
          : {}),
      },
    ];
    deterministicChecks = freeChecks;

    if (!resolvedCompiledCleanly || forbidden.length > 0) {
      recordDeterministicShortCircuit();
      return {
        shortCircuited: true,
        response: {
          mode: 'check-code',
          title: !resolvedCompiledCleanly
            ? 'Fix Compiler Errors First'
            : 'Stay Within Approved Beginner Syntax',
          explanation: !resolvedCompiledCleanly
            ? 'rustc reported a compiler or runtime error on your code. Resolve the highlighted diagnostic first, then re-run Check My Code.'
            : `Your snippet uses concept(s) outside the beginner curriculum (${forbidden.map((f) => f.concept).join(', ')}). Rewrite using only fn main(), let/let mut, primitive types, tuples, arrays, casts, comparisons, and logical operators.`,
          specCitations: lesson.sections,
          checks: freeChecks,
          hints: freeChecks
            .filter((c) => !c.passed)
            .map((c) => c.detail || c.label)
            .slice(0, 3),
          specViolationsFound: forbidden.map((f) => f.concept),
          verdict: 'needs-work',
        },
        checkCodeCacheKey: null,
        compilerStdout,
        compilerStderr,
        compiledCleanly: resolvedCompiledCleanly,
        activeTask,
        drillPreChecks,
        deterministicChecks,
      };
    }
  }

  const checkTargetSpecId = activeTask
    ? `task:${activeTask.id}`
    : activeDrill
      ? `drill:${activeDrill.mode}:${activeDrill.title}:${(activeDrill.requirements ?? []).join('|')}:${activeDrill.verificationHarness?.signature ?? ''}`
      : `lesson:${lesson.id}`;

  const checkCodeCacheKey = buildCheckCodeCacheKey({
    lessonId: lesson.id,
    code,
    compilerStdout,
    compilerStderr,
    rulesHash,
    targetSpecId: checkTargetSpecId,
  });

  const cachedCheck = getCachedCheckCode(checkCodeCacheKey);
  if (cachedCheck) {
    recordCacheHit('checkCode');
    return {
      shortCircuited: true,
      cached: true,
      response: cachedCheck,
      checkCodeCacheKey,
      compilerStdout,
      compilerStderr,
      compiledCleanly: resolvedCompiledCleanly,
      activeTask,
      drillPreChecks,
      deterministicChecks,
    };
  }
  recordCacheMiss('checkCode');

  return {
    shortCircuited: false,
    checkCodeCacheKey,
    compilerStdout,
    compilerStderr,
    compiledCleanly: resolvedCompiledCleanly,
    activeTask,
    drillPreChecks,
    deterministicChecks,
  };
}

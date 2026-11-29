import { ALL_CURATED_CODING_DRILLS } from '../data/mastery/camp/campCuratedCodingDrills.ts';
import { getQuickErrorCard } from '../data/rustcQuickCards.ts';
import { normalizeStdoutForHarness } from './drillHarness.ts';
import { runDeterministicDrillPreChecks } from './drillVerifier.ts';
import { parseRustcStderr } from './rustcParser.ts';
import { stripRustComments } from './specGuard.ts';
import { verifyMiniTask } from './taskVerifier.ts';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillVerificationHarness,
  LessonSpec,
  RustExecuteResult,
  TutorResponse,
} from '../types/workbench.ts';

const TRANSIENT_PROXY_STATUSES = new Set([502, 503, 504]);

function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = globalThis.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Fetches a backend `/api/tutor*` endpoint with 1 bounded retry when a reverse proxy
 * or waking container returns a non-expected Content-Type (such as HTTP 200 `text/html`
 * interstitial/SPA fallback) or a transient 502/503/504 gateway response.
 */
export async function fetchTutorWithRetry(
  url: string,
  init: RequestInit,
  expectedContentType: 'application/json' | 'text/event-stream',
  options?: {
    retryDelayMs?: number;
    fetchImpl?: typeof fetch;
  }
): Promise<Response> {
  const retryDelayMs = options?.retryDelayMs ?? 750;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const signal = init.signal ?? undefined;

  let lastResponse: Response | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      const response = await fetchImpl(url, init);
      const ct = (response.headers.get('content-type') ?? '').toLowerCase();
      const hasExpectedType = ct.includes(expectedContentType);
      const isStructuredApiError = !response.ok && ct.includes('application/json');

      // Success with expected media type, or intentional 4xx JSON error from Express -> return immediately
      if (
        (response.ok && hasExpectedType) ||
        (isStructuredApiError && !TRANSIENT_PROXY_STATUSES.has(response.status))
      ) {
        return response;
      }

      const isRetryableProxyGlitch =
        !hasExpectedType || TRANSIENT_PROXY_STATUSES.has(response.status);

      if (!isRetryableProxyGlitch || attempt === 1) {
        return response;
      }

      lastResponse = response;
      // Drain/cancel body before retrying so keep-alive sockets stay clean
      await response.body?.cancel().catch(() => {});
    } catch (err) {
      if (signal?.aborted) throw err;
      lastError = err;
      if (attempt === 1) {
        throw err;
      }
    }

    await waitWithAbort(retryDelayMs, signal);
  }

  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error('Failed to contact AI Coding Coach.');
}

/**
 * Client-side 0-ms deterministic fallback for `explain-error` when `/api/tutor/stream`
 * remains unreachable or intercepted after retry.
 */
export function buildClientOfflineExplainFallback(
  lesson: LessonSpec,
  compilerStderr: string
): TutorResponse | null {
  const diags = parseRustcStderr(compilerStderr).filter((d) => d.severity === 'error');
  if (diags.length === 0 && !compilerStderr.trim()) return null;

  const primary = diags[0] ?? {
    severity: 'error' as const,
    code: null,
    message: compilerStderr.trim().split('\n')[0] || 'Compiler error',
    line: null,
  };
  const card = getQuickErrorCard(diags, compilerStderr);
  const linePrefix = primary.line ? `On line ${primary.line}, ` : '';
  const helpHint = primary.help ? `rustc hint: ${primary.help}` : null;

  if (card) {
    return {
      mode: 'explain-error',
      title: `${card.code}: ${card.headline}`,
      explanation: `${linePrefix}rustc reported "${primary.message}".\n\n${card.plainEnglish}`,
      specCitations: [card.specRef],
      hints: [card.quickCheck, ...(helpHint ? [helpHint] : [])],
      verdict: 'info',
      fallback: true,
    };
  }

  return {
    mode: 'explain-error',
    title: primary.code ? `${primary.code}: ${primary.message}` : primary.message,
    explanation: `${linePrefix}rustc stopped with "${primary.message}". Review the highlighted line against ${lesson.sections.join(' & ')}.`,
    specCitations: lesson.sections,
    hints: [
      ...(helpHint ? [helpHint] : []),
      'Check types, quotes, mutability, casts, and bounds on the highlighted line.',
    ],
    verdict: 'info',
    fallback: true,
  };
}

function resolveClientDrillHarness(
  activeDrill: ActiveDrillContext
): DrillVerificationHarness | undefined {
  const cleanTitle = activeDrill.title.trim().toLowerCase().replace(/\s+/g, ' ');
  const curated = ALL_CURATED_CODING_DRILLS.find(
    (entry) =>
      entry.mode === activeDrill.mode &&
      entry.drill.title.trim().toLowerCase().replace(/\s+/g, ' ') === cleanTitle
  );
  return curated?.drill.verificationHarness ?? activeDrill.verificationHarness;
}

/**
 * Client-side 0-ms deterministic fallback for `check-code` when `/api/tutor/stream`
 * remains unreachable after retry.
 */
export function buildClientOfflineCheckCodeFallback(params: {
  lesson: LessonSpec;
  code: string;
  activeTask: ActiveTaskSpecContext | null;
  activeDrill: ActiveDrillContext | null;
  executeResult: RustExecuteResult | null;
}): TutorResponse | null {
  const { lesson, code, activeTask, activeDrill, executeResult } = params;
  if (!executeResult || executeResult.error) return null;

  if (activeTask) {
    const verification = verifyMiniTask(activeTask.id, code, executeResult);
    if (verification) {
      const failed = verification.checks.filter((c) => !c.passed);
      return {
        mode: 'check-code',
        title:
          verification.status === 'pass'
            ? `Offline Check: Step ${activeTask.stepNumber} Verified!`
            : `Offline Check: Step ${activeTask.stepNumber} Needs Work`,
        explanation: verification.message,
        specCitations: lesson.sections,
        checks: verification.checks,
        hints:
          verification.status === 'pass'
            ? ['All objective checks passed locally while the AI coach reconnects.']
            : failed.map((c) => c.detail || c.label).slice(0, 3),
        verdict: verification.status === 'pass' ? 'pass' : 'needs-work',
        fallback: true,
      };
    }
  }

  if (activeDrill) {
    const preCheck = runDeterministicDrillPreChecks({
      activeDrill,
      code,
      result: executeResult,
    });
    const harness = resolveClientDrillHarness(activeDrill);
    const checks = [...preCheck.checks];

    if (preCheck.allPreChecksPassed && harness) {
      const stripped = stripRustComments(code);
      let harnessPassed = true;

      if (harness.forbidMut) {
        const noMut = !/\bmut\b/.test(stripped);
        checks.push({
          label: 'Zero `mut` bindings (pure shadowing / immutability)',
          passed: noMut,
          detail: noMut ? 'Verified zero `mut` declarations.' : 'Remove `mut` and use shadowing (`let`).',
        });
        if (!noMut) harnessPassed = false;
      }

      if (harness.requireExplicitCast) {
        const hasCast = /\bas\s+(?:u8|u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize|f32|f64|char|bool)\b/.test(
          stripped
        );
        checks.push({
          label: 'Uses explicit `as` type cast (§8.2.15)',
          passed: hasCast,
          detail: hasCast ? 'Found explicit `as` cast.' : 'Include an explicit `as <Type>` cast.',
        });
        if (!hasCast) harnessPassed = false;
      }

      if (typeof harness.expectedStdout === 'string' && harness.expectedStdout.trim().length > 0) {
        const actualOut = normalizeStdoutForHarness(executeResult.stdout);
        const expectedOut = normalizeStdoutForHarness(harness.expectedStdout);
        const stdoutMatch = actualOut === expectedOut;
        checks.push({
          label: `Printed stdout matches expected "${expectedOut}"`,
          passed: stdoutMatch,
          detail: stdoutMatch
            ? `Stdout matched "${actualOut}".`
            : `Expected stdout "${expectedOut}", but got "${actualOut || '(empty)'}".`,
        });
        if (!stdoutMatch) harnessPassed = false;
      } else {
        harnessPassed = false;
      }

      if (harnessPassed) {
        return {
          mode: 'check-code',
          title: `Offline rustc Verification: "${activeDrill.title}" Passed!`,
          explanation:
            'Your solution compiled cleanly in rustc and passed every deterministic verification harness check.',
          specCitations: lesson.sections,
          checks,
          hints: ['All rustc harness checks passed.'],
          verdict: 'pass',
          compilerVerified: true,
          fallback: true,
        };
      }
    }

    const failed = checks.filter((c) => !c.passed);
    return {
      mode: 'check-code',
      title: !preCheck.allPreChecksPassed || failed.length > 0
        ? 'Offline Spec Check: Verification Checks Need Attention'
        : 'Offline Spec Check: Compiled Cleanly',
      explanation: !preCheck.allPreChecksPassed || failed.length > 0
        ? 'Local rustc pre-checks and verification harness found items that still need work.'
        : 'Your code compiled cleanly and passed local pre-checks. Retry in a moment for a full AI rubric review.',
      specCitations: lesson.sections,
      checks,
      hints:
        failed.length > 0
          ? failed.map((c) => c.detail || c.label).slice(0, 3)
          : ['Compare your printed stdout against every bullet in the drill prompt.'],
      verdict: !preCheck.allPreChecksPassed || failed.length > 0 ? 'needs-work' : 'info',
      fallback: true,
    };
  }

  if (!executeResult.success) {
    const diags = parseRustcStderr(executeResult.stderr).filter((d) => d.severity === 'error');
    const primary = diags[0];
    return {
      mode: 'check-code',
      title: primary?.code
        ? `Offline Spec Check: Fix ${primary.code} First`
        : 'Offline Spec Check: Fix Compiler Error First',
      explanation: primary
        ? `rustc reported "${primary.message}"${primary.line ? ` on line ${primary.line}` : ''}. Resolve this error first, then re-run.`
        : 'Your code did not compile cleanly in rustc. Fix the compiler error and run again.',
      specCitations: lesson.sections,
      hints: primary?.help ? [`rustc hint: ${primary.help}`] : [],
      verdict: 'needs-work',
      fallback: true,
    };
  }

  return {
    mode: 'check-code',
    title: 'Offline Spec Check: Compiled Cleanly',
    explanation:
      'Your code compiled cleanly with rustc. The AI coach service is temporarily reconnecting—retry in a moment for a deeper qualitative review.',
    specCitations: lesson.sections,
    hints: ['Verify your printed output matches what you expected for this lesson.'],
    verdict: 'info',
    fallback: true,
  };
}

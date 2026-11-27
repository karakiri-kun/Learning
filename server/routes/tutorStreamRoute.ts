import { Router, type RequestHandler } from 'express';
import { ThinkingLevel } from '@google/genai';
import { formatValidLessonRange, getLessonById } from '../../src/data/lessonRegistry.ts';
import {
  buildSpecLockedSystemPrompt,
  detectForbiddenRustConcepts,
  isContextDependentQuirk,
} from '../../src/utils/specGuard.ts';
import { verifyMiniTask } from '../../src/utils/taskVerifier.ts';
import { runDeterministicDrillPreChecks } from '../../src/utils/drillVerifier.ts';
import {
  buildCheckCodeCacheKey,
  buildExplainCacheKey,
  buildQuirkCacheKey,
  simpleHash,
} from '../../src/utils/codeCacheKey.ts';
import { executeOnRustPlayground } from '../rustPlayground.ts';
import {
  buildDeterministicCheckCodeFallback,
  buildDeterministicExplainFallback,
  buildDeterministicQuirkFallback,
  buildTutorUserPrompt,
  parseStreamedCoachOutput,
  sanitizeActiveDrill,
  sanitizeActiveTask,
  sanitizeLearnerProgress,
  sanitizeQuirkHistory,
  sanitizeRules,
} from '../tutorPrompts.ts';
import {
  acquireGeminiSlot,
  consumeStreamWithWatchdog,
  formatGeminiError,
  getCachedCheckCode,
  getCachedExplain,
  getCachedQuirk,
  getGeminiClient,
  isTransientError,
  modelCircuitBreaker,
  recordAiUsage,
  recordCacheHit,
  recordCacheMiss,
  recordDeterministicShortCircuit,
  recordRouteSelection,
  runCoalescedStreamJob,
  runQuirkSnippetVerification,
  selectSmartModelRoute,
  setCachedCheckCode,
  setCachedExplain,
  setCachedQuirk,
  shouldVerifyQuirkWithRustc,
  withTimeout,
} from '../aiRouter.ts';
import type { GoogleGenAI } from '@google/genai';
import type { TaskSpecCheck, TutorMode, TutorResponse } from '../../src/types/workbench.ts';
import type { ModelCircuitBreaker, RustExecVerifier } from '../aiRouter.ts';

export interface TutorStreamTimeouts {
  openMs?: number;
  chunkIdleMs?: number;
  totalMs?: number;
}

export interface TutorStreamRouterOptions {
  maxCodeLength: number;
  tutorLimiter: RequestHandler;
  aiClient?: GoogleGenAI;
  verifyExec?: RustExecVerifier;
  breaker?: ModelCircuitBreaker;
  streamTimeouts?: TutorStreamTimeouts;
}

export function createTutorStreamRouter({
  maxCodeLength,
  tutorLimiter,
  aiClient,
  verifyExec = executeOnRustPlayground,
  breaker = modelCircuitBreaker,
  streamTimeouts,
}: TutorStreamRouterOptions): Router {
  const openTimeoutMs = streamTimeouts?.openMs ?? 12_000;
  const chunkIdleTimeoutMs = streamTimeouts?.chunkIdleMs ?? 12_000;
  const totalStreamTimeoutMs = streamTimeouts?.totalMs ?? 25_000;
  const router = Router();

  // Streaming SSE endpoint for Explain Error, Check My Code, & Ask a Quirk
  router.post('/api/tutor/stream', tutorLimiter, async (req, res) => {
    const mode = req.body?.mode as TutorMode;
    if (mode !== 'explain-error' && mode !== 'check-code' && mode !== 'ask-quirk') {
      res.status(400).json({
        error: 'Streaming endpoint supports explain-error, check-code, and ask-quirk modes.',
      });
      return;
    }

    const lessonId = Number(req.body?.lessonId);
    const lesson = getLessonById(lessonId);
    if (!lesson) {
      res.status(400).json({ error: `Invalid lessonId (must be ${formatValidLessonRange()}).` });
      return;
    }

    const userQuestion =
      typeof req.body?.userQuestion === 'string' ? req.body.userQuestion.trim().slice(0, 600) : '';
    if (mode === 'ask-quirk' && userQuestion.length < 2) {
      res.status(400).json({ error: 'Please enter a question about a Rust quirk or behavior.' });
      return;
    }

    const ai = aiClient ?? getGeminiClient();
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, maxCodeLength) : '';
    let compilerStderr =
      typeof req.body?.compilerStderr === 'string'
        ? req.body.compilerStderr.slice(0, 12_000)
        : '';
    let compilerStdout =
      typeof req.body?.compilerStdout === 'string'
        ? req.body.compilerStdout.slice(0, 4_000)
        : '';
    let compiledCleanly: boolean | undefined =
      typeof req.body?.compiledCleanly === 'boolean' ? req.body.compiledCleanly : undefined;

    const needsCompile = Boolean(req.body?.needsCompile);
    const activeDrill = sanitizeActiveDrill(req.body?.activeDrill);
    let activeTask = sanitizeActiveTask(req.body?.activeTask);
    const quirkHistory = sanitizeQuirkHistory(req.body?.quirkHistory);
    const rules = sanitizeRules(req.body?.rules);
    const rulesHash = simpleHash(JSON.stringify(rules));
    const learnerProgress = sanitizeLearnerProgress(req.body?.learnerProgress);

    let clientClosed = false;
    const upstreamAbort = new AbortController();
    let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
    const stopKeepAlive = () => {
      if (keepAliveTimer !== null) {
        clearInterval(keepAliveTimer);
        keepAliveTimer = null;
      }
    };
    const endStream = () => {
      stopKeepAlive();
      if (!res.writableEnded) {
        res.end();
      }
    };

    res.on('close', () => {
      stopKeepAlive();
      if (!res.writableEnded) {
        clientClosed = true;
        upstreamAbort.abort();
      }
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    // Emit periodic SSE comments so reverse proxies never drop idle streams during rustc/thinking turns
    keepAliveTimer = setInterval(() => {
      if (!clientClosed && !res.writableEnded) {
        res.write(': keep-alive\n\n');
      }
    }, 8_000);
    keepAliveTimer.unref?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    // Instant server cache hit for identical explain-error or single-turn ask-quirk requests
    const explainCacheKey =
      mode === 'explain-error'
        ? buildExplainCacheKey({ lessonId: lesson.id, code, compilerStderr, rulesHash })
        : null;

    if (explainCacheKey) {
      const cachedExplain = getCachedExplain(explainCacheKey);
      if (cachedExplain) {
        recordCacheHit('explain');
        sendEvent({ type: 'done', response: cachedExplain, cached: true });
        endStream();
        return;
      }
      recordCacheMiss('explain');
    }

    const contextDependentQuirk = isContextDependentQuirk(userQuestion);
    const quirkCacheKey =
      mode === 'ask-quirk'
        ? buildQuirkCacheKey({
            lessonId: lesson.id,
            question: userQuestion,
            code,
            compilerStderr,
            rulesHash,
            contextDependent: contextDependentQuirk,
            historyLength: quirkHistory.length,
          })
        : null;

    if (quirkCacheKey) {
      const cachedQuirk = getCachedQuirk(quirkCacheKey);
      if (cachedQuirk) {
        recordCacheHit('quirk');
        sendEvent({ type: 'done', response: cachedQuirk, cached: true });
        endStream();
        return;
      }
      recordCacheMiss('quirk');
    }

    // For check-code: guarantee Gemini grades against fresh rustc ground truth + fresh deterministic checks
    let drillPreChecks: TaskSpecCheck[] = [];
    let deterministicChecks: TaskSpecCheck[] = [];

    if (mode === 'check-code') {
      if (
        code.trim().length > 0 &&
        (needsCompile ||
          compiledCleanly === undefined ||
          (!compilerStdout.trim() && !compilerStderr.trim()))
      ) {
        sendEvent({ type: 'status', message: 'Compiling your latest code with rustc...' });
        const compileStart = Date.now();
        const freshExec = await verifyExec(
          code,
          10_000,
          'high',
          upstreamAbort.signal
        );
        if (clientClosed) {
          endStream();
          return;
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
      compiledCleanly = freshResult.success;

      // ALWAYS recompute deterministic task checks on the server using fresh rustc output
      if (activeTask) {
        const freshVerification = verifyMiniTask(activeTask.id, code, freshResult);
        if (freshVerification) {
          activeTask = { ...activeTask, checks: freshVerification.checks };
          deterministicChecks = freshVerification.checks;

          // 0-token deterministic short-circuit when a guided step already passed all checks
          // OR failed to compile (rustc diagnostics already pinpoint the error)
          if (freshVerification.status === 'pass' || !compiledCleanly) {
            recordDeterministicShortCircuit();
            const failedItems = freshVerification.checks.filter((c) => !c.passed);
            const deterministicTaskVerdict: TutorResponse = {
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
            };
            sendEvent({ type: 'done', response: deterministicTaskVerdict, cached: false });
            endStream();
            return;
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

        // 0-token deterministic short-circuit when a drill already fails objective pre-checks
        if (!preCheck.allPreChecksPassed) {
          recordDeterministicShortCircuit();
          const failedItems = preCheck.checks.filter((c) => !c.passed);
          const deterministicVerdict: TutorResponse = {
            mode: 'check-code',
            title: !compiledCleanly
              ? 'Fix Compiler Errors Before Full Spec Review'
              : preCheck.isUnmodifiedStarter
                ? 'Starter Code Still Unmodified'
                : 'Drill Pre-Checks Need Attention',
            explanation: !compiledCleanly
              ? 'rustc reported a compile or runtime error. Resolve the compiler error first, then re-run to verify every drill requirement.'
              : `Your code compiled, but ${failedItems.length} core pre-check${failedItems.length === 1 ? '' : 's'} still need work before all drill requirements can pass.`,
            specCitations: lesson.sections,
            checks: preCheck.checks,
            hints: failedItems
              .map((item) => item.detail || item.label)
              .slice(0, 3),
            verdict: 'needs-work',
          };
          sendEvent({ type: 'done', response: deterministicVerdict, cached: false });
          endStream();
          return;
        }
      } else {
        // Free-editor lesson example check: 0-token deterministic short-circuit for compile errors or forbidden concepts
        const forbidden = detectForbiddenRustConcepts(code);
        const freeChecks: TaskSpecCheck[] = [
          {
            label: 'Compiles cleanly with rustc',
            passed: Boolean(compiledCleanly),
            ...(!compiledCleanly ? { detail: 'Fix the compiler error shown in stderr first.' } : {}),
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

        if (!compiledCleanly || forbidden.length > 0) {
          recordDeterministicShortCircuit();
          const deterministicFreeVerdict: TutorResponse = {
            mode: 'check-code',
            title: !compiledCleanly
              ? 'Fix Compiler Errors First'
              : 'Stay Within Approved Beginner Syntax',
            explanation: !compiledCleanly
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
          };
          sendEvent({ type: 'done', response: deterministicFreeVerdict, cached: false });
          endStream();
          return;
        }
      }
    }

    const checkTargetSpecId = activeTask
      ? `task:${activeTask.id}`
      : activeDrill
        ? `drill:${activeDrill.mode}:${activeDrill.title}:${(activeDrill.requirements ?? []).join('|')}`
        : `lesson:${lesson.id}`;

    const checkCodeCacheKey =
      mode === 'check-code'
        ? buildCheckCodeCacheKey({
            lessonId: lesson.id,
            code,
            compilerStdout,
            compilerStderr,
            rulesHash,
            targetSpecId: checkTargetSpecId,
          })
        : null;

    if (checkCodeCacheKey) {
      const cachedCheck = getCachedCheckCode(checkCodeCacheKey);
      if (cachedCheck) {
        recordCacheHit('checkCode');
        sendEvent({ type: 'done', response: cachedCheck, cached: true });
        endStream();
        return;
      }
      recordCacheMiss('checkCode');
    }

    if (!ai) {
      const offlineFallback =
        mode === 'explain-error'
          ? buildDeterministicExplainFallback(lesson, compilerStderr)
          : mode === 'ask-quirk'
            ? buildDeterministicQuirkFallback(lesson, userQuestion)
            : buildDeterministicCheckCodeFallback({
                lesson,
                compiledCleanly,
                compilerStderr,
                deterministicChecks,
              });
      if (offlineFallback) {
        sendEvent({ type: 'done', response: offlineFallback });
      } else {
        sendEvent({
          type: 'error',
          error:
            'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in your server environment (or .env) to enable the AI Coding Coach.',
        });
      }
      endStream();
      return;
    }

    const formatSections = [
      'RESPONSE FORMAT (plain text, no JSON, no markdown code fences):',
      'TITLE: <short plain-English headline>',
      `VERDICT: ${mode === 'check-code' ? 'pass OR needs-work' : 'info'}`,
      'CITATIONS: <comma-separated Rust Reference sections like §10.1.1>',
      '',
      '<1 to 2 concise paragraphs of plain-English explanation>',
      ...(mode === 'check-code'
        ? [
            '',
            'CHECKS:',
            '- [PASS] <requirement or spec item verified as satisfied>',
            '- [MISSING] <requirement still missing or incorrect> — <brief reason>',
          ]
        : []),
      '',
      'HINTS:',
      mode === 'ask-quirk'
        ? '- <practical takeaway or experiment to try 1>'
        : '- <guiding hint 1>',
      mode === 'ask-quirk'
        ? '- <practical takeaway or experiment to try 2>'
        : '- <guiding hint 2>',
      ...(mode === 'ask-quirk'
        ? [
            '',
            'FOLLOWUPS:',
            '- <natural short follow-up question the learner might ask next>',
            '- <second short follow-up question>',
          ]
        : []),
    ];

    const systemInstruction = [
      buildSpecLockedSystemPrompt({ lesson, rules, mode, learnerProgress }),
      '',
      ...formatSections,
    ].join('\n');

    let promptText = buildTutorUserPrompt({
      mode,
      lesson,
      code,
      compilerStderr,
      compilerStdout,
      previousDrillTitles: [],
      weakErrorCodes: [],
      activeDrill,
      activeTask,
      drillPreChecks,
      userQuestion,
      quirkHistory,
      learnerProgress,
    });

    const streamCoalesceKey = explainCacheKey ?? quirkCacheKey ?? checkCodeCacheKey;
    const maxOutputTokens = mode === 'ask-quirk' ? 1000 : 900;

    await runCoalescedStreamJob(
      streamCoalesceKey,
      (event) => sendEvent(event),
      upstreamAbort.signal,
      async (emit, sharedSignal) => {
        // Optional 1-turn empirical rustc verification for "what happens if / does it compile" quirk questions
        let quirkCompilerVerified = false;
        if (mode === 'ask-quirk' && !sharedSignal.aborted && shouldVerifyQuirkWithRustc(userQuestion)) {
          emit({ type: 'status', message: 'Testing snippet with real rustc compiler...' });
          const verified = await runQuirkSnippetVerification({
            ai,
            lesson,
            userQuestion,
            abortSignal: sharedSignal,
            verifyExec,
            breaker,
          });
          if (verified && !sharedSignal.aborted) {
            quirkCompilerVerified = true;
            emit({ type: 'status', message: 'Writing rustc-verified explanation...' });
            promptText += [
              '',
              'VERIFIED WITH REAL RUSTC (ground your answer in this exact compiler outcome):',
              '```rust',
              verified.testedCode,
              '```',
              `Compiles: ${verified.compiles ? 'YES' : 'NO'}`,
              ...(verified.stdout ? [`Stdout: ${verified.stdout}`] : []),
              ...(verified.compactStderr ? [`Rustc stderr: ${verified.compactStderr}`] : []),
            ].join('\n');
          }
        }

        const attempts = selectSmartModelRoute({
          mode,
          compilerStderr,
          userQuestion,
          isContextDependent: contextDependentQuirk,
          hasActiveDrillSpec: Boolean(activeDrill),
          drillRequirementCount: activeDrill?.requirements?.length ?? 0,
          breaker,
        });
        let fullText = '';
        let succeeded = false;
        let lastErr: unknown;

        for (let idx = 0; idx < attempts.length; idx++) {
          const attempt = attempts[idx];
          if (sharedSignal.aborted) break;
          recordRouteSelection(attempt.model);

          let release: (() => void) | null = null;
          const attemptController = new AbortController();
          const onSharedAbort = () => attemptController.abort(new Error('CLIENT_ABORTED'));
          sharedSignal.addEventListener('abort', onSharedAbort, { once: true });
          try {
            release = await acquireGeminiSlot(sharedSignal);
            if (idx > 0 && fullText.length > 0) {
              // Wipe partial chunks from a failed mid-stream attempt before streaming fallback model
              emit({ type: 'reset' });
            }
            fullText = '';
            const openPromise = ai.models.generateContentStream({
              model: attempt.model,
              contents: promptText,
              config: {
                systemInstruction,
                temperature: 0.3,
                maxOutputTokens,
                abortSignal: attemptController.signal,
                ...(attempt.useThinking
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
              },
            });
            openPromise.catch(() => {});
            const stream = await withTimeout(openPromise, openTimeoutMs, sharedSignal);

            let lastUsage:
              | { promptTokenCount?: number; candidatesTokenCount?: number }
              | undefined;
            await consumeStreamWithWatchdog({
              stream,
              attemptController,
              parentSignal: sharedSignal,
              chunkIdleTimeoutMs,
              totalDeadlineMs: totalStreamTimeoutMs,
              onChunk: (chunk) => {
                if (chunk.usageMetadata) {
                  lastUsage = chunk.usageMetadata;
                }
                const piece = chunk.text ?? '';
                if (piece) {
                  fullText += piece;
                  emit({ type: 'chunk', text: piece });
                }
              },
            });
            if (sharedSignal.aborted) break;
            recordAiUsage(lastUsage);
            breaker.recordSuccess(attempt.model);
            succeeded = true;
            break;
          } catch (err) {
            attemptController.abort();
            lastErr = err;
            if (sharedSignal.aborted) break;
            if (isTransientError(err)) {
              breaker.recordFailure(attempt.model);
              continue;
            }
            break;
          } finally {
            sharedSignal.removeEventListener('abort', onSharedAbort);
            release?.();
          }
        }

        if (!sharedSignal.aborted) {
          if (succeeded) {
            const parsed = parseStreamedCoachOutput(
              fullText,
              mode,
              lesson.sections,
              mode === 'check-code'
                ? { compiledCleanly, deterministicChecks }
                : undefined
            );
            if (quirkCompilerVerified) {
              parsed.compilerVerified = true;
            }
            if (explainCacheKey) {
              setCachedExplain(explainCacheKey, parsed);
            }
            if (quirkCacheKey) {
              setCachedQuirk(quirkCacheKey, parsed);
            }
            if (checkCodeCacheKey) {
              setCachedCheckCode(checkCodeCacheKey, parsed);
            }
            emit({ type: 'done', response: parsed });
          } else {
            const deterministicFallback =
              mode === 'explain-error'
                ? buildDeterministicExplainFallback(lesson, compilerStderr)
                : mode === 'ask-quirk'
                  ? buildDeterministicQuirkFallback(lesson, userQuestion)
                  : buildDeterministicCheckCodeFallback({
                      lesson,
                      compiledCleanly,
                      compilerStderr,
                      deterministicChecks,
                    });
            if (deterministicFallback) {
              emit({ type: 'done', response: deterministicFallback });
            } else {
              emit({
                type: 'error',
                error: `AI Coding Coach request failed: ${formatGeminiError(lastErr)}`,
              });
            }
          }
        }
      }
    );

    endStream();
  });

  return router;
}

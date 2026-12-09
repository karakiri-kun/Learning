import { Router, type RequestHandler } from 'express';
import { asyncHandler } from './routeHelpers.ts';
import type { GoogleGenAI } from '@google/genai';
import { buildSpecLockedSystemPrompt } from '../../shared/verifiers.ts';
import type { TaskSpecCheck, TutorMode } from '../../shared/types.ts';
import { executeOnRustPlayground } from '../rustPlayground.ts';
import { createSseSession } from '../ai/sseSession.ts';
import { runGeminiStreamWithFailover } from '../ai/streamFailover.ts';
import { buildTutorUserPrompt } from '../prompts/templates.ts';
import {
  buildDeterministicCheckCodeFallback,
  buildDeterministicExplainFallback,
  buildDeterministicQuirkFallback,
} from '../../shared/offlineFallbacks.ts';
import { parseStreamedCoachOutput } from '../prompts/streamParsers.ts';
import {
  setCachedCheckCode,
  setCachedExplain,
  setCachedQuirk,
} from '../ai/cache.ts';
import { runCoalescedStreamJob } from '../ai/coalesce.ts';
import {
  formatGeminiError,
  getGeminiClient,
  modelCircuitBreaker,
  selectSmartModelRoute,
  type ModelCircuitBreaker,
} from '../ai/routing.ts';
import type { RustExecVerifier } from '../ai/rustCandidateVerifier.ts';
import { parseSharedTutorRequestContext } from './sharedTutorContext.ts';
import { checkExplainStreamCache } from './stream/handleExplainStream.ts';
import {
  augmentQuirkPromptWithRustc,
  checkQuirkStreamCache,
} from './stream/handleQuirkStream.ts';
import { prepareCheckCodeStream } from './stream/handleCheckCodeStream.ts';

const STREAM_MODES = new Set<TutorMode>(['explain-error', 'check-code', 'ask-quirk']);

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

function buildStreamFormatSections(mode: TutorMode): string[] {
  return [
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

  router.post('/api/tutor/stream', tutorLimiter, asyncHandler(async (req, res) => {
    const parsedCtx = parseSharedTutorRequestContext(req, res, {
      maxCodeLength,
      allowedModes: STREAM_MODES,
      invalidModeMessage:
        'Streaming endpoint supports explain-error, check-code, and ask-quirk modes.',
    });
    if (!parsedCtx) return;

    const {
      mode,
      lesson,
      code,
      needsCompile,
      userQuestion,
      activeDrill,
      quirkHistory,
      rules,
      rulesHash,
      learnerProgress,
    } = parsedCtx;
    let { compilerStderr, compilerStdout, compiledCleanly, activeTask } = parsedCtx;

    const ai = aiClient ?? getGeminiClient();
    const { signal: upstreamSignal, isClosed, sendEvent, endStream } = createSseSession(res);

    // 1. Explain-Error cache lookup
    let explainCacheKey: string | null = null;
    if (mode === 'explain-error') {
      const explainCache = checkExplainStreamCache({
        lesson,
        code,
        compilerStderr,
        rulesHash,
      });
      explainCacheKey = explainCache.cacheKey;
      if (explainCache.cachedResponse) {
        sendEvent({ type: 'done', response: explainCache.cachedResponse, cached: true });
        endStream();
        return;
      }
    }

    // 2. Ask-Quirk cache lookup
    let quirkCacheKey: string | null = null;
    let contextDependentQuirk = false;
    if (mode === 'ask-quirk') {
      const quirkCache = checkQuirkStreamCache({
        lesson,
        userQuestion,
        code,
        compilerStderr,
        rulesHash,
        quirkHistory,
      });
      quirkCacheKey = quirkCache.cacheKey;
      contextDependentQuirk = quirkCache.contextDependentQuirk;
      if (quirkCache.cachedResponse) {
        sendEvent({ type: 'done', response: quirkCache.cachedResponse, cached: true });
        endStream();
        return;
      }
    }

    // 3. Check-Code compilation, deterministic short-circuits, harness grading & cache lookup
    let checkCodeCacheKey: string | null = null;
    let drillPreChecks: TaskSpecCheck[] = [];
    let deterministicChecks: TaskSpecCheck[] = [];

    if (mode === 'check-code') {
      const checkPrep = await prepareCheckCodeStream({
        lesson,
        code,
        compilerStdout,
        compilerStderr,
        compiledCleanly,
        needsCompile,
        activeTask,
        activeDrill,
        rulesHash,
        verifyExec,
        upstreamSignal,
        isClosed,
        sendEvent,
      });
      compilerStdout = checkPrep.compilerStdout;
      compilerStderr = checkPrep.compilerStderr;
      compiledCleanly = checkPrep.compiledCleanly;
      activeTask = checkPrep.activeTask;
      drillPreChecks = checkPrep.drillPreChecks;
      deterministicChecks = checkPrep.deterministicChecks;
      checkCodeCacheKey = checkPrep.checkCodeCacheKey;

      if (checkPrep.shortCircuited) {
        if (checkPrep.response) {
          sendEvent({
            type: 'done',
            response: checkPrep.response,
            cached: Boolean(checkPrep.cached),
          });
        }
        endStream();
        return;
      }
    }

    // 4. Offline / no-API-key deterministic fallback
    if (!ai) {
      const offlineFallback =
        mode === 'explain-error'
          ? buildDeterministicExplainFallback(lesson, compilerStderr)
          : mode === 'ask-quirk'
            ? buildDeterministicQuirkFallback(lesson, userQuestion, code)
            : buildDeterministicCheckCodeFallback({
                lesson,
                compiledCleanly,
                compilerStderr,
                deterministicChecks,
              });
      sendEvent({ type: 'done', response: offlineFallback });
      endStream();
      return;
    }

    const systemInstruction = [
      buildSpecLockedSystemPrompt({ lesson, rules, mode, learnerProgress }),
      '',
      ...buildStreamFormatSections(mode),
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
      upstreamSignal,
      async (emit, sharedSignal) => {
        let quirkCompilerVerified = false;
        if (mode === 'ask-quirk') {
          const augmented = await augmentQuirkPromptWithRustc({
            ai,
            lesson,
            userQuestion,
            promptText,
            sharedSignal,
            verifyExec,
            breaker,
            emit,
          });
          promptText = augmented.promptText;
          quirkCompilerVerified = augmented.compilerVerified;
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
        const { succeeded, fullText, lastError: lastErr } = await runGeminiStreamWithFailover({
          ai,
          attempts,
          breaker,
          systemInstruction,
          contents: promptText,
          temperature: 0.3,
          maxOutputTokens,
          signal: sharedSignal,
          openTimeoutMs,
          chunkIdleTimeoutMs,
          totalStreamTimeoutMs,
          onChunk: (piece) => emit({ type: 'chunk', text: piece }),
          onReset: () => emit({ type: 'reset' }),
        });

        if (!sharedSignal.aborted) {
          if (succeeded) {
            const parsed = parseStreamedCoachOutput(
              fullText,
              mode,
              lesson.sections,
              mode === 'check-code' ? { compiledCleanly, deterministicChecks } : undefined
            );
            if (quirkCompilerVerified) {
              parsed.compilerVerified = true;
            }
            if (explainCacheKey) setCachedExplain(explainCacheKey, parsed);
            if (quirkCacheKey) setCachedQuirk(quirkCacheKey, parsed);
            if (checkCodeCacheKey) setCachedCheckCode(checkCodeCacheKey, parsed);
            emit({ type: 'done', response: parsed });
          } else {
            const deterministicFallback =
              mode === 'explain-error'
                ? buildDeterministicExplainFallback(lesson, compilerStderr)
                : mode === 'ask-quirk'
                  ? buildDeterministicQuirkFallback(lesson, userQuestion, code)
                  : buildDeterministicCheckCodeFallback({
                      lesson,
                      compiledCleanly,
                      compilerStderr,
                      deterministicChecks,
                    });
            if (deterministicFallback) {
              emit({ type: 'reset' });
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
  }));

  return router;
}

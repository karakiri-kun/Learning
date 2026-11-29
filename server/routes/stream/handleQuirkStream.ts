import type { GoogleGenAI } from '@google/genai';
import {
  buildQuirkCacheKey,
  isContextDependentQuirk,
} from '../../../shared/verifiers.ts';
import type { LessonSpec, TutorResponse } from '../../../shared/types.ts';
import { getCachedQuirk } from '../../ai/cache.ts';
import type { ModelCircuitBreaker } from '../../ai/routing.ts';
import {
  runQuirkSnippetVerification,
  shouldVerifyQuirkWithRustc,
  type RustExecVerifier,
} from '../../ai/rustCandidateVerifier.ts';
import { recordCacheHit, recordCacheMiss } from '../../ai/telemetry.ts';
import type { QuirkHistoryTurn } from '../../prompts/sanitizers.ts';

export function checkQuirkStreamCache(params: {
  lesson: LessonSpec;
  userQuestion: string;
  code: string;
  compilerStderr: string;
  rulesHash: string;
  quirkHistory: readonly QuirkHistoryTurn[];
}): {
  cacheKey: string | null;
  contextDependentQuirk: boolean;
  cachedResponse: TutorResponse | null;
} {
  const contextDependentQuirk = isContextDependentQuirk(params.userQuestion);
  const cacheKey = buildQuirkCacheKey({
    lessonId: params.lesson.id,
    question: params.userQuestion,
    code: params.code,
    compilerStderr: params.compilerStderr,
    rulesHash: params.rulesHash,
    contextDependent: contextDependentQuirk,
    historyLength: params.quirkHistory.length,
  });

  if (cacheKey) {
    const cached = getCachedQuirk(cacheKey);
    if (cached) {
      recordCacheHit('quirk');
      return { cacheKey, contextDependentQuirk, cachedResponse: cached };
    }
    recordCacheMiss('quirk');
  }
  return { cacheKey, contextDependentQuirk, cachedResponse: null };
}

export async function augmentQuirkPromptWithRustc(params: {
  ai: GoogleGenAI;
  lesson: LessonSpec;
  userQuestion: string;
  promptText: string;
  sharedSignal: AbortSignal;
  verifyExec: RustExecVerifier;
  breaker: ModelCircuitBreaker;
  emit: (event: Record<string, unknown>) => void;
}): Promise<{ promptText: string; compilerVerified: boolean }> {
  const { ai, lesson, userQuestion, promptText, sharedSignal, verifyExec, breaker, emit } = params;
  if (sharedSignal.aborted || !shouldVerifyQuirkWithRustc(userQuestion)) {
    return { promptText, compilerVerified: false };
  }

  emit({ type: 'status', message: 'Testing snippet with real rustc compiler...' });
  const verified = await runQuirkSnippetVerification({
    ai,
    lesson,
    userQuestion,
    abortSignal: sharedSignal,
    verifyExec,
    breaker,
  });
  if (!verified || sharedSignal.aborted) {
    return { promptText, compilerVerified: false };
  }

  emit({ type: 'status', message: 'Writing rustc-verified explanation...' });
  const augmented =
    promptText +
    [
      '',
      'VERIFIED WITH REAL RUSTC (ground your answer in this exact compiler outcome):',
      '```rust',
      verified.testedCode,
      '```',
      `Compiles: ${verified.compiles ? 'YES' : 'NO'}`,
      ...(verified.stdout ? [`Stdout: ${verified.stdout}`] : []),
      ...(verified.compactStderr ? [`Rustc stderr: ${verified.compactStderr}`] : []),
    ].join('\n');

  return { promptText: augmented, compilerVerified: true };
}

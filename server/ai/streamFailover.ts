import { ThinkingLevel, type GoogleGenAI } from '@google/genai';
import {
  acquireGeminiSlot,
  consumeStreamWithWatchdog,
  isTransientError,
  withTimeout,
  type ModelAttempt,
  type ModelCircuitBreaker,
} from './routing.ts';
import { recordAiUsage, recordRouteSelection } from './telemetry.ts';

export interface RunGeminiStreamFailoverParams {
  ai: GoogleGenAI;
  attempts: readonly ModelAttempt[];
  breaker: ModelCircuitBreaker;
  systemInstruction: string;
  contents: string;
  maxOutputTokens: number;
  temperature?: number;
  signal: AbortSignal;
  isAborted?: () => boolean;
  openTimeoutMs: number;
  chunkIdleTimeoutMs: number;
  totalStreamTimeoutMs: number;
  rejectEmptyResponse?: boolean;
  onChunk: (piece: string) => void;
  onReset: () => void;
  onSwitchModel?: (nextModel: string) => void;
}

export interface RunGeminiStreamFailoverResult {
  succeeded: boolean;
  aborted: boolean;
  fullText: string;
  model: string | null;
  lastError: unknown;
}

/**
 * Shared Gemini streaming failover runner used by both `/api/tutor/stream` and `/api/mentor/stream`.
 * Encapsulates concurrency slot acquisition, open-stream timeout, per-chunk idle & total-deadline
 * watchdogs, circuit-breaker recording, mid-stream reset emission, and clean client-abort handling.
 */
export async function runGeminiStreamWithFailover(
  params: RunGeminiStreamFailoverParams
): Promise<RunGeminiStreamFailoverResult> {
  const {
    ai,
    attempts,
    breaker,
    systemInstruction,
    contents,
    maxOutputTokens,
    temperature,
    signal,
    isAborted,
    openTimeoutMs,
    chunkIdleTimeoutMs,
    totalStreamTimeoutMs,
    rejectEmptyResponse = false,
    onChunk,
    onReset,
    onSwitchModel,
  } = params;

  const checkAborted = () => signal.aborted || Boolean(isAborted?.());

  let fullText = '';
  let lastError: unknown;
  let hadPreviousOutput = false;

  for (let idx = 0; idx < attempts.length; idx++) {
    if (checkAborted()) {
      return { succeeded: false, aborted: true, fullText, model: null, lastError };
    }

    const attempt = attempts[idx];
    recordRouteSelection(attempt.model);

    let release: (() => void) | null = null;
    const attemptController = new AbortController();
    const onParentAbort = () => attemptController.abort(new Error('CLIENT_ABORTED'));
    signal.addEventListener('abort', onParentAbort, { once: true });

    try {
      release = await acquireGeminiSlot(signal);
      if (checkAborted()) {
        return { succeeded: false, aborted: true, fullText, model: null, lastError };
      }

      if (idx > 0 && hadPreviousOutput) {
        onReset();
        hadPreviousOutput = false;
      }
      fullText = '';

      const openPromise = ai.models.generateContentStream({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          ...(temperature !== undefined ? { temperature } : {}),
          maxOutputTokens,
          abortSignal: attemptController.signal,
          ...(attempt.useThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });
      // Prevent unhandled rejection if withTimeout settles first
      openPromise.catch(() => {});

      const stream = await withTimeout(openPromise, openTimeoutMs, signal);

      let lastUsage:
        | { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number }
        | undefined;

      await consumeStreamWithWatchdog({
        stream,
        attemptController,
        parentSignal: signal,
        chunkIdleTimeoutMs,
        totalDeadlineMs: totalStreamTimeoutMs,
        onChunk: (chunk) => {
          if (chunk.usageMetadata) {
            lastUsage = chunk.usageMetadata;
          }
          const piece = chunk.text ?? '';
          if (!piece) return;
          fullText += piece;
          hadPreviousOutput = true;
          onChunk(piece);
        },
      });

      if (checkAborted()) {
        return { succeeded: false, aborted: true, fullText, model: null, lastError };
      }

      if (rejectEmptyResponse && !fullText.trim()) {
        throw new Error('AI_EMPTY_RESPONSE');
      }

      recordAiUsage(lastUsage);
      breaker.recordSuccess(attempt.model);
      return {
        succeeded: true,
        aborted: false,
        fullText,
        model: attempt.model,
        lastError: undefined,
      };
    } catch (err) {
      attemptController.abort();
      lastError = err;
      if (checkAborted() || (err instanceof Error && err.message === 'CLIENT_ABORTED')) {
        return { succeeded: false, aborted: true, fullText, model: null, lastError };
      }

      const transient = isTransientError(err);
      if (transient) {
        breaker.recordFailure(attempt.model);
      }

      const hasNextAttempt = idx + 1 < attempts.length;
      if (hasNextAttempt && (transient || (rejectEmptyResponse && err instanceof Error && err.message === 'AI_EMPTY_RESPONSE'))) {
        if (hadPreviousOutput) {
          onReset();
          hadPreviousOutput = false;
        }
        onSwitchModel?.(attempts[idx + 1].model);
        continue;
      }

      break;
    } finally {
      signal.removeEventListener('abort', onParentAbort);
      release?.();
    }
  }

  return {
    succeeded: false,
    aborted: checkAborted(),
    fullText,
    model: null,
    lastError,
  };
}

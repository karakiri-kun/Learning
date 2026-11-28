import { GoogleGenAI } from '@google/genai';
import { parseRustcStderr } from '../../src/utils/rustcParser.ts';
import { AsyncSemaphore } from '../rateLimit.ts';
import type { TutorMode } from '../../src/types/workbench.ts';

export function resolveGeminiModels(env: NodeJS.ProcessEnv = process.env): {
  fast: string;
  reasoning: string;
} {
  return {
    fast:
      env.GEMINI_MODEL_FAST?.trim() ||
      env.GEMINI_FAST_MODEL?.trim() ||
      'gemini-3.1-flash-lite',
    reasoning:
      env.GEMINI_MODEL_REASONING?.trim() ||
      env.GEMINI_REASONING_MODEL?.trim() ||
      'gemini-4-hydrogen',
  };
}

const DEFAULT_MODELS = resolveGeminiModels();
export const MODEL_FAST = DEFAULT_MODELS.fast;
export const MODEL_REASONING = DEFAULT_MODELS.reasoning;

export function isGemini4Model(model: string): boolean {
  return /^gemini-4\b/i.test(model.trim());
}

// Cap concurrent upstream Gemini API requests to prevent burst-induced 429 cascades
const geminiSemaphore = new AsyncSemaphore(6);

export function acquireGeminiSlot(abortSignal?: AbortSignal): Promise<() => void> {
  return geminiSemaphore.acquire('high', abortSignal);
}

export interface ModelAttempt {
  model: string;
  useThinking: boolean;
}

/**
 * Consecutive-failure-threshold per-model circuit breaker:
 * requires `failureThreshold` consecutive transient failures (default 2) before cooling down
 * a model for `cooldownMs`, preventing a single stray network blip from downgrading all users.
 */
export class ModelCircuitBreaker {
  private readonly cooldownUntil = new Map<string, number>();
  private readonly consecutiveFailures = new Map<string, number>();
  private readonly cooldownMs: number;
  private readonly failureThreshold: number;

  constructor(cooldownMs = 60_000, failureThreshold = 2) {
    this.cooldownMs = cooldownMs;
    this.failureThreshold = Math.max(1, failureThreshold);
  }

  recordFailure(model: string, now = Date.now()): void {
    const nextCount = (this.consecutiveFailures.get(model) ?? 0) + 1;
    this.consecutiveFailures.set(model, nextCount);
    if (nextCount >= this.failureThreshold) {
      this.cooldownUntil.set(model, now + this.cooldownMs);
      this.consecutiveFailures.delete(model);
    }
  }

  recordSuccess(model: string): void {
    this.cooldownUntil.delete(model);
    this.consecutiveFailures.delete(model);
  }

  isCoolingDown(model: string, now = Date.now()): boolean {
    const until = this.cooldownUntil.get(model);
    if (!until) return false;
    if (now >= until) {
      this.cooldownUntil.delete(model);
      return false;
    }
    return true;
  }

  /**
   * Orders candidate attempts so healthy models always run first, while keeping
   * cooled-down models as last-resort fallbacks in case every model is degraded.
   */
  orderAttempts(preferred: ModelAttempt[], now = Date.now()): ModelAttempt[] {
    const healthy: ModelAttempt[] = [];
    const degraded: ModelAttempt[] = [];
    for (const attempt of preferred) {
      if (this.isCoolingDown(attempt.model, now)) {
        degraded.push(attempt);
      } else {
        healthy.push(attempt);
      }
    }
    return [...healthy, ...degraded];
  }
}

export const modelCircuitBreaker = new ModelCircuitBreaker(60_000, 2);

const DEEP_CONCEPTUAL_QUIRK_RE =
  /\b(why|difference between|vs\.?|versus|memory|layout|unicode|scalar|surrogate|overflow|underflow|two's complement|ieee|alignment|under the hood|representation|precedence|short[- ]circuit|truncat(?:e|ed|ing|ion)|saturat(?:e|ed|ing|ion)|cast(?:s|ing)?|xor|chained|lexicographical|nan)\b/i;

/**
 * Complexity-aware smart model router:
 * - Single-error explain-error, simple factual ask-quirk, & 1-2 requirement clean check-code -> flash-lite first
 * - Multi-error explain-error (>=2 errors), multi-requirement drill check-code (>=3 reqs or error),
 *   deep conceptual "why"/memory/Unicode ask-quirk, or verified drill generation -> hydrogen first
 * - Pure-concept ask-quirk ignores unrelated stale editor stderr so it never over-escalates.
 */
export function selectSmartModelRoute(params: {
  mode: TutorMode;
  compilerStderr?: string;
  userQuestion?: string;
  isContextDependent?: boolean;
  hasActiveDrillSpec?: boolean;
  drillRequirementCount?: number;
  breaker?: ModelCircuitBreaker;
  now?: number;
  env?: NodeJS.ProcessEnv;
}): ModelAttempt[] {
  const {
    mode,
    compilerStderr = '',
    userQuestion = '',
    isContextDependent = true,
    hasActiveDrillSpec = false,
    drillRequirementCount,
    breaker = modelCircuitBreaker,
    now = Date.now(),
    env = process.env,
  } = params;

  const { fast: fastModel, reasoning: reasoningModel } = resolveGeminiModels(env);
  const relevantStderr = mode === 'ask-quirk' && !isContextDependent ? '' : compilerStderr;
  const errorCount = relevantStderr
    ? parseRustcStderr(relevantStderr).filter((d) => d.severity === 'error').length
    : 0;

  const isComplexDrillCheck =
    hasActiveDrillSpec &&
    (drillRequirementCount === undefined || drillRequirementCount >= 3 || errorCount >= 1);

  const isDeepQuirk =
    userQuestion.length > 140 ||
    errorCount >= 1 ||
    DEEP_CONCEPTUAL_QUIRK_RE.test(userQuestion);

  const preferReasoning =
    mode === 'fix-bug' ||
    mode === 'scratch-challenge' ||
    mode === 'predict-quiz' ||
    (mode === 'check-code' && isComplexDrillCheck) ||
    (mode === 'explain-error' && errorCount >= 2) ||
    (mode === 'ask-quirk' && isDeepQuirk);

  const preferred: ModelAttempt[] = preferReasoning
    ? [
        { model: reasoningModel, useThinking: true },
        { model: fastModel, useThinking: false },
      ]
    : [
        { model: fastModel, useThinking: false },
        { model: reasoningModel, useThinking: true },
      ];

  return breaker.orderAttempts(preferred, now);
}

// Singleton Gemini client
let cachedGeminiKey: string | null = null;
let cachedGeminiUserAgent: string | null = null;
let cachedGeminiClient: GoogleGenAI | null = null;

export function getGeminiClient(env: NodeJS.ProcessEnv = process.env): GoogleGenAI | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const userAgent = env.GEMINI_USER_AGENT?.trim() || 'aistudio-build';
  if (
    cachedGeminiClient &&
    cachedGeminiKey === apiKey &&
    cachedGeminiUserAgent === userAgent
  ) {
    return cachedGeminiClient;
  }
  cachedGeminiKey = apiKey;
  cachedGeminiUserAgent = userAgent;
  cachedGeminiClient = new GoogleGenAI({
    apiKey,
    ...(userAgent.toLowerCase() !== 'none'
      ? {
          httpOptions: {
            headers: {
              'User-Agent': userAgent,
            },
          },
        }
      : {}),
  });
  return cachedGeminiClient;
}

export function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('overloaded') ||
    msg.includes('AI_ATTEMPT_TIMEOUT') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('ECONNRESET')
  );
}

export function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('AI_ATTEMPT_TIMEOUT')) {
    return 'The AI coach took too long to respond. Please try again.';
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return 'The AI coach model is temporarily busy due to upstream demand. Please try again in a few seconds.';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'AI coach rate limit reached briefly. Please try again in a moment.';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return 'Gemini API key is missing or invalid. Please check GEMINI_API_KEY in your server environment (or .env).';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message.slice(0, 220);
    }
  } catch {
    // not raw JSON
  }
  return raw.slice(0, 220);
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  abortSignal?: AbortSignal
): Promise<T> {
  if (abortSignal?.aborted) {
    throw new Error('CLIENT_ABORTED');
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('AI_ATTEMPT_TIMEOUT')), timeoutMs);
        if (abortSignal) {
          onAbort = () => reject(new Error('CLIENT_ABORTED'));
          abortSignal.addEventListener('abort', onAbort, { once: true });
        }
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
    if (abortSignal && onAbort) {
      abortSignal.removeEventListener('abort', onAbort);
    }
  }
}

/**
 * Runs an upstream AI attempt with a dedicated AbortController that aborts the underlying
 * HTTP/2 request on timeout OR parent cancellation, preventing orphan upstream sockets.
 */
export async function runWithAttemptSignal<T>(
  timeoutMs: number,
  parentSignal: AbortSignal | undefined,
  work: (attemptSignal: AbortSignal) => Promise<T>
): Promise<T> {
  if (parentSignal?.aborted) {
    throw new Error('CLIENT_ABORTED');
  }
  const attemptController = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onParentAbort: (() => void) | undefined;

  const racePromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      attemptController.abort(new Error('AI_ATTEMPT_TIMEOUT'));
      reject(new Error('AI_ATTEMPT_TIMEOUT'));
    }, timeoutMs);
    if (parentSignal) {
      onParentAbort = () => {
        attemptController.abort(new Error('CLIENT_ABORTED'));
        reject(new Error('CLIENT_ABORTED'));
      };
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  });

  try {
    const workPromise = Promise.resolve().then(() => work(attemptController.signal));
    // Prevent unhandled rejection if work rejects after racePromise already rejected
    workPromise.catch(() => {});
    return await Promise.race([workPromise, racePromise]);
  } catch (err) {
    if (parentSignal?.aborted) {
      throw new Error('CLIENT_ABORTED');
    }
    if (timedOut) {
      throw new Error('AI_ATTEMPT_TIMEOUT');
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (parentSignal && onParentAbort) {
      parentSignal.removeEventListener('abort', onParentAbort);
    }
  }
}

/**
 * Consumes an async chunk stream with BOTH a rolling per-chunk idle watchdog and a hard
 * total-stream deadline, actively aborting `attemptController` and closing the iterator
 * if the upstream connection silently stalls mid-response.
 */
export async function consumeStreamWithWatchdog<T>(params: {
  stream: AsyncIterable<T>;
  attemptController: AbortController;
  parentSignal?: AbortSignal;
  chunkIdleTimeoutMs: number;
  totalDeadlineMs: number;
  onChunk: (chunk: T) => void;
}): Promise<void> {
  const {
    stream,
    attemptController,
    parentSignal,
    chunkIdleTimeoutMs,
    totalDeadlineMs,
    onChunk,
  } = params;

  const iterator = stream[Symbol.asyncIterator]();
  const hardDeadline = Date.now() + totalDeadlineMs;
  let timedOut = false;

  try {
    while (true) {
      if (parentSignal?.aborted) break;
      const remainingTotalMs = hardDeadline - Date.now();
      if (remainingTotalMs <= 0) {
        timedOut = true;
        attemptController.abort(new Error('AI_ATTEMPT_TIMEOUT'));
        throw new Error('AI_ATTEMPT_TIMEOUT');
      }

      const stepBudgetMs = Math.max(1, Math.min(chunkIdleTimeoutMs, remainingTotalMs));
      let timer: ReturnType<typeof setTimeout> | undefined;
      let onParentAbort: (() => void) | undefined;

      const nextPromise = iterator.next();
      // Suppress late rejection if the watchdog fires while iterator.next() is still pending
      nextPromise.catch(() => {});

      let step: IteratorResult<T>;
      try {
        step = await Promise.race([
          nextPromise,
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => {
              timedOut = true;
              attemptController.abort(new Error('AI_ATTEMPT_TIMEOUT'));
              reject(new Error('AI_ATTEMPT_TIMEOUT'));
            }, stepBudgetMs);
            if (parentSignal) {
              onParentAbort = () => {
                attemptController.abort(new Error('CLIENT_ABORTED'));
                reject(new Error('CLIENT_ABORTED'));
              };
              parentSignal.addEventListener('abort', onParentAbort, { once: true });
            }
          }),
        ]);
      } finally {
        if (timer) clearTimeout(timer);
        if (parentSignal && onParentAbort) {
          parentSignal.removeEventListener('abort', onParentAbort);
        }
      }

      if (step.done) break;
      if (parentSignal?.aborted) break;
      onChunk(step.value);
    }
  } catch (err) {
    if (parentSignal?.aborted) return;
    if (timedOut) {
      throw new Error('AI_ATTEMPT_TIMEOUT');
    }
    throw err;
  } finally {
    if (timedOut || parentSignal?.aborted) {
      try {
        void Promise.resolve(iterator.return?.()).catch(() => {});
      } catch {
        // ignore iterator cleanup errors
      }
    }
  }
}

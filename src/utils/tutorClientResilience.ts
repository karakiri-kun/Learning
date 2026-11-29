import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
  RustExecuteResult,
  TutorResponse,
} from '../types/workbench.ts';
import {
  pickCuratedOfflineDrill,
  toOfflineTutorDrillResponse,
} from '../data/mastery/camp/campCuratedCodingDrills.ts';
import {
  buildDeterministicCheckCodeFallback,
  buildDeterministicExplainFallback,
  type DeterministicCheckCodeFallbackInput,
} from '../../shared/offlineFallbacks.ts';

export interface FetchTutorRetryOptions {
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Retries once when an upstream proxy or wake-up interstitial returns HTTP 200 `text/html`
 * or a transient 502/503/504 gateway response instead of the expected `text/event-stream`
 * or `application/json` content type. Never retries intentional 4xx JSON error responses.
 */
export async function fetchTutorWithRetry(
  url: string,
  init: RequestInit,
  expectedContentType: 'text/event-stream' | 'application/json',
  options?: FetchTutorRetryOptions
): Promise<Response> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const retryDelayMs = options?.retryDelayMs ?? 350;

  const firstResponse = await fetchFn(url, init);
  const contentType = (firstResponse.headers.get('content-type') ?? '').toLowerCase();

  if (firstResponse.ok && contentType.includes(expectedContentType)) {
    return firstResponse;
  }

  // Never retry intentional client validation errors (4xx JSON responses)
  if (
    firstResponse.status >= 400 &&
    firstResponse.status < 500 &&
    contentType.includes('application/json')
  ) {
    return firstResponse;
  }

  const isHtmlWakeupInterstitial =
    contentType.includes('text/html') ||
    (!contentType.includes(expectedContentType) && !contentType.includes('application/json'));
  const isTransientGatewayStatus =
    firstResponse.status === 502 ||
    firstResponse.status === 503 ||
    firstResponse.status === 504;

  if (!isHtmlWakeupInterstitial && !isTransientGatewayStatus) {
    return firstResponse;
  }

  if (init.signal?.aborted) {
    return firstResponse;
  }

  if (retryDelayMs > 0) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, retryDelayMs);
    });
  }

  if (init.signal?.aborted) {
    return firstResponse;
  }

  return fetchFn(url, init);
}

/**
 * Classifies whether a failed `/api/tutor` or `/api/tutor/stream` request should degrade
 * cleanly to our deterministic `rustc`-backed offline engine.
 */
export function isTutorOfflineOrUnavailableError(status?: number, message?: string): boolean {
  if (status === 502 || status === 503 || status === 504 || status === 429) {
    return true;
  }
  const msg = (message || '').toLowerCase();
  return (
    msg.includes('gemini_api_key') ||
    msg.includes('not configured') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('quota') ||
    msg.includes('unavailable') ||
    msg.includes('offline')
  );
}

/**
 * Client-side deterministic `rustc` fallback for `scratch-challenge` and `fix-bug`.
 */
export function buildClientOfflineDrillResponse(params: {
  mode: 'scratch-challenge' | 'fix-bug';
  activeLessonId: number;
  targetLessonIds: readonly number[];
  skillFocus?: DrillSkillFocus;
  difficulty?: DrillDifficulty;
  recentDrillTitles?: readonly string[];
}): TutorResponse {
  const drill = pickCuratedOfflineDrill({
    mode: params.mode,
    activeLessonId: params.activeLessonId,
    targetLessonIds: params.targetLessonIds,
    skillFocus: params.skillFocus,
    difficulty: params.difficulty,
    excludeTitles: params.recentDrillTitles,
  });
  return toOfflineTutorDrillResponse(drill);
}

/**
 * Delegates directly to the shared deterministic `explain-error` fallback engine
 * in `/shared/offlineFallbacks.ts` so client and server share a single source of truth.
 */
export const buildClientOfflineExplainFallback: (
  lesson: LessonSpec,
  compilerStderr?: string
) => TutorResponse = buildDeterministicExplainFallback;

/**
 * Delegates directly to the shared deterministic `check-code` fallback engine
 * in `/shared/offlineFallbacks.ts` so client and server share a single source of truth.
 */
export function buildClientOfflineCheckCodeFallback(
  params: DeterministicCheckCodeFallbackInput & {
    lesson: LessonSpec;
    code?: string;
    userCode?: string;
    rules?: CurriculumRules;
    execResult?: RustExecuteResult | null;
    executeResult?: RustExecuteResult | null;
    activeDrill?: ActiveDrillContext | null;
    activeTask?: ActiveTaskSpecContext | null;
  }
): TutorResponse {
  return buildDeterministicCheckCodeFallback(params);
}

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
  buildDeterministicQuirkFallback,
  type DeterministicCheckCodeFallbackInput,
} from '../../shared/offlineFallbacks.ts';
import { gatewayFetch } from './apiGateway.ts';

export interface FetchTutorRetryOptions {
  retryDelayMs?: number;
  retryDelaysMs?: readonly number[];
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  onWakingRetry?: (info: { attempt: number; delayMs: number; reason: string }) => void;
}

/**
 * Delegates to the unified `gatewayFetch` transport so every Tutor, Quirk, Drill, and Guide
 * request automatically inherits `X-Request-Id` tracing, HTML wake-up interstitial recovery,
 * exponential cold-start backoff, and strict 4xx JSON pass-through.
 */
export async function fetchTutorWithRetry(
  url: string,
  init: RequestInit,
  expectedContentType: 'text/event-stream' | 'application/json',
  options?: FetchTutorRetryOptions
): Promise<Response> {
  const retryDelaysMs =
    options?.retryDelaysMs ??
    (typeof options?.retryDelayMs === 'number'
      ? [options.retryDelayMs]
      : [400, 1000, 2200]);

  return gatewayFetch(url, init, {
    expectedContentType,
    retryDelaysMs,
    timeoutMs: options?.timeoutMs,
    fetchImpl: options?.fetchImpl,
    onWakingRetry: options?.onWakingRetry,
  });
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
 * Delegates directly to the shared deterministic `ask-quirk` fallback engine
 * in `/shared/offlineFallbacks.ts` so Quirk Chat stays helpful even while waking/offline.
 */
export const buildClientOfflineQuirkFallback: (
  lesson: LessonSpec,
  userQuestion: string,
  code: string
) => TutorResponse = buildDeterministicQuirkFallback;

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

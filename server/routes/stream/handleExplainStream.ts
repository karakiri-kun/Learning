import { buildExplainCacheKey } from '../../../shared/verifiers.ts';
import type { LessonSpec, TutorResponse } from '../../../shared/types.ts';
import { getCachedExplain } from '../../ai/cache.ts';
import { recordCacheHit, recordCacheMiss } from '../../ai/telemetry.ts';

export function checkExplainStreamCache(params: {
  lesson: LessonSpec;
  code: string;
  compilerStderr: string;
  rulesHash: string;
}): { cacheKey: string; cachedResponse: TutorResponse | null } {
  const cacheKey = buildExplainCacheKey({
    lessonId: params.lesson.id,
    code: params.code,
    compilerStderr: params.compilerStderr,
    rulesHash: params.rulesHash,
  });
  const cached = getCachedExplain(cacheKey);
  if (cached) {
    recordCacheHit('explain');
    return { cacheKey, cachedResponse: cached };
  }
  recordCacheMiss('explain');
  return { cacheKey, cachedResponse: null };
}

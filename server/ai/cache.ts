import { LruCache } from '../../shared/verifiers.ts';
import type { TutorResponse } from '../../shared/types.ts';

const MAX_EXPLAIN_CACHE = 80;
const EXPLAIN_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_QUIRK_CACHE = 80;
const QUIRK_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CHECK_CACHE = 80;
const CHECK_CACHE_TTL_MS = 20 * 60 * 1000;

const explainCache = new LruCache<string, TutorResponse>({
  maxSize: MAX_EXPLAIN_CACHE,
  ttlMs: EXPLAIN_CACHE_TTL_MS,
});
const quirkCache = new LruCache<string, TutorResponse>({
  maxSize: MAX_QUIRK_CACHE,
  ttlMs: QUIRK_CACHE_TTL_MS,
});
const checkCodeCache = new LruCache<string, TutorResponse>({
  maxSize: MAX_CHECK_CACHE,
  ttlMs: CHECK_CACHE_TTL_MS,
});

export function pruneExpiredTutorCaches(now = Date.now()): number {
  return (
    explainCache.pruneExpired(now) +
    quirkCache.pruneExpired(now) +
    checkCodeCache.pruneExpired(now)
  );
}

const tutorCacheSweepTimer = setInterval(() => {
  pruneExpiredTutorCaches();
}, 5 * 60 * 1000);
tutorCacheSweepTimer.unref();

export function getCachedExplain(key: string): TutorResponse | null {
  return explainCache.get(key);
}

export function setCachedExplain(key: string, value: TutorResponse): void {
  explainCache.set(key, value);
}

export function getCachedQuirk(key: string): TutorResponse | null {
  return quirkCache.get(key);
}

export function setCachedQuirk(key: string, value: TutorResponse): void {
  quirkCache.set(key, value);
}

export function getCachedCheckCode(key: string): TutorResponse | null {
  return checkCodeCache.get(key);
}

export function setCachedCheckCode(key: string, value: TutorResponse): void {
  checkCodeCache.set(key, value);
}

export function getTutorCacheStats(): {
  explain: { size: number; capacity: number };
  quirk: { size: number; capacity: number };
  checkCode: { size: number; capacity: number };
} {
  return {
    explain: { size: explainCache.size, capacity: MAX_EXPLAIN_CACHE },
    quirk: { size: quirkCache.size, capacity: MAX_QUIRK_CACHE },
    checkCode: { size: checkCodeCache.size, capacity: MAX_CHECK_CACHE },
  };
}


import type { TutorResponse } from '../../src/types/workbench.ts';

const MAX_EXPLAIN_CACHE = 80;
const EXPLAIN_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_QUIRK_CACHE = 80;
const QUIRK_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CHECK_CACHE = 80;
const CHECK_CACHE_TTL_MS = 20 * 60 * 1000;

interface CachedEntry {
  value: TutorResponse;
  storedAt: number;
}

const explainCache = new Map<string, CachedEntry>();
const quirkCache = new Map<string, CachedEntry>();
const checkCodeCache = new Map<string, CachedEntry>();

export function pruneExpiredTutorCaches(now = Date.now()): number {
  let removed = 0;
  const sweep = (cache: Map<string, CachedEntry>, ttlMs: number) => {
    for (const [k, entry] of cache) {
      if (now - entry.storedAt > ttlMs) {
        cache.delete(k);
        removed++;
      }
    }
  };
  sweep(explainCache, EXPLAIN_CACHE_TTL_MS);
  sweep(quirkCache, QUIRK_CACHE_TTL_MS);
  sweep(checkCodeCache, CHECK_CACHE_TTL_MS);
  return removed;
}

const tutorCacheSweepTimer = setInterval(() => {
  pruneExpiredTutorCaches();
}, 5 * 60 * 1000);
tutorCacheSweepTimer.unref();

function getFromLru(
  cache: Map<string, CachedEntry>,
  key: string,
  ttlMs: number
): TutorResponse | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.storedAt > ttlMs) {
    cache.delete(key);
    return null;
  }
  cache.delete(key);
  cache.set(key, hit);
  return hit.value;
}

function setInLru(
  cache: Map<string, CachedEntry>,
  key: string,
  value: TutorResponse,
  maxSize: number
): void {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, { value, storedAt: Date.now() });
  if (cache.size > maxSize) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

export function getCachedExplain(key: string): TutorResponse | null {
  return getFromLru(explainCache, key, EXPLAIN_CACHE_TTL_MS);
}

export function setCachedExplain(key: string, value: TutorResponse): void {
  setInLru(explainCache, key, value, MAX_EXPLAIN_CACHE);
}

export function getCachedQuirk(key: string): TutorResponse | null {
  return getFromLru(quirkCache, key, QUIRK_CACHE_TTL_MS);
}

export function setCachedQuirk(key: string, value: TutorResponse): void {
  setInLru(quirkCache, key, value, MAX_QUIRK_CACHE);
}

export function getCachedCheckCode(key: string): TutorResponse | null {
  return getFromLru(checkCodeCache, key, CHECK_CACHE_TTL_MS);
}

export function setCachedCheckCode(key: string, value: TutorResponse): void {
  setInLru(checkCodeCache, key, value, MAX_CHECK_CACHE);
}

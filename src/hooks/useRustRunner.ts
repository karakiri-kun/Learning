import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { gatewayFetch } from '../utils/apiGateway';
import { normalizeRustCacheKey } from '../utils/codeCacheKey';
import {
  loadPersistentExecCache,
  putPersistentExecBatch,
  putPersistentExecEntry,
} from '../utils/execCacheDb';
import { clampClientOutput, executeRustWithFallback } from '../utils/rustExecuteClient';
import type { RustExecuteResult } from '../types/workbench';

const EXEC_CACHE_SESSION_KEY = 'rbw.execCache.v2';
const MAX_CLIENT_EXEC_CACHE = 80;
const SESSION_FLUSH_DELAY_MS = 400;

type CachedExecEntry = Pick<RustExecuteResult, 'success' | 'stdout' | 'stderr'>;

/**
 * Builds an edition-scoped client execution cache key so switching Rust editions
 * (e.g. 2021 -> 2024) never serves stale cached stdout/stderr from a prior edition.
 */
export function buildClientExecCacheKey(edition: string | undefined, code: string): string {
  const normalizedCode = normalizeRustCacheKey(code);
  if (!normalizedCode) return '';
  const safeEdition = (edition ?? '2021').trim() || '2021';
  return `${safeEdition}|${normalizedCode}`;
}

function loadExecCacheFromSession(): Map<string, CachedExecEntry> {
  const map = new Map<string, CachedExecEntry>();
  if (typeof window === 'undefined') return map;
  try {
    const raw = window.sessionStorage.getItem(EXEC_CACHE_SESSION_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return map;
    for (const item of parsed) {
      if (
        Array.isArray(item) &&
        typeof item[0] === 'string' &&
        item[0].includes('|') &&
        item[1] &&
        typeof item[1] === 'object'
      ) {
        const entry = item[1] as Partial<CachedExecEntry>;
        if (
          typeof entry.success === 'boolean' &&
          typeof entry.stdout === 'string' &&
          typeof entry.stderr === 'string'
        ) {
          map.set(item[0], {
            success: entry.success,
            stdout: entry.stdout,
            stderr: entry.stderr,
          });
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

function saveExecCacheToSession(map: Map<string, CachedExecEntry>): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(EXEC_CACHE_SESSION_KEY, JSON.stringify([...map.entries()]));
  } catch {
    // QuotaExceededError recovery: drop oldest half of cached runs and retry once
    const pruneCount = Math.max(1, Math.ceil(map.size / 2));
    let removed = 0;
    for (const key of map.keys()) {
      map.delete(key);
      removed++;
      if (removed >= pruneCount) break;
    }
    try {
      window.sessionStorage.setItem(EXEC_CACHE_SESSION_KEY, JSON.stringify([...map.entries()]));
    } catch {
      // ignore persistent quota restrictions
    }
  }
}

interface UseRustRunnerParams {
  latestCodeRef: MutableRefObject<string>;
  rustEdition?: string;
  onBeforeRun: () => void;
  onAfterRun: (
    codeRan: string,
    result: RustExecuteResult,
    meta?: { external?: boolean }
  ) => void;
}

export function useRustRunner({
  latestCodeRef,
  rustEdition = '2021',
  onBeforeRun,
  onAfterRun,
}: UseRustRunnerParams) {
  const [executeResult, setExecuteResult] = useState<RustExecuteResult | null>(null);
  const [lastCompiledCode, setLastCompiledCode] = useState<string | null>(null);
  const [isRunningRust, setIsRunningRust] = useState<boolean>(false);
  const [runSeq, setRunSeq] = useState<number>(0);

  // Lazy ref initialization: avoids synchronous sessionStorage.getItem + JSON.parse on every render
  const execCacheRef = useRef<Map<string, CachedExecEntry> | null>(null);
  const getExecCache = useCallback((): Map<string, CachedExecEntry> => {
    if (execCacheRef.current === null) {
      execCacheRef.current = loadExecCacheFromSession();
    }
    return execCacheRef.current;
  }, []);

  const rustEditionRef = useRef<string>(rustEdition);
  rustEditionRef.current = rustEdition;

  const warmedSnippetsRef = useRef<Set<string>>(new Set());
  const warmInFlightRef = useRef<Set<string>>(new Set());
  const rustAbortRef = useRef<AbortController | null>(null);
  const cacheDirtyRef = useRef<boolean>(false);
  const flushTimerRef = useRef<number | null>(null);

  const onBeforeRunRef = useRef(onBeforeRun);
  onBeforeRunRef.current = onBeforeRun;
  const onAfterRunRef = useRef(onAfterRun);
  onAfterRunRef.current = onAfterRun;

  // Background IndexedDB hydration on mount: restores cross-session 0 ms compile cache
  useEffect(() => {
    let canceled = false;
    void loadPersistentExecCache().then((records) => {
      if (canceled || records.length === 0) return;
      const map = getExecCache();
      for (const rec of records) {
        if (!map.has(rec.key)) {
          map.set(rec.key, {
            success: rec.success,
            stdout: clampClientOutput(rec.stdout),
            stderr: clampClientOutput(rec.stderr),
          });
        }
      }
      while (map.size > MAX_CLIENT_EXEC_CACHE) {
        const oldest = map.keys().next().value;
        if (oldest === undefined) break;
        map.delete(oldest);
      }
    });
    return () => {
      canceled = true;
    };
  }, [getExecCache]);

  const flushExecCacheNow = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (!cacheDirtyRef.current || execCacheRef.current === null) return;
    cacheDirtyRef.current = false;
    saveExecCacheToSession(execCacheRef.current);
  }, []);

  const scheduleExecCacheFlush = useCallback(() => {
    cacheDirtyRef.current = true;
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
    }
    flushTimerRef.current = window.setTimeout(() => {
      flushTimerRef.current = null;
      if (!cacheDirtyRef.current || execCacheRef.current === null) return;
      cacheDirtyRef.current = false;
      saveExecCacheToSession(execCacheRef.current);
    }, SESSION_FLUSH_DELAY_MS);
  }, []);

  useEffect(() => {
    window.addEventListener('pagehide', flushExecCacheNow);
    window.addEventListener('beforeunload', flushExecCacheNow);
    return () => {
      rustAbortRef.current?.abort();
      flushExecCacheNow();
      window.removeEventListener('pagehide', flushExecCacheNow);
      window.removeEventListener('beforeunload', flushExecCacheNow);
    };
  }, [flushExecCacheNow]);

  const storeClientExecCache = useCallback(
    (code: string, res: RustExecuteResult) => {
      if (res.error) return;
      const effectiveEdition = res.edition ?? rustEditionRef.current;
      const key = buildClientExecCacheKey(effectiveEdition, code);
      if (!key) return;
      const clampedStdout = clampClientOutput(res.stdout);
      const clampedStderr = clampClientOutput(res.stderr);
      const map = getExecCache();
      if (map.has(key)) map.delete(key);
      map.set(key, {
        success: res.success,
        stdout: clampedStdout,
        stderr: clampedStderr,
      });
      if (map.size > MAX_CLIENT_EXEC_CACHE) {
        const oldest = map.keys().next().value;
        if (oldest !== undefined) map.delete(oldest);
      }
      scheduleExecCacheFlush();
      void putPersistentExecEntry({
        key,
        success: res.success,
        stdout: clampedStdout,
        stderr: clampedStderr,
        edition: effectiveEdition,
        backend: res.backend,
      });
    },
    [getExecCache, scheduleExecCacheFlush]
  );

  const applyExternalExecResult = useCallback(
    (codeRan: string, result: RustExecuteResult) => {
      storeClientExecCache(codeRan, result);
      setExecuteResult(result);
      setLastCompiledCode(result.error ? null : codeRan);
      setRunSeq((n) => n + 1);
      onAfterRunRef.current(codeRan, result, { external: true });
    },
    [storeClientExecCache]
  );

  const clearExecution = useCallback(() => {
    rustAbortRef.current?.abort();
    setIsRunningRust(false);
    setExecuteResult(null);
    setLastCompiledCode(null);
  }, []);

  /**
   * Push-back pre-warmer: asks `/api/rust/warm` with `hydrate: true` so compiled starter/step
   * snippets flow right back into the browser's persistent IndexedDB + memory cache (0 ms runs).
   */
  const warmSnippetsOnServer = useCallback(
    (codes: string[]) => {
      const cache = getExecCache();
      const edition = rustEditionRef.current;
      const freshEntries: Array<{ code: string; key: string }> = [];
      for (const c of codes) {
        const key = buildClientExecCacheKey(edition, c);
        if (
          !key ||
          cache.has(key) ||
          warmedSnippetsRef.current.has(key) ||
          warmInFlightRef.current.has(key)
        ) {
          continue;
        }
        warmInFlightRef.current.add(key);
        freshEntries.push({ code: c, key });
        if (freshEntries.length >= 4) break;
      }
      if (freshEntries.length === 0) return;

      gatewayFetch(
        '/api/rust/warm',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ codes: freshEntries.map((e) => e.code), hydrate: true }),
        },
        {
          expectedContentType: 'application/json',
          retryDelaysMs: [],
          timeoutMs: 8_000,
        }
      )
        .then(async (res) => {
          if (!res.ok) return;
          const warmed = warmedSnippetsRef.current;
          for (const { key } of freshEntries) {
            warmed.add(key);
            if (warmed.size > 64) {
              const oldest = warmed.values().next().value;
              if (oldest !== undefined) warmed.delete(oldest);
            }
          }

          const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
          if (!contentType.includes('application/json')) return;
          const payload = (await res.json().catch(() => null)) as {
            results?: Array<{
              code?: string;
              success?: boolean;
              stdout?: string;
              stderr?: string;
              edition?: string;
              backend?: string;
            }>;
          } | null;

          if (!payload || !Array.isArray(payload.results) || payload.results.length === 0) return;
          const map = getExecCache();
          const dbBatch: Array<{
            key: string;
            success: boolean;
            stdout: string;
            stderr: string;
            edition?: string;
            backend?: string;
          }> = [];

          for (const item of payload.results) {
            if (typeof item.code !== 'string' || typeof item.success !== 'boolean') continue;
            const effEdition =
              typeof item.edition === 'string' && /^\d{4}$/.test(item.edition)
                ? item.edition
                : rustEditionRef.current;
            const key = buildClientExecCacheKey(effEdition, item.code);
            if (!key) continue;
            const stdout = clampClientOutput(typeof item.stdout === 'string' ? item.stdout : '');
            const stderr = clampClientOutput(typeof item.stderr === 'string' ? item.stderr : '');
            map.set(key, { success: item.success, stdout, stderr });
            dbBatch.push({
              key,
              success: item.success,
              stdout,
              stderr,
              edition: effEdition,
              backend: item.backend,
            });
          }

          while (map.size > MAX_CLIENT_EXEC_CACHE) {
            const oldest = map.keys().next().value;
            if (oldest === undefined) break;
            map.delete(oldest);
          }
          if (dbBatch.length > 0) {
            scheduleExecCacheFlush();
            void putPersistentExecBatch(dbBatch);
          }
        })
        .catch(() => {
          // non-fatal background optimization; keys remain eligible for retry later
        })
        .finally(() => {
          for (const { key } of freshEntries) {
            warmInFlightRef.current.delete(key);
          }
        });
    },
    [getExecCache, scheduleExecCacheFlush]
  );

  // Stable across every keystroke (reads latestCodeRef.current)
  const runRust = useCallback(async () => {
    const codeToRun = latestCodeRef.current;
    const cacheKey = buildClientExecCacheKey(rustEditionRef.current, codeToRun);
    const cache = getExecCache();

    // 1. Instant 0 ms edition-scoped client-side LRU cache hit (persisted in IndexedDB + sessionStorage)
    const cachedHit = cacheKey ? cache.get(cacheKey) : undefined;
    if (cachedHit && cacheKey) {
      rustAbortRef.current?.abort();
      rustAbortRef.current = null;
      setIsRunningRust(false);
      cache.delete(cacheKey);
      cache.set(cacheKey, cachedHit);
      const instantResult: RustExecuteResult = {
        ...cachedHit,
        durationMs: 0,
        cached: true,
        edition: rustEditionRef.current,
      };
      onBeforeRunRef.current();
      setExecuteResult(instantResult);
      setLastCompiledCode(codeToRun);
      setRunSeq((n) => n + 1);
      onAfterRunRef.current(codeToRun, instantResult);
      return;
    }

    rustAbortRef.current?.abort();
    const controller = new AbortController();
    rustAbortRef.current = controller;

    setIsRunningRust(true);
    onBeforeRunRef.current();

    try {
      const finalResult = await executeRustWithFallback(codeToRun, controller.signal);
      if (controller.signal.aborted) return;
      storeClientExecCache(codeToRun, finalResult);
      setExecuteResult(finalResult);
      setLastCompiledCode(finalResult.error ? null : codeToRun);
      setRunSeq((n) => n + 1);
      onAfterRunRef.current(codeToRun, finalResult);
    } catch (err) {
      if (controller.signal.aborted) return;
      setExecuteResult({
        success: false,
        stdout: '',
        stderr: '',
        durationMs: 0,
        error:
          err instanceof Error
            ? `Unable to reach the Rust compiler service: ${err.message}`
            : 'Unable to reach the Rust compiler service.',
      });
      setLastCompiledCode(null);
      setRunSeq((n) => n + 1);
    } finally {
      if (!controller.signal.aborted) {
        setIsRunningRust(false);
      }
    }
  }, [getExecCache, latestCodeRef, storeClientExecCache]);

  return useMemo(
    () => ({
      executeResult,
      lastCompiledCode,
      isRunningRust,
      runSeq,
      runRust,
      clearExecution,
      applyExternalExecResult,
      warmSnippetsOnServer,
    }),
    [
      executeResult,
      lastCompiledCode,
      isRunningRust,
      runSeq,
      runRust,
      clearExecution,
      applyExternalExecResult,
      warmSnippetsOnServer,
    ]
  );
}

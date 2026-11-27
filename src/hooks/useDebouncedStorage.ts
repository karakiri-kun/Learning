import { useEffect, useRef, useState } from 'react';

interface StorageOptions<T> {
  delayMs?: number;
  parse?: (raw: unknown) => T | null;
  syncAcrossTabs?: boolean;
  onQuotaExceeded?: () => void;
}

/**
 * Safe localStorage state hook with optional write debouncing (removes synchronous
 * JSON serialization from typing hot paths), pagehide flush, quota-error hook,
 * and echo-free cross-tab sync.
 */
export function useDebouncedLocalStorage<T>(
  key: string,
  fallback: T,
  options?: StorageOptions<T>
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const delayMs = options?.delayMs ?? 0;
  const syncAcrossTabs = options?.syncAcrossTabs ?? true;
  const parseRef = useRef(options?.parse);
  parseRef.current = options?.parse;
  const onQuotaExceededRef = useRef(options?.onQuotaExceeded);
  onQuotaExceededRef.current = options?.onQuotaExceeded;

  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as unknown;
      if (parseRef.current) {
        const validated = parseRef.current(parsed);
        return validated !== null ? validated : fallback;
      }
      return parsed as T;
    } catch {
      return fallback;
    }
  });

  const latestValueRef = useRef<T>(value);
  latestValueRef.current = value;
  const dirtyRef = useRef(false);
  const isFirstRenderRef = useRef(true);
  const fromStorageEventRef = useRef(false);

  const flushNow = () => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    try {
      window.localStorage.setItem(key, JSON.stringify(latestValueRef.current));
    } catch {
      // Trigger optional pruning callback (e.g., trim oldest history) and retry once
      if (onQuotaExceededRef.current) {
        try {
          onQuotaExceededRef.current();
          window.localStorage.setItem(key, JSON.stringify(latestValueRef.current));
        } catch {
          // Ignore persistent quota or private-mode restrictions
        }
      }
    }
  };

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    // Never write back a state update that originated from another tab's storage event
    if (fromStorageEventRef.current) {
      fromStorageEventRef.current = false;
      dirtyRef.current = false;
      return;
    }
    dirtyRef.current = true;
    if (delayMs <= 0) {
      flushNow();
      return;
    }
    const timer = window.setTimeout(flushNow, delayMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, value, delayMs]);

  // Flush any pending debounced write before page unload / visibility hide
  useEffect(() => {
    const onHide = () => flushNow();
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onHide);
    return () => {
      flushNow();
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const fallbackRef = useRef<T>(fallback);
  fallbackRef.current = fallback;

  // Echo-free cross-tab synchronization (opt-out for live code buffers to avoid mid-typing clobbers)
  useEffect(() => {
    if (!syncAcrossTabs) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== key) return;
      if (event.newValue === null) {
        dirtyRef.current = false;
        fromStorageEventRef.current = true;
        setValue(fallbackRef.current);
        return;
      }
      try {
        const parsed = JSON.parse(event.newValue) as unknown;
        const next = parseRef.current ? parseRef.current(parsed) : (parsed as T);
        if (next !== null) {
          dirtyRef.current = false;
          fromStorageEventRef.current = true;
          setValue(next);
        }
      } catch {
        // ignore malformed cross-tab value
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, syncAcrossTabs]);

  return [value, setValue];
}

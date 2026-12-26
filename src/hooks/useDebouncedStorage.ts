import { useEffect, useRef, useState } from 'react';

interface StorageOptions<T> {
  delayMs?: number;
  parse?: (raw: unknown) => T | null;
  syncAcrossTabs?: boolean;
  onQuotaExceeded?: () => void;
}

export interface DebouncedStorageController<T> {
  schedule: (nextValue: T, delayMs: number) => void;
  markClean: () => void;
  flushNow: () => void;
  attachFlushListeners: (target: Pick<Window, 'addEventListener' | 'removeEventListener'>) => () => void;
  dispose: () => void;
}

/**
 * Pure controller backing `useDebouncedLocalStorage`: batches JSON serialization off
 * main-thread interaction paths and guarantees synchronous flush on `pagehide`,
 * `beforeunload`, and unmount so zero learner data is lost on tab close.
 */
export function createDebouncedStorageController<T>(params: {
  key: string;
  initialValue: T;
  getStorage: () => Pick<Storage, 'setItem'>;
  getOnQuotaExceeded?: () => (() => void) | undefined;
}): DebouncedStorageController<T> {
  let latestValue = params.initialValue;
  let dirty = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const clearPendingTimer = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const flushNow = () => {
    clearPendingTimer();
    if (!dirty) return;
    dirty = false;
    const storage = params.getStorage();
    try {
      storage.setItem(params.key, JSON.stringify(latestValue));
    } catch {
      const onQuota = params.getOnQuotaExceeded?.();
      if (onQuota) {
        try {
          onQuota();
          storage.setItem(params.key, JSON.stringify(latestValue));
        } catch {
          // Ignore persistent quota or private-mode restrictions
        }
      }
    }
  };

  return {
    schedule(nextValue: T, delayMs: number) {
      latestValue = nextValue;
      dirty = true;
      clearPendingTimer();
      if (delayMs <= 0) {
        flushNow();
        return;
      }
      timerId = setTimeout(flushNow, delayMs);
    },
    markClean() {
      dirty = false;
      clearPendingTimer();
    },
    flushNow,
    attachFlushListeners(target) {
      const onHide = () => flushNow();
      target.addEventListener('pagehide', onHide);
      target.addEventListener('beforeunload', onHide);
      return () => {
        flushNow();
        target.removeEventListener('pagehide', onHide);
        target.removeEventListener('beforeunload', onHide);
      };
    },
    dispose() {
      flushNow();
    },
  };
}

/**
 * Safe localStorage state hook with optional write debouncing (removes synchronous
 * JSON serialization from typing hot paths), pagehide/beforeunload flush, quota-error hook,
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

  const controllerRef = useRef<DebouncedStorageController<T> | null>(null);
  const controllerKeyRef = useRef<string>(key);
  if (!controllerRef.current || controllerKeyRef.current !== key) {
    controllerRef.current?.dispose();
    controllerKeyRef.current = key;
    controllerRef.current = createDebouncedStorageController<T>({
      key,
      initialValue: value,
      getStorage: () => window.localStorage,
      getOnQuotaExceeded: () => onQuotaExceededRef.current,
    });
  }

  const isFirstRenderRef = useRef(true);
  const fromStorageEventRef = useRef(false);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (fromStorageEventRef.current) {
      fromStorageEventRef.current = false;
      controllerRef.current?.markClean();
      return;
    }
    controllerRef.current?.schedule(value, delayMs);
  }, [key, value, delayMs]);

  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    return controller.attachFlushListeners(window);
  }, [key]);

  const fallbackRef = useRef<T>(fallback);
  fallbackRef.current = fallback;

  // Echo-free cross-tab synchronization (opt-out for live code buffers to avoid mid-typing clobbers)
  useEffect(() => {
    if (!syncAcrossTabs) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== key) return;
      if (event.newValue === null) {
        controllerRef.current?.markClean();
        fromStorageEventRef.current = true;
        setValue(fallbackRef.current);
        return;
      }
      try {
        const parsed = JSON.parse(event.newValue) as unknown;
        const next = parseRef.current ? parseRef.current(parsed) : (parsed as T);
        if (next !== null) {
          controllerRef.current?.markClean();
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

import { useCallback, useEffect, useRef } from 'react';

export interface RuntimeActionQueue<T> {
  enqueue: (fn: (live: T) => void) => void;
  waitFor: (timeoutMs?: number) => Promise<T>;
  flush: (live: T) => void;
  getPendingCount: () => number;
  clear: () => void;
}

interface PendingWaiter<T> {
  resolve: (live: T) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout> | null;
}

const DEFAULT_WAIT_TIMEOUT_MS = 15_000;

export function createRuntimeActionQueue<T>(options: {
  runtimeName: string;
  getLive: () => T | null;
  onRequest: () => void;
}): RuntimeActionQueue<T> {
  const { runtimeName, getLive, onRequest } = options;
  let pendingActions: Array<(live: T) => void> = [];
  let waiters: Array<PendingWaiter<T>> = [];

  const enqueue = (fn: (live: T) => void): void => {
    onRequest();
    const live = getLive();
    if (live !== null) {
      fn(live);
      return;
    }
    pendingActions.push(fn);
  };

  const waitFor = (timeoutMs = DEFAULT_WAIT_TIMEOUT_MS): Promise<T> => {
    onRequest();
    const live = getLive();
    if (live !== null) {
      return Promise.resolve(live);
    }
    return new Promise<T>((resolve, reject) => {
      const waiter: PendingWaiter<T> = { resolve, reject, timer: null };
      if (timeoutMs > 0) {
        waiter.timer = setTimeout(() => {
          waiters = waiters.filter((w) => w !== waiter);
          reject(new Error(`${runtimeName} did not load within ${timeoutMs}ms`));
        }, timeoutMs);
      }
      waiters.push(waiter);
    });
  };

  const flush = (live: T): void => {
    if (pendingActions.length > 0) {
      const actionsToRun = pendingActions;
      pendingActions = [];
      for (const action of actionsToRun) {
        action(live);
      }
    }
    if (waiters.length > 0) {
      const waitersToResolve = waiters;
      waiters = [];
      for (const waiter of waitersToResolve) {
        if (waiter.timer !== null) clearTimeout(waiter.timer);
        waiter.resolve(live);
      }
    }
  };

  const getPendingCount = (): number => pendingActions.length + waiters.length;

  const clear = (): void => {
    pendingActions = [];
    const waitersToClear = waiters;
    waiters = [];
    for (const waiter of waitersToClear) {
      if (waiter.timer !== null) clearTimeout(waiter.timer);
    }
  };

  return { enqueue, waitFor, flush, getPendingCount, clear };
}

export function useRuntimeActionQueue<T>(options: {
  runtimeName: string;
  live: T | null;
  liveRef: { current: T | null };
  onRequest: () => void;
}) {
  const { runtimeName, live, liveRef, onRequest } = options;
  const onRequestRef = useRef(onRequest);
  onRequestRef.current = onRequest;

  const queueRef = useRef<RuntimeActionQueue<T> | null>(null);
  if (!queueRef.current) {
    queueRef.current = createRuntimeActionQueue<T>({
      runtimeName,
      getLive: () => liveRef.current,
      onRequest: () => onRequestRef.current(),
    });
  }

  useEffect(() => {
    if (live) queueRef.current?.flush(live);
  }, [live]);

  useEffect(() => {
    const q = queueRef.current;
    return () => {
      q?.clear();
    };
  }, []);

  const enqueue = useCallback((fn: (runtime: T) => void) => {
    queueRef.current?.enqueue(fn);
  }, []);

  const waitFor = useCallback(
    (timeoutMs?: number) => queueRef.current!.waitFor(timeoutMs),
    []
  );

  return { enqueue, waitFor };
}

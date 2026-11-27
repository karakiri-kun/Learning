interface CoalescedJob<T> {
  promise: Promise<T>;
  controller: AbortController;
  activeWaiters: number;
}

const tutorInFlight = new Map<string, CoalescedJob<unknown>>();

/**
 * Reference-counted coalescing for concurrent tutor jobs:
 * - Rapid duplicate callers share one upstream Gemini call instead of double-billing tokens.
 * - If Caller A disconnects while Caller B is still waiting, Caller A exits immediately while
 *   the shared job keeps running for Caller B.
 * - Only when ALL waiters disconnect (`activeWaiters === 0`) is `sharedSignal` aborted.
 */
export function coalesceTutorJob<T>(
  key: string,
  work: (sharedSignal: AbortSignal) => Promise<T>,
  callerSignal?: AbortSignal
): Promise<T> {
  if (callerSignal?.aborted) {
    return Promise.reject(new Error('CLIENT_ABORTED'));
  }

  let job = tutorInFlight.get(key) as CoalescedJob<T> | undefined;
  if (!job) {
    const controller = new AbortController();
    const created: CoalescedJob<T> = {
      controller,
      activeWaiters: 0,
      promise: undefined as unknown as Promise<T>,
    };
    created.promise = Promise.resolve()
      .then(() => work(controller.signal))
      .finally(() => {
        if (tutorInFlight.get(key) === created) {
          tutorInFlight.delete(key);
        }
      });
    // Prevent unhandled rejection if every caller aborts before the shared promise settles
    created.promise.catch(() => {});
    tutorInFlight.set(key, created as CoalescedJob<unknown>);
    job = created;
  }

  job.activeWaiters++;
  const activeJob = job;

  if (!callerSignal) {
    return activeJob.promise.finally(() => {
      activeJob.activeWaiters = Math.max(0, activeJob.activeWaiters - 1);
    });
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      activeJob.activeWaiters = Math.max(0, activeJob.activeWaiters - 1);
      if (activeJob.activeWaiters === 0) {
        activeJob.controller.abort();
      }
      reject(new Error('CLIENT_ABORTED'));
    };

    callerSignal.addEventListener('abort', onAbort, { once: true });

    activeJob.promise.then(
      (val) => {
        if (settled) return;
        settled = true;
        callerSignal.removeEventListener('abort', onAbort);
        activeJob.activeWaiters = Math.max(0, activeJob.activeWaiters - 1);
        resolve(val);
      },
      (err) => {
        if (settled) return;
        settled = true;
        callerSignal.removeEventListener('abort', onAbort);
        activeJob.activeWaiters = Math.max(0, activeJob.activeWaiters - 1);
        reject(err);
      }
    );
  });
}

export type StreamFanoutEvent = Record<string, unknown>;

const MAX_REPLAY_TEXT_CHARS = 65_536;

interface CoalescedStreamJob {
  controller: AbortController;
  subscribers: Set<(event: StreamFanoutEvent) => void>;
  latestStatus: StreamFanoutEvent | null;
  latestExec: StreamFanoutEvent | null;
  accumulatedChunkText: string;
  terminalEvent: StreamFanoutEvent | null;
  done: boolean;
}

const streamInFlight = new Map<string, CoalescedStreamJob>();

export function getCoalescedInFlightCounts(): { tutor: number; stream: number } {
  return {
    tutor: tutorInFlight.size,
    stream: streamInFlight.size,
  };
}

function safeNotify(
  fn: (event: StreamFanoutEvent) => void,
  event: StreamFanoutEvent
): void {
  try {
    fn(event);
  } catch {
    // Isolate a throwing subscriber so it cannot starve other coalesced callers or leak keys
  }
}

/**
 * Reference-counted single-flight fan-out for identical uncached SSE streams:
 * - Concurrent identical callers share ONE upstream Gemini stream.
 * - Pre-aborted callers exit BEFORE registering any job so `streamInFlight` can never deadlock.
 * - Adjacent `chunk` events are merged into a single rolling text buffer (O(1) objects,
 *   zero truncation even on streams emitting 300+ small tokens, bounded at 64 KB).
 * - Late joiners immediately replay latest `exec`, latest `status`, and the full aggregated
 *   chunk text (or terminal event) before receiving live events.
 * - Upstream aborts ONLY when every connected subscriber disconnects.
 */
export function runCoalescedStreamJob(
  key: string | null,
  subscriber: (event: StreamFanoutEvent) => void,
  callerSignal: AbortSignal,
  producer: (
    emit: (event: StreamFanoutEvent) => void,
    sharedSignal: AbortSignal
  ) => Promise<void>
): Promise<void> {
  if (callerSignal.aborted) {
    return Promise.resolve();
  }

  if (!key) {
    return producer((event) => safeNotify(subscriber, event), callerSignal);
  }

  let job = streamInFlight.get(key);
  let shouldStartProducer = false;
  if (!job) {
    const controller = new AbortController();
    const created: CoalescedStreamJob = {
      controller,
      subscribers: new Set(),
      latestStatus: null,
      latestExec: null,
      accumulatedChunkText: '',
      terminalEvent: null,
      done: false,
    };
    streamInFlight.set(key, created);
    job = created;
    shouldStartProducer = true;
  }

  const activeJob = job;

  return new Promise<void>((resolve) => {
    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      callerSignal.removeEventListener('abort', onAbort);
      activeJob.subscribers.delete(wrappedSub);
      resolve();
    };

    const wrappedSub = (event: StreamFanoutEvent) => {
      if (event.type === '__stream_end__') {
        cleanup();
        return;
      }
      safeNotify(subscriber, event);
      if (event.type === 'done' || event.type === 'error') {
        cleanup();
      }
    };

    const onAbort = () => {
      activeJob.subscribers.delete(wrappedSub);
      if (activeJob.subscribers.size === 0 && !activeJob.done) {
        activeJob.controller.abort();
      }
      cleanup();
    };

    callerSignal.addEventListener('abort', onAbort, { once: true });

    // Replay compact state to newly coalesced subscriber (O(1) replay events, zero chunk loss)
    if (activeJob.latestExec && !callerSignal.aborted) {
      safeNotify(subscriber, activeJob.latestExec);
    }
    if (activeJob.latestStatus && !callerSignal.aborted) {
      safeNotify(subscriber, activeJob.latestStatus);
    }
    if (activeJob.accumulatedChunkText && !callerSignal.aborted) {
      safeNotify(subscriber, { type: 'chunk', text: activeJob.accumulatedChunkText });
    }

    if (activeJob.terminalEvent) {
      if (!callerSignal.aborted) {
        safeNotify(subscriber, activeJob.terminalEvent);
      }
      cleanup();
      return;
    }

    if (activeJob.done) {
      cleanup();
      return;
    }

    if (callerSignal.aborted) {
      if (shouldStartProducer && streamInFlight.get(key) === activeJob) {
        activeJob.done = true;
        streamInFlight.delete(key);
      }
      cleanup();
      return;
    }

    activeJob.subscribers.add(wrappedSub);

    if (shouldStartProducer) {
      const emit = (event: StreamFanoutEvent) => {
        if (event.type === 'reset') {
          activeJob.accumulatedChunkText = '';
        } else if (event.type === 'done' || event.type === 'error') {
          activeJob.terminalEvent = event;
          activeJob.done = true;
          if (streamInFlight.get(key) === activeJob) {
            streamInFlight.delete(key);
          }
        } else if (event.type === 'status') {
          activeJob.latestStatus = event;
        } else if (event.type === 'exec') {
          activeJob.latestExec = event;
        } else if (event.type === 'chunk' && typeof event.text === 'string') {
          if (activeJob.accumulatedChunkText.length < MAX_REPLAY_TEXT_CHARS) {
            const room = MAX_REPLAY_TEXT_CHARS - activeJob.accumulatedChunkText.length;
            activeJob.accumulatedChunkText += event.text.slice(0, room);
          }
        }
        for (const sub of [...activeJob.subscribers]) {
          safeNotify(sub, event);
        }
      };

      void Promise.resolve()
        .then(() => producer(emit, activeJob.controller.signal))
        .catch((err) => {
          if (!activeJob.terminalEvent && !activeJob.controller.signal.aborted) {
            const message =
              err instanceof Error && err.message.trim()
                ? err.message
                : 'Stream terminated unexpectedly. Please retry.';
            emit({ type: 'error', error: message });
          }
        })
        .finally(() => {
          activeJob.done = true;
          if (streamInFlight.get(key) === activeJob) {
            streamInFlight.delete(key);
          }
          for (const sub of [...activeJob.subscribers]) {
            safeNotify(sub, { type: '__stream_end__' });
          }
          activeJob.subscribers.clear();
        });
    }
  });
}

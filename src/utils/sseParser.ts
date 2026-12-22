/**
 * Strips the lightweight delimited header markers while SSE tokens are actively streaming
 * so the learner sees clean plain-English prose appear word by word.
 */
export function cleanStreamingPreview(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter(
      (line) => !/^(?:TITLE|VERDICT|CITATIONS|CHECKS|HINTS|FOLLOWUPS):/i.test(line.trim())
    )
    .join('\n')
    .trim();
}

export interface RafTextFlusher {
  schedule: (nextValue: string) => void;
  flushNow: (nextValue: string) => void;
  cancel: () => void;
}

/**
 * Coalesces high-frequency streaming token updates into at most one React state
 * commit per animation frame (~60fps) while preserving instant synchronous reset/completion.
 */
export function createRafTextFlusher(
  onFlush: (value: string) => void,
  scheduleFrame?: (cb: () => void) => number,
  cancelFrame?: (id: number) => void
): RafTextFlusher {
  const request =
    scheduleFrame ??
    (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
      ? (cb: () => void) => window.requestAnimationFrame(cb)
      : (cb: () => void) => setTimeout(cb, 16) as unknown as number);
  const cancelFn =
    cancelFrame ??
    (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function'
      ? (id: number) => window.cancelAnimationFrame(id)
      : (id: number) => clearTimeout(id as unknown as ReturnType<typeof setTimeout>));

  let frameId: number | null = null;
  let pendingValue: string | null = null;

  return {
    schedule(nextValue: string) {
      pendingValue = nextValue;
      if (frameId === null) {
        frameId = request(() => {
          frameId = null;
          const value = pendingValue;
          pendingValue = null;
          if (value !== null) {
            onFlush(value);
          }
        });
      }
    },
    flushNow(nextValue: string) {
      if (frameId !== null) {
        cancelFn(frameId);
        frameId = null;
      }
      pendingValue = null;
      onFlush(nextValue);
    },
    cancel() {
      if (frameId !== null) {
        cancelFn(frameId);
        frameId = null;
      }
      pendingValue = null;
    },
  };
}

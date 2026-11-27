/**
 * Pure, spec-compliant SSE frame parser supporting both LF (`\n\n`) and CRLF (`\r\n\r\n`),
 * multi-line `data:` payloads, and trailing-frame flush on EOF.
 */
export function parseSseFrame(rawFrame: string): string | null {
  const lines = rawFrame.split(/\r?\n/);
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith('data:')) {
      const value = line.slice(5);
      dataLines.push(value.startsWith(' ') ? value.slice(1) : value);
    }
  }
  if (dataLines.length === 0) return null;
  const joined = dataLines.join('\n').trim();
  return joined.length > 0 ? joined : null;
}

export function extractSseEvents(buffer: string): {
  events: string[];
  remainder: string;
} {
  const parts = buffer.split(/\r?\n\r?\n/);
  const remainder = parts.pop() ?? '';
  const events: string[] = [];
  for (const part of parts) {
    const payload = parseSseFrame(part);
    if (payload !== null) {
      events.push(payload);
    }
  }
  return { events, remainder };
}

export function drainSseRemainder(remainder: string): string[] {
  const trimmed = remainder.trim();
  if (!trimmed) return [];
  const payload = parseSseFrame(trimmed);
  return payload !== null ? [payload] : [];
}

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

export interface ConsumeSseStreamOptions {
  body: ReadableStream<Uint8Array>;
  signal?: AbortSignal;
  /**
   * Called for each decoded `data:` frame. Return `true` to stop reading early.
   */
  onFrame: (rawFrame: string) => boolean | void;
}

/**
 * Unified client-side SSE stream reader that handles chunked UTF-8 decoding,
 * `extractSseEvents`, `drainSseRemainder` on EOF, and reader cancellation cleanup.
 */
export async function consumeSseStream({
  body,
  signal,
  onFrame,
}: ConsumeSseStreamOptions): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (signal?.aborted) return;

      buffer += decoder.decode(value, { stream: true });
      const { events, remainder } = extractSseEvents(buffer);
      buffer = remainder;

      for (const payloadStr of events) {
        if (onFrame(payloadStr) === true) {
          return;
        }
      }
    }

    buffer += decoder.decode();
    for (const payloadStr of drainSseRemainder(buffer)) {
      if (onFrame(payloadStr) === true) {
        return;
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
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

import type { Response } from 'express';

export interface SseSession {
  readonly signal: AbortSignal;
  isClosed: () => boolean;
  sendEvent: (payload: Record<string, unknown>) => void;
  endStream: () => void;
}

interface ActiveSseHandle {
  notifyShutdown: (reason: string) => void;
}

const activeSseSessions = new Set<ActiveSseHandle>();

export function getActiveSseSessionCount(): number {
  return activeSseSessions.size;
}

/**
 * Broadcasts a graceful reconnect hint to every in-flight SSE stream during server
 * shutdown (SIGTERM/SIGINT) so clients auto-resume instead of hitting abrupt socket errors.
 */
export function drainActiveSseSessions(reason = 'server-restarting'): number {
  const handles = Array.from(activeSseSessions);
  for (const handle of handles) {
    try {
      handle.notifyShutdown(reason);
    } catch {
      // ignore individual socket teardown errors during shutdown
    }
  }
  return handles.length;
}

/**
 * Initializes an Express Server-Sent Events (SSE) response with:
 * - proxy-proof zero-buffering headers (`X-Accel-Buffering: no`, `Cache-Control: no-cache, no-transform`)
 * - immediate `retry:` + `: stream-open` flush so Nginx/Cloud Run stream token #1 with zero stall
 * - clean `data:` JSON frames and 8-second `: keep-alive` heartbeats
 * - automatic `AbortController` teardown on client disconnect (`res.on('close')`)
 * - graceful shutdown registration for `drainActiveSseSessions()`
 */
export function createSseSession(res: Response, keepAliveIntervalMs = 8_000): SseSession {
  let clientClosed = false;
  const upstreamAbort = new AbortController();
  let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

  const stopKeepAlive = () => {
    if (keepAliveTimer !== null) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
  };

  const cleanup = () => {
    stopKeepAlive();
    activeSseSessions.delete(handle);
  };

  const endStream = () => {
    cleanup();
    if (!res.writableEnded) {
      res.end();
    }
  };

  const sendEvent = (payload: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const handle: ActiveSseHandle = {
    notifyShutdown: (reason: string) => {
      if (!clientClosed && !res.writableEnded) {
        sendEvent({ type: 'reconnect', reason, retryAfterMs: 1200 });
      }
      clientClosed = true;
      upstreamAbort.abort();
      endStream();
    },
  };
  activeSseSessions.add(handle);

  res.on('close', () => {
    cleanup();
    if (!res.writableEnded) {
      clientClosed = true;
      upstreamAbort.abort();
    }
  });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  // Defeats Nginx / Cloud Run reverse-proxy response buffering so tokens flush immediately
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.flushHeaders?.();

  // Immediately push retry directive + comment flush frame to prime proxy buffers
  if (!res.writableEnded) {
    res.write('retry: 2500\n\n: stream-open\n\n');
  }

  keepAliveTimer = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      res.write(': keep-alive\n\n');
    }
  }, keepAliveIntervalMs);
  keepAliveTimer.unref?.();

  return {
    signal: upstreamAbort.signal,
    isClosed: () => clientClosed || res.writableEnded,
    sendEvent,
    endStream,
  };
}

import type { Response } from 'express';

export interface SseSession {
  readonly signal: AbortSignal;
  isClosed: () => boolean;
  sendEvent: (payload: Record<string, unknown>) => void;
  endStream: () => void;
}

/**
 * Initializes an Express Server-Sent Events (SSE) response with:
 * - standard SSE headers (`text/event-stream`, `no-cache`, `keep-alive`)
 * - 8-second `: keep-alive` comment heartbeats so reverse proxies never drop idle streams
 * - automatic `AbortController` teardown on client disconnect (`res.on('close')`)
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

  const endStream = () => {
    stopKeepAlive();
    if (!res.writableEnded) {
      res.end();
    }
  };

  res.on('close', () => {
    stopKeepAlive();
    if (!res.writableEnded) {
      clientClosed = true;
      upstreamAbort.abort();
    }
  });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  keepAliveTimer = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      res.write(': keep-alive\n\n');
    }
  }, keepAliveIntervalMs);
  keepAliveTimer.unref?.();

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!clientClosed && !res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  return {
    signal: upstreamAbort.signal,
    isClosed: () => clientClosed || res.writableEnded,
    sendEvent,
    endStream,
  };
}

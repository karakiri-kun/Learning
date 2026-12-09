import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { GoogleGenAI } from '@google/genai';
import { getGeminiClient } from '../ai/routing.ts';

/**
 * Wraps an Express 4 async route handler so rejected promises forward cleanly
 * to the Express error middleware instead of becoming unhandled rejections.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Creates an AbortSignal tied to client disconnect before the Express response finishes.
 */
export function createRequestAbortSignal(res: Response): AbortSignal {
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });
  return controller.signal;
}

/**
 * Resolves the active Gemini client (or test override) and responds with HTTP 503 if unavailable.
 */
export function requireGeminiClient(
  res: Response,
  overrideClient: GoogleGenAI | undefined,
  featureLabel: string
): GoogleGenAI | null {
  const ai = overrideClient ?? getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: `GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in your server environment to enable ${featureLabel}.`,
    });
    return null;
  }
  return ai;
}

/**
 * Sanitizes an untrusted array of strings by filtering non-empty entries, trimming,
 * bounding item count (optionally taking the most recent tail), and clamping each string length.
 */
export function sanitizeStringList(
  input: unknown,
  options: {
    maxItems: number;
    maxLength: number;
    sliceFromEnd?: boolean;
  }
): string[] {
  if (!Array.isArray(input)) return [];
  const filtered = input.filter(
    (item): item is string => typeof item === 'string' && item.trim().length > 0
  );
  const bounded = options.sliceFromEnd
    ? filtered.slice(-options.maxItems)
    : filtered.slice(0, options.maxItems);
  return bounded.map((item) => item.trim().slice(0, options.maxLength));
}

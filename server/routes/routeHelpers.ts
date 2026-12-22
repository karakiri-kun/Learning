import type { NextFunction, Request, RequestHandler, Response } from 'express';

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

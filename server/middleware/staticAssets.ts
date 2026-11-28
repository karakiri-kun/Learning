import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Non-blocking zero-dependency Brotli/Gzip response compression for JSON & static assets.
 * Automatically skips HEAD requests, SSE streams (`text/event-stream`), and tiny (<1 KB) payloads.
 */
export function createCompressionMiddleware() {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'HEAD') {
      next();
      return;
    }
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const useBr = acceptEncoding.includes('br');
    const useGzip = !useBr && acceptEncoding.includes('gzip');
    if (!useBr && !useGzip) {
      next();
      return;
    }

    const origSend = res.send.bind(res);
    res.send = ((body?: unknown) => {
      const contentType = String(res.getHeader('Content-Type') || '');
      if (
        res.headersSent ||
        contentType.includes('text/event-stream') ||
        res.getHeader('Content-Encoding')
      ) {
        return origSend(body);
      }

      const buf = Buffer.isBuffer(body)
        ? body
        : typeof body === 'string'
          ? Buffer.from(body)
          : null;

      if (!buf || buf.length < 1024) {
        return origSend(body);
      }

      const finish = (err: Error | null, compressed: Buffer) => {
        if (res.writableEnded || res.headersSent) return;
        if (err) {
          origSend(body);
          return;
        }
        res.setHeader('Content-Encoding', useBr ? 'br' : 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        origSend(compressed);
      };

      if (useBr) {
        zlib.brotliCompress(
          buf,
          { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
          finish
        );
      } else {
        zlib.gzip(buf, { level: 6 }, finish);
      }
      return res;
    }) as Response['send'];

    next();
  };
}

const COMPRESSIBLE_STATIC_MIMES: Record<string, string> = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const MAX_STATIC_COMPRESSED_CACHE = 32;
const MAX_CACHEABLE_STATIC_BYTES = 512 * 1024;

interface CompressedStaticEntry {
  etag: string;
  buffer: Buffer;
}

/**
 * RFC 9110 §13.1.2 weak ETag comparison supporting `*` and comma-separated `If-None-Match` lists.
 */
export function matchesIfNoneMatch(
  headerValue: string | undefined,
  currentEtag: string
): boolean {
  if (!headerValue) return false;
  const trimmed = headerValue.trim();
  if (!trimmed) return false;
  if (trimmed === '*') return true;
  const stripWeak = (tag: string) => tag.trim().replace(/^W\//i, '');
  const target = stripWeak(currentEtag);
  return trimmed.split(',').some((candidate) => stripWeak(candidate) === target);
}

/**
 * Brotli/Gzip static file middleware for production builds (`dist/`).
 * - Validates strict directory confinement (`path.resolve` + trailing `path.sep`).
 * - Supports weak `ETag` + multi-ETag `If-None-Match` (`304 Not Modified`).
 * - Caches compressed buffers for files <= 512 KB in a bounded LRU (32 entries) and coalesces
 *   concurrent cold compressions so hot Vite JS/CSS bundles are compressed once instead of burning CPU.
 */
export function createCompressedStaticMiddleware(distDir: string) {
  const rootDir = path.resolve(distDir);
  const compressedCache = new Map<string, CompressedStaticEntry>();
  const inFlightCompression = new Map<string, Promise<CompressedStaticEntry | null>>();

  const setCompressedCache = (key: string, entry: CompressedStaticEntry) => {
    if (compressedCache.has(key)) compressedCache.delete(key);
    compressedCache.set(key, entry);
    if (compressedCache.size > MAX_STATIC_COMPRESSED_CACHE) {
      const oldest = compressedCache.keys().next().value;
      if (oldest !== undefined) compressedCache.delete(oldest);
    }
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== 'GET') {
      next();
      return;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const useBr = acceptEncoding.includes('br');
    const useGzip = !useBr && acceptEncoding.includes('gzip');
    if (!useBr && !useGzip) {
      next();
      return;
    }

    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(req.path === '/' ? '/index.html' : req.path);
    } catch {
      next();
      return;
    }

    if (decodedPath.includes('\0')) {
      next();
      return;
    }

    const ext = path.extname(decodedPath).toLowerCase();
    const mime = COMPRESSIBLE_STATIC_MIMES[ext];
    if (!mime) {
      next();
      return;
    }

    const resolved = path.resolve(
      rootDir,
      `.${decodedPath.startsWith('/') ? decodedPath : `/${decodedPath}`}`
    );
    if (resolved === rootDir || !resolved.startsWith(`${rootDir}${path.sep}`)) {
      next();
      return;
    }

    fs.stat(resolved, (err, stat) => {
      if (err || !stat.isFile() || stat.size < 1024) {
        next();
        return;
      }

      if (res.headersSent) return;
      const encoding = useBr ? 'br' : 'gzip';
      const etag = `W/"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}-${encoding}"`;

      const setCommonHeaders = () => {
        res.setHeader('Content-Type', mime);
        res.setHeader('Content-Encoding', encoding);
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('ETag', etag);
        if (decodedPath.startsWith('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (ext === '.html') {
          res.setHeader('Cache-Control', 'no-cache');
        }
      };

      const ifNoneMatch = String(req.headers['if-none-match'] || '').trim();
      if (ifNoneMatch && matchesIfNoneMatch(ifNoneMatch, etag)) {
        setCommonHeaders();
        res.status(304).end();
        return;
      }

      const cacheKey = `${resolved}|${Math.trunc(stat.mtimeMs)}|${encoding}`;
      const cached = compressedCache.get(cacheKey);
      if (cached) {
        compressedCache.delete(cacheKey);
        compressedCache.set(cacheKey, cached);
        setCommonHeaders();
        res.setHeader('Content-Length', String(cached.buffer.length));
        res.end(cached.buffer);
        return;
      }

      if (stat.size <= MAX_CACHEABLE_STATIC_BYTES) {
        let pending = inFlightCompression.get(cacheKey);
        if (!pending) {
          pending = new Promise<CompressedStaticEntry | null>((resolvePending) => {
            fs.readFile(resolved, (readErr, rawBuf) => {
              if (readErr) {
                resolvePending(null);
                return;
              }
              const onCompressed = (compErr: Error | null, compressed: Buffer) => {
                if (compErr) {
                  resolvePending(null);
                  return;
                }
                const entry: CompressedStaticEntry = { etag, buffer: compressed };
                setCompressedCache(cacheKey, entry);
                resolvePending(entry);
              };
              if (useBr) {
                zlib.brotliCompress(
                  rawBuf,
                  { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
                  onCompressed
                );
              } else {
                zlib.gzip(rawBuf, { level: 6 }, onCompressed);
              }
            });
          }).finally(() => {
            inFlightCompression.delete(cacheKey);
          });
          inFlightCompression.set(cacheKey, pending);
        }

        void pending.then((entry) => {
          if (res.headersSent || res.writableEnded) return;
          if (!entry) {
            next();
            return;
          }
          setCommonHeaders();
          res.setHeader('Content-Length', String(entry.buffer.length));
          res.end(entry.buffer);
        });
        return;
      }

      setCommonHeaders();
      const fileStream = fs.createReadStream(resolved);
      const compressor = useBr
        ? zlib.createBrotliCompress({
            params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
          })
        : zlib.createGzip({ level: 6 });

      const cleanup = () => {
        if (!fileStream.destroyed) fileStream.destroy();
        if (!compressor.destroyed) compressor.destroy();
      };

      fileStream.on('error', () => {
        cleanup();
        if (!res.headersSent) next();
        else if (!res.writableEnded) res.end();
      });
      compressor.on('error', () => {
        cleanup();
        if (!res.writableEnded) res.end();
      });
      res.on('close', cleanup);

      fileStream.pipe(compressor).pipe(res);
    });
  };
}

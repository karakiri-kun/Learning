import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { isLocalRustcEnabled } from '../localRustc.ts';

/**
 * Baseline security headers including an iframe-safe Content-Security-Policy
 * compatible with AI Studio preview and official Rust Playground fallback.
 */
export function createSecurityHeadersMiddleware(isProd: boolean) {
  const scriptSrc = isProd
    ? "script-src 'self'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
  const connectSrc = isProd
    ? "connect-src 'self' https://play.rust-lang.org"
    : "connect-src 'self' https://play.rust-lang.org ws: wss:";

  const csp = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    connectSrc,
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');

  return (_req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', csp);
    next();
  };
}

/**
 * Resolves the authoritative request host, only consulting `X-Forwarded-Host`
 * when Express has `trust proxy` enabled (preventing header spoofing when directly exposed).
 */
function resolveRequestHost(req: Request): string {
  const trustProxy = Boolean(req.app?.get?.('trust proxy'));
  const rawHost =
    (trustProxy && req.headers['x-forwarded-host']) || req.headers.host || '';
  return String(rawHost).split(',')[0].trim().toLowerCase();
}

/**
 * Lightweight same-origin + JSON content-type guard for mutating `/api/*` endpoints.
 * Prevents cross-site web pages and simple HTML forms from draining Gemini or Rust Playground quota
 * while allowing same-origin browser requests, embedded iframe previews, and server-side tools.
 */
export function createSameOriginApiGuard(isProd = process.env.NODE_ENV === 'production') {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      next();
      return;
    }

    // Require application/json on mutating API calls to block simple HTML <form> CSRF requests
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        res.status(415).json({ error: 'Content-Type must be application/json.' });
        return;
      }
    }

    const host = resolveRequestHost(req);
    const origin = String(req.headers.origin || '');
    const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();

    if (fetchSite === 'cross-site') {
      if (origin && host) {
        try {
          const originHost = new URL(origin).host.toLowerCase();
          if (originHost === host) {
            next();
            return;
          }
        } catch {
          // malformed origin falls through to reject
        }
      }
      res.status(403).json({ error: 'Cross-site API requests are not permitted.' });
      return;
    }

    if (origin) {
      if (host) {
        try {
          const originUrl = new URL(origin);
          const originHost = originUrl.host.toLowerCase();
          const isAllowedDevLocalOrigin =
            !isProd && (originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1');
          if (originHost !== host && !isAllowedDevLocalOrigin) {
            res.status(403).json({ error: 'Origin mismatch on API request.' });
            return;
          }
        } catch {
          res.status(403).json({ error: 'Invalid Origin header.' });
          return;
        }
      }
    }

    next();
  };
}

/**
 * Checks whether a TCP peer address is strictly local loopback (`127.0.0.1`, `::1`, or IPv4-mapped `::ffff:127.0.0.1`).
 */
export function isLoopbackAddress(remoteAddress: string | undefined | null): boolean {
  if (!remoteAddress) return false;
  const normalized = remoteAddress.trim().toLowerCase();
  return (
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized === '::ffff:127.0.0.1'
  );
}

/**
 * Resolves the network interface to bind:
 * - Explicit `--host <addr>` CLI flag or `HOST` env var always wins (logged if non-loopback with local rustc).
 * - When `RUST_LOCAL_EXECUTION=true`, defaults strictly to `127.0.0.1` to prevent LAN arbitrary code execution.
 * - Otherwise binds `0.0.0.0` for container/preview hosting.
 */
export function resolveServerHost(
  argv: readonly string[] = process.argv,
  env: NodeJS.ProcessEnv = process.env
): { host: string; explicit: boolean; localRustc: boolean } {
  const localRustc = isLocalRustcEnabled(env);
  const hostFlagIdx = argv.indexOf('--host');
  if (hostFlagIdx !== -1 && argv[hostFlagIdx + 1]?.trim()) {
    return { host: argv[hostFlagIdx + 1].trim(), explicit: true, localRustc };
  }
  const envHost = env.HOST?.trim();
  if (envHost) {
    return { host: envHost, explicit: true, localRustc };
  }
  return {
    host: localRustc ? '127.0.0.1' : '0.0.0.0',
    explicit: false,
    localRustc,
  };
}

/**
 * Defense-in-depth middleware for `/api/rust/*`:
 * Whenever local `rustc` execution is enabled, blocks any non-loopback TCP peer AND any
 * proxied request carrying `X-Forwarded-For` / `Forwarded` headers so host code execution
 * can never be reached across a LAN or accidental reverse proxy.
 */
export function createLocalRustcLoopbackGuard(
  isEnabled: () => boolean = () => isLocalRustcEnabled()
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!isEnabled()) {
      next();
      return;
    }
    if (req.headers['x-forwarded-for'] || req.headers.forwarded) {
      res.status(403).json({
        error: 'Proxied requests cannot invoke local rustc execution.',
      });
      return;
    }
    const remoteAddress = req.socket?.remoteAddress;
    if (!isLoopbackAddress(remoteAddress)) {
      res.status(403).json({
        error: 'Local rustc execution is restricted to loopback (127.0.0.1 / ::1) requests.',
      });
      return;
    }
    next();
  };
}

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

/**
 * Structured JSON error handler for `/api/*` routes so malformed JSON (`400`),
 * oversized payloads (`413`), and unexpected Express errors never leak default HTML pages.
 */
export function createApiJsonErrorHandler(): ErrorRequestHandler {
  return (err: unknown, _req: Request, res: Response, next: NextFunction): void => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const errorObj = (err && typeof err === 'object' ? err : {}) as {
      type?: string;
      status?: number;
      statusCode?: number;
    };
    const status = errorObj.status ?? errorObj.statusCode;

    if (errorObj.type === 'entity.too.large' || status === 413) {
      res.status(413).json({ error: 'Request payload exceeds the 100 KB limit.' });
      return;
    }

    if (
      errorObj.type === 'entity.parse.failed' ||
      (err instanceof SyntaxError && status === 400)
    ) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }

    res.status(500).json({ error: 'Internal server error.' });
  };
}



import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import {
  getExternalIntegrationSpecs,
  SAFE_HOSTNAME_RE,
} from '../../shared/externalIntegrations.ts';
import { isLocalRustcEnabled } from '../localRustc.ts';

export {
  createCompressedStaticMiddleware,
  createCompressionMiddleware,
  matchesIfNoneMatch,
} from './staticAssets.ts';

const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9._-]{8,64}$/;

/**
 * Resolves Express's `trust proxy` hop count accurately across local, single-proxy,
 * and Cloud Run GFE -> Nginx -> Express (2-hop) deployments:
 * - Strictly `false` whenever `RUST_LOCAL_EXECUTION=true` so forwarded headers can never
 *   bypass loopback checks.
 * - Honors explicit `TRUST_PROXY_HOPS` env var (clamped 0..5).
 * - Automatically detects Cloud Run + Nginx dual-hop containers (`NGINX_PORT` / `K_SERVICE`)
 *   and trusts 2 hops so `req.ip` resolves the real client IP instead of collapsing users
 *   into a single proxy IP bucket.
 */
export function resolveTrustProxySetting(
  bindConfig: { localRustc: boolean },
  env: NodeJS.ProcessEnv = process.env
): boolean | number {
  if (bindConfig.localRustc) {
    return false;
  }
  const explicitRaw = env.TRUST_PROXY_HOPS?.trim();
  if (explicitRaw && /^\d+$/.test(explicitRaw)) {
    const hops = Math.min(5, Math.max(0, Number(explicitRaw)));
    return hops === 0 ? false : hops;
  }
  if (env.NGINX_PORT || env.K_SERVICE) {
    return 2;
  }
  return false;
}

/**
 * Attaches a sanitized correlation ID (`X-Request-Id`) to every request and response
 * so client retries, proxy logs, and backend errors share one traceable request handle.
 */
export function createRequestIdMiddleware() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const incoming = typeof req.headers['x-request-id'] === 'string'
      ? req.headers['x-request-id'].trim()
      : '';
    const requestId = SAFE_REQUEST_ID_RE.test(incoming) ? incoming : crypto.randomUUID();
    (req as Request & { requestId?: string }).requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  };
}

let cachedFirebaseAuthDomain: string | null | undefined;

/**
 * Reads the exact Firebase `authDomain` from `firebase-applet-config.json` when present
 * so `frame-src` can pin the exact project origin instead of a wildcard subdomain.
 */
export function resolveConfiguredFirebaseAuthDomain(): string | null {
  if (cachedFirebaseAuthDomain !== undefined) {
    return cachedFirebaseAuthDomain;
  }
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { authDomain?: unknown };
    if (typeof parsed.authDomain === 'string' && SAFE_HOSTNAME_RE.test(parsed.authDomain.trim())) {
      cachedFirebaseAuthDomain = parsed.authDomain.trim().toLowerCase();
      return cachedFirebaseAuthDomain;
    }
  } catch {
    // Config absent or unreadable; fall back gracefully
  }
  cachedFirebaseAuthDomain = null;
  return null;
}

function uniqueTokens(tokens: readonly string[]): string {
  return Array.from(new Set(tokens.filter(Boolean))).join(' ');
}

/**
 * Builds the iframe-safe Content-Security-Policy header from the declarative
 * `shared/externalIntegrations.ts` registry so backend CSP and frontend fetch/OAuth
 * integrations can never drift out of sync.
 */
export function buildContentSecurityPolicy(
  isProd: boolean,
  firebaseAuthDomain: string | null = resolveConfiguredFirebaseAuthDomain()
): string {
  const specs = getExternalIntegrationSpecs({ firebaseAuthDomain });
  const collect = (pick: (s: (typeof specs)[number]) => readonly string[] | undefined) =>
    specs.flatMap((s) => pick(s) ?? []);

  const scriptSrc = uniqueTokens([
    "'self'",
    ...(isProd ? [] : ["'unsafe-inline'", "'unsafe-eval'"]),
    ...collect((s) => s.scriptSrc),
  ]);
  const styleSrc = uniqueTokens(["'self'", "'unsafe-inline'", ...collect((s) => s.styleSrc)]);
  const fontSrc = uniqueTokens(["'self'", ...collect((s) => s.fontSrc), 'data:']);
  const connectSrc = uniqueTokens([
    "'self'",
    ...collect((s) => s.connectSrc),
    ...(isProd ? [] : ['ws:', 'wss:']),
  ]);
  const frameSrc = uniqueTokens(["'self'", ...collect((s) => s.frameSrc)]);
  const imgSrc = uniqueTokens(["'self'", 'data:', 'blob:', ...collect((s) => s.imgSrc)]);

  const frameAncestorsEnv = process.env.ALLOWED_FRAME_ANCESTORS?.trim();
  const frameAncestorsDirective = frameAncestorsEnv
    ? `frame-ancestors ${frameAncestorsEnv}`
    : null;

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    `style-src ${styleSrc}`,
    `font-src ${fontSrc}`,
    `connect-src ${connectSrc}`,
    `frame-src ${frameSrc}`,
    `img-src ${imgSrc}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    ...(frameAncestorsDirective ? [frameAncestorsDirective] : []),
  ].join('; ');
}

/**
 * Baseline security headers including an iframe-safe Content-Security-Policy
 * compatible with AI Studio preview, official Rust Playground fallback,
 * Firebase Auth, and Google Calendar sync.
 */
export function createSecurityHeadersMiddleware(isProd: boolean) {
  const csp = buildContentSecurityPolicy(isProd);

  return (_req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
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
 * Fail-closed startup guard: when `RUST_LOCAL_EXECUTION=true`, refuses to bind a non-loopback
 * interface (e.g. `--host 0.0.0.0` or `HOST=0.0.0.0`) unless the operator explicitly sets
 * `ALLOW_UNSAFE_LOCAL_RUSTC_NON_LOOPBACK=true`.
 */
export function assertSafeServerBindConfig(
  bindConfig: { host: string; explicit: boolean; localRustc: boolean },
  env: NodeJS.ProcessEnv = process.env
): { allowed: true; unsafeOverrideUsed: boolean } {
  if (!bindConfig.localRustc) {
    return { allowed: true, unsafeOverrideUsed: false };
  }
  const normalizedHost = bindConfig.host.trim().toLowerCase();
  const isLoopbackHost = isLoopbackAddress(normalizedHost) || normalizedHost === 'localhost';
  if (isLoopbackHost) {
    return { allowed: true, unsafeOverrideUsed: false };
  }
  const allowUnsafe = env.ALLOW_UNSAFE_LOCAL_RUSTC_NON_LOOPBACK?.trim().toLowerCase() === 'true';
  if (allowUnsafe) {
    return { allowed: true, unsafeOverrideUsed: true };
  }
  throw new Error(
    `Refusing to bind non-loopback host "${bindConfig.host}" while RUST_LOCAL_EXECUTION=true. ` +
      'Bind 127.0.0.1/localhost (recommended), disable RUST_LOCAL_EXECUTION, or explicitly acknowledge the risk with ALLOW_UNSAFE_LOCAL_RUSTC_NON_LOOPBACK=true.'
  );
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
 * Structured JSON error handler for `/api/*` routes so malformed JSON (`400`),
 * oversized payloads (`413`), and unexpected Express errors never leak default HTML pages.
 */
export function createApiJsonErrorHandler(): ErrorRequestHandler {
  return (err: unknown, req: Request, res: Response, next: NextFunction): void => {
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

    const reqId = (req as Request & { requestId?: string }).requestId ?? 'unknown';
    console.error(`[api-error] requestId=${reqId} ${req.method} ${req.originalUrl}`, err);
    res.status(500).json({ error: 'Internal server error.' });
  };
}

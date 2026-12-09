import 'dotenv/config';
import express, { type RequestHandler } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRateLimiter } from './server/rateLimit.ts';
import {
  assertSafeServerBindConfig,
  createApiJsonErrorHandler,
  createCompressedStaticMiddleware,
  createCompressionMiddleware,
  createRequestIdMiddleware,
  createSameOriginApiGuard,
  createSecurityHeadersMiddleware,
  isLoopbackAddress,
  resolveServerHost,
  resolveTrustProxySetting,
} from './server/middleware/security.ts';
import { isLocalRustcEnabled, resolveRustEdition } from './server/localRustc.ts';
import { drainActiveSseSessions, getActiveSseSessionCount } from './server/ai/sseSession.ts';
import {
  formatAiTelemetrySummary,
  getAiTelemetryReport,
  startAiTelemetryLogger,
} from './server/ai/telemetry.ts';
import { getCoalescedInFlightCounts } from './server/ai/coalesce.ts';
import { createRustRouter } from './server/routes/rustRoutes.ts';
import { createTutorStreamRouter } from './server/routes/tutorStreamRoute.ts';
import { createTutorDrillRouter } from './server/routes/tutorDrillRoute.ts';
import { createMentorRouter } from './server/routes/mentorRoute.ts';
import { createCampRouter } from './server/routes/campRoute.ts';
import { createProblemBankRouter } from './server/routes/problemBankRoute.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServerPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort < 65536) {
      return cliPort;
    }
  }
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  if (Number.isInteger(envPort) && envPort > 0 && envPort < 65536) {
    // Avoid colliding with the reverse proxy when PORT inherits NGINX_PORT (e.g. 8080)
    if (Number.isInteger(nginxPort) && envPort === nginxPort) {
      return Number(process.env.DEFAULT_APP_PORT) || 3000;
    }
    return envPort;
  }
  return Number(process.env.DEFAULT_APP_PORT) || 3000;
}

const PORT = resolveServerPort();
const MAX_CODE_LENGTH = 32_768;
const SERVER_STARTED_AT_MS = Date.now();
const SERVER_STARTED_AT = new Date(SERVER_STARTED_AT_MS).toISOString();

async function createServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const bindConfig = resolveServerHost();
  const bindCheck = assertSafeServerBindConfig(bindConfig);

  // Accurately trust multi-hop reverse proxies (Cloud Run -> Nginx -> Express) unless local rustc is enabled
  app.set('trust proxy', resolveTrustProxySetting(bindConfig));
  app.disable('x-powered-by');
  app.use(createRequestIdMiddleware());
  app.use(express.json({ limit: '100kb' }));
  app.use(createSecurityHeadersMiddleware(isProd));

  if (isProd) {
    app.use(createCompressionMiddleware());
  }

  // Same-origin guard on all mutating /api/* routes
  app.use('/api', createSameOriginApiGuard(isProd));

  // Sliding-window rate limiters protecting Rust Playground & Gemini quota
  const rustExecuteLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 45,
    message: 'Too many compiler runs in one minute. Please pause a few seconds and try again.',
  });
  const rustWarmLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    message: 'Warm-up rate limit reached.',
  });
  const tutorLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    message: 'Too many AI Coach requests in one minute. Please pause briefly and retry.',
  });

  // Track frontend readiness so Port 3000 binds instantaneously while Vite initializes in dev
  let isFrontendReady = isProd;

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      ready: isFrontendReady,
      startedAt: SERVER_STARTED_AT,
      startedAtMs: SERVER_STARTED_AT_MS,
      uptimeMs: Math.max(0, Date.now() - SERVER_STARTED_AT_MS),
      rustEdition: resolveRustEdition(),
      executionBackend: isLocalRustcEnabled() ? 'local-rustc' : 'rust-playground',
      activeSseStreams: getActiveSseSessionCount(),
    });
  });

  // Aggregate read-only operational telemetry (loopback-only unless ENABLE_TELEMETRY_ENDPOINT=true)
  app.get('/api/telemetry', (req, res) => {
    const publicEnabled = process.env.ENABLE_TELEMETRY_ENDPOINT?.trim().toLowerCase() === 'true';
    const isLoopbackPeer =
      isLoopbackAddress(req.socket?.remoteAddress) &&
      !req.headers['x-forwarded-for'] &&
      !req.headers.forwarded;
    if (!publicEnabled && !isLoopbackPeer) {
      res.status(403).json({
        error: 'Telemetry endpoint is restricted to loopback requests unless ENABLE_TELEMETRY_ENDPOINT=true.',
      });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      ready: isFrontendReady,
      executionBackend: isLocalRustcEnabled() ? 'local-rustc' : 'rust-playground',
      activeSseStreams: getActiveSseSessionCount(),
      ai: getAiTelemetryReport(),
      inFlight: getCoalescedInFlightCounts(),
    });
  });

  // Mount modular API routers
  app.use(createProblemBankRouter());
  app.use(
    createRustRouter({
      maxCodeLength: MAX_CODE_LENGTH,
      executeLimiter: rustExecuteLimiter,
      warmLimiter: rustWarmLimiter,
    })
  );
  app.use(
    createTutorStreamRouter({
      maxCodeLength: MAX_CODE_LENGTH,
      tutorLimiter,
    })
  );
  app.use(
    createTutorDrillRouter({
      maxCodeLength: MAX_CODE_LENGTH,
      tutorLimiter,
    })
  );
  app.use(
    createMentorRouter({
      maxCodeLength: MAX_CODE_LENGTH,
      tutorLimiter,
    })
  );
  app.use(
    createCampRouter({
      tutorLimiter,
    })
  );

  // Prevent unmatched /api/* routes from falling through to Vite/SPA index.html (HTTP 200 HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Return structured JSON for malformed JSON (400), >100 KB payloads (413), or unexpected API errors
  app.use('/api', createApiJsonErrorHandler());

  let viteMiddleware: RequestHandler | null = null;
  let viteInstance: { close: () => Promise<void> } | null = null;
  let viteReadyPromise: Promise<void> | null = null;

  if (!isProd) {
    const disableHmr =
      process.env.DISABLE_HMR === 'true' ||
      (Boolean(process.env.NGINX_PORT) && process.env.ENABLE_HMR !== 'true');
    // Defer Vite boot behind a readiness gate so port 3000 binds immediately and Nginx never emits 502 warmup loops
    viteReadyPromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            allowedHosts: true,
            hmr: !disableHmr,
            ws: disableHmr ? false : undefined,
            watch: disableHmr ? null : undefined,
          },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteInstance = vite;
        viteMiddleware = vite.middlewares as unknown as RequestHandler;
        isFrontendReady = true;
      });

    app.use((req, res, next) => {
      if (viteMiddleware) {
        viteMiddleware(req, res, next);
        return;
      }
      viteReadyPromise
        ?.then(() => {
          if (res.writableEnded || res.destroyed) return;
          if (viteMiddleware) {
            viteMiddleware(req, res, next);
          } else {
            next();
          }
        })
        .catch(next);
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(createCompressedStaticMiddleware(distPath));
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const stopTelemetryLogger = startAiTelemetryLogger();

  const server = app.listen(PORT, bindConfig.host, () => {
    const displayHost =
      bindConfig.host === '0.0.0.0' || bindConfig.host === '::' ? 'localhost' : bindConfig.host;
    console.log(
      `Rust Beginner Workbench server listening on http://${displayHost}:${PORT} (bound to ${bindConfig.host})`
    );
    if (bindCheck.unsafeOverrideUsed) {
      console.warn(
        '[security] ALLOW_UNSAFE_LOCAL_RUSTC_NON_LOOPBACK=true accepted; /api/rust/* remains restricted to loopback peers.'
      );
    }
  });

  if (viteReadyPromise) {
    viteReadyPromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
      process.exit(1);
    });
  }

  let isShuttingDown = false;
  const shutdown = () => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    stopTelemetryLogger?.();
    // Broadcast graceful reconnect hint to all active SSE clients before tearing down sockets
    drainActiveSseSessions('server-restarting');
    const report = getAiTelemetryReport();
    if (
      report.derived.totalRoutedRequests > 0 ||
      report.derived.totalCacheLookups > 0 ||
      report.shortCircuits.deterministicCheck > 0
    ) {
      console.log(formatAiTelemetrySummary(report));
    }
    void viteInstance?.close().catch(() => {});
    server.close(() => process.exit(0));
    // Close idle/keep-alive sockets promptly so restarts never stall
    setTimeout(() => {
      server.closeAllConnections?.();
      process.exit(0);
    }, 1_500).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

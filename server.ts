import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRateLimiter } from './server/rateLimit.ts';
import {
  assertSafeServerBindConfig,
  createApiJsonErrorHandler,
  createCompressedStaticMiddleware,
  createCompressionMiddleware,
  createSameOriginApiGuard,
  createSecurityHeadersMiddleware,
  isLoopbackAddress,
  resolveServerHost,
} from './server/middleware/security.ts';
import { isLocalRustcEnabled, resolveRustEdition } from './server/localRustc.ts';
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

  // Never trust proxy headers when local host rustc execution is enabled
  app.set('trust proxy', bindConfig.localRustc ? false : 1);
  app.disable('x-powered-by');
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

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      startedAt: SERVER_STARTED_AT,
      startedAtMs: SERVER_STARTED_AT_MS,
      rustEdition: resolveRustEdition(),
      executionBackend: isLocalRustcEnabled() ? 'local-rustc' : 'rust-playground',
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
      executionBackend: isLocalRustcEnabled() ? 'local-rustc' : 'rust-playground',
      ai: getAiTelemetryReport(),
      inFlight: getCoalescedInFlightCounts(),
    });
  });

  // Mount modular API routers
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

  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: !disableHmr,
        watch: disableHmr ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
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

  const shutdown = () => {
    stopTelemetryLogger?.();
    const report = getAiTelemetryReport();
    if (
      report.derived.totalRoutedRequests > 0 ||
      report.derived.totalCacheLookups > 0 ||
      report.shortCircuits.deterministicCheck > 0
    ) {
      console.log(formatAiTelemetrySummary(report));
    }
    server.close(() => process.exit(0));
    // Close idle/keep-alive and SSE sockets promptly so restarts never stall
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

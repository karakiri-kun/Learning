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
  resolveServerHost,
  resolveTrustProxySetting,
} from './server/middleware/security.ts';
import { isLocalRustcEnabled, resolveRustEdition } from './server/localRustc.ts';
import { getPlaygroundHealthSnapshot } from './server/rustPlayground.ts';
import {
  buildRuntimeCapabilitiesSnapshot,
  evaluateAdaptiveLoad,
  resolveDynamicRateBudget,
  resolveDynamicRuntimePolicy,
  type AdaptiveInfrastructureSignals,
} from './server/runtimeConfig.ts';
import { createAiRouter } from './server/routes/aiRoutes.ts';
import { createChessRouter } from './server/routes/chessRoutes.ts';
import { createRustRouter } from './server/routes/rustRoutes.ts';
import { createRuntimeRouter } from './server/routes/runtimeRoute.ts';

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
    if (Number.isInteger(nginxPort) && envPort === nginxPort) {
      return Number(process.env.DEFAULT_APP_PORT) || 3000;
    }
    return envPort;
  }
  return Number(process.env.DEFAULT_APP_PORT) || 3000;
}

const PORT = resolveServerPort();
const SERVER_STARTED_AT_MS = Date.now();
const SERVER_STARTED_AT = new Date(SERVER_STARTED_AT_MS).toISOString();

function collectLiveInfrastructureSignals(): {
  signals: AdaptiveInfrastructureSignals;
  playgroundCooldownRemainingMs: number;
} {
  const playground = getPlaygroundHealthSnapshot();
  return {
    signals: {
      playgroundCoolingDown: playground.circuitState === 'cooling-down',
      playgroundActive: playground.activeJobs,
      playgroundQueued: playground.queuedJobs,
    },
    playgroundCooldownRemainingMs: playground.cooldownRemainingMs,
  };
}

async function createServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const bindConfig = resolveServerHost();
  const bindCheck = assertSafeServerBindConfig(bindConfig);
  const initialPolicy = resolveDynamicRuntimePolicy();

  app.set('trust proxy', resolveTrustProxySetting(bindConfig));
  app.disable('x-powered-by');
  app.use(createRequestIdMiddleware());
  app.use(express.json({ limit: '100kb' }));
  app.use(createSecurityHeadersMiddleware(isProd));

  if (isProd) {
    app.use(createCompressionMiddleware());
  }

  app.use('/api', createSameOriginApiGuard(isProd));

  const rustExecuteLimiter = createRateLimiter({
    windowMs: () => resolveDynamicRuntimePolicy().rateLimitWindowMs,
    maxRequests: () =>
      resolveDynamicRateBudget('rustExecute', collectLiveInfrastructureSignals().signals).effectiveMax,
    message: 'Too many compiler runs in one minute. Please pause a few seconds and try again.',
  });
  const rustWarmLimiter = createRateLimiter({
    windowMs: () => resolveDynamicRuntimePolicy().rateLimitWindowMs,
    maxRequests: () =>
      resolveDynamicRateBudget('rustWarm', collectLiveInfrastructureSignals().signals).effectiveMax,
    message: 'Warm-up rate limit reached.',
  });
  const chessImportLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 12,
    message: 'Chess import rate limit reached. Please pause a few seconds and try again.',
  });

  let isFrontendReady = isProd;

  app.get('/api/health', (_req, res) => {
    const { signals, playgroundCooldownRemainingMs } = collectLiveInfrastructureSignals();
    const load = evaluateAdaptiveLoad(signals);
    const caps = buildRuntimeCapabilitiesSnapshot({
      startedAtMs: SERVER_STARTED_AT_MS,
      signals,
      playgroundCooldownRemainingMs,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      ready: isFrontendReady,
      runtime: 'node-express',
      startedAt: SERVER_STARTED_AT,
      startedAtMs: SERVER_STARTED_AT_MS,
      uptimeMs: Math.max(0, Date.now() - SERVER_STARTED_AT_MS),
      rustEdition: resolveRustEdition(process.env),
      executionBackend: isLocalRustcEnabled() ? 'local-rustc' : 'rust-playground',
      aiProvider: 'local-only',
      loadLevel: load.level,
      playgroundCircuit: signals.playgroundCoolingDown ? 'cooling-down' : 'healthy',
      coursesCount: caps.courses.length,
      proceduralFamiliesCount: caps.totalProceduralFamilies,
    });
  });

  app.use(
    createRuntimeRouter({
      startedAtMs: SERVER_STARTED_AT_MS,
      getSignals: collectLiveInfrastructureSignals,
    })
  );
  app.use(
    createRustRouter({
      maxCodeLength: initialPolicy.maxCodeLength,
      executeLimiter: rustExecuteLimiter,
      warmLimiter: rustWarmLimiter,
    })
  );
  app.use(createChessRouter({ importLimiter: chessImportLimiter }));
  app.use(createAiRouter());

  // Prevent unmatched /api/* routes from falling through to Vite/SPA index.html (HTTP 200 HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use('/api', createApiJsonErrorHandler());

  let viteMiddleware: RequestHandler | null = null;
  let viteInstance: { close: () => Promise<void> } | null = null;
  let viteReadyPromise: Promise<void> | null = null;

  if (!isProd) {
    const disableHmr =
      process.env.DISABLE_HMR === 'true' ||
      (Boolean(process.env.NGINX_PORT) && process.env.ENABLE_HMR !== 'true');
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
    void viteInstance?.close().catch(() => {});
    server.close(() => process.exit(0));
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

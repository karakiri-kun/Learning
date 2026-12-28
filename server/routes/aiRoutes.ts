import { Router } from 'express';

export function createAiRouter() {
  const router = Router();

  router.post('/api/ai/coach', (_req, res) => {
    res.status(503).json({
      error:
        'Cloud Edge AI runs on Cloudflare Workers deployments. Use Local Ollama or Browser WebGPU in local dev.',
      fallback: 'local-or-offline',
    });
  });

  return router;
}

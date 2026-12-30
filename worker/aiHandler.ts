import { createWorkerRateLimiter } from './rateLimit.ts';
import { jsonResponse, type FetchLike, type WorkerEnv } from './types.ts';

export const EDGE_AI_MODEL_ID = '@cf/google/gemma-4-26b-a4b-it';
export const MAX_BODY_BYTES = 32_768;
export const MAX_MESSAGES = 12;
export const MAX_TOTAL_CHARS = 6_000;
export const GUEST_MAX_TOKENS = 600;
export const AUTH_MAX_TOKENS = 900;
export const SUPABASE_AUTH_USER_URL = 'https://barlmjebqylivgtqsury.supabase.co/auth/v1/user';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_mR2KJCaKZADh5z_D-4UVFg_abbt_6_f';

const AUTH_CACHE_TTL_MS = 180_000;
const AUTH_CACHE_MAX_ENTRIES = 512;
const AUTH_VERIFY_TIMEOUT_MS = 4_000;
const MIN_TOKEN_LENGTH = 20;
const MAX_TOKEN_LENGTH = 4_096;

const GUEST_RATE_LIMIT_MESSAGE =
  'Guest AI limit reached (2/min). Sign in with Google for 5x higher limits, or switch to Local Ollama / WebGPU.';
const AUTH_RATE_LIMIT_MESSAGE =
  'Rate limit reached. Please pause a moment, or switch to Local Ollama / WebGPU.';

interface AuthCacheEntry {
  userId: string;
  expiresAtMs: number;
}

const verifiedTokenCache = new Map<string, AuthCacheEntry>();

export interface EdgeAiLimiters {
  guestLimiter: ReturnType<typeof createWorkerRateLimiter>;
  authLimiter: ReturnType<typeof createWorkerRateLimiter>;
}

const defaultGuestLimiter = createWorkerRateLimiter({ windowMs: 60_000, maxRequests: 2 });
const defaultAuthLimiter = createWorkerRateLimiter({ windowMs: 60_000, maxRequests: 10 });

export interface SanitizedChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getCachedUserId(tokenHash: string, now = Date.now()): string | null {
  const entry = verifiedTokenCache.get(tokenHash);
  if (!entry) return null;
  if (entry.expiresAtMs <= now) {
    verifiedTokenCache.delete(tokenHash);
    return null;
  }
  return entry.userId;
}

function setCachedUserId(tokenHash: string, userId: string, now = Date.now()): void {
  if (verifiedTokenCache.size >= AUTH_CACHE_MAX_ENTRIES) {
    const oldestKey = verifiedTokenCache.keys().next().value;
    if (oldestKey !== undefined) {
      verifiedTokenCache.delete(oldestKey);
    }
  }
  verifiedTokenCache.set(tokenHash, {
    userId,
    expiresAtMs: now + AUTH_CACHE_TTL_MS,
  });
}

async function verifyBearerUserId(
  authorizationHeader: string | null,
  fetchImpl: FetchLike
): Promise<string | null> {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
  if (!match) return null;
  const token = match[1].trim();
  if (token.length < MIN_TOKEN_LENGTH || token.length > MAX_TOKEN_LENGTH) return null;

  try {
    const tokenHash = await sha256Hex(token);
    const cached = getCachedUserId(tokenHash);
    if (cached) return cached;

    const res = await fetchImpl(SUPABASE_AUTH_USER_URL, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(AUTH_VERIFY_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: unknown };
    if (typeof data?.id !== 'string' || data.id.trim().length === 0) return null;

    const userId = data.id.trim();
    setCachedUserId(tokenHash, userId);
    return userId;
  } catch {
    return null;
  }
}

function sanitizeMessages(
  rawMessages: unknown
): { messages: SanitizedChatMessage[]; truncated: boolean } | null {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > MAX_MESSAGES) {
    return null;
  }

  const sanitized: SanitizedChatMessage[] = [];
  let remainingChars = MAX_TOTAL_CHARS;
  let truncated = false;

  for (const item of rawMessages) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as { role?: unknown; content?: unknown };
    if (
      candidate.role !== 'system' &&
      candidate.role !== 'user' &&
      candidate.role !== 'assistant'
    ) {
      continue;
    }
    if (typeof candidate.content !== 'string') continue;

    const trimmed = candidate.content.trim();
    if (!trimmed) continue;

    if (remainingChars <= 0) {
      truncated = true;
      break;
    }

    if (trimmed.length > remainingChars) {
      truncated = true;
    }
    const content = trimmed.length > remainingChars ? trimmed.slice(0, remainingChars) : trimmed;
    remainingChars -= content.length;
    sanitized.push({
      role: candidate.role,
      content,
    });
  }

  return sanitized.length > 0 ? { messages: sanitized, truncated } : null;
}

function buildSseResponseFromText(text: string, truncated = false): Response {
  const payload = `data: ${JSON.stringify({ response: text })}\n\ndata: [DONE]\n\n`;
  const headers: Record<string, string> = {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
  };
  if (truncated) {
    headers['X-Prompt-Truncated'] = '1';
  }
  return new Response(payload, {
    status: 200,
    headers,
  });
}

export async function handleEdgeAiCoach(
  request: Request,
  env: WorkerEnv,
  fetchImpl: FetchLike = fetch,
  limiters: EdgeAiLimiters = {
    guestLimiter: defaultGuestLimiter,
    authLimiter: defaultAuthLimiter,
  }
): Promise<Response> {
  if (!env.AI) {
    return jsonResponse(
      {
        error: 'Cloud Edge AI is not configured on this host. Use Local Ollama or Browser WebGPU.',
        fallback: 'local-or-offline',
      },
      503
    );
  }

  const verifiedUserId = await verifyBearerUserId(
    request.headers.get('Authorization'),
    fetchImpl
  );

  const isAuth = Boolean(verifiedUserId);
  const tier = isAuth ? 'auth' : 'guest';
  const rateKey = isAuth
    ? `uid:${verifiedUserId}`
    : `ip:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
  const maxTokens = isAuth ? AUTH_MAX_TOKENS : GUEST_MAX_TOKENS;
  const limiter = isAuth ? limiters.authLimiter : limiters.guestLimiter;

  const rate = limiter.check(rateKey);
  if (!rate.allowed) {
    return jsonResponse(
      {
        error: tier === 'auth' ? AUTH_RATE_LIMIT_MESSAGE : GUEST_RATE_LIMIT_MESSAGE,
        tier,
      },
      429,
      {
        'Retry-After': String(rate.retryAfterSeconds),
        'X-RateLimit-Limit': String(rate.limit),
        'X-RateLimit-Remaining': '0',
      }
    );
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: 'Failed to read request body.' }, 400);
  }

  if (rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request payload too large.' }, 413);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
    return jsonResponse({ error: 'Expected a JSON object body.' }, 400);
  }

  const sanitized = sanitizeMessages((parsedBody as { messages?: unknown }).messages);
  if (!sanitized) {
    return jsonResponse(
      { error: `Provide between 1 and ${MAX_MESSAGES} valid chat messages.` },
      400
    );
  }

  try {
    const result = await env.AI.run(EDGE_AI_MODEL_ID, {
      messages: sanitized.messages,
      max_tokens: maxTokens,
      stream: true,
      chat_template_kwargs: {
        enable_thinking: false,
      },
    });

    if (result instanceof ReadableStream) {
      const headers: Record<string, string> = {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      };
      if (sanitized.truncated) {
        headers['X-Prompt-Truncated'] = '1';
      }
      return new Response(result, {
        status: 200,
        headers,
      });
    }

    if (
      result &&
      typeof result === 'object' &&
      typeof (result as { response?: unknown }).response === 'string'
    ) {
      return buildSseResponseFromText(
        (result as { response: string }).response,
        sanitized.truncated
      );
    }

    return jsonResponse({ error: 'Cloud Edge AI returned an unexpected response.' }, 502);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('3021') || /quota|rate limit|capacity/i.test(message)) {
      return jsonResponse(
        {
          error: 'Daily Cloud Edge AI capacity reached. Switch to Local Ollama or Browser WebGPU.',
        },
        429
      );
    }
    return jsonResponse(
      {
        error: 'Cloud Edge AI request failed. Please try again or switch to Local Ollama / WebGPU.',
      },
      502
    );
  }
}

export function clearEdgeAiAuthCacheForTests(): void {
  verifiedTokenCache.clear();
}

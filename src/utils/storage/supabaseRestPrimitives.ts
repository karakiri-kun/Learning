import supabasePublicConfig from '../../../supabase-public-config.json' with { type: 'json' };
import {
  getSharedGoogleCalendarToken,
  setSharedGoogleCalendarToken,
} from '../googleCalendarTokenStore.ts';
import type { CloudUserInfo } from '../cloudSyncMerge.ts';

export const SUPABASE_GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
export const SUPABASE_SESSION_KEY = 'rbw_supabase_session_v1';
export const SUPABASE_PKCE_VERIFIER_KEY = 'rbw_supabase_pkce_verifier_v1';

let inFlightRefresh: Promise<SupabaseStoredSession | null> | null = null;

export interface SupabaseEnvConfig {
  readonly url: string;
  readonly anonKey: string;
}

export interface SupabaseStoredSession {
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly providerToken?: string;
  readonly expiresAtMs: number;
  readonly user: CloudUserInfo;
}

export function resolveSupabaseEnvConfig(override?: Partial<SupabaseEnvConfig>): SupabaseEnvConfig | null {
  const env =
    typeof import.meta !== 'undefined'
      ? ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {})
      : {};
  const url = (override?.url ?? env.VITE_SUPABASE_URL ?? supabasePublicConfig.url ?? '')
    .trim()
    .replace(/\/+$/, '');
  const anonKey = (
    override?.anonKey ??
    env.VITE_SUPABASE_ANON_KEY ??
    supabasePublicConfig.publishableKey ??
    ''
  ).trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Generates a high-entropy OAuth 2.0 PKCE code verifier (64 random bytes -> 86 base64url chars).
 */
function generatePkceVerifier(): string {
  const bytes = new Uint8Array(64);
  globalThis.crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

/**
 * Computes the RFC 7636 S256 PKCE code challenge: BASE64URL(SHA256(verifier)).
 */
export async function computePkceChallengeS256(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return toBase64Url(new Uint8Array(digest));
}

/**
 * Builds the Supabase GoTrue Google OAuth authorize URL. Defaults to standard
 * non-sensitive identity scopes (`includeCalendarScope: false`).
 */
export function buildSupabaseGoogleOAuthUrl(params: {
  readonly supabaseUrl: string;
  readonly redirectTo: string;
  readonly includeCalendarScope?: boolean;
  readonly codeChallenge?: string;
}): string {
  const base = params.supabaseUrl.replace(/\/+$/, '');
  const q = new URLSearchParams({
    provider: 'google',
    redirect_to: params.redirectTo,
  });
  if (params.includeCalendarScope === true) {
    q.set('scopes', SUPABASE_GOOGLE_CALENDAR_SCOPE);
  }
  if (params.codeChallenge) {
    q.set('code_challenge', params.codeChallenge);
    q.set('code_challenge_method', 's256');
  }
  return `${base}/auth/v1/authorize?${q.toString()}`;
}

/**
 * Generates a fresh PKCE verifier, stores it in `window.sessionStorage` (never `localStorage`),
 * and returns the Supabase GoTrue Google OAuth authorize URL with `code_challenge` + `s256`.
 */
export async function prepareSupabaseGoogleOAuthPkceUrl(params: {
  readonly supabaseUrl: string;
  readonly redirectTo: string;
  readonly includeCalendarScope?: boolean;
}): Promise<string> {
  const verifier = generatePkceVerifier();
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(SUPABASE_PKCE_VERIFIER_KEY, verifier);
    } catch {
      // Ignore storage quota errors
    }
  }
  const codeChallenge = await computePkceChallengeS256(verifier);
  return buildSupabaseGoogleOAuthUrl({
    ...params,
    codeChallenge,
  });
}

export function readRawSupabaseSession(): SupabaseStoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SUPABASE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseStoredSession>;
    if (!parsed.accessToken || !parsed.user?.uid) return null;
    return parsed as SupabaseStoredSession;
  } catch {
    return null;
  }
}

export function readSupabaseSession(): SupabaseStoredSession | null {
  const parsed = readRawSupabaseSession();
  if (!parsed) return null;
  if (typeof parsed.expiresAtMs === 'number' && parsed.expiresAtMs <= Date.now()) {
    return null;
  }
  if (parsed.providerToken) {
    setSharedGoogleCalendarToken(parsed.providerToken);
  }
  return parsed;
}

export async function refreshSupabaseSession(
  fetchImpl: typeof fetch = fetch
): Promise<SupabaseStoredSession | null> {
  if (inFlightRefresh) return inFlightRefresh;
  inFlightRefresh = (async (): Promise<SupabaseStoredSession | null> => {
    const raw = readRawSupabaseSession();
    if (!raw?.refreshToken) return null;
    const cfg = resolveSupabaseEnvConfig();
    if (!cfg) return null;
    try {
      const res = await fetchImpl(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          apikey: cfg.anonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: raw.refreshToken }),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        writeSupabaseSession(null);
        return null;
      }
      if (!res.ok) {
        return null;
      }
      const data = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        provider_token?: string;
        user?: {
          id?: string;
          email?: string;
          user_metadata?: { full_name?: string; name?: string; avatar_url?: string };
        };
      };
      if (!data?.access_token) return null;
      const mergedUser: CloudUserInfo = data.user?.id
        ? {
            uid: data.user.id,
            email: data.user.email ?? raw.user.email ?? '',
            displayName:
              data.user.user_metadata?.full_name ??
              data.user.user_metadata?.name ??
              raw.user.displayName ??
              data.user.email ??
              'Learner',
            photoUrl: data.user.user_metadata?.avatar_url ?? raw.user.photoUrl ?? '',
          }
        : raw.user;
      const refreshed: SupabaseStoredSession = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? raw.refreshToken,
        providerToken:
          data.provider_token ?? getSharedGoogleCalendarToken() ?? raw.providerToken ?? undefined,
        expiresAtMs: Date.now() + Math.max(60, Number(data.expires_in ?? 3600) - 30) * 1000,
        user: mergedUser,
      };
      writeSupabaseSession(refreshed);
      return refreshed;
    } catch {
      return null;
    }
  })().finally(() => {
    inFlightRefresh = null;
  });
  return inFlightRefresh;
}

export async function ensureFreshSupabaseSession(
  bufferMs = 120_000,
  fetchImpl: typeof fetch = fetch
): Promise<SupabaseStoredSession | null> {
  const raw = readRawSupabaseSession();
  if (!raw) return null;
  if (raw.expiresAtMs > Date.now() + bufferMs) {
    if (raw.providerToken) {
      setSharedGoogleCalendarToken(raw.providerToken);
    }
    return raw;
  }
  const refreshed = await refreshSupabaseSession(fetchImpl);
  if (refreshed) return refreshed;
  if (raw.expiresAtMs > Date.now()) {
    if (raw.providerToken) {
      setSharedGoogleCalendarToken(raw.providerToken);
    }
    return raw;
  }
  return null;
}

export function writeSupabaseSession(session: SupabaseStoredSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SUPABASE_SESSION_KEY);
      setSharedGoogleCalendarToken(null);
      return;
    }
    // Keep Google Calendar provider token strictly in-memory; never persist to localStorage
    setSharedGoogleCalendarToken(session.providerToken ?? null);
    const sanitizedForStorage: Omit<SupabaseStoredSession, 'providerToken'> = {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAtMs: session.expiresAtMs,
      user: session.user,
    };
    window.localStorage.setItem(SUPABASE_SESSION_KEY, JSON.stringify(sanitizedForStorage));
  } catch {
    // Ignore storage quota errors
  }
}

function stripOAuthCodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  const cleanParams = new URLSearchParams(window.location.search);
  cleanParams.delete('code');
  const nextSearch = cleanParams.toString();
  const nextUrl =
    window.location.pathname + (nextSearch ? `?${nextSearch}` : '') + window.location.hash;
  window.history.replaceState(null, '', nextUrl);
}

/**
 * Reads OAuth callback error params (`?error=`, `?error_description=`, or `#error=`),
 * strips `error`, `error_code`, and `error_description` from the URL, and returns a
 * clean human-readable message for display.
 */
export function consumeSupabaseOAuthError(): string | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const error = searchParams.get('error') ?? hashParams.get('error');
  const description =
    searchParams.get('error_description') ?? hashParams.get('error_description');
  if (!error && !description) return null;

  for (const key of ['error', 'error_code', 'error_description']) {
    searchParams.delete(key);
    hashParams.delete(key);
  }
  const nextSearch = searchParams.toString();
  const nextHash = hashParams.toString();
  window.history.replaceState(
    null,
    '',
    window.location.pathname + (nextSearch ? `?${nextSearch}` : '') + (nextHash ? `#${nextHash}` : '')
  );

  if (error === 'access_denied') {
    return 'Google sign-in was cancelled or denied.';
  }
  if (description) {
    return description.replace(/\+/g, ' ').trim();
  }
  return `Google sign-in failed (${error}).`;
}

/**
 * Completes the Supabase OAuth 2.0 PKCE redirect by exchanging `?code=` with the
 * `sessionStorage`-bound `code_verifier` via `/auth/v1/token?grant_type=pkce`.
 * Implicit `#access_token=` hash fragments are explicitly rejected and stripped.
 */
export async function consumeSupabaseOAuthHash(
  fetchImpl: typeof fetch = fetch
): Promise<SupabaseStoredSession | null> {
  if (typeof window === 'undefined') return null;

  // Reject legacy implicit-grant URL hashes to prevent token injection / account fixation
  if (window.location.hash.includes('access_token=')) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return null;
  }

  const searchParams = new URLSearchParams(window.location.search);
  const code = searchParams.get('code');
  if (!code) return null;

  let verifier: string | null = null;
  try {
    verifier = window.sessionStorage?.getItem(SUPABASE_PKCE_VERIFIER_KEY) ?? null;
    window.sessionStorage?.removeItem(SUPABASE_PKCE_VERIFIER_KEY);
  } catch {
    verifier = null;
  }

  stripOAuthCodeFromUrl();
  if (!verifier) {
    // Missing PKCE verifier in sessionStorage -> reject (login CSRF / account fixation protection)
    return null;
  }

  const cfg = resolveSupabaseEnvConfig();
  if (!cfg) return null;

  const tokenRes = await fetchImpl(`${cfg.url}/auth/v1/token?grant_type=pkce`, {
    method: 'POST',
    headers: {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      auth_code: code,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!tokenRes.ok) return null;

  const data = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    provider_token?: string;
    user?: {
      id?: string;
      email?: string;
      user_metadata?: { full_name?: string; name?: string; avatar_url?: string };
    };
  };
  if (!data?.access_token) return null;

  let userObj = data.user;
  if (!userObj?.id) {
    const userRes = await fetchImpl(`${cfg.url}/auth/v1/user`, {
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${data.access_token}`,
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!userRes.ok) return null;
    userObj = (await userRes.json()) as typeof userObj;
    if (!userObj?.id) return null;
  }

  const expiresInSec = Number(data.expires_in ?? 3600);
  const session: SupabaseStoredSession = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    providerToken: data.provider_token,
    expiresAtMs: Date.now() + Math.max(60, expiresInSec - 30) * 1000,
    user: {
      uid: userObj.id,
      email: userObj.email ?? '',
      displayName:
        userObj.user_metadata?.full_name ??
        userObj.user_metadata?.name ??
        userObj.email ??
        'Learner',
      photoUrl: userObj.user_metadata?.avatar_url ?? '',
    },
  };
  writeSupabaseSession(session);
  return session;
}

export async function supabaseRestFetch<T>(params: {
  readonly path: string;
  readonly method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  readonly body?: unknown;
  readonly prefer?: string;
  readonly requireAuth?: boolean;
  readonly fetchImpl?: typeof fetch;
}): Promise<T | null> {
  const cfg = resolveSupabaseEnvConfig();
  if (!cfg) {
    throw new Error('Supabase is not configured (missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY).');
  }
  const fetchFn = params.fetchImpl ?? fetch;
  const requireAuth = params.requireAuth !== false;
  const session = requireAuth
    ? await ensureFreshSupabaseSession(120_000, fetchFn)
    : readSupabaseSession();
  if (requireAuth && !session?.accessToken) {
    throw new Error('Supabase session required.');
  }

  const headers: Record<string, string> = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${session?.accessToken ?? cfg.anonKey}`,
  };
  if (params.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (params.prefer) {
    headers.Prefer = params.prefer;
  }

  const url = `${cfg.url}/rest/v1/${params.path}`;
  const bodyStr = params.body !== undefined ? JSON.stringify(params.body) : undefined;
  let res = await fetchFn(url, {
    method: params.method ?? 'GET',
    headers,
    body: bodyStr,
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401 && requireAuth) {
    const refreshed = await refreshSupabaseSession(fetchFn);
    if (refreshed?.accessToken) {
      res = await fetchFn(url, {
        method: params.method ?? 'GET',
        headers: {
          ...headers,
          Authorization: `Bearer ${refreshed.accessToken}`,
        },
        body: bodyStr,
        signal: AbortSignal.timeout(10_000),
      });
    }
  }
  if (!res.ok) {
    throw new Error(`Supabase REST ${params.method ?? 'GET'} ${params.path} failed (${res.status})`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? (JSON.parse(text) as T) : null;
}

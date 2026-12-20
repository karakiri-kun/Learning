import supabasePublicConfig from '../../../supabase-public-config.json' with { type: 'json' };
import { setSharedGoogleCalendarToken } from '../googleCalendarTokenStore.ts';
import type { CloudUserInfo } from '../cloudSyncMerge.ts';

export const SUPABASE_GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
export const SUPABASE_SESSION_KEY = 'rbw_supabase_session_v1';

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

/**
 * Builds the Supabase GoTrue Google OAuth authorize URL requesting the
 * `calendar.events` scope so `googleCalendarClient` receives a `provider_token`.
 */
export function buildSupabaseGoogleOAuthUrl(params: {
  readonly supabaseUrl: string;
  readonly redirectTo: string;
  readonly includeCalendarScope?: boolean;
}): string {
  const base = params.supabaseUrl.replace(/\/+$/, '');
  const q = new URLSearchParams({
    provider: 'google',
    redirect_to: params.redirectTo,
  });
  if (params.includeCalendarScope !== false) {
    q.set('scopes', SUPABASE_GOOGLE_CALENDAR_SCOPE);
  }
  return `${base}/auth/v1/authorize?${q.toString()}`;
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
        providerToken: data.provider_token ?? raw.providerToken,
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
    window.localStorage.setItem(SUPABASE_SESSION_KEY, JSON.stringify(session));
    if (session.providerToken) {
      setSharedGoogleCalendarToken(session.providerToken);
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Parses Supabase OAuth redirect hash tokens (`#access_token=...&provider_token=...`)
 * on return from Google Sign-In and hydrates the user profile via `/auth/v1/user`.
 */
export async function consumeSupabaseOAuthHash(): Promise<SupabaseStoredSession | null> {
  if (typeof window === 'undefined' || !window.location.hash.includes('access_token=')) {
    return null;
  }
  const cfg = resolveSupabaseEnvConfig();
  if (!cfg) return null;

  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  if (!accessToken) return null;

  const expiresInSec = Number(params.get('expires_in') ?? '3600');
  const providerToken = params.get('provider_token') ?? undefined;
  const refreshToken = params.get('refresh_token') ?? undefined;

  const userRes = await fetch(`${cfg.url}/auth/v1/user`, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!userRes.ok) return null;
  const u = (await userRes.json()) as {
    id: string;
    email?: string;
    user_metadata?: { full_name?: string; name?: string; avatar_url?: string };
  };
  const session: SupabaseStoredSession = {
    accessToken,
    refreshToken,
    providerToken,
    expiresAtMs: Date.now() + Math.max(60, expiresInSec - 30) * 1000,
    user: {
      uid: u.id,
      email: u.email ?? '',
      displayName: u.user_metadata?.full_name ?? u.user_metadata?.name ?? u.email ?? 'Learner',
      photoUrl: u.user_metadata?.avatar_url ?? '',
    },
  };
  writeSupabaseSession(session);
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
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

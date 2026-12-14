import supabasePublicConfig from '../../../supabase-public-config.json' with { type: 'json' };
import { setSharedGoogleCalendarToken } from '../googleCalendarTokenStore.ts';
import type { CloudUserInfo } from '../cloudSyncMerge.ts';

export const SUPABASE_GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const SUPABASE_SESSION_KEY = 'rbw_supabase_session_v1';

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

export function readSupabaseSession(): SupabaseStoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SUPABASE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseStoredSession>;
    if (!parsed.accessToken || !parsed.user?.uid) return null;
    if (typeof parsed.expiresAtMs === 'number' && parsed.expiresAtMs <= Date.now()) {
      return null;
    }
    if (parsed.providerToken) {
      setSharedGoogleCalendarToken(parsed.providerToken);
    }
    return parsed as SupabaseStoredSession;
  } catch {
    return null;
  }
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
}): Promise<T | null> {
  const cfg = resolveSupabaseEnvConfig();
  if (!cfg) {
    throw new Error('Supabase is not configured (missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY).');
  }
  const session = readSupabaseSession();
  if (params.requireAuth !== false && !session?.accessToken) {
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

  const res = await fetch(`${cfg.url}/rest/v1/${params.path}`, {
    method: params.method ?? 'GET',
    headers,
    body: params.body !== undefined ? JSON.stringify(params.body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`Supabase REST ${params.method ?? 'GET'} ${params.path} failed (${res.status})`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? (JSON.parse(text) as T) : null;
}

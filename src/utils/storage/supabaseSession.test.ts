import assert from 'node:assert/strict';
import test from 'node:test';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';

test('Supabase session refresh silently rotates expired JWTs and persists the rotated token', async () => {
  await withMockLocalStorage(async (localStorage) => {
    const {
      SUPABASE_SESSION_KEY,
      ensureFreshSupabaseSession,
      readRawSupabaseSession,
      readSupabaseSession,
    } = await import('./supabaseRestPrimitives.ts');

    const expiredSession = {
      accessToken: 'expired-jwt',
      refreshToken: 'refresh-1',
      providerToken: 'gcal-old',
      expiresAtMs: Date.now() - 60_000,
      user: {
        uid: 'u-1',
        email: 'learner@example.com',
        displayName: 'Learner',
        photoUrl: '',
      },
    };
    localStorage.setItem(SUPABASE_SESSION_KEY, JSON.stringify(expiredSession));

    assert.equal(readSupabaseSession(), null);
    assert.equal(readRawSupabaseSession()?.accessToken, 'expired-jwt');

    const calls: { url: string; init?: RequestInit }[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), init });
      return new Response(
        JSON.stringify({
          access_token: 'fresh-jwt',
          refresh_token: 'refresh-2',
          expires_in: 3600,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const fresh = await ensureFreshSupabaseSession(120_000, mockFetch);
    assert.ok(fresh);
    assert.equal(fresh.accessToken, 'fresh-jwt');
    assert.equal(fresh.refreshToken, 'refresh-2');
    assert.equal(fresh.providerToken, 'gcal-old');
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/auth\/v1\/token\?grant_type=refresh_token$/);
    assert.equal(calls[0].init?.method, 'POST');
    assert.equal(JSON.parse(String(calls[0].init?.body)).refresh_token, 'refresh-1');

    const { getSharedGoogleCalendarToken } = await import('../googleCalendarTokenStore.ts');
    const persisted = JSON.parse(localStorage.getItem(SUPABASE_SESSION_KEY) ?? '{}');
    assert.equal(persisted.accessToken, 'fresh-jwt');
    assert.equal(persisted.refreshToken, 'refresh-2');
    assert.equal(persisted.providerToken, undefined);
    assert.equal(getSharedGoogleCalendarToken(), 'gcal-old');
  });
});

test('refreshSupabaseSession deduplicates concurrent calls via single-flight promise', async () => {
  await withMockLocalStorage(async (localStorage) => {
    const { SUPABASE_SESSION_KEY, refreshSupabaseSession } = await import(
      './supabaseRestPrimitives.ts'
    );

    localStorage.setItem(
      SUPABASE_SESSION_KEY,
      JSON.stringify({
        accessToken: 'stale-jwt',
        refreshToken: 'refresh-single-flight',
        expiresAtMs: Date.now() - 10_000,
        user: { uid: 'u-2', email: 'a@b.com', displayName: 'A', photoUrl: '' },
      })
    );

    let fetchCount = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const mockFetch: typeof fetch = async () => {
      fetchCount += 1;
      await gate;
      return new Response(
        JSON.stringify({
          access_token: 'rotated-once-jwt',
          refresh_token: 'refresh-next',
          expires_in: 3600,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const p1 = refreshSupabaseSession(mockFetch);
    const p2 = refreshSupabaseSession(mockFetch);
    release();
    const [r1, r2] = await Promise.all([p1, p2]);

    assert.equal(fetchCount, 1);
    assert.equal(r1?.accessToken, 'rotated-once-jwt');
    assert.equal(r2?.accessToken, 'rotated-once-jwt');
  });
});

test('refreshSupabaseSession preserves session on 5xx/offline and clears it on 401', async () => {
  await withMockLocalStorage(async (localStorage) => {
    const { SUPABASE_SESSION_KEY, refreshSupabaseSession } = await import(
      './supabaseRestPrimitives.ts'
    );

    const seed = JSON.stringify({
      accessToken: 'old-jwt',
      refreshToken: 'refresh-alive',
      expiresAtMs: Date.now() - 10_000,
      user: { uid: 'u-3', email: 'c@d.com', displayName: 'C', photoUrl: '' },
    });
    localStorage.setItem(SUPABASE_SESSION_KEY, seed);

    const offlineFetch: typeof fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    assert.equal(await refreshSupabaseSession(offlineFetch), null);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), seed);

    const serverErrorFetch: typeof fetch = async () =>
      new Response('upstream error', { status: 500 });
    assert.equal(await refreshSupabaseSession(serverErrorFetch), null);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), seed);

    const unauthorizedFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 401 });
    assert.equal(await refreshSupabaseSession(unauthorizedFetch), null);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), null);
  });
});

test('supabaseRestFetch retries once on HTTP 401 after refreshing the token', async () => {
  await withMockLocalStorage(async (localStorage) => {
    const { SUPABASE_SESSION_KEY, supabaseRestFetch } = await import(
      './supabaseRestPrimitives.ts'
    );

    localStorage.setItem(
      SUPABASE_SESSION_KEY,
      JSON.stringify({
        accessToken: 'jwt-before-401',
        refreshToken: 'refresh-for-401',
        expiresAtMs: Date.now() + 300_000,
        user: { uid: 'u-4', email: 'e@f.com', displayName: 'E', photoUrl: '' },
      })
    );

    const calls: { url: string; auth?: string }[] = [];
    let restAttempts = 0;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({ url, auth: headers.Authorization });

      if (url.includes('/auth/v1/token?grant_type=refresh_token')) {
        return new Response(
          JSON.stringify({
            access_token: 'jwt-after-refresh',
            refresh_token: 'refresh-after-401',
            expires_in: 3600,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      restAttempts += 1;
      if (restAttempts === 1) {
        return new Response('JWT expired', { status: 401 });
      }
      return new Response(JSON.stringify([{ ok: true }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const rows = await supabaseRestFetch<{ ok: boolean }[]>({
      path: 'user_profiles?select=id',
      fetchImpl: mockFetch,
    });

    assert.deepEqual(rows, [{ ok: true }]);
    assert.equal(restAttempts, 2);
    assert.equal(calls.length, 3);
    assert.equal(calls[0].auth, 'Bearer jwt-before-401');
    assert.match(calls[1].url, /\/auth\/v1\/token\?grant_type=refresh_token$/);
    assert.equal(calls[2].auth, 'Bearer jwt-after-refresh');
  });
});

test('PKCE OAuth URL generation computes S256 challenge and stores verifier only in sessionStorage', async () => {
  await withMockLocalStorage(async (localStorage, sessionStorage) => {
    const {
      SUPABASE_PKCE_VERIFIER_KEY,
      computePkceChallengeS256,
      prepareSupabaseGoogleOAuthPkceUrl,
    } = await import('./supabaseRestPrimitives.ts');

    // RFC 7636 Appendix B test vector
    const rfcChallenge = await computePkceChallengeS256(
      'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
    );
    assert.equal(rfcChallenge, 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');

    const authUrl = await prepareSupabaseGoogleOAuthPkceUrl({
      supabaseUrl: 'https://demo.supabase.co/',
      redirectTo: 'http://localhost:3000/',
    });
    const parsed = new URL(authUrl);
    const verifier = sessionStorage.getItem(SUPABASE_PKCE_VERIFIER_KEY);
    assert.ok(verifier && verifier.length >= 43, 'PKCE verifier must be stored in sessionStorage');
    assert.equal(
      localStorage.getItem(SUPABASE_PKCE_VERIFIER_KEY),
      null,
      'PKCE verifier must never be written to localStorage'
    );
    assert.equal(parsed.searchParams.get('code_challenge_method'), 's256');
    assert.equal(
      parsed.searchParams.get('code_challenge'),
      await computePkceChallengeS256(verifier)
    );
  });
});

test('consumeSupabaseOAuthHash exchanges ?code= with sessionStorage verifier and strips URL code', async () => {
  await withMockLocalStorage(async (localStorage, sessionStorage) => {
    const {
      SUPABASE_PKCE_VERIFIER_KEY,
      SUPABASE_SESSION_KEY,
      consumeSupabaseOAuthHash,
    } = await import('./supabaseRestPrimitives.ts');
    const { getSharedGoogleCalendarToken } = await import('../googleCalendarTokenStore.ts');

    sessionStorage.setItem(SUPABASE_PKCE_VERIFIER_KEY, 'test-pkce-verifier-1234567890');
    let replacedUrl = '';
    const win = globalThis.window as unknown as {
      location: { search: string; hash: string; pathname: string };
      history: { replaceState: (_s: unknown, _t: string, url: string) => void };
    };
    win.location.pathname = '/workbench';
    win.location.search = '?code=auth-code-xyz&course=rust';
    win.history.replaceState = (_s, _t, url) => {
      replacedUrl = url;
    };

    const calls: { url: string; body?: string }[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), body: init?.body ? String(init.body) : undefined });
      return new Response(
        JSON.stringify({
          access_token: 'pkce-jwt-1',
          refresh_token: 'pkce-refresh-1',
          provider_token: 'gcal-secret-token',
          expires_in: 3600,
          user: {
            id: 'u-pkce',
            email: 'pkce@example.com',
            user_metadata: { full_name: 'PKCE User' },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const session = await consumeSupabaseOAuthHash(mockFetch);
    assert.ok(session);
    assert.equal(session.accessToken, 'pkce-jwt-1');
    assert.equal(session.user.uid, 'u-pkce');
    assert.equal(sessionStorage.getItem(SUPABASE_PKCE_VERIFIER_KEY), null);
    assert.equal(replacedUrl, '/workbench?course=rust');
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/auth\/v1\/token\?grant_type=pkce$/);
    assert.deepEqual(JSON.parse(calls[0].body ?? '{}'), {
      auth_code: 'auth-code-xyz',
      code_verifier: 'test-pkce-verifier-1234567890',
    });

    // Issue #10: providerToken lives ONLY in memory, never in localStorage
    assert.equal(getSharedGoogleCalendarToken(), 'gcal-secret-token');
    const rawStored = localStorage.getItem(SUPABASE_SESSION_KEY) ?? '';
    assert.equal(rawStored.includes('providerToken'), false);
    assert.equal(rawStored.includes('gcal-secret-token'), false);
  });
});

test('consumeSupabaseOAuthHash rejects ?code= without sessionStorage verifier and rejects #access_token=', async () => {
  await withMockLocalStorage(async (localStorage) => {
    const { SUPABASE_SESSION_KEY, consumeSupabaseOAuthHash } = await import(
      './supabaseRestPrimitives.ts'
    );

    let fetchCount = 0;
    const mockFetch: typeof fetch = async () => {
      fetchCount += 1;
      return new Response('{}', { status: 200 });
    };

    const win = globalThis.window as unknown as {
      location: { search: string; hash: string; pathname: string };
      history: { replaceState: (_s: unknown, _t: string, url: string) => void };
    };
    const replacedUrls: string[] = [];
    win.location.pathname = '/';
    win.history.replaceState = (_s, _t, url) => {
      replacedUrls.push(url);
    };

    // 1. ?code= without verifier -> rejected (login CSRF / fixation protection)
    win.location.search = '?code=forged-code';
    win.location.hash = '';
    const missingVerifierRes = await consumeSupabaseOAuthHash(mockFetch);
    assert.equal(missingVerifierRes, null);
    assert.equal(fetchCount, 0);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), null);
    assert.equal(replacedUrls[0], '/');

    // 2. #access_token=attacker_token -> rejected and stripped
    win.location.search = '';
    win.location.hash = '#access_token=attacker_token&provider_token=evil';
    const hashInjectionRes = await consumeSupabaseOAuthHash(mockFetch);
    assert.equal(hashInjectionRes, null);
    assert.equal(fetchCount, 0);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), null);
    assert.equal(replacedUrls[1], '/');
  });
});

test('writeSupabaseSession stores providerToken in memory only and strips it from localStorage', async () => {
  await withMockLocalStorage(async (localStorage) => {
    const { SUPABASE_SESSION_KEY, writeSupabaseSession } = await import(
      './supabaseRestPrimitives.ts'
    );
    const { getSharedGoogleCalendarToken } = await import('../googleCalendarTokenStore.ts');

    writeSupabaseSession({
      accessToken: 'jwt-123',
      refreshToken: 'ref-123',
      providerToken: 'ya29.secret-google-calendar-token',
      expiresAtMs: Date.now() + 3_600_000,
      user: { uid: 'u-hygiene', email: 'h@example.com', displayName: 'H', photoUrl: '' },
    });

    assert.equal(getSharedGoogleCalendarToken(), 'ya29.secret-google-calendar-token');
    const raw = localStorage.getItem(SUPABASE_SESSION_KEY) ?? '';
    assert.equal(raw.includes('providerToken'), false);
    assert.equal(raw.includes('ya29.secret-google-calendar-token'), false);

    const parsed = JSON.parse(raw);
    assert.equal(parsed.accessToken, 'jwt-123');
    assert.equal(parsed.refreshToken, 'ref-123');
    assert.equal(parsed.providerToken, undefined);

    writeSupabaseSession(null);
    assert.equal(getSharedGoogleCalendarToken(), null);
    assert.equal(localStorage.getItem(SUPABASE_SESSION_KEY), null);
  });
});

test('buildSupabaseGoogleOAuthUrl defaults to least-privilege identity scopes', async () => {
  const { SUPABASE_GOOGLE_CALENDAR_SCOPE, buildSupabaseGoogleOAuthUrl } = await import(
    './supabaseRestPrimitives.ts'
  );

  const defaultUrl = new URL(
    buildSupabaseGoogleOAuthUrl({
      supabaseUrl: 'https://demo.supabase.co',
      redirectTo: 'http://localhost:3000/',
    })
  );
  assert.equal(defaultUrl.searchParams.get('scopes'), null);

  const calUrl = new URL(
    buildSupabaseGoogleOAuthUrl({
      supabaseUrl: 'https://demo.supabase.co',
      redirectTo: 'http://localhost:3000/',
      includeCalendarScope: true,
    })
  );
  assert.equal(calUrl.searchParams.get('scopes'), SUPABASE_GOOGLE_CALENDAR_SCOPE);
});

test('consumeSupabaseOAuthError returns readable message and strips error params', async () => {
  await withMockLocalStorage(async () => {
    const { consumeSupabaseOAuthError } = await import('./supabaseRestPrimitives.ts');

    const win = globalThis.window as unknown as {
      location: { search: string; hash: string; pathname: string };
      history: { replaceState: (_s: unknown, _t: string, url: string) => void };
    };
    const replacedUrls: string[] = [];
    win.location.pathname = '/workbench';
    win.history.replaceState = (_s, _t, url) => {
      replacedUrls.push(url);
    };

    win.location.search =
      '?error=access_denied&error_code=403&error_description=User+denied+access&course=rust';
    win.location.hash = '';
    const msg = consumeSupabaseOAuthError();
    assert.equal(msg, 'Google sign-in was cancelled or denied.');
    assert.equal(replacedUrls[0], '/workbench?course=rust');

    win.location.search = '';
    win.location.hash = '#error=server_error&error_description=Temporary+outage';
    const hashMsg = consumeSupabaseOAuthError();
    assert.equal(hashMsg, 'Temporary outage');
    assert.equal(replacedUrls[1], '/workbench');

    win.location.search = '?course=rust';
    win.location.hash = '';
    assert.equal(consumeSupabaseOAuthError(), null);
  });
});

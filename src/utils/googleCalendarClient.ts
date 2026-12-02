import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ScheduledStudyBlock } from '../types/workbench';
import {
  executeCalendarFetchWithRetry,
  GoogleCalendarAuthExpiredError,
  listAllWorkbenchCalendarEvents,
  planGoogleCalendarSyncDiff,
  RBW_CALENDAR_SOURCE_TAG,
  verifyGoogleCalendarTokenPreflight,
  type GoogleCalendarSyncProgress,
  type GoogleCalendarSyncResult,
  type GoogleCalendarUserSummary,
} from './googleCalendarSync';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
// Conservative 55-minute client-side TTL (Google OAuth access tokens expire at 60m)
const ACCESS_TOKEN_TTL_MS = 55 * 60_000;
const MUTATION_CONCURRENCY = 4;

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let isSigningIn = false;
// In-memory access token cache only — never persisted to localStorage or sessionStorage.
let cachedAccessToken: string | null = null;
let cachedAccessTokenExpiresAtMs: number | null = null;

function clearCachedToken(): void {
  cachedAccessToken = null;
  cachedAccessTokenExpiresAtMs = null;
}

function isCachedTokenFresh(): boolean {
  if (!cachedAccessToken || !cachedAccessTokenExpiresAtMs) return false;
  return Date.now() < cachedAccessTokenExpiresAtMs;
}

function ensureAuth(): Auth {
  if (firebaseAuth) return firebaseAuth;
  const existing = getApps();
  firebaseApp = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);
  return firebaseAuth;
}

function buildProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  return provider;
}

export function initGoogleCalendarAuth(
  onAuthSuccess?: (user: GoogleCalendarUserSummary, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  try {
    const auth = ensureAuth();
    return onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        if (isCachedTokenFresh() && cachedAccessToken) {
          onAuthSuccess?.(
            {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
            },
            cachedAccessToken
          );
        } else if (!isSigningIn) {
          clearCachedToken();
          onAuthFailure?.();
        }
      } else {
        clearCachedToken();
        onAuthFailure?.();
      }
    });
  } catch {
    onAuthFailure?.();
    return () => {};
  }
}

export async function signInWithGoogleCalendar(): Promise<{
  user: GoogleCalendarUserSummary;
  accessToken: string;
}> {
  const auth = ensureAuth();
  const provider = buildProvider();
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in succeeded but no Calendar access token was returned.');
    }
    cachedAccessToken = credential.accessToken;
    cachedAccessTokenExpiresAtMs = Date.now() + ACCESS_TOKEN_TTL_MS;
    return {
      user: {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
      },
      accessToken: cachedAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function getGoogleCalendarAccessToken(): Promise<string | null> {
  if (!isCachedTokenFresh()) {
    clearCachedToken();
    return null;
  }
  return cachedAccessToken;
}

export async function signOutGoogleCalendar(): Promise<void> {
  clearCachedToken();
  try {
    const auth = ensureAuth();
    await auth.signOut();
  } catch {
    // Ignore sign-out errors if auth was never initialized
  }
}

async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const nextIdx = cursor++;
      await worker(items[nextIdx]);
    }
  });
  await Promise.all(runners);
}

export async function syncStudyPlanToGoogleCalendar(
  blocks: readonly ScheduledStudyBlock[],
  options: {
    timeZone?: string;
    onProgress?: (progress: GoogleCalendarSyncProgress) => void;
  } = {}
): Promise<GoogleCalendarSyncResult> {
  const timeZone = options.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const accessToken = await getGoogleCalendarAccessToken();
  if (!accessToken) {
    throw new GoogleCalendarAuthExpiredError(
      'Google Calendar session expired or not connected. Please sign in with Google again.'
    );
  }

  const retryOptions = { onAuthExpired: clearCachedToken };

  // 1. Pre-flight check ensures the OAuth token is still valid BEFORE mutating anything
  options.onProgress?.({ phase: 'checking', done: 0, total: 1 });
  await verifyGoogleCalendarTokenPreflight({
    fetchFn: fetch,
    accessToken,
    baseUrl: CALENDAR_API_BASE,
    retryOptions,
  });

  // 2. Paginated read of ALL workbench-tagged events (follows nextPageToken)
  options.onProgress?.({ phase: 'listing', done: 0, total: 1 });
  const existingEvents = await listAllWorkbenchCalendarEvents({
    fetchFn: fetch,
    accessToken,
    baseUrl: CALENDAR_API_BASE,
    retryOptions,
  });

  // 3. Diff with true change detection — unchanged events incur 0 write calls
  const diff = planGoogleCalendarSyncDiff({
    blocks,
    existingEvents,
    timeZone,
  });

  const totalOps = diff.toCreate.length + diff.toUpdate.length + diff.toDelete.length;
  let completedOps = 0;
  let created = 0;
  let updated = 0;
  let deleted = 0;

  const reportProgress = () => {
    options.onProgress?.({ phase: 'applying', done: completedOps, total: totalOps });
  };
  reportProgress();

  type MutationTask =
    | { kind: 'create'; item: (typeof diff.toCreate)[number] }
    | { kind: 'update'; item: (typeof diff.toUpdate)[number] }
    | { kind: 'delete'; item: (typeof diff.toDelete)[number] };

  const tasks: MutationTask[] = [
    ...diff.toCreate.map((item) => ({ kind: 'create' as const, item })),
    ...diff.toUpdate.map((item) => ({ kind: 'update' as const, item })),
    ...diff.toDelete.map((item) => ({ kind: 'delete' as const, item })),
  ];

  await runWithConcurrency(tasks, MUTATION_CONCURRENCY, async (task) => {
    if (task.kind === 'create') {
      const res = await executeCalendarFetchWithRetry(
        fetch,
        CALENDAR_API_BASE,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(task.item.payload),
        },
        retryOptions
      );
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Failed to create calendar event (${res.status}): ${body.slice(0, 120)}`);
      }
      created += 1;
    } else if (task.kind === 'update') {
      const res = await executeCalendarFetchWithRetry(
        fetch,
        `${CALENDAR_API_BASE}/${encodeURIComponent(task.item.eventId)}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(task.item.payload),
        },
        retryOptions
      );
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Failed to update calendar event (${res.status}): ${body.slice(0, 120)}`);
      }
      updated += 1;
    } else {
      const res = await executeCalendarFetchWithRetry(
        fetch,
        `${CALENDAR_API_BASE}/${encodeURIComponent(task.item.id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
        retryOptions
      );
      if (res.ok || res.status === 404 || res.status === 410) {
        deleted += 1;
      }
    }
    completedOps += 1;
    reportProgress();
  });

  return {
    created,
    updated,
    deleted,
    skipped: diff.unchanged.length,
    totalActive: diff.toCreate.length + diff.toUpdate.length + diff.unchanged.length,
  };
}

export async function removeSyncedStudyPlanFromGoogleCalendar(
  onProgress?: (progress: GoogleCalendarSyncProgress) => void
): Promise<{ deleted: number }> {
  const accessToken = await getGoogleCalendarAccessToken();
  if (!accessToken) {
    throw new GoogleCalendarAuthExpiredError(
      'Google Calendar session expired or not connected. Please sign in with Google again.'
    );
  }

  const retryOptions = { onAuthExpired: clearCachedToken };
  onProgress?.({ phase: 'checking', done: 0, total: 1 });
  await verifyGoogleCalendarTokenPreflight({
    fetchFn: fetch,
    accessToken,
    baseUrl: CALENDAR_API_BASE,
    retryOptions,
  });

  onProgress?.({ phase: 'listing', done: 0, total: 1 });
  const existingEvents = await listAllWorkbenchCalendarEvents({
    fetchFn: fetch,
    accessToken,
    baseUrl: CALENDAR_API_BASE,
    retryOptions,
  });
  const ownedEvents = existingEvents.filter(
    (ev) => ev.extendedProperties?.private?.rbwSource === RBW_CALENDAR_SOURCE_TAG
  );

  let deleted = 0;
  let completedOps = 0;
  onProgress?.({ phase: 'applying', done: 0, total: ownedEvents.length });

  await runWithConcurrency(ownedEvents, MUTATION_CONCURRENCY, async (ev) => {
    const res = await executeCalendarFetchWithRetry(
      fetch,
      `${CALENDAR_API_BASE}/${encodeURIComponent(ev.id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
      retryOptions
    );
    if (res.ok || res.status === 404 || res.status === 410) {
      deleted += 1;
    }
    completedOps += 1;
    onProgress?.({ phase: 'applying', done: completedOps, total: ownedEvents.length });
  });

  return { deleted };
}

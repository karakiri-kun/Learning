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
import {
  clearSharedGoogleCalendarToken,
  getSharedGoogleCalendarToken,
  setSharedGoogleCalendarToken,
} from './googleCalendarTokenStore';
import { runWithBoundedConcurrency } from './idempotentSyncEngine';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
// Sequential writes with polite pacing prevent Google Calendar 403 rateLimitExceeded bursts
const MUTATION_CONCURRENCY = 1;
const MUTATION_PACE_DELAY_MS = 350;

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let isSigningIn = false;

function clearCachedToken(): void {
  clearSharedGoogleCalendarToken();
}

function isCachedTokenFresh(): boolean {
  return getSharedGoogleCalendarToken() !== null;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ensureAuth(): Auth {
  if (firebaseAuth) return firebaseAuth;
  const existing = getApps();
  firebaseApp = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);
  return firebaseAuth;
}

function buildProvider(loginHint?: string | null): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  const resolvedHint = loginHint || firebaseAuth?.currentUser?.email || null;
  if (resolvedHint) {
    provider.setCustomParameters({ login_hint: resolvedHint });
  }
  return provider;
}

export function initGoogleCalendarAuth(
  onAuthSuccess?: (user: GoogleCalendarUserSummary, token: string | null) => void,
  onAuthFailure?: () => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  try {
    const auth = ensureAuth();
    return onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        onAuthSuccess?.(
          {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
          },
          isCachedTokenFresh() ? getSharedGoogleCalendarToken() : null
        );
      } else if (!isSigningIn) {
        clearCachedToken();
        onAuthFailure?.();
      }
    });
  } catch {
    return () => {};
  }
}

export async function signInWithGoogleCalendar(loginHint?: string | null): Promise<{
  user: GoogleCalendarUserSummary;
  accessToken: string;
}> {
  const auth = ensureAuth();
  const provider = buildProvider(loginHint);
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in succeeded but no Calendar access token was returned.');
    }
    setSharedGoogleCalendarToken(credential.accessToken);
    return {
      user: {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
      },
      accessToken: credential.accessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function getGoogleCalendarAccessToken(): Promise<string | null> {
  return getSharedGoogleCalendarToken();
}

async function resolveOrRefreshAccessToken(loginHint?: string | null): Promise<string> {
  const existing = await getGoogleCalendarAccessToken();
  if (existing) return existing;
  const refreshed = await signInWithGoogleCalendar(loginHint);
  return refreshed.accessToken;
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

export async function syncStudyPlanToGoogleCalendar(
  blocks: readonly ScheduledStudyBlock[],
  options: {
    timeZone?: string;
    loginHint?: string | null;
    onProgress?: (progress: GoogleCalendarSyncProgress) => void;
  } = {}
): Promise<GoogleCalendarSyncResult> {
  const timeZone = options.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const accessToken = await resolveOrRefreshAccessToken(options.loginHint);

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

  await runWithBoundedConcurrency(tasks, MUTATION_CONCURRENCY, async (task) => {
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
      await sleepMs(MUTATION_PACE_DELAY_MS);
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
      await sleepMs(MUTATION_PACE_DELAY_MS);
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
      await sleepMs(MUTATION_PACE_DELAY_MS);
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
  onProgress?: (progress: GoogleCalendarSyncProgress) => void,
  loginHint?: string | null
): Promise<{ deleted: number }> {
  const accessToken = await resolveOrRefreshAccessToken(loginHint);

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

  await runWithBoundedConcurrency(ownedEvents, MUTATION_CONCURRENCY, async (ev) => {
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
    await sleepMs(MUTATION_PACE_DELAY_MS);
  });

  return { deleted };
}

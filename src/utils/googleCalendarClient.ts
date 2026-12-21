import type { ScheduledStudyBlock } from '../types/workbench';
import {
  executeCalendarFetchWithRetry,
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
import { supabaseCloudAdapter } from './storage/supabaseCloudAdapter';
import {
  buildSupabaseGoogleOAuthUrl,
  readSupabaseSession,
  resolveSupabaseEnvConfig,
} from './storage/supabaseRestPrimitives';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
// Sequential writes with polite pacing prevent Google Calendar 403 rateLimitExceeded bursts
const MUTATION_CONCURRENCY = 1;
const MUTATION_PACE_DELAY_MS = 350;

function clearCachedToken(): void {
  clearSharedGoogleCalendarToken();
}

function isCachedTokenFresh(): boolean {
  return getSharedGoogleCalendarToken() !== null;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toCalendarUserSummary(user: {
  uid: string;
  email: string;
  displayName: string;
}): GoogleCalendarUserSummary {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
  };
}

export function initGoogleCalendarAuth(
  onAuthSuccess?: (user: GoogleCalendarUserSummary, token: string | null) => void,
  onAuthFailure?: () => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  try {
    return supabaseCloudAdapter.subscribeToCloudAuth((user) => {
      if (user) {
        onAuthSuccess?.(
          toCalendarUserSummary(user),
          isCachedTokenFresh() ? getSharedGoogleCalendarToken() : null
        );
      } else {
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
  const session = readSupabaseSession();
  const cachedToken = getSharedGoogleCalendarToken();
  if (session && cachedToken) {
    setSharedGoogleCalendarToken(cachedToken);
    return {
      user: toCalendarUserSummary(session.user),
      accessToken: cachedToken,
    };
  }

  const cfg = resolveSupabaseEnvConfig();
  if (!cfg || typeof window === 'undefined') {
    throw new Error(
      'Google Calendar sign-in requires Supabase Google OAuth configuration.'
    );
  }

  const baseAuthUrl = buildSupabaseGoogleOAuthUrl({
    supabaseUrl: cfg.url,
    redirectTo: window.location.origin + window.location.pathname,
    includeCalendarScope: true,
  });
  const url = new URL(baseAuthUrl);
  const resolvedHint = loginHint || session?.user.email || null;
  if (resolvedHint) {
    url.searchParams.set('login_hint', resolvedHint);
  }

  window.location.assign(url.toString());
  throw new Error(
    session
      ? 'Redirecting to Google Sign-In to refresh your Google Calendar permission...'
      : 'Redirecting to Google Sign-In to connect Google Calendar...'
  );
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
    await supabaseCloudAdapter.signOutCloudAccount();
  } catch {
    // Ignore sign-out errors if storage is unavailable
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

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
  planGoogleCalendarSyncDiff,
  RBW_CALENDAR_SOURCE_TAG,
  type ExistingGoogleCalendarEvent,
} from './googleCalendarSync';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
export const GOOGLE_CALENDAR_WEB_URL = 'https://calendar.google.com/calendar/u/0/r';

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let isSigningIn = false;
// In-memory access token cache only — never persisted to localStorage or sessionStorage.
let cachedAccessToken: string | null = null;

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

export interface GoogleCalendarUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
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
        if (cachedAccessToken) {
          onAuthSuccess?.(
            {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
            },
            cachedAccessToken
          );
        } else if (!isSigningIn) {
          cachedAccessToken = null;
          onAuthFailure?.();
        }
      } else {
        cachedAccessToken = null;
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
  return cachedAccessToken;
}

export async function signOutGoogleCalendar(): Promise<void> {
  cachedAccessToken = null;
  try {
    const auth = ensureAuth();
    await auth.signOut();
  } catch {
    // Ignore sign-out errors if auth was never initialized
  }
}

async function listWorkbenchCalendarEvents(
  accessToken: string
): Promise<ExistingGoogleCalendarEvent[]> {
  const url = new URL(CALENDAR_API_BASE);
  url.searchParams.set('privateExtendedProperty', `rbwSource=${RBW_CALENDAR_SOURCE_TAG}`);
  url.searchParams.set('maxResults', '250');
  url.searchParams.set('singleEvents', 'true');

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Google Calendar session expired. Please sign in with Google again.');
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Could not read Google Calendar events (${res.status}): ${body.slice(0, 140)}`);
  }
  const data = (await res.json()) as { items?: ExistingGoogleCalendarEvent[] };
  return Array.isArray(data.items) ? data.items : [];
}

export interface GoogleCalendarSyncResult {
  created: number;
  updated: number;
  deleted: number;
  totalActive: number;
}

export async function syncStudyPlanToGoogleCalendar(
  blocks: readonly ScheduledStudyBlock[],
  timeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
): Promise<GoogleCalendarSyncResult> {
  const accessToken = await getGoogleCalendarAccessToken();
  if (!accessToken) {
    throw new Error('Sign in with Google first to sync your study plan.');
  }

  const existingEvents = await listWorkbenchCalendarEvents(accessToken);
  const diff = planGoogleCalendarSyncDiff({
    blocks,
    existingEvents,
    timeZone,
  });

  let created = 0;
  let updated = 0;
  let deleted = 0;

  for (const item of diff.toCreate) {
    const res = await fetch(CALENDAR_API_BASE, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(item.payload),
    });
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error('Google Calendar session expired during sync. Please sign in again.');
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Failed to create calendar event (${res.status}): ${body.slice(0, 120)}`);
    }
    created += 1;
  }

  for (const item of diff.toUpdate) {
    const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(item.eventId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(item.payload),
    });
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error('Google Calendar session expired during sync. Please sign in again.');
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Failed to update calendar event (${res.status}): ${body.slice(0, 120)}`);
    }
    updated += 1;
  }

  for (const ev of diff.toDelete) {
    const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(ev.id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (res.ok || res.status === 404 || res.status === 410) {
      deleted += 1;
    }
  }

  return {
    created,
    updated,
    deleted,
    totalActive: diff.toCreate.length + diff.toUpdate.length,
  };
}

export async function removeSyncedStudyPlanFromGoogleCalendar(): Promise<{ deleted: number }> {
  const accessToken = await getGoogleCalendarAccessToken();
  if (!accessToken) {
    throw new Error('Sign in with Google first to remove synced events.');
  }

  const existingEvents = await listWorkbenchCalendarEvents(accessToken);
  const ownedEvents = existingEvents.filter(
    (ev) => ev.extendedProperties?.private?.rbwSource === RBW_CALENDAR_SOURCE_TAG
  );

  let deleted = 0;
  for (const ev of ownedEvents) {
    const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(ev.id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (res.ok || res.status === 404 || res.status === 410) {
      deleted += 1;
    }
  }

  return { deleted };
}

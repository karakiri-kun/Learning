/**
 * Pure in-memory Google Calendar OAuth access token cache (never persisted to storage).
 * Shared between Cloud Sync sign-in and Google Calendar Direct Sync so one Google Sign-In
 * unlocks both without a second popup.
 */

const ACCESS_TOKEN_TTL_MS = 55 * 60_000;

let cachedToken: string | null = null;
let cachedExpiresAtMs: number | null = null;

export function setSharedGoogleCalendarToken(token: string | null): void {
  if (!token) {
    cachedToken = null;
    cachedExpiresAtMs = null;
    return;
  }
  cachedToken = token;
  cachedExpiresAtMs = Date.now() + ACCESS_TOKEN_TTL_MS;
}

export function getSharedGoogleCalendarToken(): string | null {
  if (!cachedToken || !cachedExpiresAtMs || Date.now() >= cachedExpiresAtMs) {
    cachedToken = null;
    cachedExpiresAtMs = null;
    return null;
  }
  return cachedToken;
}

export function clearSharedGoogleCalendarToken(): void {
  cachedToken = null;
  cachedExpiresAtMs = null;
}

export const CLOUD_SCHEMA_VERSION = 1;
export const LAST_CLOUD_OWNER_UID_KEY = 'rbw_last_cloud_owner_uid_v1';

const VALID_ID_RE = /[^a-zA-Z0-9_-]/g;

/**
 * Normalizes any identifier to satisfy cloud `isValidId` (`^[a-zA-Z0-9_-]{1,128}$`).
 */
export function sanitizeCloudId(raw: string, fallback = 'item'): string {
  const cleaned = raw.replace(VALID_ID_RE, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!cleaned) return fallback;
  return cleaned.slice(0, 128);
}

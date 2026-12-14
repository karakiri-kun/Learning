import firebaseConfig from '../../../firebase-applet-config.json';
import { resolveCloudBackendProvider } from '../storage/cloudPersistenceAdapter';
import { resolveSupabaseEnvConfig } from '../storage/supabaseRestPrimitives';
import {
  sanitizeGovernanceRuntimeConfig,
  type GovernanceRuntimeConfig,
} from './governancePolicy';

type FirestoreRestValue =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { nullValue: null }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } }
  | { arrayValue: { values?: FirestoreRestValue[] } };

function decodeFirestoreRestValue(val: FirestoreRestValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((v) => decodeFirestoreRestValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  }
  return undefined;
}

/**
 * Fetches `/governance/runtime` via Firestore's public REST API so anonymous /
 * signed-out users never download the 570 KB Firebase JS SDK just to read 1 doc.
 */
export async function fetchGovernanceRuntimeViaRest(): Promise<GovernanceRuntimeConfig | null> {
  if (resolveCloudBackendProvider() === 'supabase') {
    const cfg = resolveSupabaseEnvConfig();
    if (!cfg) return null;
    const res = await fetch(`${cfg.url}/rest/v1/governance_runtime?id=eq.runtime&limit=1`, {
      method: 'GET',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
      },
    });
    if (!res.ok) {
      throw new Error(`Supabase governance REST fetch failed (${res.status})`);
    }
    const rows = (await res.json()) as Record<string, unknown>[];
    const row = rows?.[0];
    if (!row) return null;
    return sanitizeGovernanceRuntimeConfig({
      schemaVersion: row.schema_version,
      minRecommendedAppVersion: row.min_recommended_app_version,
      maintenanceBanner: row.maintenance_banner,
      featureFlags: row.feature_flags,
      courseOverrides: row.course_overrides,
      updatedByUid: typeof row.updated_by_uid === 'string' ? row.updated_by_uid : undefined,
      updatedAtIso: typeof row.updated_at === 'string' ? row.updated_at : undefined,
    });
  }

  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const apiKey = firebaseConfig.apiKey;
  if (!projectId || !apiKey) return null;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/governance/runtime?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, { method: 'GET' });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Governance REST fetch failed (${res.status})`);
  }
  const body = (await res.json()) as { fields?: Record<string, FirestoreRestValue> };
  if (!body.fields) return null;

  const data = decodeFirestoreRestValue({ mapValue: { fields: body.fields } }) as Record<
    string,
    unknown
  >;
  return sanitizeGovernanceRuntimeConfig({
    schemaVersion: data.schemaVersion,
    minRecommendedAppVersion: data.minRecommendedAppVersion,
    maintenanceBanner: data.maintenanceBanner,
    featureFlags: data.featureFlags,
    courseOverrides: data.courseOverrides,
    updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : undefined,
    updatedAtIso: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  });
}

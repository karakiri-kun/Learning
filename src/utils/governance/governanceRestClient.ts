import { resolveSupabaseEnvConfig } from '../storage/supabaseRestPrimitives';
import {
  sanitizeGovernanceRuntimeConfig,
  type GovernanceRuntimeConfig,
} from './governancePolicy';

/**
 * Fetches `public.governance_runtime` via Supabase's public PostgREST API
 * so anonymous / signed-out users read 1 lightweight row without loading auth state.
 */
export async function fetchGovernanceRuntimeViaRest(): Promise<GovernanceRuntimeConfig | null> {
  const cfg = resolveSupabaseEnvConfig();
  if (!cfg) return null;
  const res = await fetch(`${cfg.url}/rest/v1/governance_runtime?id=eq.runtime&limit=1`, {
    method: 'GET',
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
    },
    signal: AbortSignal.timeout(10_000),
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

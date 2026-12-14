import type { GovernancePersistenceAdapter } from './cloudPersistenceAdapter.ts';
import { supabaseRestFetch } from './supabaseRestPrimitives.ts';
import {
  sanitizeGovernanceRuntimeConfig,
  type GovernanceRuntimeConfig,
} from '../governance/governancePolicy.ts';

export const supabaseGovernanceAdapter: GovernancePersistenceAdapter = {
  provider: 'supabase',

  async checkCloudMaintainerAccess(uid) {
    try {
      const rows = await supabaseRestFetch<{ role?: string }[]>({
        path: `admin_roles?user_id=eq.${encodeURIComponent(uid)}&select=role&limit=1`,
      });
      const role = rows?.[0]?.role;
      return role === 'maintainer' || role === 'admin';
    } catch {
      return false;
    }
  },

  async loadGovernanceRuntimeConfig() {
    const rows = await supabaseRestFetch<Record<string, unknown>[]>({
      path: 'governance_runtime?id=eq.runtime&limit=1',
      requireAuth: false,
    });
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
  },

  async saveGovernanceRuntimeConfig(uid, config: GovernanceRuntimeConfig) {
    const clean = sanitizeGovernanceRuntimeConfig(config);
    await supabaseRestFetch({
      path: 'governance_runtime?on_conflict=id',
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: {
        id: 'runtime',
        schema_version: clean.schemaVersion,
        min_recommended_app_version: clean.minRecommendedAppVersion,
        maintenance_banner: clean.maintenanceBanner,
        feature_flags: clean.featureFlags,
        course_overrides: clean.courseOverrides,
        updated_by_uid: uid,
        updated_at: new Date().toISOString(),
      },
    });
    return clean;
  },
};

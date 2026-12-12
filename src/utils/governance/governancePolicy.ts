import { COURSE_CATALOG, isValidCourseId } from '../../data/courseCatalog.ts';
import type { CourseCatalogEntry, CourseId } from '../../types/course.ts';

export type GovernanceAccountRole = 'admin' | 'maintainer' | 'learner';

export interface MaintainerAccessContext {
  hasAdminClaim?: boolean;
  adminDocRole?: GovernanceAccountRole | null;
}

export type MaintenanceSeverity = 'info' | 'warning' | 'maintenance';
export type CourseVisibilityStatus = 'active' | 'maintenance' | 'hidden';

export interface MaintenanceBannerConfig {
  enabled: boolean;
  severity: MaintenanceSeverity;
  message: string;
  actionLabel?: string;
}

export interface WorkbenchFeatureFlags {
  aiCoachEnabled: boolean;
  customBankAuthoringEnabled: boolean;
  cloudSyncEnabled: boolean;
  readOnlyMaintenanceMode: boolean;
}

export interface CourseLifecycleOverride {
  status: CourseVisibilityStatus;
  notice?: string;
}

export interface GovernanceRuntimeConfig {
  schemaVersion: number;
  minRecommendedAppVersion: string;
  maintenanceBanner: MaintenanceBannerConfig;
  featureFlags: WorkbenchFeatureFlags;
  courseOverrides: Partial<Record<CourseId, CourseLifecycleOverride>>;
  updatedAtIso?: string;
  updatedByUid?: string;
}

export const DEFAULT_GOVERNANCE_CONFIG: GovernanceRuntimeConfig = {
  schemaVersion: 1,
  minRecommendedAppVersion: '2.7.0',
  maintenanceBanner: {
    enabled: false,
    severity: 'info',
    message: '',
  },
  featureFlags: {
    aiCoachEnabled: true,
    customBankAuthoringEnabled: false,
    cloudSyncEnabled: true,
    readOnlyMaintenanceMode: false,
  },
  courseOverrides: {},
};

const VALID_SEVERITIES = new Set<MaintenanceSeverity>(['info', 'warning', 'maintenance']);
const VALID_VISIBILITY = new Set<CourseVisibilityStatus>(['active', 'maintenance', 'hidden']);
const SEMVER_RE = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

/** Returns true when `currentVersion` is strictly lower than `minRecommendedVersion` (semver). */
export function isAppVersionBelowRecommended(
  currentVersion: string,
  minRecommendedVersion: string
): boolean {
  if (!SEMVER_RE.test(currentVersion) || !SEMVER_RE.test(minRecommendedVersion)) return false;
  const cur = currentVersion.split('.').map(Number);
  const min = minRecommendedVersion.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (cur[i] < min[i]) return true;
    if (cur[i] > min[i]) return false;
  }
  return false;
}

/**
 * Evaluates maintainer write-UI eligibility from verified Firebase Auth custom claims
 * or `/admins/{uid}` role membership (never from hardcoded personal email PII in client bundles).
 */
export function isMaintainerAccount(context?: MaintainerAccessContext | null): boolean {
  if (!context) return false;
  if (context.hasAdminClaim === true) return true;
  return context.adminDocRole === 'admin' || context.adminDocRole === 'maintainer';
}

/**
 * Strictly sanitizes untrusted remote or local governance config to match the exact
 * schema and size limits enforced by `firebase-blueprint.json` and `firestore.rules`.
 */
export function sanitizeGovernanceRuntimeConfig(raw: unknown): GovernanceRuntimeConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneDefaultGovernanceConfig();
  }
  const obj = raw as Record<string, unknown>;

  const schemaVersion =
    typeof obj.schemaVersion === 'number' && Number.isFinite(obj.schemaVersion)
      ? Math.min(20, Math.max(1, Math.trunc(obj.schemaVersion)))
      : DEFAULT_GOVERNANCE_CONFIG.schemaVersion;

  const rawMinVer = typeof obj.minRecommendedAppVersion === 'string' ? obj.minRecommendedAppVersion.trim() : '';
  const minRecommendedAppVersion = SEMVER_RE.test(rawMinVer)
    ? rawMinVer
    : DEFAULT_GOVERNANCE_CONFIG.minRecommendedAppVersion;

  const rawBanner =
    obj.maintenanceBanner && typeof obj.maintenanceBanner === 'object'
      ? (obj.maintenanceBanner as Record<string, unknown>)
      : {};
  const rawSeverity = typeof rawBanner.severity === 'string' ? (rawBanner.severity as MaintenanceSeverity) : 'info';
  const severity: MaintenanceSeverity = VALID_SEVERITIES.has(rawSeverity) ? rawSeverity : 'info';
  const message =
    typeof rawBanner.message === 'string' ? rawBanner.message.trim().slice(0, 280) : '';
  const actionLabel =
    typeof rawBanner.actionLabel === 'string' && rawBanner.actionLabel.trim().length > 0
      ? rawBanner.actionLabel.trim().slice(0, 48)
      : undefined;

  const maintenanceBanner: MaintenanceBannerConfig = {
    enabled: Boolean(rawBanner.enabled) && message.length > 0,
    severity,
    message,
    ...(actionLabel ? { actionLabel } : {}),
  };

  const rawFlags =
    obj.featureFlags && typeof obj.featureFlags === 'object'
      ? (obj.featureFlags as Record<string, unknown>)
      : {};
  const featureFlags: WorkbenchFeatureFlags = {
    aiCoachEnabled:
      typeof rawFlags.aiCoachEnabled === 'boolean' ? rawFlags.aiCoachEnabled : true,
    customBankAuthoringEnabled:
      typeof rawFlags.customBankAuthoringEnabled === 'boolean'
        ? rawFlags.customBankAuthoringEnabled
        : false,
    cloudSyncEnabled:
      typeof rawFlags.cloudSyncEnabled === 'boolean' ? rawFlags.cloudSyncEnabled : true,
    readOnlyMaintenanceMode:
      typeof rawFlags.readOnlyMaintenanceMode === 'boolean'
        ? rawFlags.readOnlyMaintenanceMode
        : false,
  };

  const courseOverrides: Partial<Record<CourseId, CourseLifecycleOverride>> = {};
  if (obj.courseOverrides && typeof obj.courseOverrides === 'object') {
    const rawOverrides = obj.courseOverrides as Record<string, unknown>;
    for (const [key, val] of Object.entries(rawOverrides)) {
      if (!isValidCourseId(key) || !val || typeof val !== 'object') continue;
      const entry = val as Record<string, unknown>;
      const rawStatus =
        typeof entry.status === 'string' ? (entry.status as CourseVisibilityStatus) : 'active';
      let status: CourseVisibilityStatus = VALID_VISIBILITY.has(rawStatus) ? rawStatus : 'active';
      // Safety invariant: the primary Rust course track can enter maintenance mode but never be hidden completely.
      if (key === 'rust' && status === 'hidden') {
        status = 'maintenance';
      }
      const notice =
        typeof entry.notice === 'string' && entry.notice.trim().length > 0
          ? entry.notice.trim().slice(0, 160)
          : undefined;
      if (status !== 'active' || notice) {
        courseOverrides[key] = {
          status,
          ...(notice ? { notice } : {}),
        };
      }
    }
  }

  return {
    schemaVersion,
    minRecommendedAppVersion,
    maintenanceBanner,
    featureFlags,
    courseOverrides,
    ...(typeof obj.updatedAtIso === 'string' ? { updatedAtIso: obj.updatedAtIso.slice(0, 64) } : {}),
    ...(typeof obj.updatedByUid === 'string'
      ? { updatedByUid: obj.updatedByUid.slice(0, 128) }
      : {}),
  };
}

export function cloneDefaultGovernanceConfig(): GovernanceRuntimeConfig {
  return {
    ...DEFAULT_GOVERNANCE_CONFIG,
    maintenanceBanner: { ...DEFAULT_GOVERNANCE_CONFIG.maintenanceBanner },
    featureFlags: { ...DEFAULT_GOVERNANCE_CONFIG.featureFlags },
    courseOverrides: {},
  };
}

export function resolveEffectiveCourseStatus(
  course: CourseCatalogEntry,
  config: GovernanceRuntimeConfig
): { visibility: CourseVisibilityStatus; notice?: string } {
  const override = config.courseOverrides[course.id];
  if (override) {
    return {
      visibility: override.status,
      notice: override.notice,
    };
  }
  return { visibility: 'active' };
}

export function isCourseVisibleInSwitcher(
  courseId: CourseId,
  config: GovernanceRuntimeConfig,
  isMaintainer: boolean
): boolean {
  if (isMaintainer) return true;
  const override = config.courseOverrides[courseId];
  return override?.status !== 'hidden';
}

export function getRegisteredCourseIds(): readonly CourseId[] {
  return COURSE_CATALOG.map((c) => c.id);
}

import { createLazyModuleLoader } from '../lazyClientModule.ts';
import type {
  CloudCodeDraftRecord,
  CloudCourseProgressRecord,
  CloudCustomProblemRecord,
  CloudProblemAttemptInput,
  CloudProblemAttemptRecord,
  CloudUserInfo,
  CloudWorkbenchPayload,
} from '../cloudSyncMerge.ts';
import type { GovernanceRuntimeConfig } from '../governance/governancePolicy.ts';

export type CloudBackendProvider = 'supabase';

/**
 * Resolves the active cloud database provider (Supabase PostgreSQL).
 */
export function resolveCloudBackendProvider(_envOverride?: string): CloudBackendProvider {
  return 'supabase';
}

/**
 * Backend-agnostic persistence contract for learner auth, state sync, drafts,
 * attempts, and custom problems backed by Supabase PostgreSQL.
 */
export interface CloudPersistenceAdapter {
  readonly provider: CloudBackendProvider;
  subscribeToCloudAuth: (callback: (user: CloudUserInfo | null) => void) => () => void;
  signInWithGoogleAccount: () => Promise<CloudUserInfo>;
  signOutCloudAccount: () => Promise<void>;
  ensureUserProfileDoc: (user: CloudUserInfo) => Promise<void>;
  loadCloudWorkbenchState: (uid: string) => Promise<CloudWorkbenchPayload | null>;
  saveCloudWorkbenchState: (user: CloudUserInfo, payload: CloudWorkbenchPayload) => Promise<void>;
  saveCourseProgressToCloud: (uid: string, record: CloudCourseProgressRecord) => Promise<void>;
  saveCodeDraftToCloud: (uid: string, draft: CloudCodeDraftRecord) => Promise<void>;
  loadCodeDraftsFromCloud: (uid: string) => Promise<CloudCodeDraftRecord[]>;
  logAttemptToCloud: (
    uid: string,
    input: CloudProblemAttemptInput
  ) => Promise<void>;
  loadRecentAttemptsFromCloud: (uid: string) => Promise<CloudProblemAttemptRecord[]>;
  saveVerifiedCustomProblemToCloud: (
    uid: string,
    record: CloudCustomProblemRecord
  ) => Promise<void>;
  deleteVerifiedCustomProblemFromCloud: (uid: string, problemId: string) => Promise<void>;
  loadVerifiedCustomProblemsFromCloud: (uid: string) => Promise<CloudCustomProblemRecord[]>;
}

/**
 * Backend-agnostic contract for governance runtime controls and admin checks.
 */
export interface GovernancePersistenceAdapter {
  readonly provider: CloudBackendProvider;
  checkCloudMaintainerAccess: (uid: string) => Promise<boolean>;
  loadGovernanceRuntimeConfig: () => Promise<GovernanceRuntimeConfig | null>;
  saveGovernanceRuntimeConfig: (
    uid: string,
    config: GovernanceRuntimeConfig
  ) => Promise<GovernanceRuntimeConfig>;
}

const supabaseCloudAdapterLoader = createLazyModuleLoader<CloudPersistenceAdapter>(async () => {
  const mod = await import('./supabaseCloudAdapter');
  return mod.supabaseCloudAdapter;
});

const supabaseGovernanceAdapterLoader = createLazyModuleLoader<GovernancePersistenceAdapter>(
  async () => {
    const mod = await import('./supabaseGovernanceAdapter');
    return mod.supabaseGovernanceAdapter;
  }
);

export function loadCloudPersistenceAdapter(): Promise<CloudPersistenceAdapter> {
  return supabaseCloudAdapterLoader.load();
}

export function loadGovernancePersistenceAdapter(): Promise<GovernancePersistenceAdapter> {
  return supabaseGovernanceAdapterLoader.load();
}

import supabasePublicConfig from '../../../supabase-public-config.json' with { type: 'json' };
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

export type CloudBackendProvider = 'firebase' | 'supabase';

/**
 * Resolves the active cloud database provider from `VITE_CLOUD_BACKEND`
 * (defaults to `'firebase'`), enabling a 1-flag backend swap once Supabase is provisioned.
 */
export function resolveCloudBackendProvider(envOverride?: string): CloudBackendProvider {
  const raw = (
    envOverride !== undefined
      ? envOverride
      : typeof import.meta !== 'undefined'
        ? ((import.meta as unknown as { env?: Record<string, string | undefined> }).env
            ?.VITE_CLOUD_BACKEND ?? supabasePublicConfig.backend ?? 'firebase')
        : (supabasePublicConfig.backend ?? 'firebase')
  )
    .trim()
    .toLowerCase();
  if (raw === 'firebase') return 'firebase';
  if (raw === 'supabase') return 'supabase';
  return supabasePublicConfig.backend === 'supabase' ? 'supabase' : 'firebase';
}

/**
 * Backend-agnostic persistence contract for learner auth, state sync, drafts,
 * attempts, and custom problems. Implemented by Firebase today and swappable
 * to Supabase Postgres without touching React hooks or merge logic.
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

const firebaseCloudAdapterLoader = createLazyModuleLoader<CloudPersistenceAdapter>(async () => {
  const mod = await import('../cloudSyncClient');
  return {
    provider: 'firebase',
    subscribeToCloudAuth: mod.subscribeToCloudAuth,
    signInWithGoogleAccount: mod.signInWithGoogleAccount,
    signOutCloudAccount: mod.signOutCloudAccount,
    ensureUserProfileDoc: mod.ensureUserProfileDoc,
    loadCloudWorkbenchState: mod.loadCloudWorkbenchState,
    saveCloudWorkbenchState: mod.saveCloudWorkbenchState,
    saveCourseProgressToCloud: mod.saveCourseProgressToCloud,
    saveCodeDraftToCloud: mod.saveCodeDraftToCloud,
    loadCodeDraftsFromCloud: mod.loadCodeDraftsFromCloud,
    logAttemptToCloud: mod.logAttemptToCloud,
    loadRecentAttemptsFromCloud: mod.loadRecentAttemptsFromCloud,
    saveVerifiedCustomProblemToCloud: mod.saveVerifiedCustomProblemToCloud,
    deleteVerifiedCustomProblemFromCloud: mod.deleteVerifiedCustomProblemFromCloud,
    loadVerifiedCustomProblemsFromCloud: mod.loadVerifiedCustomProblemsFromCloud,
  };
});

const firebaseGovernanceAdapterLoader = createLazyModuleLoader<GovernancePersistenceAdapter>(
  async () => {
    const mod = await import('../governance/governanceCloudClient');
    return {
      provider: 'firebase',
      checkCloudMaintainerAccess: mod.checkCloudMaintainerAccess,
      loadGovernanceRuntimeConfig: mod.loadGovernanceRuntimeConfig,
      saveGovernanceRuntimeConfig: mod.saveGovernanceRuntimeConfig,
    };
  }
);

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
  return resolveCloudBackendProvider() === 'supabase'
    ? supabaseCloudAdapterLoader.load()
    : firebaseCloudAdapterLoader.load();
}

export function loadGovernancePersistenceAdapter(): Promise<GovernancePersistenceAdapter> {
  return resolveCloudBackendProvider() === 'supabase'
    ? supabaseGovernanceAdapterLoader.load()
    : firebaseGovernanceAdapterLoader.load();
}

/**
 * Central Browser Storage Registry (`src/utils/storageRegistry.ts`).
 *
 * Documents and categorizes browser storage keys across `localStorage` and
 * `sessionStorage` so cache eviction (`useGovernanceRuntime`), diagnostics, and
 * future migrations operate on a single declarative manifest.
 */

export type StorageBackend = 'localStorage' | 'sessionStorage';
export type StorageCategory = 'progress' | 'preference' | 'cache' | 'governance';

export interface StorageKeyDescriptor {
  readonly key: string;
  readonly backend: StorageBackend;
  readonly category: StorageCategory;
  readonly owner: string;
}

export const STORAGE_REGISTRY: readonly StorageKeyDescriptor[] = [
  // Non-essential caches (safe to evict without losing learner progress)
  { key: 'rbw.execCache.v2', backend: 'sessionStorage', category: 'cache', owner: 'useRustRunner' },
  { key: 'rbw.prefetchQueue.v3', backend: 'sessionStorage', category: 'cache', owner: 'useDrillPrefetchAndQuiz' },
  { key: 'mastery-workbench:governance-runtime-cache:v1', backend: 'localStorage', category: 'cache', owner: 'useGovernanceRuntime' },

  // Governance & diagnostics
  { key: 'mastery-workbench:governance-preview:v1', backend: 'localStorage', category: 'governance', owner: 'useGovernanceRuntime' },
  { key: 'mastery-workbench:seen-course-revisions:v1', backend: 'localStorage', category: 'governance', owner: 'useGovernanceRuntime' },

  // Retention, BKT & metacognitive telemetry
  { key: 'rbw.fsrsDeck.v1', backend: 'localStorage', category: 'progress', owner: 'fsrsStorage' },
  { key: 'mw_cram_bkt_v1', backend: 'localStorage', category: 'progress', owner: 'cramBktMastery' },
  { key: 'rbw.mockHistory.v1', backend: 'localStorage', category: 'progress', owner: 'mockExamHistory' },
  { key: 'rbw_focus_drift_log_v1', backend: 'localStorage', category: 'progress', owner: 'metacognitiveDiagnostics' },

  // Course hub & math progress
  { key: 'rbw.activeCourseId.v1', backend: 'localStorage', category: 'progress', owner: 'useCourseHub' },
  { key: 'rbw.courseProgress.probability.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.signals.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.linalg.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.ieee754.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },

  // Preferences & UI state
  { key: 'rbw_cloud_sync_enabled_v1', backend: 'localStorage', category: 'preference', owner: 'useCloudSync' },
  { key: 'rbw.localLlmConfig.v1', backend: 'localStorage', category: 'preference', owner: 'localLlmClient' },
  { key: 'rbw_audio_muted_v1', backend: 'localStorage', category: 'preference', owner: 'audioChime' },
] as const;

export const NON_ESSENTIAL_CACHE_KEYS: readonly StorageKeyDescriptor[] = STORAGE_REGISTRY.filter(
  (entry) => entry.category === 'cache'
);

/**
 * Evicts all registered non-essential cache keys across both `localStorage` and
 * `sessionStorage` (plus any legacy `exec-cache`/`runtime-cache` keys) without
 * touching learner progress or preferences.
 */
export function clearNonEssentialStorageCaches(): number {
  if (typeof window === 'undefined') return 0;
  let cleared = 0;

  for (const entry of NON_ESSENTIAL_CACHE_KEYS) {
    try {
      const store = entry.backend === 'sessionStorage' ? window.sessionStorage : window.localStorage;
      if (store && store.getItem(entry.key) !== null) {
        store.removeItem(entry.key);
        cleared += 1;
      }
    } catch {
      // Ignore storage access errors
    }
  }

  try {
    const legacyKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && (key.includes('exec-cache') || key.includes('runtime-cache'))) {
        legacyKeys.push(key);
      }
    }
    for (const key of legacyKeys) {
      window.localStorage.removeItem(key);
      cleared += 1;
    }
  } catch {
    // Ignore storage access errors
  }

  return cleared;
}

/**
 * Central Browser Storage Registry (`src/utils/storageRegistry.ts`).
 *
 * Documents and categorizes browser storage keys across `localStorage` and
 * `sessionStorage` so cache eviction (`useGovernanceRuntime`), diagnostics, and
 * future migrations operate on a single declarative manifest.
 */

import { ENROLLED_COURSES_STORAGE_KEY } from './courseEnrollment.ts';
import { FOCUS_AUDIO_PRESETS_KEY } from './focusAudioYoutube.ts';
import { MATH_COURSE_PROGRESS_SPECS } from './math/mathProgressMerge.ts';
import {
  LAST_ACTIVE_SESSION_KEY,
  LESSON_PROGRESS_STORAGE_KEY,
  PROBLEM_DRAFTS_STORAGE_KEY,
} from './sessionContinuity.ts';

export type StorageBackend = 'localStorage' | 'sessionStorage';
export type StorageCategory = 'progress' | 'preference' | 'cache' | 'governance';

export interface StorageKeyDescriptor {
  readonly key: string;
  readonly backend: StorageBackend;
  readonly category: StorageCategory;
  readonly owner: string;
}

const STORAGE_REGISTRY: readonly StorageKeyDescriptor[] = [
  // Non-essential caches (safe to evict without losing learner progress)
  { key: 'rbw.execCache.v2', backend: 'sessionStorage', category: 'cache', owner: 'useRustRunner' },
  { key: 'rbw.prefetchQueue.v3', backend: 'sessionStorage', category: 'cache', owner: 'useDrillPrefetchAndQuiz' },
  { key: 'rbw.staleChunkReloadAt', backend: 'sessionStorage', category: 'cache', owner: 'chunkLoadRecovery' },
  { key: 'mastery-workbench:governance-runtime-cache:v1', backend: 'localStorage', category: 'cache', owner: 'useGovernanceRuntime' },

  // Governance & diagnostics
  { key: 'mastery-workbench:governance-preview:v1', backend: 'localStorage', category: 'governance', owner: 'useGovernanceRuntime' },
  { key: 'mastery-workbench:seen-course-revisions:v1', backend: 'localStorage', category: 'governance', owner: 'useGovernanceRuntime' },

  // Retention, BKT & metacognitive telemetry
  { key: 'rbw.fsrsDeck.v1', backend: 'localStorage', category: 'progress', owner: 'fsrsStorage' },
  { key: 'mw_cram_bkt_v1', backend: 'localStorage', category: 'progress', owner: 'cramBktMastery' },
  { key: 'rbw.mockHistory.v1', backend: 'localStorage', category: 'progress', owner: 'mockExamHistory' },
  { key: 'rbw_focus_drift_log_v1', backend: 'localStorage', category: 'progress', owner: 'metacognitiveDiagnostics' },

  // Course hub & math progress (auto-derived from MATH_COURSE_PROGRESS_SPECS)
  { key: 'rbw.activeCourseId.v1', backend: 'localStorage', category: 'progress', owner: 'useCourseHub' },
  { key: ENROLLED_COURSES_STORAGE_KEY, backend: 'localStorage', category: 'progress', owner: 'useCourseHub' },
  ...MATH_COURSE_PROGRESS_SPECS.map(
    (spec): StorageKeyDescriptor => ({
      key: spec.storageKey,
      backend: 'localStorage',
      category: 'progress',
      owner: 'mathProgressMerge',
    })
  ),

  // Session continuity (in-progress drafts, lesson checkpoints, last active session)
  { key: PROBLEM_DRAFTS_STORAGE_KEY, backend: 'localStorage', category: 'progress', owner: 'sessionContinuity' },
  { key: LESSON_PROGRESS_STORAGE_KEY, backend: 'localStorage', category: 'progress', owner: 'sessionContinuity' },
  { key: LAST_ACTIVE_SESSION_KEY, backend: 'localStorage', category: 'progress', owner: 'sessionContinuity' },
  { key: 'rbw.lastAutoRestorePointDay.v1', backend: 'localStorage', category: 'progress', owner: 'restorePointDb' },
  { key: 'rbw.germanCustomPassages.v1', backend: 'localStorage', category: 'progress', owner: 'customPassageStore' },
  { key: 'rbw.mentorMemories.v1', backend: 'localStorage', category: 'progress', owner: 'mentorMemoryStore' },

  // Preferences & UI state
  { key: 'rbw_cloud_sync_enabled_v1', backend: 'localStorage', category: 'preference', owner: 'useCloudSync' },
  { key: 'rbw.aiProviderConfig.v1', backend: 'localStorage', category: 'preference', owner: 'localLlmClient' },
  { key: 'rbw.fsrsCalibration.v1', backend: 'localStorage', category: 'preference', owner: 'fsrsCalibration' },
  { key: 'rbw_audio_muted_v1', backend: 'localStorage', category: 'preference', owner: 'audioChime' },
  { key: FOCUS_AUDIO_PRESETS_KEY, backend: 'localStorage', category: 'preference', owner: 'focusAudioYoutube' },
  { key: 'rbw.discordIntegration.v1', backend: 'localStorage', category: 'preference', owner: 'discordIntegration' },
] as const;

const NON_ESSENTIAL_CACHE_KEYS: readonly StorageKeyDescriptor[] = STORAGE_REGISTRY.filter(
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

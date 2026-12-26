import {
  CLOUD_SCHEMA_VERSION,
  mergeCloudAndLocalWorkbenchState,
  mergeCloudAttemptRecords,
  mergeCloudCustomPredictQuestions,
  mergeCloudCustomProblemRecords,
  sanitizeWorkbenchCloudPayload,
  type CloudCustomProblemRecord,
  type CloudProblemAttemptRecord,
  type CloudWorkbenchPayload,
} from '../cloudSyncMerge.ts';
import { DEFAULT_CAMP_FRONTIER } from '../mastery/camp/campTypes.ts';
import { DEFAULT_MASTERY_STATS } from '../mastery/masteryModel.ts';
import type { PredictQuestion } from '../../types/workbench.ts';

import { LAST_CLOUD_OWNER_UID_KEY } from '../cloudSyncPrimitives.ts';
export { LAST_CLOUD_OWNER_UID_KEY };

export function readLastCloudOwnerUid(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const uid = window.localStorage.getItem(LAST_CLOUD_OWNER_UID_KEY);
    return uid && uid.trim().length > 0 ? uid.trim() : null;
  } catch {
    return null;
  }
}

export function writeLastCloudOwnerUid(uid: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_CLOUD_OWNER_UID_KEY, uid);
  } catch {
    // Ignore storage quota errors
  }
}

export function buildCleanDefaultWorkbenchPayload(): CloudWorkbenchPayload {
  return {
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeCourseId: 'rust',
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    deletedCustomProblemIds: [],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      seenQuestionIds: [],
      passedQuestionIds: [],
      missedQuestionIds: [],
      solvedDrillIds: [],
      bySkill: {},
      byMicroSkill: {},
      taskMastery: {},
    },
    campFrontier: {
      ...DEFAULT_CAMP_FRONTIER,
    },
    mathProgress: {},
    fsrsDeck: {},
    cramBkt: { version: 1, byConceptId: {} },
    focusAudioPresets: [],
  };
}

export interface AccountScopedHydrationInput {
  readonly previousOwnerUid: string | null;
  readonly signedInUid: string;
  readonly localPayload: CloudWorkbenchPayload;
  readonly cloudState: CloudWorkbenchPayload | null;
  readonly localCustomProblems: CloudCustomProblemRecord[];
  readonly cloudProblems: CloudCustomProblemRecord[];
  readonly localAttempts: CloudProblemAttemptRecord[];
  readonly cloudAttempts: CloudProblemAttemptRecord[];
  readonly localAiPredictQuestions: PredictQuestion[];
}

export interface AccountScopedHydrationResult {
  readonly isDifferentAccount: boolean;
  readonly mergedPayload: CloudWorkbenchPayload;
  readonly mergedTombstones: string[];
  readonly mergedCustomRecords: CloudCustomProblemRecord[];
  readonly mergedAttempts: CloudProblemAttemptRecord[];
  readonly mergedAiPredictQuestions: PredictQuestion[];
}

/**
 * Isolates local workbench progress across different signed-in accounts on a shared browser:
 * - Same account (or first sign-in with no previous owner): merges local + cloud monotonically.
 * - Different account (`previousOwnerUid !== signedInUid`): NEVER merges the previous user's
 *   local progress into the newly signed-in account; uses the new account's remote snapshot
 *   directly or falls back to a clean default payload if the new account has no cloud snapshot.
 */
export function resolveAccountScopedHydration(
  input: AccountScopedHydrationInput
): AccountScopedHydrationResult {
  const isDifferentAccount = Boolean(
    input.previousOwnerUid && input.previousOwnerUid !== input.signedInUid
  );

  if (isDifferentAccount) {
    const mergedPayload = input.cloudState
      ? sanitizeWorkbenchCloudPayload(input.cloudState)
      : buildCleanDefaultWorkbenchPayload();
    const mergedTombstones = mergedPayload.deletedCustomProblemIds ?? [];
    const tombstoneSet = new Set(mergedTombstones);
    const mergedCustomRecords = input.cloudProblems.filter((r) => !tombstoneSet.has(r.problemId));
    const mergedAttempts = [...input.cloudAttempts];
    const mergedAiPredictQuestions = mergeCloudCustomPredictQuestions([], mergedCustomRecords);
    return {
      isDifferentAccount: true,
      mergedPayload,
      mergedTombstones,
      mergedCustomRecords,
      mergedAttempts,
      mergedAiPredictQuestions,
    };
  }

  const mergedPayload = input.cloudState
    ? mergeCloudAndLocalWorkbenchState({ local: input.localPayload, cloud: input.cloudState })
    : input.localPayload;
  const mergedTombstones = mergedPayload.deletedCustomProblemIds ?? [];
  const mergedCustomRecords = mergeCloudCustomProblemRecords(
    input.localCustomProblems,
    input.cloudProblems,
    mergedTombstones
  );
  const mergedAttempts = mergeCloudAttemptRecords(input.localAttempts, input.cloudAttempts);
  const mergedAiPredictQuestions = mergeCloudCustomPredictQuestions(
    input.localAiPredictQuestions,
    mergedCustomRecords
  );

  return {
    isDifferentAccount: false,
    mergedPayload,
    mergedTombstones,
    mergedCustomRecords,
    mergedAttempts,
    mergedAiPredictQuestions,
  };
}

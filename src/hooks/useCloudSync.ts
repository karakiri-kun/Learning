import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  loadCloudPersistenceAdapter,
  type CloudPersistenceAdapter,
} from '../utils/storage/cloudPersistenceAdapter';
import { CLOUD_SCHEMA_VERSION, LAST_CLOUD_OWNER_UID_KEY } from '../utils/cloudSyncPrimitives';
import type { CloudCodeDraftRecord, CloudUserInfo, CloudWorkbenchPayload } from '../utils/cloudSyncMerge';
import {
  writeDeletedCustomProblemIds,
  writeStoredCustomProblems,
  writeStoredRecentAttempts,
} from '../utils/cloudSyncLocalStore';
import { MATH_COURSE_IDS } from '../data/courses/mathCourseMeta';
import type { CourseId, MathCourseId, MathCourseProgress } from '../types/course';
import type { MasteryStats, PlannerState, PredictQuestion } from '../types/workbench';
import type { CampFrontierProgress } from '../utils/masteryEngine';
import {
  toCloudMathProgressBundle,
  type CloudMathProgressBundle,
} from '../utils/math/mathProgressMerge';
import { loadCramBktStore, saveCramBktStore } from '../utils/math/cramBktMastery';
import {
  FOCUS_AUDIO_PRESETS_CHANGED_EVENT,
  loadFocusAudioPresets,
  saveFocusAudioPresets,
  type FocusAudioPresetsChangeSource,
} from '../utils/focusAudioYoutube';
import { useCloudItemActions } from './useCloudItemActions';

export { LAST_CLOUD_OWNER_UID_KEY };

const CLOUD_ENABLED_HINT_KEY = 'rbw_cloud_sync_enabled_v1';
const CLOUD_SAVE_DEBOUNCE_MS = 2500;

const cloudSyncLoader: { load: () => Promise<CloudPersistenceAdapter> } = {
  load: loadCloudPersistenceAdapter,
};

export interface UseCloudSyncParams {
  activeCourseId: CourseId;
  enrolledCourseIds?: readonly CourseId[];
  activeLessonId: number;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  campFrontier: CampFrontierProgress;
  plannerState: PlannerState;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  aiPredictQuestions: PredictQuestion[];
  onApplyMergedCloudState: (merged: {
    activeCourseId?: CourseId;
    enrolledCourseIds?: CourseId[];
    activeLessonId: number;
    completedLessons: number[];
    completedTaskIds: string[];
    staleTaskIds: string[];
    masteryStats: MasteryStats;
    campFrontier?: CampFrontierProgress;
    plannerState?: Partial<PlannerState>;
    mathProgress?: CloudMathProgressBundle;
    mergedAiPredictQuestions: PredictQuestion[];
    restoredCodeDrafts?: CloudCodeDraftRecord[];
  }) => void;
}

function resolveMathByCourse(params: {
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
}): Partial<Record<MathCourseId, MathCourseProgress | undefined>> {
  const resolved: Partial<Record<MathCourseId, MathCourseProgress | undefined>> = {};
  for (const courseId of MATH_COURSE_IDS) {
    resolved[courseId] = params.mathProgressByCourse?.[courseId];
  }
  resolved.probability = resolved.probability ?? params.probabilityProgress;
  resolved['signals-systems'] = resolved['signals-systems'] ?? params.signalsProgress;
  return resolved;
}

export function useCloudSync(params: UseCloudSyncParams) {
  const {
    activeCourseId,
    enrolledCourseIds,
    activeLessonId,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    campFrontier,
    plannerState,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    aiPredictQuestions,
  } = params;

  const [user, setUser] = useState<CloudUserInfo | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [hydrationStatus, setHydrationStatus] = useState<
    'idle' | 'hydrating' | 'hydrated' | 'failed'
  >('idle');
  const hasHydratedCloud = hydrationStatus === 'hydrated';

  const loadCloudSync = useCallback(() => cloudSyncLoader.load(), []);
  const {
    customProblems,
    setCustomProblems,
    deletedCustomIds,
    setDeletedCustomIds,
    recentAttempts,
    setRecentAttempts,
    customProblemsRef,
    deletedCustomIdsRef,
    recentAttemptsRef,
    syncedCustomProblemIdsRef,
    saveCustomProblem,
    deleteCustomProblem,
    recordCloudAttempt,
    saveCloudCodeDraft,
  } = useCloudItemActions({
    user,
    hasHydratedCloud,
    aiPredictQuestions,
    loadCloudSync,
  });

  const lastSavedHashRef = useRef<string>('');
  const inFlightHydrationRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const hydrateFromCloud = useCallback(async (signedInUser: CloudUserInfo) => {
    if (inFlightHydrationRef.current?.uid === signedInUser.uid) {
      return inFlightHydrationRef.current.promise;
    }

    const runHydration = (async () => {
      setHydrationStatus('hydrating');
      try {
        const mod = await cloudSyncLoader.load();
        await mod.ensureUserProfileDoc(signedInUser);
        const [cloudState, cloudProblems, cloudAttempts, cloudDrafts] = await Promise.all([
          mod.loadCloudWorkbenchState(signedInUser.uid),
          mod.loadVerifiedCustomProblemsFromCloud(signedInUser.uid),
          mod.loadRecentAttemptsFromCloud(signedInUser.uid).catch(() => []),
          mod.loadCodeDraftsFromCloud(signedInUser.uid).catch(() => []),
        ]);

        const cur = paramsRef.current;
        const resolvedMath = resolveMathByCourse(cur);
        const localFocusAudioPresets = loadFocusAudioPresets();
        const [{ loadFsrsDeckFromStorage }, { replaceFsrsDeck }, isolation] = await Promise.all([
          import('../utils/fsrs/fsrsStorage'),
          import('../utils/fsrs/fsrsRuntime'),
          import('../utils/storage/cloudAccountIsolation'),
        ]);
        const { readLastCloudOwnerUid, resolveAccountScopedHydration, writeLastCloudOwnerUid } = isolation;
        const localPayload: CloudWorkbenchPayload = {
          schemaVersion: CLOUD_SCHEMA_VERSION,
          activeCourseId: cur.activeCourseId,
          ...(cur.enrolledCourseIds ? { enrolledCourseIds: [...cur.enrolledCourseIds] } : {}),
          activeLessonId: cur.activeLessonId,
          completedLessons: cur.completedLessons,
          completedTaskIds: cur.completedTaskIds,
          staleTaskIds: cur.staleTaskIds,
          deletedCustomProblemIds: deletedCustomIdsRef.current,
          masteryStats: cur.masteryStats,
          campFrontier: cur.campFrontier,
          plannerState: cur.plannerState.isConfigured ? cur.plannerState : undefined,
          mathProgress: toCloudMathProgressBundle(resolvedMath),
          fsrsDeck: loadFsrsDeckFromStorage(),
          cramBkt: loadCramBktStore(),
          focusAudioPresets: localFocusAudioPresets,
        };

        const previousOwnerUid = readLastCloudOwnerUid();
        const {
          isDifferentAccount,
          mergedPayload: merged,
          mergedTombstones,
          mergedCustomRecords,
          mergedAttempts,
          mergedAiPredictQuestions,
        } = resolveAccountScopedHydration({
          previousOwnerUid,
          signedInUid: signedInUser.uid,
          localPayload,
          cloudState,
          localCustomProblems: customProblemsRef.current,
          cloudProblems,
          localAttempts: recentAttemptsRef.current,
          cloudAttempts,
          localAiPredictQuestions: cur.aiPredictQuestions,
        });

        if (merged.fsrsDeck || isDifferentAccount) {
          replaceFsrsDeck(merged.fsrsDeck ?? {}, 'cloud');
        }
        if (merged.cramBkt || isDifferentAccount) {
          saveCramBktStore(merged.cramBkt ?? { version: 1, byConceptId: {} });
        }
        const mergedPresets = merged.focusAudioPresets ?? [];
        if (
          isDifferentAccount ||
          mergedPresets.length > 0 ||
          JSON.stringify(mergedPresets) !== JSON.stringify(localFocusAudioPresets)
        ) {
          saveFocusAudioPresets(mergedPresets, 'cloud');
        }

        setDeletedCustomIds(mergedTombstones);
        writeDeletedCustomProblemIds(mergedTombstones);

        // Flush offline deletions to cloud before merging so deleted items never resurrect
        const cloudById = new Map(cloudProblems.map((r) => [r.problemId, r]));
        if (!isDifferentAccount) {
          for (const tombstoneId of mergedTombstones) {
            if (cloudById.has(tombstoneId)) {
              void mod
                .deleteVerifiedCustomProblemFromCloud(signedInUser.uid, tombstoneId)
                .catch(() => {});
            }
          }
        }

        setCustomProblems(mergedCustomRecords);
        writeStoredCustomProblems(mergedCustomRecords);

        for (const rec of mergedCustomRecords) {
          const cloudMatch = cloudById.get(rec.problemId);
          const localIsNewer =
            !isDifferentAccount &&
            (!cloudMatch || (rec.updatedAtMs ?? 0) > (cloudMatch.updatedAtMs ?? 0));
          if (localIsNewer) {
            syncedCustomProblemIdsRef.current.add(rec.problemId);
            void mod.saveVerifiedCustomProblemToCloud(signedInUser.uid, rec).catch(() => {
              syncedCustomProblemIdsRef.current.delete(rec.problemId);
            });
          } else {
            syncedCustomProblemIdsRef.current.add(rec.problemId);
          }
        }

        setRecentAttempts(mergedAttempts);
        writeStoredRecentAttempts(mergedAttempts);

        lastSavedHashRef.current = JSON.stringify(merged);
        cur.onApplyMergedCloudState({
          ...merged,
          mergedAiPredictQuestions,
          restoredCodeDrafts: cloudDrafts,
        });

        if (!cloudState) {
          await mod.saveCloudWorkbenchState(signedInUser, merged);
        }
        writeLastCloudOwnerUid(signedInUser.uid);
        setHydrationStatus('hydrated');
      } catch {
        // Never mark hydrated on failure: prevents debounced saves from clobbering remote progress
        setHydrationStatus('failed');
      } finally {
        if (inFlightHydrationRef.current?.uid === signedInUser.uid) {
          inFlightHydrationRef.current = null;
        }
      }
    })();

    inFlightHydrationRef.current = { uid: signedInUser.uid, promise: runHydration };
    return runHydration;
  }, [
    customProblemsRef,
    deletedCustomIdsRef,
    recentAttemptsRef,
    setCustomProblems,
    setDeletedCustomIds,
    setRecentAttempts,
    syncedCustomProblemIdsRef,
  ]);

  useEffect(() => {
    if (/[?#&](?:error|error_description)=/.test(window.location.search + window.location.hash)) {
      void import('../utils/storage/supabaseRestPrimitives').then((m) => { const e = m.consumeSupabaseOAuthError(); if (e) setAuthError(e); });
    }
    let shouldReconnect = false;
    try {
      shouldReconnect =
        window.localStorage.getItem(CLOUD_ENABLED_HINT_KEY) === '1' ||
        Boolean(window.localStorage.getItem('rbw_supabase_session_v1')) ||
        new URLSearchParams(window.location.search).has('code');
    } catch {
      shouldReconnect = false;
    }
    if (!shouldReconnect) return;

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    void cloudSyncLoader.load().then((mod) => {
      if (cancelled) return;
      unsubscribe = mod.subscribeToCloudAuth((nextUser) => {
        setUser(nextUser);
        if (nextUser) {
          try {
            window.localStorage.setItem(CLOUD_ENABLED_HINT_KEY, '1');
          } catch {
            // ignore storage quota
          }
          void hydrateFromCloud(nextUser);
        } else {
          setHydrationStatus('idle');
          inFlightHydrationRef.current = null;
        }
      });
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [hydrateFromCloud]);

  const signIn = useCallback(async () => {
    setIsBusy(true);
    setAuthError(null);
    try {
      const mod = await cloudSyncLoader.load();
      try {
        window.localStorage.setItem(CLOUD_ENABLED_HINT_KEY, '1');
      } catch {
        // ignore storage quota
      }
      const signedInUser = await mod.signInWithGoogleAccount();
      setUser(signedInUser);
      await hydrateFromCloud(signedInUser);
    } catch (error) {
      try {
        if (!user && !window.localStorage.getItem('rbw_supabase_session_v1')) {
          window.localStorage.removeItem(CLOUD_ENABLED_HINT_KEY);
        }
      } catch {
        // ignore storage quota
      }
      const message = error instanceof Error ? error.message : 'Sign-in could not complete.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError('Could not complete Google sign-in. Please try again.');
      }
    } finally {
      setIsBusy(false);
    }
  }, [hydrateFromCloud, user]);

  const signOut = useCallback(async () => {
    setIsBusy(true);
    setAuthError(null);
    try {
      const mod = await cloudSyncLoader.load();
      await mod.signOutCloudAccount();
      try {
        window.localStorage.removeItem(CLOUD_ENABLED_HINT_KEY);
      } catch {
        // ignore
      }
      setUser(null);
      setHydrationStatus('idle');
      inFlightHydrationRef.current = null;
      lastSavedHashRef.current = '';
    } finally {
      setIsBusy(false);
    }
  }, []);

  // Listen for out-of-band localStorage writes (FSRS reviews, 1-Day Cram BKT/calibration, Focus Audio queue)
  const [localDirtyTick, setLocalDirtyTick] = useState(0);
  const [focusAudioSyncTick, setFocusAudioSyncTick] = useState(0);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onDirty = () => setLocalDirtyTick((t) => t + 1);
    const onFocusAudioChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: FocusAudioPresetsChangeSource }>).detail;
      if (detail?.source !== 'cloud') {
        setFocusAudioSyncTick((t) => t + 1);
      }
    };
    window.addEventListener('rbw:cloud-state-dirty', onDirty);
    window.addEventListener(FOCUS_AUDIO_PRESETS_CHANGED_EVENT, onFocusAudioChanged);
    return () => {
      window.removeEventListener('rbw:cloud-state-dirty', onDirty);
      window.removeEventListener(FOCUS_AUDIO_PRESETS_CHANGED_EVENT, onFocusAudioChanged);
    };
  }, []);

  // Debounced, deduplicated sync to workbench/state.
  // Payload assembly, localStorage reads, and JSON.stringify run strictly inside the debounce
  // timer so frequent state updates never cause synchronous main-thread serialization thrash.
  // Ephemeral 1-second focus timer ticks are excluded from deps and zeroed before hashing.
  useEffect(() => {
    if (!user || !hasHydratedCloud) return;

    const timer = window.setTimeout(() => {
      const cur = paramsRef.current;
      const resolvedMath = resolveMathByCourse({
        mathProgressByCourse: cur.mathProgressByCourse,
        probabilityProgress: cur.probabilityProgress,
        signalsProgress: cur.signalsProgress,
      });
      const cleanMathByCourse = Object.fromEntries(
        Object.entries(resolvedMath).filter((entry): entry is [MathCourseId, MathCourseProgress] =>
          Boolean(entry[1])
        )
      ) as Partial<Record<MathCourseId, MathCourseProgress>>;

      const curPlanner = cur.plannerState;
      const syncablePlannerState = curPlanner.isConfigured
        ? {
            ...curPlanner,
            timer: { ...curPlanner.timer, remainingSeconds: 0, elapsedSeconds: 0, lastTickMs: null },
          }
        : undefined;

      const curDeletedCustomIds = deletedCustomIdsRef.current;
      void Promise.all([
        cloudSyncLoader.load(),
        import('../utils/fsrs/fsrsStorage'),
      ]).then(async ([mod, { loadFsrsDeckFromStorage }]) => {
        try {
          const payload: CloudWorkbenchPayload = {
            schemaVersion: CLOUD_SCHEMA_VERSION,
            activeCourseId: cur.activeCourseId,
            ...(cur.enrolledCourseIds ? { enrolledCourseIds: [...cur.enrolledCourseIds] } : {}),
            activeLessonId: cur.activeLessonId,
            completedLessons: cur.completedLessons,
            completedTaskIds: cur.completedTaskIds,
            staleTaskIds: cur.staleTaskIds,
            deletedCustomProblemIds: curDeletedCustomIds.length > 0 ? curDeletedCustomIds : undefined,
            masteryStats: cur.masteryStats,
            campFrontier: cur.campFrontier,
            plannerState: syncablePlannerState,
            mathProgress: toCloudMathProgressBundle(cleanMathByCourse),
            fsrsDeck: loadFsrsDeckFromStorage(),
            cramBkt: loadCramBktStore(),
            focusAudioPresets: loadFocusAudioPresets(),
          };
          const nextHash = JSON.stringify(payload);
          if (nextHash === lastSavedHashRef.current) return;
          await mod.saveCloudWorkbenchState(user, payload);
          lastSavedHashRef.current = nextHash;
        } catch {
          // Preserve local state; next change will retry cleanly
        }
      });
    }, CLOUD_SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    user,
    hasHydratedCloud,
    localDirtyTick,
    focusAudioSyncTick,
    activeCourseId,
    enrolledCourseIds,
    activeLessonId,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    deletedCustomIds,
    masteryStats,
    campFrontier,
    plannerState.isConfigured,
    plannerState.updatedAt,
    plannerState.blocks,
    plannerState.config,
    plannerState.sessionLogs,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    deletedCustomIdsRef,
  ]);

  return useMemo(
    () => ({
      user,
      isBusy,
      authError,
      signIn,
      signOut,
      customProblems,
      recentAttempts,
      saveCustomProblem,
      deleteCustomProblem,
      recordCloudAttempt,
      saveCloudCodeDraft,
    }),
    [user, isBusy, authError, signIn, signOut, customProblems, recentAttempts, saveCustomProblem, deleteCustomProblem, recordCloudAttempt, saveCloudCodeDraft]
  );
}

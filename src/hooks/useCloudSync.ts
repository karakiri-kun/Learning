import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createLazyModuleLoader } from '../utils/lazyClientModule';
import {
  CLOUD_SCHEMA_VERSION,
  mergeCloudAndLocalWorkbenchState,
  mergeCloudAttemptRecords,
  mergeCloudCustomPredictQuestions,
  mergeCloudCustomProblemRecords,
  sanitizeCloudId,
  type CloudCodeDraftRecord,
  type CloudCustomProblemRecord,
  type CloudProblemAttemptInput,
  type CloudProblemAttemptRecord,
  type CloudUserInfo,
  type CloudWorkbenchPayload,
} from '../utils/cloudSyncMerge';
import {
  buildPerCourseProgressDocs,
  readDeletedCustomProblemIds,
  readStoredCustomProblems,
  readStoredRecentAttempts,
  writeDeletedCustomProblemIds,
  writeStoredCustomProblems,
  writeStoredRecentAttempts,
} from '../utils/cloudSyncLocalStore';
import type { CourseId, MathCourseProgress } from '../types/course';
import type { MasteryStats, PlannerState, PredictQuestion } from '../types/workbench';
import type { CampFrontierProgress } from '../utils/masteryEngine';
import { loadFsrsDeckFromStorage } from '../utils/fsrs/fsrsStorage';
import { recordFsrsFromAttempt, replaceFsrsDeck } from '../utils/fsrs/fsrsRuntime';

const CLOUD_ENABLED_HINT_KEY = 'rbw_cloud_sync_enabled_v1';
const CLOUD_SAVE_DEBOUNCE_MS = 2500;

const cloudSyncLoader = createLazyModuleLoader(() => import('../utils/cloudSyncClient'));

export interface UseCloudSyncParams {
  activeCourseId: CourseId;
  activeLessonId: number;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  campFrontier: CampFrontierProgress;
  plannerState: PlannerState;
  probabilityProgress: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  aiPredictQuestions: PredictQuestion[];
  onApplyMergedCloudState: (merged: {
    activeCourseId?: CourseId;
    activeLessonId: number;
    completedLessons: number[];
    completedTaskIds: string[];
    staleTaskIds: string[];
    masteryStats: MasteryStats;
    campFrontier?: CampFrontierProgress;
    plannerState?: Partial<PlannerState>;
    mathProgress?: { probability?: MathCourseProgress; signals?: MathCourseProgress };
    mergedAiPredictQuestions: PredictQuestion[];
    restoredCodeDrafts?: CloudCodeDraftRecord[];
  }) => void;
}

export function useCloudSync(params: UseCloudSyncParams) {
  const {
    activeCourseId,
    activeLessonId,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    campFrontier,
    plannerState,
    probabilityProgress,
    signalsProgress,
    aiPredictQuestions,
    onApplyMergedCloudState,
  } = params;

  const [user, setUser] = useState<CloudUserInfo | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [hydrationStatus, setHydrationStatus] = useState<
    'idle' | 'hydrating' | 'hydrated' | 'failed'
  >('idle');
  const hasHydratedCloud = hydrationStatus === 'hydrated';
  const [customProblems, setCustomProblems] = useState<CloudCustomProblemRecord[]>(
    readStoredCustomProblems
  );
  const [deletedCustomIds, setDeletedCustomIds] = useState<string[]>(readDeletedCustomProblemIds);
  const [recentAttempts, setRecentAttempts] = useState<CloudProblemAttemptRecord[]>(
    readStoredRecentAttempts
  );

  const lastSavedHashRef = useRef<string>('');
  const inFlightHydrationRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);
  const syncedCustomProblemIdsRef = useRef<Set<string>>(new Set());
  const customProblemsRef = useRef(customProblems);
  customProblemsRef.current = customProblems;
  const deletedCustomIdsRef = useRef(deletedCustomIds);
  deletedCustomIdsRef.current = deletedCustomIds;
  const recentAttemptsRef = useRef(recentAttempts);
  recentAttemptsRef.current = recentAttempts;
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
        const localPayload: CloudWorkbenchPayload = {
          schemaVersion: CLOUD_SCHEMA_VERSION,
          activeCourseId: cur.activeCourseId,
          activeLessonId: cur.activeLessonId,
          completedLessons: cur.completedLessons,
          completedTaskIds: cur.completedTaskIds,
          staleTaskIds: cur.staleTaskIds,
          deletedCustomProblemIds: deletedCustomIdsRef.current,
          masteryStats: cur.masteryStats,
          campFrontier: cur.campFrontier,
          plannerState: cur.plannerState.isConfigured ? cur.plannerState : undefined,
          mathProgress: {
            probability: cur.probabilityProgress,
            ...(cur.signalsProgress ? { signals: cur.signalsProgress } : {}),
          },
          fsrsDeck: loadFsrsDeckFromStorage(),
        };

        const merged = cloudState
          ? mergeCloudAndLocalWorkbenchState({ local: localPayload, cloud: cloudState })
          : localPayload;
        if (merged.fsrsDeck) replaceFsrsDeck(merged.fsrsDeck);

        const mergedTombstones = merged.deletedCustomProblemIds ?? [];
        setDeletedCustomIds(mergedTombstones);
        writeDeletedCustomProblemIds(mergedTombstones);

        // Flush offline deletions to Firestore before merging so deleted items never resurrect
        const cloudById = new Map(cloudProblems.map((r) => [r.problemId, r]));
        for (const tombstoneId of mergedTombstones) {
          if (cloudById.has(tombstoneId)) {
            void mod
              .deleteVerifiedCustomProblemFromCloud(signedInUser.uid, tombstoneId)
              .catch(() => {});
          }
        }

        const mergedCustomRecords = mergeCloudCustomProblemRecords(
          customProblemsRef.current,
          cloudProblems,
          mergedTombstones
        );
        setCustomProblems(mergedCustomRecords);
        writeStoredCustomProblems(mergedCustomRecords);

        for (const rec of mergedCustomRecords) {
          const cloudMatch = cloudById.get(rec.problemId);
          const localIsNewer =
            !cloudMatch || (rec.updatedAtMs ?? 0) > (cloudMatch.updatedAtMs ?? 0);
          if (localIsNewer) {
            syncedCustomProblemIdsRef.current.add(rec.problemId);
            void mod.saveVerifiedCustomProblemToCloud(signedInUser.uid, rec).catch(() => {
              syncedCustomProblemIdsRef.current.delete(rec.problemId);
            });
          } else {
            syncedCustomProblemIdsRef.current.add(rec.problemId);
          }
        }

        const mergedAttempts = mergeCloudAttemptRecords(recentAttemptsRef.current, cloudAttempts);
        setRecentAttempts(mergedAttempts);
        writeStoredRecentAttempts(mergedAttempts);

        const mergedAiPredictQuestions = mergeCloudCustomPredictQuestions(
          cur.aiPredictQuestions,
          mergedCustomRecords
        );

        lastSavedHashRef.current = JSON.stringify(merged);
        cur.onApplyMergedCloudState({
          ...merged,
          mergedAiPredictQuestions,
          restoredCodeDrafts: cloudDrafts,
        });

        if (!cloudState) {
          await mod.saveCloudWorkbenchState(signedInUser, merged);
        }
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
  }, []);

  useEffect(() => {
    let shouldReconnect = false;
    try {
      shouldReconnect = window.localStorage.getItem(CLOUD_ENABLED_HINT_KEY) === '1';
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
      const signedInUser = await mod.signInWithGoogleAccount();
      try {
        window.localStorage.setItem(CLOUD_ENABLED_HINT_KEY, '1');
      } catch {
        // ignore storage quota
      }
      setUser(signedInUser);
      await hydrateFromCloud(signedInUser);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in could not complete.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError('Could not complete Google sign-in. Please try again.');
      }
    } finally {
      setIsBusy(false);
    }
  }, [hydrateFromCloud]);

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

  // Debounced, deduplicated sync to workbench/state + dedicated per-course courseProgress docs
  // Exclude ephemeral 1-second focus timer ticks so ticking never re-hashes or writes every second
  const syncablePlannerState = plannerState.isConfigured
    ? { ...plannerState, timer: { ...plannerState.timer, remainingSeconds: 0, elapsedSeconds: 0, lastTickMs: null } }
    : undefined;

  useEffect(() => {
    if (!user || !hasHydratedCloud) return;

    const payload: CloudWorkbenchPayload = {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeCourseId,
      activeLessonId,
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      deletedCustomProblemIds: deletedCustomIds.length > 0 ? deletedCustomIds : undefined,
      masteryStats,
      campFrontier,
      plannerState: syncablePlannerState,
      mathProgress: {
        probability: probabilityProgress,
        ...(signalsProgress ? { signals: signalsProgress } : {}),
      },
      fsrsDeck: loadFsrsDeckFromStorage(),
    };
    const nextHash = JSON.stringify(payload);
    if (nextHash === lastSavedHashRef.current) return;

    const timer = window.setTimeout(() => {
      void cloudSyncLoader.load().then(async (mod) => {
        try {
          await mod.saveCloudWorkbenchState(user, payload);
          const courseDocs = buildPerCourseProgressDocs({
            activeLessonId,
            completedTaskIds,
            masteryStats,
            probabilityProgress,
            signalsProgress,
          });
          await Promise.all(
            courseDocs.map((docRec) => mod.saveCourseProgressToCloud(user.uid, docRec))
          );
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
    activeCourseId,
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
    probabilityProgress,
    signalsProgress,
  ]);

  // Persist newly verified AI Predict questions into Firestore `customProblems`
  useEffect(() => {
    if (!user || !hasHydratedCloud || aiPredictQuestions.length === 0) return;

    const tombstoneSet = new Set(deletedCustomIds);
    const unsynced = aiPredictQuestions.filter((q) => {
      const pid = sanitizeCloudId(q.id, 'ai-pred');
      return !syncedCustomProblemIdsRef.current.has(pid) && !tombstoneSet.has(pid);
    });
    if (unsynced.length === 0) return;

    void cloudSyncLoader.load().then((mod) => {
      for (const q of unsynced.slice(0, 5)) {
        const problemId = sanitizeCloudId(q.id, 'ai-pred');
        const lessonId = Math.max(...(q.lessons.length > 0 ? q.lessons : [1]));
        const inferredCourseId: CourseId = lessonId >= 11 ? 'ieee754' : 'rust';
        syncedCustomProblemIdsRef.current.add(problemId);
        void mod
          .saveVerifiedCustomProblemToCloud(user.uid, {
            problemId,
            courseId: inferredCourseId,
            unitId: `lesson-${lessonId}`,
            modality: 'predict-rustc',
            lessonId,
            microSkillId: q.microSkillId ?? 'kc-l1-1',
            title: q.title,
            difficulty: q.difficulty === 'edge-case' ? 'edge-case' : 'foundation',
            payload: q as unknown as Record<string, unknown>,
            updatedAtMs: Date.now(),
          })
          .catch(() => {
            syncedCustomProblemIdsRef.current.delete(problemId);
          });
      }
    });
  }, [user, hasHydratedCloud, aiPredictQuestions, deletedCustomIds]);

  const saveCustomProblem = useCallback(
    (record: CloudCustomProblemRecord) => {
      const cleanId = sanitizeCloudId(record.problemId, 'custom-prob');
      const normalized: CloudCustomProblemRecord = {
        ...record,
        problemId: cleanId,
        updatedAtMs: Date.now(),
      };
      setDeletedCustomIds((prev) => {
        if (!prev.includes(cleanId)) return prev;
        const next = prev.filter((id) => id !== cleanId);
        writeDeletedCustomProblemIds(next);
        return next;
      });
      setCustomProblems((prev) => {
        const next = [normalized, ...prev.filter((item) => item.problemId !== cleanId)].slice(0, 80);
        writeStoredCustomProblems(next);
        return next;
      });
      if (!user) return;
      syncedCustomProblemIdsRef.current.add(cleanId);
      void cloudSyncLoader.load().then((mod) =>
        mod.saveVerifiedCustomProblemToCloud(user.uid, normalized).catch(() => {
          syncedCustomProblemIdsRef.current.delete(cleanId);
        })
      );
    },
    [user]
  );

  const deleteCustomProblem = useCallback(
    (problemId: string) => {
      const cleanId = sanitizeCloudId(problemId, 'custom-prob');
      setCustomProblems((prev) => {
        const next = prev.filter((item) => item.problemId !== cleanId && item.problemId !== problemId);
        writeStoredCustomProblems(next);
        return next;
      });
      setDeletedCustomIds((prev) => {
        const next = [...new Set([cleanId, ...prev])].slice(0, 120);
        writeDeletedCustomProblemIds(next);
        return next;
      });
      syncedCustomProblemIdsRef.current.delete(cleanId);
      if (!user) return;
      void cloudSyncLoader.load().then((mod) =>
        mod.deleteVerifiedCustomProblemFromCloud(user.uid, cleanId).catch(() => {})
      );
    },
    [user]
  );

  const recordCloudAttempt = useCallback(
    (attempt: CloudProblemAttemptInput) => {
      const localRecord: CloudProblemAttemptRecord = {
        ...attempt,
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAtMs: Date.now(),
      };
      setRecentAttempts((prev) => {
        const next = [localRecord, ...prev].slice(0, 80);
        writeStoredRecentAttempts(next);
        return next;
      });
      recordFsrsFromAttempt(attempt);
      if (!user) return;
      void cloudSyncLoader.load().then((mod) =>
        mod.logAttemptToCloud(user.uid, attempt).catch(() => {})
      );
    },
    [user]
  );

  const saveCloudCodeDraft = useCallback(
    (draft: CloudCodeDraftRecord) => {
      if (!user) return;
      void cloudSyncLoader.load().then((mod) =>
        mod.saveCodeDraftToCloud(user.uid, draft).catch(() => {})
      );
    },
    [user]
  );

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

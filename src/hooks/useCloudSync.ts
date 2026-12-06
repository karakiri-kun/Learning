import { useCallback, useEffect, useRef, useState } from 'react';
import { createLazyModuleLoader } from '../utils/lazyClientModule';
import {
  CLOUD_SCHEMA_VERSION,
  mergeCloudAndLocalWorkbenchState,
  mergeCloudCustomPredictQuestions,
  sanitizeCloudId,
  type CloudProblemAttemptInput,
  type CloudUserInfo,
  type CloudWorkbenchPayload,
} from '../utils/cloudSyncMerge';
import type { CourseId, MathCourseProgress } from '../types/course';
import type {
  MasteryStats,
  PlannerState,
  PredictQuestion,
} from '../types/workbench';
import type { CampFrontierProgress } from '../utils/masteryEngine';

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
    mathProgress?: { probability?: MathCourseProgress };
    mergedAiPredictQuestions: PredictQuestion[];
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
    aiPredictQuestions,
    onApplyMergedCloudState,
  } = params;

  const [user, setUser] = useState<CloudUserInfo | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [hasHydratedCloud, setHasHydratedCloud] = useState(false);

  const lastSavedHashRef = useRef<string>('');
  const syncedCustomProblemIdsRef = useRef<Set<string>>(new Set());
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const hydrateFromCloud = useCallback(async (signedInUser: CloudUserInfo) => {
    try {
      const mod = await cloudSyncLoader.load();
      await mod.ensureUserProfileDoc(signedInUser);
      const [cloudState, cloudProblems] = await Promise.all([
        mod.loadCloudWorkbenchState(signedInUser.uid),
        mod.loadVerifiedCustomProblemsFromCloud(signedInUser.uid),
      ]);

      const cur = paramsRef.current;
      const localPayload: CloudWorkbenchPayload = {
        schemaVersion: CLOUD_SCHEMA_VERSION,
        activeCourseId: cur.activeCourseId,
        activeLessonId: cur.activeLessonId,
        completedLessons: cur.completedLessons,
        completedTaskIds: cur.completedTaskIds,
        staleTaskIds: cur.staleTaskIds,
        masteryStats: cur.masteryStats,
        campFrontier: cur.campFrontier,
        plannerState: cur.plannerState.isConfigured ? cur.plannerState : undefined,
        mathProgress: { probability: cur.probabilityProgress },
      };

      const merged = cloudState
        ? mergeCloudAndLocalWorkbenchState({ local: localPayload, cloud: cloudState })
        : localPayload;

      for (const rec of cloudProblems) {
        syncedCustomProblemIdsRef.current.add(rec.problemId);
      }

      const mergedAiPredictQuestions = mergeCloudCustomPredictQuestions(
        cur.aiPredictQuestions,
        cloudProblems
      );

      lastSavedHashRef.current = JSON.stringify(merged);
      cur.onApplyMergedCloudState({
        ...merged,
        mergedAiPredictQuestions,
      });

      if (!cloudState) {
        await mod.saveCloudWorkbenchState(signedInUser, merged);
      }
      setHasHydratedCloud(true);
    } catch {
      // Keep local workspace fully functional even if offline or network is unavailable
      setHasHydratedCloud(true);
    }
  }, []);

  // Only load Firebase SDK on mount if user previously enabled Cloud Sync in this browser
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
          setHasHydratedCloud(false);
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
      setHasHydratedCloud(false);
      lastSavedHashRef.current = '';
    } finally {
      setIsBusy(false);
    }
  }, []);

  // Debounced, no-op-deduplicated cloud save whenever learner state evolves
  useEffect(() => {
    if (!user || !hasHydratedCloud) return;

    const payload: CloudWorkbenchPayload = {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeCourseId,
      activeLessonId,
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      masteryStats,
      campFrontier,
      plannerState: plannerState.isConfigured ? plannerState : undefined,
      mathProgress: { probability: probabilityProgress },
    };
    const nextHash = JSON.stringify(payload);
    if (nextHash === lastSavedHashRef.current) return;

    const timer = window.setTimeout(() => {
      void cloudSyncLoader.load().then((mod) =>
        mod
          .saveCloudWorkbenchState(user, payload)
          .then(() => {
            lastSavedHashRef.current = nextHash;
          })
          .catch(() => {
            // Silently preserve local state; next change will retry naturally
          })
      );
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
    masteryStats,
    campFrontier,
    plannerState,
    probabilityProgress,
  ]);

  // Persist newly verified AI Predict questions into Firestore `customProblems`
  useEffect(() => {
    if (!user || !hasHydratedCloud || aiPredictQuestions.length === 0) return;

    const unsynced = aiPredictQuestions.filter(
      (q) => !syncedCustomProblemIdsRef.current.has(sanitizeCloudId(q.id, 'ai-pred'))
    );
    if (unsynced.length === 0) return;

    void cloudSyncLoader.load().then((mod) => {
      for (const q of unsynced.slice(0, 5)) {
        const problemId = sanitizeCloudId(q.id, 'ai-pred');
        syncedCustomProblemIdsRef.current.add(problemId);
        void mod
          .saveVerifiedCustomProblemToCloud(user.uid, {
            problemId,
            modality: 'predict-rustc',
            lessonId: Math.max(...(q.lessons.length > 0 ? q.lessons : [1])),
            microSkillId: q.microSkillId ?? 'kc-l1-1',
            title: q.title,
            difficulty: q.difficulty === 'edge-case' ? 'edge-case' : 'foundation',
            payload: q as unknown as Record<string, unknown>,
          })
          .catch(() => {
            syncedCustomProblemIdsRef.current.delete(problemId);
          });
      }
    });
  }, [user, hasHydratedCloud, aiPredictQuestions]);

  const recordCloudAttempt = useCallback(
    (attempt: CloudProblemAttemptInput) => {
      if (!user) return;
      void cloudSyncLoader.load().then((mod) =>
        mod.logAttemptToCloud(user.uid, attempt).catch(() => {
          // non-blocking telemetry
        })
      );
    },
    [user]
  );

  const saveCloudCodeDraft = useCallback(
    (draft: { draftKey: string; lessonId: number; taskId?: string; code: string; passed: boolean }) => {
      if (!user) return;
      void cloudSyncLoader.load().then((mod) =>
        mod.saveCodeDraftToCloud(user.uid, draft).catch(() => {
          // non-blocking draft sync
        })
      );
    },
    [user]
  );

  return {
    user,
    isBusy,
    authError,
    signIn,
    signOut,
    recordCloudAttempt,
    saveCloudCodeDraft,
  };
}

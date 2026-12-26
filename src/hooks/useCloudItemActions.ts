import { useCallback, useEffect, useRef, useState } from 'react';
import {
  readDeletedCustomProblemIds,
  readStoredCustomProblems,
  readStoredRecentAttempts,
  writeDeletedCustomProblemIds,
  writeStoredCustomProblems,
  writeStoredRecentAttempts,
} from '../utils/cloudSyncLocalStore';
import { sanitizeCloudId } from '../utils/cloudSyncPrimitives';
import type {
  CloudCodeDraftRecord,
  CloudCustomProblemRecord,
  CloudProblemAttemptInput,
  CloudProblemAttemptRecord,
  CloudUserInfo,
} from '../utils/cloudSyncMerge';
import type { CourseId } from '../types/course';
import type { PredictQuestion } from '../types/workbench';

import type { CloudPersistenceAdapter } from '../utils/storage/cloudPersistenceAdapter';

export function useCloudItemActions(params: {
  user: CloudUserInfo | null;
  hasHydratedCloud: boolean;
  aiPredictQuestions: PredictQuestion[];
  loadCloudSync: () => Promise<CloudPersistenceAdapter>;
}) {
  const { user, hasHydratedCloud, aiPredictQuestions, loadCloudSync } = params;

  const [customProblems, setCustomProblems] = useState<CloudCustomProblemRecord[]>(
    readStoredCustomProblems
  );
  const [deletedCustomIds, setDeletedCustomIds] = useState<string[]>(readDeletedCustomProblemIds);
  const [recentAttempts, setRecentAttempts] = useState<CloudProblemAttemptRecord[]>(
    readStoredRecentAttempts
  );

  const syncedCustomProblemIdsRef = useRef<Set<string>>(new Set());
  const customProblemsRef = useRef(customProblems);
  customProblemsRef.current = customProblems;
  const deletedCustomIdsRef = useRef(deletedCustomIds);
  deletedCustomIdsRef.current = deletedCustomIds;
  const recentAttemptsRef = useRef(recentAttempts);
  recentAttemptsRef.current = recentAttempts;

  // Persist newly verified AI Predict questions into Firestore `customProblems`
  useEffect(() => {
    if (!user || !hasHydratedCloud || aiPredictQuestions.length === 0) return;

    const tombstoneSet = new Set(deletedCustomIds);
    const unsynced = aiPredictQuestions.filter((q) => {
      const pid = sanitizeCloudId(q.id, 'ai-pred');
      return !syncedCustomProblemIdsRef.current.has(pid) && !tombstoneSet.has(pid);
    });
    if (unsynced.length === 0) return;

    void loadCloudSync().then((mod) => {
      for (const q of unsynced.slice(0, 5)) {
        const problemId = sanitizeCloudId(q.id, 'ai-pred');
        const lessonId = Math.max(...(q.lessons.length > 0 ? q.lessons : [1]));
        const inferredCourseId: CourseId = 'rust';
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
  }, [user, hasHydratedCloud, aiPredictQuestions, deletedCustomIds, loadCloudSync]);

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
        const next = [normalized, ...prev.filter((item) => item.problemId !== cleanId)].slice(
          0,
          80
        );
        writeStoredCustomProblems(next);
        return next;
      });
      if (!user) return;
      syncedCustomProblemIdsRef.current.add(cleanId);
      void loadCloudSync().then((mod) =>
        mod.saveVerifiedCustomProblemToCloud(user.uid, normalized).catch(() => {
          syncedCustomProblemIdsRef.current.delete(cleanId);
        })
      );
    },
    [loadCloudSync, user]
  );

  const deleteCustomProblem = useCallback(
    (problemId: string) => {
      const cleanId = sanitizeCloudId(problemId, 'custom-prob');
      setCustomProblems((prev) => {
        const next = prev.filter(
          (item) => item.problemId !== cleanId && item.problemId !== problemId
        );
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
      void loadCloudSync().then((mod) =>
        mod.deleteVerifiedCustomProblemFromCloud(user.uid, cleanId).catch(() => {})
      );
    },
    [loadCloudSync, user]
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
      void import('../utils/fsrs/fsrsRuntime')
        .then(({ recordFsrsFromAttempt }) => recordFsrsFromAttempt(attempt))
        .catch(() => {});
      if (!user) return;
      void loadCloudSync().then((mod) =>
        mod.logAttemptToCloud(user.uid, attempt).catch(() => {})
      );
    },
    [loadCloudSync, user]
  );

  const saveCloudCodeDraft = useCallback(
    (draft: CloudCodeDraftRecord) => {
      if (!user) return;
      void loadCloudSync().then((mod) =>
        mod.saveCodeDraftToCloud(user.uid, draft).catch(() => {})
      );
    },
    [loadCloudSync, user]
  );

  return {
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
  };
}

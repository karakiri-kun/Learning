import { useMemo } from 'react';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { getAdjacentLessons, getLessonTrack, TRACK_META } from '../data/lessonRegistry';
import { detectForbiddenRustConcepts } from '../utils/specGuard';
import { buildDrillPassingKey, normalizeRustCacheKey } from '../utils/codeCacheKey';
import { buildMentorLearnerSnapshot, computeMentorNudge } from '../utils/mentorEngine';
import type { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import type { ActiveTaskSpecContext, MiniTask, RustExecuteResult } from '../types/workbench';

interface UseWorkbenchDerivedStateParams {
  progress: ReturnType<typeof useWorkbenchProgress>;
  deferredCode: string;
  activeTaskSpec: ActiveTaskSpecContext | null;
  executeResult: RustExecuteResult | null;
  isOutputStale: boolean;
}

/**
 * Pure derived selectors computed from workbench progress & execution state
 * (spec warnings, modified-lesson indicators, last-pass diffing, next task/lesson labels,
 * and mentor telemetry snapshot/nudge).
 */
export function useWorkbenchDerivedState({
  progress,
  deferredCode,
  activeTaskSpec,
  executeResult,
  isOutputStale,
}: UseWorkbenchDerivedStateParams) {
  const {
    activeLesson,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    codeByLesson,
    activeTaskMeta,
    activeDrill,
    errorCountsByLesson,
    allQuirkHistory,
    masteryStats,
    syntaxHintUsedTaskIds,
    taskAttemptsById,
    lastPassingCodeByTaskId,
  } = progress;

  const specWarnings = useMemo(() => detectForbiddenRustConcepts(deferredCode), [deferredCode]);

  const modifiedLessonIdsKey = useMemo(() => {
    const ids: number[] = [];
    for (const lesson of DEFAULT_LESSONS) {
      const candidate = lesson.id === activeLesson.id ? deferredCode : codeByLesson[lesson.id];
      if (
        typeof candidate === 'string' &&
        normalizeRustCacheKey(candidate) !== normalizeRustCacheKey(lesson.starterCode)
      ) {
        ids.push(lesson.id);
      }
    }
    return ids.join(',');
  }, [activeLesson.id, codeByLesson, deferredCode]);

  const modifiedLessonIds = useMemo<ReadonlySet<number>>(
    () => new Set(modifiedLessonIdsKey ? modifiedLessonIdsKey.split(',').map(Number) : []),
    [modifiedLessonIdsKey]
  );

  const activePassingKey = useMemo(() => {
    if (activeTaskMeta.id) return activeTaskMeta.id;
    if (activeDrill) return buildDrillPassingKey(activeDrill);
    return null;
  }, [activeDrill, activeTaskMeta.id]);

  const lastPassingCodeForActiveContext = activePassingKey
    ? lastPassingCodeByTaskId[activePassingKey] ?? null
    : null;

  const canRestoreLastPass = useMemo(() => {
    if (!lastPassingCodeForActiveContext) return false;
    return (
      normalizeRustCacheKey(deferredCode) !==
      normalizeRustCacheKey(lastPassingCodeForActiveContext)
    );
  }, [deferredCode, lastPassingCodeForActiveContext]);

  const nextTaskInLesson = useMemo<MiniTask | null>(() => {
    if (!activeTaskMeta.id) return null;
    const idx = activeLesson.miniTasks.findIndex((t) => t.id === activeTaskMeta.id);
    if (idx === -1 || idx + 1 >= activeLesson.miniTasks.length) return null;
    return activeLesson.miniTasks[idx + 1];
  }, [activeLesson, activeTaskMeta.id]);

  const nextLessonLabel = useMemo(() => {
    const { next, crossesTrackBoundary } = getAdjacentLessons(activeLesson.id);
    if (!next) return null;
    if (crossesTrackBoundary) {
      const nextTrackMeta = TRACK_META[getLessonTrack(next)];
      return `${nextTrackMeta.shortTitle} · Lesson ${next.id}: ${next.title}`;
    }
    return `Lesson ${next.id}: ${next.title}`;
  }, [activeLesson.id]);

  const mentorSnapshot = useMemo(
    () =>
      buildMentorLearnerSnapshot({
        lessons: DEFAULT_LESSONS,
        activeLesson,
        completedLessons,
        completedTaskIds,
        staleTaskIds,
        activeTaskSpec,
        activeDrill,
        taskAttemptsById,
        syntaxHintUsedTaskIds,
        errorCountsByLesson,
        masteryStats,
        executeResult,
        isOutputStale,
        allQuirkHistory,
      }),
    [
      activeDrill,
      activeLesson,
      activeTaskSpec,
      allQuirkHistory,
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      errorCountsByLesson,
      executeResult,
      isOutputStale,
      masteryStats,
      syntaxHintUsedTaskIds,
      taskAttemptsById,
    ]
  );

  const mentorNudge = useMemo(() => computeMentorNudge(mentorSnapshot), [mentorSnapshot]);

  return {
    specWarnings,
    modifiedLessonIds,
    lastPassingCodeForActiveContext,
    canRestoreLastPass,
    nextTaskInLesson,
    nextLessonLabel,
    mentorSnapshot,
    mentorNudge,
  };
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCachedFullLessons } from '../data/curriculumLoader';
import {
  getAdjacentLessonMeta,
  getLessonMetaTrack,
  PLACEHOLDER_LESSON_SPECS,
  TRACK_SHORT_TITLES,
} from '../data/lessonMetaIndex';
import { detectForbiddenRustConcepts } from '../utils/specGuard';
import { buildDrillPassingKey, normalizeRustCacheKey } from '../utils/codeCacheKey';
import type { MentorLearnerSnapshot, MentorNudge } from '../utils/mentorEngine';
import type { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import type { ActiveTaskSpecContext, MiniTask, RustExecuteResult } from '../types/workbench';
import type { ForbiddenMatch } from '../utils/specGuard';

type MentorEngineModule = typeof import('../utils/mentorEngine');
let cachedMentorEngine: MentorEngineModule | null = null;
let inflightMentorEngine: Promise<MentorEngineModule> | null = null;

function loadMentorEngineModule(): Promise<MentorEngineModule> {
  if (cachedMentorEngine) return Promise.resolve(cachedMentorEngine);
  if (!inflightMentorEngine) {
    inflightMentorEngine = import('../utils/mentorEngine')
      .then((mod) => {
        cachedMentorEngine = mod;
        inflightMentorEngine = null;
        return mod;
      })
      .catch((err) => {
        inflightMentorEngine = null;
        throw err;
      });
  }
  return inflightMentorEngine;
}

const EMPTY_SPEC_WARNINGS: ForbiddenMatch[] = [];
const EMPTY_MODIFIED_LESSON_IDS: ReadonlySet<number> = new Set();

interface UseWorkbenchDerivedStateParams {
  progress: ReturnType<typeof useWorkbenchProgress>;
  deferredCode: string;
  activeTaskSpec: ActiveTaskSpecContext | null;
  executeResult: RustExecuteResult | null;
  isOutputStale: boolean;
  isCodeCourseActive?: boolean;
  isMentorActive?: boolean;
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
  isCodeCourseActive = true,
  isMentorActive = false,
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

  const specWarnings = useMemo(
    () => (isCodeCourseActive ? detectForbiddenRustConcepts(deferredCode) : EMPTY_SPEC_WARNINGS),
    [deferredCode, isCodeCourseActive]
  );

  const modifiedLessonIdsKey = useMemo(() => {
    if (!isCodeCourseActive) return '';
    const fullLessons = getCachedFullLessons();
    if (!fullLessons) return '';
    const ids: number[] = [];
    for (const lesson of fullLessons) {
      const candidate = lesson.id === activeLesson.id ? deferredCode : codeByLesson[lesson.id];
      if (
        typeof candidate === 'string' &&
        normalizeRustCacheKey(candidate) !== normalizeRustCacheKey(lesson.starterCode)
      ) {
        ids.push(lesson.id);
      }
    }
    return ids.join(',');
  }, [activeLesson.id, codeByLesson, deferredCode, isCodeCourseActive]);

  const modifiedLessonIds = useMemo<ReadonlySet<number>>(
    () =>
      modifiedLessonIdsKey
        ? new Set(modifiedLessonIdsKey.split(',').map(Number))
        : EMPTY_MODIFIED_LESSON_IDS,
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
    if (!isCodeCourseActive || !lastPassingCodeForActiveContext) return false;
    return (
      normalizeRustCacheKey(deferredCode) !==
      normalizeRustCacheKey(lastPassingCodeForActiveContext)
    );
  }, [deferredCode, isCodeCourseActive, lastPassingCodeForActiveContext]);

  const nextTaskInLesson = useMemo<MiniTask | null>(() => {
    if (!activeTaskMeta.id) return null;
    const idx = activeLesson.miniTasks.findIndex((t) => t.id === activeTaskMeta.id);
    if (idx === -1 || idx + 1 >= activeLesson.miniTasks.length) return null;
    return activeLesson.miniTasks[idx + 1];
  }, [activeLesson, activeTaskMeta.id]);

  const nextLessonLabel = useMemo(() => {
    const { next, crossesTrackBoundary } = getAdjacentLessonMeta(activeLesson.id);
    if (!next) return null;
    if (crossesTrackBoundary) {
      const nextTrackTitle = TRACK_SHORT_TITLES[getLessonMetaTrack(next)];
      return `${nextTrackTitle} · Topic ${next.id}: ${next.title}`;
    }
    return `Topic ${next.id}: ${next.title}`;
  }, [activeLesson.id]);

  const [mentorEngine, setMentorEngine] = useState<MentorEngineModule | null>(
    () => cachedMentorEngine
  );

  useEffect(() => {
    if (!isMentorActive || mentorEngine) return;
    let cancelled = false;
    void loadMentorEngineModule().then((mod) => {
      if (!cancelled) setMentorEngine(mod);
    });
    return () => {
      cancelled = true;
    };
  }, [isMentorActive, mentorEngine]);

  const buildMentorSnapshotWithEngine = useCallback(
    (mod: MentorEngineModule): MentorLearnerSnapshot =>
      mod.buildMentorLearnerSnapshot({
        lessons: getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS,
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

  const mentorSnapshot = useMemo<MentorLearnerSnapshot | null>(
    () => (isMentorActive && mentorEngine ? buildMentorSnapshotWithEngine(mentorEngine) : null),
    [buildMentorSnapshotWithEngine, isMentorActive, mentorEngine]
  );

  const mentorNudge = useMemo<MentorNudge | null>(
    () => (mentorSnapshot && mentorEngine ? mentorEngine.computeMentorNudge(mentorSnapshot) : null),
    [mentorEngine, mentorSnapshot]
  );

  return useMemo(
    () => ({
      specWarnings,
      modifiedLessonIds,
      lastPassingCodeForActiveContext,
      canRestoreLastPass,
      nextTaskInLesson,
      nextLessonLabel,
      mentorSnapshot,
      mentorNudge,
      buildMentorSnapshotWithEngine,
    }),
    [
      specWarnings,
      modifiedLessonIds,
      lastPassingCodeForActiveContext,
      canRestoreLastPass,
      nextTaskInLesson,
      nextLessonLabel,
      mentorSnapshot,
      mentorNudge,
      buildMentorSnapshotWithEngine,
    ]
  );
}

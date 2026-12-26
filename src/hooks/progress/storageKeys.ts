import { getCachedFullLessons } from '../../data/curriculumLoader';
import { LESSON_META_INDEX } from '../../data/lessonMetaIndex';
import type { LessonSpec } from '../../types/workbench';

export const STORAGE_KEYS = {
  activeLessonId: 'rbw.activeLessonId.v1',
  completedLessons: 'rbw.completedLessons.v1',
  completedTasks: 'rbw.completedTasks.v2',
  codeByLesson: 'rbw.codeByLesson.v2',
  codeByTaskId: 'rbw.codeByTaskId.v1',
  lastPassingCodeByTaskId: 'rbw.lastPassingCodeByTaskId.v1',
  rules: 'rbw.curriculumRules.v1',
  activeTaskByLesson: 'rbw.activeTaskByLesson.v1',
  activeDrillByLesson: 'rbw.activeDrillByLesson.v1',
  drillResponseByLesson: 'rbw.drillResponseByLesson.v1',
  errorCounts: 'rbw.errorCountsByLesson.v1',
  editorSplitPct: 'rbw.editorSplitPct.v1',
  quirkHistoryByLesson: 'rbw.quirkHistoryByLesson.v1',
  recentDrillTitlesByLesson: 'rbw.recentDrillTitlesByLesson.v1',
  masteryStats: 'rbw.mastery.v1',
  syntaxHintUsedTasks: 'rbw.syntaxHintUsedTasks.v1',
  taskAttemptsById: 'rbw.taskAttemptsById.v1',
  curriculumVersion: 'rbw.curriculumVersion.v1',
  lessonRevisions: 'rbw.lessonRevisions.v1',
  pendingUpgradeReport: 'rbw.pendingUpgradeReport.v1',
  staleTaskIds: 'rbw.staleTaskIds.v1',
} as const;

export function buildInitialCodeMap(
  lessons: readonly LessonSpec[] | null = getCachedFullLessons()
): Record<number, string> {
  const map: Record<number, string> = {};
  if (!lessons) return map;
  for (const lesson of lessons) {
    const firstTask = lesson.miniTasks[0];
    map[lesson.id] = firstTask ? firstTask.starterCode : lesson.starterCode;
  }
  return map;
}

export function buildInitialActiveTaskMap(): Record<number, { id: string | null; label: string }> {
  const map: Record<number, { id: string | null; label: string }> = {};
  for (const lesson of LESSON_META_INDEX) {
    const firstTask = lesson.tasks[0];
    map[lesson.id] = firstTask
      ? {
          id: firstTask.id,
          label: `Step ${firstTask.stepNumber}: ${firstTask.title}`,
        }
      : {
          id: null,
          label: `Lesson ${lesson.id} Example (${lesson.sectionRef})`,
        };
  }
  return map;
}

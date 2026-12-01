import { resolveTaskLoadPlan } from './progressState.ts';
import { formatRustCode } from './rustFormatter.ts';
import type { ActiveDrillContext, LessonSpec, MiniTask } from '../types/workbench.ts';

export interface ActiveTaskSessionMeta {
  id: string | null;
  label: string;
}

/**
 * Atomic editor buffer & session transition plan applied by `useEditorSessionController`.
 *
 * Centralizing all 5 synchronized editor state pieces (`codeByLesson`, `codeByTaskId`,
 * `latestCodeRef`, `activeTaskByLesson`, `activeDrill`, and `editorResetEpoch`) into one
 * pure transition descriptor makes it impossible for any load/reset path to forget
 * resetting CodeMirror undo history, refs, or task run tracking.
 */
export interface EditorSessionTransition {
  targetLessonId: number;
  nextCode: string;
  nextTaskMeta: ActiveTaskSessionMeta;
  nextTaskCodeEntry?: { taskId: string; code: string };
  resetTaskTrackingId?: string;
  nextActiveDrill?: { drill: ActiveDrillContext | null; targetLessonIds: number[] };
  bumpResetEpoch: boolean;
}

export function buildLessonStarterTaskMeta(lesson: LessonSpec): ActiveTaskSessionMeta {
  return {
    id: null,
    label: `Lesson ${lesson.id} Example (${lesson.sections[0]})`,
  };
}

export function buildMiniTaskSessionMeta(task: MiniTask): ActiveTaskSessionMeta {
  return {
    id: task.id,
    label: `Step ${task.stepNumber}: ${task.title}`,
  };
}

export function buildDrillSessionMeta(title: string): ActiveTaskSessionMeta {
  return {
    id: null,
    label: `AI Drill: ${title}`,
  };
}

export function buildPracticeSessionMeta(title: string): ActiveTaskSessionMeta {
  return {
    id: null,
    label: title,
  };
}

export function planSelectLessonTransition(params: {
  targetLesson: LessonSpec;
  completedLessons: readonly number[];
}): EditorSessionTransition | null {
  const { targetLesson, completedLessons } = params;
  if (!completedLessons.includes(targetLesson.id)) {
    return null;
  }
  return {
    targetLessonId: targetLesson.id,
    nextCode: targetLesson.starterCode,
    nextTaskMeta: buildLessonStarterTaskMeta(targetLesson),
    nextActiveDrill: { drill: null, targetLessonIds: [targetLesson.id] },
    bumpResetEpoch: true,
  };
}

export function planLoadTaskTransition(params: {
  task: MiniTask;
  targetLessonId: number;
  savedTaskCode?: string;
  completedTaskIds: readonly string[];
  completedLessons: readonly number[];
  staleTaskIds?: readonly string[];
  forceStarter?: boolean;
}): EditorSessionTransition {
  const { task, targetLessonId } = params;
  const { code, resetToStarter } = resolveTaskLoadPlan({
    taskId: task.id,
    targetLessonId,
    starterCode: task.starterCode,
    savedTaskCode: params.savedTaskCode,
    completedTaskIds: params.completedTaskIds,
    completedLessons: params.completedLessons,
    staleTaskIds: params.staleTaskIds,
    forceStarter: params.forceStarter,
  });

  return {
    targetLessonId,
    nextCode: code,
    nextTaskMeta: buildMiniTaskSessionMeta(task),
    ...(resetToStarter
      ? {
          nextTaskCodeEntry: { taskId: task.id, code: task.starterCode },
          resetTaskTrackingId: task.id,
        }
      : {}),
    nextActiveDrill: { drill: null, targetLessonIds: [targetLessonId] },
    bumpResetEpoch: resetToStarter,
  };
}

export function planResetActiveBufferTransition(params: {
  activeLesson: LessonSpec;
  activeTaskMeta: ActiveTaskSessionMeta;
  activeDrill: ActiveDrillContext | null;
}): EditorSessionTransition {
  const { activeLesson, activeTaskMeta, activeDrill } = params;
  const matchedTask = activeTaskMeta.id
    ? activeLesson.miniTasks.find((t) => t.id === activeTaskMeta.id) ?? null
    : null;
  const fallbackStarter =
    !activeTaskMeta.id && activeDrill?.starterCode
      ? activeDrill.starterCode
      : activeLesson.starterCode;
  const resetCode = matchedTask ? matchedTask.starterCode : fallbackStarter;

  return {
    targetLessonId: activeLesson.id,
    nextCode: resetCode,
    nextTaskMeta: activeTaskMeta,
    ...(matchedTask
      ? {
          nextTaskCodeEntry: { taskId: matchedTask.id, code: matchedTask.starterCode },
          resetTaskTrackingId: matchedTask.id,
        }
      : {}),
    bumpResetEpoch: true,
  };
}

export function planLoadLessonStarterTransition(
  activeLesson: LessonSpec
): EditorSessionTransition {
  return {
    targetLessonId: activeLesson.id,
    nextCode: activeLesson.starterCode,
    nextTaskMeta: buildLessonStarterTaskMeta(activeLesson),
    nextActiveDrill: { drill: null, targetLessonIds: [activeLesson.id] },
    bumpResetEpoch: true,
  };
}

export function planLoadDrillTransition(params: {
  code: string;
  title: string;
  activeLessonId: number;
  drillContext?: ActiveDrillContext;
}): EditorSessionTransition {
  const { code, title, activeLessonId, drillContext } = params;
  const formatted = formatRustCode(code);
  const targetLessonIds = drillContext
    ? Array.from(new Set([activeLessonId, ...(drillContext.lessonIds ?? [])]))
    : [activeLessonId];

  return {
    targetLessonId: activeLessonId,
    nextCode: formatted,
    nextTaskMeta: buildDrillSessionMeta(title),
    ...(drillContext
      ? {
          nextActiveDrill: {
            drill: { ...drillContext, starterCode: formatted },
            targetLessonIds,
          },
        }
      : {}),
    bumpResetEpoch: true,
  };
}

export function planLoadPracticeCodeTransition(params: {
  code: string;
  title: string;
  activeLessonId: number;
}): EditorSessionTransition {
  const formatted = formatRustCode(params.code);
  return {
    targetLessonId: params.activeLessonId,
    nextCode: formatted,
    nextTaskMeta: buildPracticeSessionMeta(params.title),
    nextActiveDrill: { drill: null, targetLessonIds: [params.activeLessonId] },
    bumpResetEpoch: true,
  };
}

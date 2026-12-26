import { useCallback, useMemo, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { getCachedFullLessons } from '../data/curriculumLoader';
import { PLACEHOLDER_LESSON_SPEC_BY_ID } from '../data/lessonMetaIndex';
import {
  planLoadDrillTransition,
  planLoadLessonStarterTransition,
  planLoadPracticeCodeTransition,
  planLoadTaskTransition,
  planResetActiveBufferTransition,
  planSelectLessonTransition,
  type ActiveTaskSessionMeta,
  type EditorSessionTransition,
} from '../utils/editorSession';
import type { ActiveDrillContext, LessonSpec, MiniTask } from '../types/workbench';

export interface UseEditorSessionControllerParams {
  activeLesson: LessonSpec;
  activeTaskMeta: ActiveTaskSessionMeta;
  activeDrill: ActiveDrillContext | null;
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds: readonly string[];
  unlockedLessonIds: readonly number[];
  latestCodeRef: MutableRefObject<string>;
  codeByTaskIdRef: MutableRefObject<Record<string, string>>;
  setActiveLessonId: (id: number) => void;
  setCodeByLesson: Dispatch<SetStateAction<Record<number, string>>>;
  setCodeByTaskId: Dispatch<SetStateAction<Record<string, string>>>;
  setActiveTaskByLesson: Dispatch<SetStateAction<Record<number, ActiveTaskSessionMeta>>>;
  setActiveDrill: (drill: ActiveDrillContext | null, targetLessonIds?: number | number[]) => void;
  setEditorResetEpoch: Dispatch<SetStateAction<number>>;
  clearExecution: () => void;
  clearTransientCoachState: () => void;
  resetTaskRunTracking: (taskId: string) => void;
  abortTutor: () => void;
  abortAllTutor: () => void;
  clearQuirkError: () => void;
  onEnsureSplitVisible: () => void;
  onFocusMobileEditor: () => void;
}

/**
 * Single atomic controller for every editor load, reset, lesson switch, and drill transition.
 *
 * Commits `latestCodeRef`, `codeByLesson`, `codeByTaskId`, `activeTaskByLesson`, `activeDrill`,
 * `resetTaskRunTracking`, and `editorResetEpoch` together through one `commitTransition` path.
 */
export function useEditorSessionController(params: UseEditorSessionControllerParams) {
  const {
    activeLesson,
    activeTaskMeta,
    activeDrill,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    unlockedLessonIds,
    latestCodeRef,
    codeByTaskIdRef,
    setActiveLessonId,
    setCodeByLesson,
    setCodeByTaskId,
    setActiveTaskByLesson,
    setActiveDrill,
    setEditorResetEpoch,
    clearExecution,
    clearTransientCoachState,
    resetTaskRunTracking,
    abortTutor,
    abortAllTutor,
    clearQuirkError,
    onEnsureSplitVisible,
    onFocusMobileEditor,
  } = params;

  const commitTransition = useCallback(
    (transition: EditorSessionTransition, options?: { syncLatestRef?: boolean }) => {
      if (options?.syncLatestRef ?? transition.targetLessonId === activeLesson.id) {
        latestCodeRef.current = transition.nextCode;
      }
      if (transition.nextTaskCodeEntry) {
        const { taskId, code } = transition.nextTaskCodeEntry;
        setCodeByTaskId((prev) => ({ ...prev, [taskId]: code }));
      }
      if (transition.resetTaskTrackingId) {
        resetTaskRunTracking(transition.resetTaskTrackingId);
      }
      setCodeByLesson((prev) => ({
        ...prev,
        [transition.targetLessonId]: transition.nextCode,
      }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [transition.targetLessonId]: transition.nextTaskMeta,
      }));
      if (transition.nextActiveDrill) {
        setActiveDrill(
          transition.nextActiveDrill.drill,
          transition.nextActiveDrill.targetLessonIds
        );
      }
      if (transition.bumpResetEpoch) {
        setEditorResetEpoch((prev) => prev + 1);
      }
    },
    [
      activeLesson.id,
      latestCodeRef,
      resetTaskRunTracking,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
      setCodeByTaskId,
      setEditorResetEpoch,
    ]
  );

  const selectLesson = useCallback(
    (id: number) => {
      if (!unlockedLessonIds.includes(id)) {
        return;
      }
      clearExecution();
      abortAllTutor();
      const targetLesson =
        getCachedFullLessons()?.find((l) => l.id === id) ?? PLACEHOLDER_LESSON_SPEC_BY_ID.get(id);
      if (targetLesson) {
        const resetTransition = planSelectLessonTransition({
          targetLesson,
          completedLessons,
        });
        if (resetTransition) {
          commitTransition(resetTransition, { syncLatestRef: true });
        }
      }
      setActiveLessonId(id);
      clearTransientCoachState();
      clearQuirkError();
    },
    [
      abortAllTutor,
      clearExecution,
      clearQuirkError,
      clearTransientCoachState,
      commitTransition,
      completedLessons,
      setActiveLessonId,
      unlockedLessonIds,
    ]
  );

  const loadTaskForLesson = useCallback(
    (
      task: MiniTask,
      targetLessonId: number = activeLesson.id,
      options?: { forceStarter?: boolean }
    ) => {
      if (!unlockedLessonIds.includes(targetLessonId)) {
        return;
      }
      if (targetLessonId !== activeLesson.id) {
        abortAllTutor();
        clearQuirkError();
        setActiveLessonId(targetLessonId);
      } else {
        abortTutor();
      }
      clearExecution();
      const transition = planLoadTaskTransition({
        task,
        targetLessonId,
        savedTaskCode: codeByTaskIdRef.current[task.id],
        completedTaskIds,
        completedLessons,
        staleTaskIds,
        forceStarter: options?.forceStarter,
      });
      commitTransition(transition, { syncLatestRef: true });
      clearTransientCoachState();
      onEnsureSplitVisible();
      onFocusMobileEditor();
    },
    [
      abortAllTutor,
      abortTutor,
      activeLesson.id,
      clearExecution,
      clearQuirkError,
      clearTransientCoachState,
      codeByTaskIdRef,
      commitTransition,
      completedLessons,
      completedTaskIds,
      onEnsureSplitVisible,
      onFocusMobileEditor,
      setActiveLessonId,
      staleTaskIds,
      unlockedLessonIds,
    ]
  );

  const loadLessonStarter = useCallback(() => {
    abortTutor();
    clearExecution();
    commitTransition(planLoadLessonStarterTransition(activeLesson), { syncLatestRef: true });
    clearTransientCoachState();
    onEnsureSplitVisible();
    onFocusMobileEditor();
  }, [
    abortTutor,
    activeLesson,
    clearExecution,
    clearTransientCoachState,
    commitTransition,
    onEnsureSplitVisible,
    onFocusMobileEditor,
  ]);

  const resetActiveBuffer = useCallback(() => {
    clearExecution();
    commitTransition(
      planResetActiveBufferTransition({
        activeLesson,
        activeTaskMeta,
        activeDrill,
      }),
      { syncLatestRef: true }
    );
    clearTransientCoachState();
  }, [
    activeDrill,
    activeLesson,
    activeTaskMeta,
    clearExecution,
    clearTransientCoachState,
    commitTransition,
  ]);

  const loadDrillCode = useCallback(
    (code: string, title: string, drillContext?: ActiveDrillContext) => {
      abortTutor();
      clearExecution();
      commitTransition(
        planLoadDrillTransition({
          code,
          title,
          activeLessonId: activeLesson.id,
          drillContext,
        }),
        { syncLatestRef: true }
      );
      clearTransientCoachState();
      onEnsureSplitVisible();
      onFocusMobileEditor();
    },
    [
      abortTutor,
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      commitTransition,
      onEnsureSplitVisible,
      onFocusMobileEditor,
    ]
  );

  const loadPracticeCode = useCallback(
    (code: string, title: string) => {
      abortTutor();
      clearExecution();
      commitTransition(
        planLoadPracticeCodeTransition({
          code,
          title,
          activeLessonId: activeLesson.id,
        }),
        { syncLatestRef: true }
      );
      clearTransientCoachState();
      onEnsureSplitVisible();
      onFocusMobileEditor();
    },
    [
      abortTutor,
      activeLesson.id,
      clearExecution,
      clearTransientCoachState,
      commitTransition,
      onEnsureSplitVisible,
      onFocusMobileEditor,
    ]
  );

  return useMemo(
    () => ({
      selectLesson,
      loadTaskForLesson,
      loadLessonStarter,
      resetActiveBuffer,
      loadDrillCode,
      loadPracticeCode,
    }),
    [
      selectLesson,
      loadTaskForLesson,
      loadLessonStarter,
      resetActiveBuffer,
      loadDrillCode,
      loadPracticeCode,
    ]
  );
}

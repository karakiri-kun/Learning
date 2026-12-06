import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { LESSON_BY_ID } from '../data/lessonRegistry';
import type { LeftPaneTab } from '../components/LessonPane';
import type { CourseId, CourseLabMode, MathCourseProgress } from '../types/course';
import {
  getCoursePlannerSummary,
  normalizeBlockCourseId,
} from '../utils/planner/coursePlannerAdapter';
import { extractPlannerBackupSnapshot } from '../utils/plannerBackup';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import type { useEditorSessionController } from '../hooks/useEditorSessionController';
import type { useWorkbenchNavigation } from '../hooks/useWorkbenchNavigation';
import type { useStudyPlanner } from '../hooks/useStudyPlanner';
import type { useMasteryMentor } from '../hooks/useMasteryMentor';
import type {
  CurriculumUpgradeRecommendation,
  MiniTask,
  NotificationAction,
  ScheduledStudyBlock,
} from '../types/workbench';

export interface UseWorkbenchCoordinatorActionsParams {
  activeCourseId: CourseId;
  activeCourseLabMode: CourseLabMode;
  probabilityProgress: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  selectCourse: (courseId: CourseId) => void;
  selectProbabilityModule: (moduleId: string) => void;
  selectSignalsModule?: (moduleId: string) => void;
  openPlannerDrawer: () => void;
  closePlannerDrawer: () => void;
  progress: ReturnType<typeof useWorkbenchProgress>;
  editorSession: ReturnType<typeof useEditorSessionController>;
  nav: ReturnType<typeof useWorkbenchNavigation>;
  planner: ReturnType<typeof useStudyPlanner>;
  mentor: ReturnType<typeof useMasteryMentor>;
  setIsRulesModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsAbandonPromptOpen: Dispatch<SetStateAction<boolean>>;
}

export function useWorkbenchCoordinatorActions({
  activeCourseId,
  activeCourseLabMode,
  probabilityProgress,
  signalsProgress,
  selectCourse,
  selectProbabilityModule,
  selectSignalsModule,
  openPlannerDrawer,
  closePlannerDrawer,
  progress,
  editorSession,
  nav,
  planner,
  mentor,
  setIsRulesModalOpen,
  setIsAbandonPromptOpen,
}: UseWorkbenchCoordinatorActionsParams) {
  const {
    activeLesson,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    exportProgress,
    resetAllStoredProgress,
  } = progress;

  const handleSelectLesson = useCallback(
    (id: number) => {
      if (!planner.checkStrictLockIn({ type: 'select-lesson', targetLessonId: id })) {
        return;
      }
      editorSession.selectLesson(id);
    },
    [editorSession, planner]
  );

  const handleLoadMiniTask = useCallback(
    (task: MiniTask) => editorSession.loadTaskForLesson(task, activeLesson.id),
    [activeLesson.id, editorSession]
  );

  const handleGuardedLeftPaneTabChange = useCallback(
    (tab: LeftPaneTab) => {
      if (tab === 'plan') {
        openPlannerDrawer();
        return;
      }
      if (!planner.checkStrictLockIn({ type: 'switch-tab', targetTab: tab })) {
        return;
      }
      nav.handleLeftPaneTabChange(tab);
    },
    [nav, openPlannerDrawer, planner]
  );

  const handleLaunchPlannedBlock = useCallback(
    (block: ScheduledStudyBlock) => {
      const targetCourseId = normalizeBlockCourseId(block);
      closePlannerDrawer();

      if (targetCourseId !== activeCourseId) {
        selectCourse(targetCourseId);
      }

      if (targetCourseId === 'probability') {
        if (block.moduleId) {
          selectProbabilityModule(block.moduleId);
        }
        planner.startFocusBlock(block);
        return;
      }

      if (targetCourseId === 'signals-systems') {
        if (block.moduleId) {
          selectSignalsModule?.(block.moduleId);
        }
        planner.startFocusBlock(block);
        return;
      }

      if (targetCourseId === 'linear-algebra') {
        planner.startFocusBlock(block);
        return;
      }

      const targetLessonId = progress.gateSnapshot.unlockedLessonIds.includes(block.lessonId)
        ? block.lessonId
        : progress.gateSnapshot.maxUnlockedLessonId;
      const targetLesson = LESSON_BY_ID.get(targetLessonId) ?? activeLesson;

      planner.startFocusBlock({ ...block, courseId: targetCourseId, lessonId: targetLesson.id });

      if (block.kind === 'mastery-gate') {
        if (targetLesson.id !== activeLesson.id) {
          editorSession.selectLesson(targetLesson.id);
        }
        nav.handleStartLessonMasteryPredict(targetLesson.id);
        return;
      }

      if (block.kind === 'synthesis-sprint') {
        nav.handleStartSynthesisSprint(targetLesson.id);
        return;
      }

      if (block.kind === 'spaced-review') {
        if ((masteryStats.missedQuestionIds?.length ?? 0) > 0) {
          nav.handleReviewMissedQueue();
        } else {
          nav.handleStartLessonMasteryPredict(targetLesson.id);
        }
        return;
      }

      const firstPendingTask =
        targetLesson.miniTasks.find((t) => block.taskIds?.includes(t.id)) ??
        targetLesson.miniTasks.find(
          (t) => staleTaskIds.includes(t.id) || !completedTaskIds.includes(t.id)
        ) ??
        targetLesson.miniTasks[0];

      if (firstPendingTask) {
        editorSession.loadTaskForLesson(firstPendingTask, targetLesson.id);
      } else if (targetLesson.id !== activeLesson.id) {
        editorSession.selectLesson(targetLesson.id);
      }
      nav.handleLeftPaneTabChange('lesson');
    },
    [
      activeCourseId,
      activeLesson,
      closePlannerDrawer,
      completedTaskIds,
      editorSession,
      masteryStats.missedQuestionIds,
      nav,
      planner,
      progress.gateSnapshot.maxUnlockedLessonId,
      progress.gateSnapshot.unlockedLessonIds,
      selectCourse,
      selectProbabilityModule,
      selectSignalsModule,
      staleTaskIds,
    ]
  );

  const handleStartQuickSprint = useCallback(
    (minutes: number) => {
      const summary = getCoursePlannerSummary({
        courseId: activeCourseId,
        activeLessonId: activeLesson.id,
        activeLessonLabel: activeLesson.shortLabel,
        probabilityProgress,
        signalsProgress,
      });
      closePlannerDrawer();
      planner.startFocusBlock({
        courseId: activeCourseId,
        lessonId: activeLesson.id,
        title: summary.activeUnitLabel,
        durationMinutes: minutes,
      });
    },
    [
      activeCourseId,
      activeLesson.id,
      activeLesson.shortLabel,
      closePlannerDrawer,
      planner,
      probabilityProgress,
      signalsProgress,
    ]
  );

  const handleOpenPlanTab = useCallback(() => {
    void activeCourseLabMode;
    openPlannerDrawer();
  }, [activeCourseLabMode, openPlannerDrawer]);

  const handleToggleMute1h = useCallback(() => {
    const now = Date.now();
    const currentlyMuted =
      typeof planner.state.notificationPrefs.mutedUntilMs === 'number' &&
      planner.state.notificationPrefs.mutedUntilMs > now;
    planner.updateNotificationPrefs({
      mutedUntilMs: currentlyMuted ? null : now + 60 * 60 * 1000,
    });
  }, [planner]);

  const handleTriggerNotificationAction = useCallback(
    (action: NotificationAction, toastId?: string) => {
      if (toastId) {
        planner.dismissToast(toastId);
      }
      if (action.kind === 'open-plan') {
        handleOpenPlanTab();
        return;
      }
      if (action.kind === 'rebalance-overdue') {
        planner.rebalanceOverdue();
        handleOpenPlanTab();
        return;
      }
      if (action.kind === 'start-break') {
        planner.startBreakTimer();
        return;
      }
      if (action.kind === 'open-review') {
        nav.handleReviewMissedQueue();
        return;
      }
      if (action.kind === 'return-to-focus') {
        planner.dismissLockInViolation();
        nav.handleLeftPaneTabChange('lesson');
        return;
      }
      if (action.kind === 'start-next-block') {
        const target =
          (action.blockId ? planner.blocks.find((b) => b.id === action.blockId) : null) ??
          planner.metrics.nextDueBlock;
        if (target) {
          handleLaunchPlannedBlock(target);
        } else {
          handleOpenPlanTab();
        }
      }
    },
    [handleLaunchPlannedBlock, handleOpenPlanTab, nav, planner]
  );

  const handleOpenAbandonPrompt = useCallback(() => {
    setIsAbandonPromptOpen(true);
  }, [setIsAbandonPromptOpen]);

  const handleStayFocused = useCallback(() => {
    setIsAbandonPromptOpen(false);
    planner.dismissLockInViolation();
  }, [planner, setIsAbandonPromptOpen]);

  const handleConfirmBreakLockIn = useCallback(
    (reason: string) => {
      setIsAbandonPromptOpen(false);
      planner.abandonActiveBlock(reason);
    },
    [planner, setIsAbandonPromptOpen]
  );

  const handleResetAllStoredProgressWithPlanner = useCallback(() => {
    resetAllStoredProgress();
    planner.resetPlanner();
  }, [planner, resetAllStoredProgress]);

  const handleApplyUpgradeRecommendation = useCallback(
    (rec: CurriculumUpgradeRecommendation) => {
      const targetLesson = LESSON_BY_ID.get(rec.lessonId);
      if (!targetLesson) return;
      nav.handleLeftPaneTabChange('lesson');
      const isUnlocked = progress.gateSnapshot.unlockedLessonIds.includes(targetLesson.id);
      if (!isUnlocked) {
        handleSelectLesson(progress.gateSnapshot.maxUnlockedLessonId);
        progress.setIsUpgradeBannerMinimized(true);
        return;
      }
      if (rec.taskId) {
        const targetTask = targetLesson.miniTasks.find((t) => t.id === rec.taskId);
        if (targetTask) {
          editorSession.loadTaskForLesson(targetTask, targetLesson.id, { forceStarter: true });
          if (progress.upgradeReport?.manualPreview) {
            progress.dismissUpgradeReport();
          } else {
            progress.setIsUpgradeBannerMinimized(true);
          }
          return;
        }
      }
      handleSelectLesson(targetLesson.id);
      if (progress.upgradeReport?.manualPreview) {
        progress.dismissUpgradeReport();
      } else {
        progress.setIsUpgradeBannerMinimized(true);
      }
    },
    [editorSession, handleSelectLesson, nav, progress]
  );

  const handleOpenUpgradeChecklist = useCallback(() => {
    progress.setIsUpgradeBannerMinimized(false);
    if (nav.leftPaneTab !== 'lesson' && nav.leftPaneTab !== 'courses') {
      nav.handleLeftPaneTabChange('lesson');
    }
    nav.setMobilePane('lesson');
  }, [nav, progress]);

  const handleOpenWhatsNewFromModal = useCallback(() => {
    setIsRulesModalOpen(false);
    progress.openWhatsNewReport();
    nav.handleLeftPaneTabChange('courses');
  }, [nav, progress, setIsRulesModalOpen]);

  const exportProgressWithMentor = useCallback((): WorkbenchProgressBackup => {
    const base = exportProgress();
    const plannerSnapshot = extractPlannerBackupSnapshot(planner.state);
    return {
      ...base,
      ...(mentor.messages.length > 0 ? { mentorHistory: mentor.messages } : {}),
      ...(plannerSnapshot ? { plannerState: plannerSnapshot } : {}),
    };
  }, [exportProgress, mentor.messages, planner.state]);

  return {
    exportProgressWithMentor,
    handleSelectLesson,
    handleGuardedLeftPaneTabChange,
    handleLoadMiniTask,
    handleLoadPracticeCode: editorSession.loadPracticeCode,
    handleApplyUpgradeRecommendation,
    handleOpenUpgradeChecklist,
    handleOpenWhatsNewFromModal,
    handleLaunchPlannedBlock,
    handleStartQuickSprint,
    handleOpenPlanTab,
    handleToggleMute1h,
    handleTriggerNotificationAction,
    handleOpenAbandonPrompt,
    handleStayFocused,
    handleConfirmBreakLockIn,
    handleResetAllStoredProgressWithPlanner,
  };
}

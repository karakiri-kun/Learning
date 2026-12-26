import { useCallback, useMemo, type Dispatch, type SetStateAction } from 'react';
import { getCourseById, type MathPlannerModuleMeta } from '../data/courseSummaryCatalog';
import { getCachedCourseModuleCatalog, loadCourseModuleCatalog } from '../data/courseModuleCatalogLoader';
import { isMathCourseId } from '../data/courses/mathCourseMeta';
import { getCachedFullLessons } from '../data/curriculumLoader';
import { PLACEHOLDER_LESSON_SPEC_BY_ID } from '../data/lessonMetaIndex';
import type { LeftPaneTab } from '../components/LessonPane';
import type { CourseId, CourseLabMode, MathCourseId, MathCourseProgress } from '../types/course';
import type { ActiveMathCourseId, MathLaunchIntent } from '../hooks/useCourseHub';
import { toCloudMathProgressBundle } from '../utils/math/mathProgressMerge';
import {
  getCoursePlannerSummary,
  normalizeBlockCourseId,
} from '../utils/planner/coursePlannerAdapter';
import { loadCramBktStore } from '../utils/math/cramBktMastery';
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
  mathProgressByCourse: Record<MathCourseId, MathCourseProgress>;
  selectCourse: (courseId: CourseId) => void;
  selectMathModule: (courseId: ActiveMathCourseId, moduleId: string) => void;
  launchMathModuleItem: (intent: Omit<MathLaunchIntent, 'seq'>) => void;
  resetMathProgress: () => void;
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
  mathProgressByCourse,
  selectCourse,
  selectMathModule,
  launchMathModuleItem,
  resetMathProgress,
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

  const handleGuardedSelectCourse = useCallback(
    (targetCourseId: CourseId) => {
      if (targetCourseId === activeCourseId) return;
      const targetCourse = getCourseById(targetCourseId);
      if (
        !planner.checkStrictLockIn({
          type: 'switch-course',
          targetCourseId,
          activeCourseId,
          targetLabel: targetCourse.shortTitle,
        })
      ) {
        return;
      }
      selectCourse(targetCourseId);
    },
    [activeCourseId, planner, selectCourse]
  );

  const handleGuardedSelectMathModule = useCallback(
    (courseId: ActiveMathCourseId, moduleId: string) => {
      const currentModId = mathProgressByCourse[courseId]?.activeModuleId ?? '';
      if (
        !planner.checkStrictLockIn({
          type: 'select-module',
          targetModuleId: moduleId,
          activeModuleId: currentModId,
          targetLabel: moduleId,
        })
      ) {
        return;
      }
      selectMathModule(courseId, moduleId);
    },
    [mathProgressByCourse, planner, selectMathModule]
  );

  const handleLaunchPlannedBlock = useCallback(
    (block: ScheduledStudyBlock) => {
      const targetCourseId = normalizeBlockCourseId(block);
      closePlannerDrawer();

      if (targetCourseId !== activeCourseId) {
        selectCourse(targetCourseId);
      }

      if (isMathCourseId(targetCourseId)) {
        const mathProgress = mathProgressByCourse[targetCourseId];
        const launchWithModules = (modules: readonly MathPlannerModuleMeta[]) => {
          const passedTraps = new Set(mathProgress?.passedTrapIds ?? []);
          const completedProblems = new Set(mathProgress?.completedProblemIds ?? []);
          const isTrapBlock = block.kind === 'mastery-gate' || block.kind === 'synthesis-sprint';
          const targetId = isTrapBlock
            ? block.taskIds?.find((id) => !passedTraps.has(id)) ?? block.taskIds?.[0]
            : block.taskIds?.find((id) => !completedProblems.has(id)) ?? block.taskIds?.[0];
          const owningModule =
            (targetId
              ? modules.find((m) =>
                  isTrapBlock ? m.trapIds.includes(targetId) : m.problemIds.includes(targetId)
                )
              : undefined) ??
            modules.find((m) => m.id === block.moduleId) ??
            modules[0];
          if (owningModule) {
            launchMathModuleItem({
              courseId: targetCourseId,
              moduleId: owningModule.id,
              ...(targetId ? { itemId: targetId } : {}),
              itemKind: isTrapBlock ? 'trap' : 'problem',
            });
          }
        };
        const cached = getCachedCourseModuleCatalog();
        if (cached) {
          launchWithModules(cached.getMathPlannerModules(targetCourseId));
        } else {
          void loadCourseModuleCatalog().then((api) =>
            launchWithModules(api.getMathPlannerModules(targetCourseId))
          );
        }
        planner.startFocusBlock(block);
        return;
      }

      const targetLessonId = progress.gateSnapshot.unlockedLessonIds.includes(block.lessonId)
        ? block.lessonId
        : progress.gateSnapshot.maxUnlockedLessonId;
      const targetLesson =
        getCachedFullLessons()?.find((l) => l.id === targetLessonId) ??
        PLACEHOLDER_LESSON_SPEC_BY_ID.get(targetLessonId) ??
        activeLesson;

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
      launchMathModuleItem,
      masteryStats.missedQuestionIds,
      mathProgressByCourse,
      nav,
      planner,
      progress.gateSnapshot.maxUnlockedLessonId,
      progress.gateSnapshot.unlockedLessonIds,
      selectCourse,
      staleTaskIds,
    ]
  );

  const handleStartQuickSprint = useCallback(
    (minutes: number) => {
      const summary = getCoursePlannerSummary({
        courseId: activeCourseId,
        activeLessonId: activeLesson.id,
        activeLessonLabel: activeLesson.shortLabel,
        mathProgressByCourse,
      });
      let resolvedLessonId = activeLesson.id;
      if (isMathCourseId(activeCourseId)) {
        const mathProgress = mathProgressByCourse[activeCourseId];
        const modules = getCachedCourseModuleCatalog()?.getMathPlannerModules(activeCourseId);
        const activeMod = modules
          ? modules.find((m) => m.id === mathProgress?.activeModuleId) ?? modules[0]
          : null;
        if (activeMod) {
          resolvedLessonId = activeMod.number;
        } else {
          const m = /-m(\d+)$/.exec(mathProgress?.activeModuleId ?? '');
          resolvedLessonId = m ? Number(m[1]) : 1;
        }
      }
      closePlannerDrawer();
      planner.startFocusBlock({
        courseId: activeCourseId,
        lessonId: resolvedLessonId,
        title: summary.activeUnitLabel,
        durationMinutes: minutes,
      });
    },
    [
      activeCourseId,
      activeLesson.id,
      activeLesson.shortLabel,
      closePlannerDrawer,
      mathProgressByCourse,
      planner,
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
    resetMathProgress();
    planner.resetPlanner();
  }, [planner, resetAllStoredProgress, resetMathProgress]);

  const handleApplyUpgradeRecommendation = useCallback(
    (rec: CurriculumUpgradeRecommendation) => {
      const targetLesson =
        getCachedFullLessons()?.find((l) => l.id === rec.lessonId) ??
        PLACEHOLDER_LESSON_SPEC_BY_ID.get(rec.lessonId);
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

  const exportProgressWithMentor = useCallback(async (): Promise<WorkbenchProgressBackup> => {
    const [base, { extractPlannerBackupSnapshot }, { loadFsrsDeckFromStorage }] = await Promise.all([
      exportProgress(),
      import('../utils/plannerBackup'),
      import('../utils/fsrs/fsrsStorage'),
    ]);
    const plannerSnapshot = extractPlannerBackupSnapshot(planner.state);
    const fsrsDeck = loadFsrsDeckFromStorage();
    const cramBkt = loadCramBktStore();
    return {
      ...base,
      activeCourseId,
      mathProgress: toCloudMathProgressBundle(mathProgressByCourse),
      ...(mentor.messages.length > 0 ? { mentorHistory: mentor.messages } : {}),
      ...(plannerSnapshot ? { plannerState: plannerSnapshot } : {}),
      ...(Object.keys(fsrsDeck).length > 0 ? { fsrsDeck } : {}),
      ...(Object.keys(cramBkt.byConceptId).length > 0 ? { cramBkt } : {}),
    };
  }, [
    activeCourseId,
    exportProgress,
    mathProgressByCourse,
    mentor.messages,
    planner.state,
  ]);

  return useMemo(
    () => ({
      exportProgressWithMentor,
      handleSelectLesson,
      handleGuardedLeftPaneTabChange,
      handleGuardedSelectCourse,
      handleGuardedSelectMathModule,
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
    }),
    [
      exportProgressWithMentor,
      handleSelectLesson,
      handleGuardedLeftPaneTabChange,
      handleGuardedSelectCourse,
      handleGuardedSelectMathModule,
      handleLoadMiniTask,
      editorSession.loadPracticeCode,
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
    ]
  );
}

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_RUST_RUNTIME, fetchRustRuntimeInfo } from '../utils/rustExecuteClient';
import { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import { useEditorSessionController } from '../hooks/useEditorSessionController';
import { useStudyPlanner } from '../hooks/useStudyPlanner';
import { useMasteryMentor } from '../hooks/useMasteryMentor';
import { useWorkbenchNavigation } from '../hooks/useWorkbenchNavigation';
import { LESSON_BY_ID } from '../data/lessonRegistry';
import type { LeftPaneTab } from '../components/LessonPane';
import { extractPlannerBackupSnapshot } from '../utils/plannerBackup';
import { focusUnifiedGuideComposer } from '../utils/guideSpotlight';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type {
  CurriculumUpgradeRecommendation,
  MiniTask,
  NotificationAction,
  RustRuntimeInfo,
  ScheduledStudyBlock,
} from '../types/workbench';
import { useWorkbenchLayout } from './useWorkbenchLayout';
import { useWorkbenchHandlers } from './useWorkbenchHandlers';
import { useWorkbenchExecutionCoach } from './useWorkbenchExecutionCoach';
import { useWorkbenchDerivedState } from './useWorkbenchDerivedState';
import { createWorkbenchStore, type WorkbenchStore } from './workbenchStore';
import { WorkbenchStoreContext, type WorkbenchRootState } from './workbenchSlices';
export * from './workbenchSlices';

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const progress = useWorkbenchProgress();
  const {
    setActiveLessonId,
    activeLesson,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    setCodeByLesson,
    codeByTaskId,
    setCodeByTaskId,
    currentCode,
    setActiveTaskByLesson,
    activeTaskMeta,
    activeDrill,
    setActiveDrill,
    setDrillResponse,
    errorCountsByLesson,
    rules,
    setEditorSplitPct,
    masteryStats,
    exportProgress,
    applyImportedProgress,
    resetAllStoredProgress,
  } = progress;

  const [rustRuntime, setRustRuntime] = useState<RustRuntimeInfo>(DEFAULT_RUST_RUNTIME);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);
  const [isMentorOpen, setIsMentorOpen] = useState<boolean>(false);
  const [isAbandonPromptOpen, setIsAbandonPromptOpen] = useState<boolean>(false);
  const [jumpRequest, setJumpRequest] = useState<{ line: number; seq: number } | null>(null);
  const [editorResetEpoch, setEditorResetEpoch] = useState<number>(0);

  const planner = useStudyPlanner({
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    gateSnapshot: progress.gateSnapshot,
  });

  const layout = useWorkbenchLayout({
    isMentorOpen,
    isRulesModalOpen,
    setEditorSplitPct,
  });

  useEffect(() => {
    let cancelled = false;
    void fetchRustRuntimeInfo().then((info) => {
      if (!cancelled) setRustRuntime(info);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isRulesModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        layout.ensureSplitVisible();
        focusUnifiedGuideComposer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRulesModalOpen, layout]);

  const latestCodeRef = useRef<string>(currentCode);
  latestCodeRef.current = currentCode;
  const codeByTaskIdRef = useRef<Record<string, string>>(codeByTaskId);
  codeByTaskIdRef.current = codeByTaskId;

  const deferredCode = useDeferredValue(currentCode);

  const mobilePaneSetterRef = useRef<(pane: 'lesson' | 'editor' | 'output') => void>(() => {});
  const focusMobileOutput = useCallback(() => {
    mobilePaneSetterRef.current('output');
  }, []);
  const focusMobileEditor = useCallback(() => {
    mobilePaneSetterRef.current('editor');
  }, []);

  const { verifier, runner, coach, diagnostics, isOutputStale, clearTransientCoachState } =
    useWorkbenchExecutionCoach({
      progress,
      deferredCode,
      latestCodeRef,
      rustRuntime,
      setRustRuntime,
      isRulesModalOpen,
      onFocusMobileOutput: focusMobileOutput,
    });

  const handleClearTutorAndQuirkErrors = useCallback(() => {
    coach.setTutorError(null);
    coach.setQuirkError(null);
  }, [coach]);

  const handleClearQuirkError = useCallback(() => {
    coach.setQuirkError(null);
  }, [coach]);

  const editorSession = useEditorSessionController({
    activeLesson,
    activeTaskMeta,
    activeDrill,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    unlockedLessonIds: progress.gateSnapshot.unlockedLessonIds,
    latestCodeRef,
    codeByTaskIdRef,
    setActiveLessonId,
    setCodeByLesson,
    setCodeByTaskId,
    setActiveTaskByLesson,
    setActiveDrill,
    setEditorResetEpoch,
    clearExecution: runner.clearExecution,
    clearTransientCoachState,
    resetTaskRunTracking: verifier.resetTaskRunTracking,
    abortTutor: coach.abortTutor,
    abortAllTutor: coach.abortAllTutor,
    clearQuirkError: handleClearQuirkError,
    onEnsureSplitVisible: layout.ensureSplitVisible,
    onFocusMobileEditor: focusMobileEditor,
  });

  const handleSelectLesson = useCallback(
    (id: number) => {
      if (!planner.checkStrictLockIn({ type: 'select-lesson', targetLessonId: id })) {
        return;
      }
      editorSession.selectLesson(id);
    },
    [editorSession, planner]
  );
  const handleLoadTaskForLesson = editorSession.loadTaskForLesson;
  const handleLoadPracticeCode = editorSession.loadPracticeCode;

  const handleLoadMiniTask = useCallback(
    (task: MiniTask) => handleLoadTaskForLesson(task, activeLesson.id),
    [activeLesson.id, handleLoadTaskForLesson]
  );

  const nav = useWorkbenchNavigation({
    activeLesson,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    gateSnapshot: progress.gateSnapshot,
    errorCountsByLesson,
    masteryStats,
    onSelectLesson: handleSelectLesson,
    onLoadTaskForLesson: handleLoadTaskForLesson,
    onLoadPracticeCode: handleLoadPracticeCode,
    onCallTutor: (mode, cfg) => {
      void coach.callTutor(mode, cfg);
    },
    onClearTutorAndQuirkErrors: handleClearTutorAndQuirkErrors,
    onClearQuirkError: handleClearQuirkError,
  });

  mobilePaneSetterRef.current = nav.setMobilePane;

  const handleGuardedLeftPaneTabChange = useCallback(
    (tab: LeftPaneTab) => {
      if (!planner.checkStrictLockIn({ type: 'switch-tab', targetTab: tab })) {
        return;
      }
      nav.handleLeftPaneTabChange(tab);
    },
    [nav, planner]
  );

  const handleLaunchPlannedBlock = useCallback(
    (block: ScheduledStudyBlock) => {
      const targetLessonId = progress.gateSnapshot.unlockedLessonIds.includes(block.lessonId)
        ? block.lessonId
        : progress.gateSnapshot.maxUnlockedLessonId;
      const targetLesson = LESSON_BY_ID.get(targetLessonId) ?? activeLesson;

      // Start focus timer first on the actual resolved lesson so Strict Lock-In locks to it cleanly
      planner.startFocusBlock({ ...block, lessonId: targetLesson.id });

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

      // Guided rustc tasks: load first pending task in that lesson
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
      activeLesson,
      completedTaskIds,
      editorSession,
      masteryStats.missedQuestionIds,
      nav,
      planner,
      progress.gateSnapshot.maxUnlockedLessonId,
      progress.gateSnapshot.unlockedLessonIds,
      staleTaskIds,
    ]
  );

  const handleStartQuickSprint = useCallback(
    (minutes: number) => {
      planner.startFocusBlock({
        lessonId: activeLesson.id,
        title: `Lesson ${activeLesson.id}: ${activeLesson.shortLabel}`,
        durationMinutes: minutes,
      });
    },
    [activeLesson.id, activeLesson.shortLabel, planner]
  );

  const handleOpenPlanTab = useCallback(() => {
    nav.handleLeftPaneTabChange('plan');
    nav.setMobilePane('lesson');
  }, [nav]);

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
  }, []);

  const handleStayFocused = useCallback(() => {
    setIsAbandonPromptOpen(false);
    planner.dismissLockInViolation();
  }, [planner]);

  const handleConfirmBreakLockIn = useCallback(
    (reason: string) => {
      setIsAbandonPromptOpen(false);
      planner.abandonActiveBlock(reason);
    },
    [planner]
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
          handleLoadTaskForLesson(targetTask, targetLesson.id, { forceStarter: true });
          if (progress.upgradeReport?.manualPreview) {
            progress.dismissUpgradeReport();
          } else {
            // Never dismiss real upgrade obligations on click — minimize into persistent tracker until rustc verifies!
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
    [handleLoadTaskForLesson, handleSelectLesson, nav, progress]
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
  }, [nav, progress]);

  const derived = useWorkbenchDerivedState({
    progress,
    deferredCode,
    activeTaskSpec: verifier.activeTaskSpec,
    executeResult: runner.executeResult,
    isOutputStale,
  });

  const mentor = useMasteryMentor({
    snapshot: derived.mentorSnapshot,
    rules,
    latestCodeRef,
  });

  const exportProgressWithMentor = useCallback((): WorkbenchProgressBackup => {
    const base = exportProgress();
    const plannerSnapshot = extractPlannerBackupSnapshot(planner.state);
    return {
      ...base,
      ...(mentor.messages.length > 0 ? { mentorHistory: mentor.messages } : {}),
      ...(plannerSnapshot ? { plannerState: plannerSnapshot } : {}),
    };
  }, [exportProgress, mentor.messages, planner.state]);

  const handlers = useWorkbenchHandlers({
    activeLesson,
    activeTaskMeta,
    activeDrill,
    nextTaskInLesson: derived.nextTaskInLesson,
    latestCodeRef,
    lastPassingCodeForActiveContext: derived.lastPassingCodeForActiveContext,
    setCodeByLesson,
    setCodeByTaskId,
    setDrillResponse,
    setMobilePane: nav.setMobilePane,
    setJumpRequest,
    setIsRulesModalOpen,
    setIsMentorOpen,
    setMasteryNavRequest: nav.setMasteryNavRequest,
    setEditorResetEpoch,
    setQuirkError: coach.setQuirkError,
    clearExecution: runner.clearExecution,
    clearTransientCoachState,
    resetAllRunTracking: verifier.resetAllRunTracking,
    warmSnippetsOnServer: runner.warmSnippetsOnServer,
    abortAllTutor: coach.abortAllTutor,
    callTutorStream: coach.callTutorStream,
    sendMentorMessage: mentor.sendMessage,
    clearMentorHistory: mentor.clearHistory,
    replaceMentorHistory: mentor.replaceHistory,
    applyImportedProgress,
    restorePlannerFromBackup: planner.restorePlannerFromBackup,
    resetAllStoredProgress: handleResetAllStoredProgressWithPlanner,
    handleLoadMiniTask,
    onResetActiveBuffer: editorSession.resetActiveBuffer,
    onLoadLessonStarter: editorSession.loadLessonStarter,
    onLoadDrillCode: editorSession.loadDrillCode,
    onEnsureSplitVisible: layout.ensureSplitVisible,
  });

  const rootState = useMemo<WorkbenchRootState>(
    () => ({
      progress,
      layout,
      nav,
      verifier,
      runner,
      coach,
      mentor,
      planner,
      handlers,
      rustRuntime,
      isRulesModalOpen,
      isMentorOpen,
      isAbandonPromptOpen,
      jumpRequest,
      editorResetEpoch,
      modifiedLessonIds: derived.modifiedLessonIds,
      specWarnings: derived.specWarnings,
      diagnostics,
      isOutputStale,
      canRestoreLastPass: derived.canRestoreLastPass,
      nextTaskInLesson: derived.nextTaskInLesson,
      nextLessonLabel: derived.nextLessonLabel,
      mentorSnapshot: derived.mentorSnapshot,
      mentorNudge: derived.mentorNudge,
      exportProgressWithMentor,
      handleSelectLesson,
      handleGuardedLeftPaneTabChange,
      handleLoadMiniTask,
      handleLoadPracticeCode,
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
    }),
    [
      coach,
      derived.canRestoreLastPass,
      derived.mentorNudge,
      derived.mentorSnapshot,
      derived.modifiedLessonIds,
      derived.nextLessonLabel,
      derived.nextTaskInLesson,
      derived.specWarnings,
      diagnostics,
      editorResetEpoch,
      exportProgressWithMentor,
      handleApplyUpgradeRecommendation,
      handleConfirmBreakLockIn,
      handleGuardedLeftPaneTabChange,
      handleLaunchPlannedBlock,
      handleLoadMiniTask,
      handleLoadPracticeCode,
      handleOpenAbandonPrompt,
      handleOpenPlanTab,
      handleOpenUpgradeChecklist,
      handleOpenWhatsNewFromModal,
      handleSelectLesson,
      handleStartQuickSprint,
      handleStayFocused,
      handleToggleMute1h,
      handleTriggerNotificationAction,
      handlers,
      isAbandonPromptOpen,
      isMentorOpen,
      isOutputStale,
      isRulesModalOpen,
      jumpRequest,
      layout,
      mentor,
      nav,
      planner,
      progress,
      runner,
      rustRuntime,
      verifier,
    ]
  );

  const storeRef = useRef<WorkbenchStore<WorkbenchRootState> | null>(null);
  if (!storeRef.current) {
    storeRef.current = createWorkbenchStore(rootState);
  }
  const store = storeRef.current;

  useLayoutEffect(() => {
    store.setState(rootState);
  }, [store, rootState]);

  return (
    <WorkbenchStoreContext.Provider value={store}>
      {children}
    </WorkbenchStoreContext.Provider>
  );
}

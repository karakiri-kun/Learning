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
import { useMasteryMentor } from '../hooks/useMasteryMentor';
import { useWorkbenchNavigation } from '../hooks/useWorkbenchNavigation';
import { LESSON_BY_ID } from '../data/lessonRegistry';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type {
  CurriculumUpgradeRecommendation,
  MiniTask,
  RustRuntimeInfo,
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
  const [jumpRequest, setJumpRequest] = useState<{ line: number; seq: number } | null>(null);
  const [editorResetEpoch, setEditorResetEpoch] = useState<number>(0);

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
        setIsMentorOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRulesModalOpen]);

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

  const handleSelectLesson = editorSession.selectLesson;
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
    return mentor.messages.length > 0 ? { ...base, mentorHistory: mentor.messages } : base;
  }, [exportProgress, mentor.messages]);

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
    resetAllStoredProgress,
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
      handlers,
      rustRuntime,
      isRulesModalOpen,
      isMentorOpen,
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
      handleLoadMiniTask,
      handleLoadPracticeCode,
      handleApplyUpgradeRecommendation,
      handleOpenUpgradeChecklist,
      handleOpenWhatsNewFromModal,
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
      handleLoadMiniTask,
      handleLoadPracticeCode,
      handleOpenUpgradeChecklist,
      handleOpenWhatsNewFromModal,
      handleSelectLesson,
      handlers,
      isMentorOpen,
      isOutputStale,
      isRulesModalOpen,
      jumpRequest,
      layout,
      mentor,
      nav,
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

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
import { formatRustCode } from '../utils/rustFormatter';
import { resolveTaskLoadPlan } from '../utils/progressState';
import { DEFAULT_RUST_RUNTIME, fetchRustRuntimeInfo } from '../utils/rustExecuteClient';
import { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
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

  const handleSelectLesson = useCallback(
    (id: number) => {
      if (!progress.gateSnapshot.unlockedLessonIds.includes(id)) {
        return;
      }
      runner.clearExecution();
      coach.abortAllTutor();
      if (completedLessons.includes(id)) {
        const targetLesson = LESSON_BY_ID.get(id);
        if (targetLesson) {
          setCodeByLesson((prev) => ({ ...prev, [id]: targetLesson.starterCode }));
          setActiveTaskByLesson((prev) => ({
            ...prev,
            [id]: {
              id: null,
              label: `Lesson ${targetLesson.id} Example (${targetLesson.sections[0]})`,
            },
          }));
          setActiveDrill(null, id);
          setEditorResetEpoch((prev) => prev + 1);
        }
      }
      setActiveLessonId(id);
      clearTransientCoachState();
      coach.setQuirkError(null);
    },
    [
      clearTransientCoachState,
      coach,
      completedLessons,
      progress.gateSnapshot.unlockedLessonIds,
      runner,
      setActiveDrill,
      setActiveLessonId,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleLoadTaskForLesson = useCallback(
    (
      task: MiniTask,
      targetLessonId: number = activeLesson.id,
      options?: { forceStarter?: boolean }
    ) => {
      if (!progress.gateSnapshot.unlockedLessonIds.includes(targetLessonId)) {
        return;
      }
      if (targetLessonId !== activeLesson.id) {
        coach.abortAllTutor();
        coach.setQuirkError(null);
        setActiveLessonId(targetLessonId);
      } else {
        coach.abortTutor();
      }
      runner.clearExecution();
      const { code: restoredCode, resetToStarter } = resolveTaskLoadPlan({
        taskId: task.id,
        targetLessonId,
        starterCode: task.starterCode,
        savedTaskCode: codeByTaskIdRef.current[task.id],
        completedTaskIds,
        completedLessons,
        staleTaskIds,
        forceStarter: options?.forceStarter,
      });
      if (resetToStarter) {
        setCodeByTaskId((prev) => ({ ...prev, [task.id]: task.starterCode }));
        verifier.resetTaskRunTracking(task.id);
        setEditorResetEpoch((prev) => prev + 1);
      }
      if (targetLessonId === activeLesson.id) {
        latestCodeRef.current = restoredCode;
      }
      setCodeByLesson((prev) => ({ ...prev, [targetLessonId]: restoredCode }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [targetLessonId]: { id: task.id, label: `Step ${task.stepNumber}: ${task.title}` },
      }));
      setActiveDrill(null, targetLessonId);
      clearTransientCoachState();
      layout.ensureSplitVisible();
      mobilePaneSetterRef.current('editor');
    },
    [
      activeLesson.id,
      clearTransientCoachState,
      coach,
      completedLessons,
      completedTaskIds,
      layout.ensureSplitVisible,
      progress.gateSnapshot.unlockedLessonIds,
      runner,
      setActiveDrill,
      setActiveLessonId,
      setActiveTaskByLesson,
      setCodeByLesson,
      setCodeByTaskId,
      staleTaskIds,
      verifier,
    ]
  );

  const handleLoadMiniTask = useCallback(
    (task: MiniTask) => handleLoadTaskForLesson(task, activeLesson.id),
    [activeLesson.id, handleLoadTaskForLesson]
  );

  const handleLoadPracticeCode = useCallback(
    (code: string, title: string) => {
      coach.abortTutor();
      runner.clearExecution();
      const formatted = formatRustCode(code);
      setCodeByLesson((prev) => ({ ...prev, [activeLesson.id]: formatted }));
      setActiveTaskByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: { id: null, label: title },
      }));
      setActiveDrill(null);
      clearTransientCoachState();
      layout.ensureSplitVisible();
      mobilePaneSetterRef.current('editor');
    },
    [
      activeLesson.id,
      clearTransientCoachState,
      coach,
      layout.ensureSplitVisible,
      runner,
      setActiveDrill,
      setActiveTaskByLesson,
      setCodeByLesson,
    ]
  );

  const handleClearTutorAndQuirkErrors = useCallback(() => {
    coach.setTutorError(null);
    coach.setQuirkError(null);
  }, [coach]);

  const handleClearQuirkError = useCallback(() => {
    coach.setQuirkError(null);
  }, [coach]);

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
    setActiveTaskByLesson,
    setActiveDrill,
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
    resetTaskRunTracking: verifier.resetTaskRunTracking,
    resetAllRunTracking: verifier.resetAllRunTracking,
    warmSnippetsOnServer: runner.warmSnippetsOnServer,
    abortTutor: coach.abortTutor,
    abortAllTutor: coach.abortAllTutor,
    callTutorStream: coach.callTutorStream,
    sendMentorMessage: mentor.sendMessage,
    clearMentorHistory: mentor.clearHistory,
    replaceMentorHistory: mentor.replaceHistory,
    applyImportedProgress,
    resetAllStoredProgress,
    handleLoadMiniTask,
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

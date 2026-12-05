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
import { focusUnifiedGuideComposer } from '../utils/guideSpotlight';
import type { RustRuntimeInfo } from '../types/workbench';
import { useWorkbenchLayout } from './useWorkbenchLayout';
import { useWorkbenchHandlers } from './useWorkbenchHandlers';
import { useWorkbenchExecutionCoach } from './useWorkbenchExecutionCoach';
import { useWorkbenchDerivedState } from './useWorkbenchDerivedState';
import { useWorkbenchCoordinatorActions } from './useWorkbenchCoordinatorActions';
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
    applyImportedProgress,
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

  const guardedSelectLesson = useCallback(
    (id: number) => {
      if (!planner.checkStrictLockIn({ type: 'select-lesson', targetLessonId: id })) {
        return;
      }
      editorSession.selectLesson(id);
    },
    [editorSession, planner]
  );

  const nav = useWorkbenchNavigation({
    activeLesson,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    gateSnapshot: progress.gateSnapshot,
    errorCountsByLesson,
    masteryStats,
    onSelectLesson: guardedSelectLesson,
    onLoadTaskForLesson: editorSession.loadTaskForLesson,
    onLoadPracticeCode: editorSession.loadPracticeCode,
    onCallTutor: (mode, cfg) => {
      void coach.callTutor(mode, cfg);
    },
    onClearTutorAndQuirkErrors: handleClearTutorAndQuirkErrors,
    onClearQuirkError: handleClearQuirkError,
  });

  mobilePaneSetterRef.current = nav.setMobilePane;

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

  const actions = useWorkbenchCoordinatorActions({
    progress,
    editorSession,
    nav,
    planner,
    mentor,
    setIsRulesModalOpen,
    setIsAbandonPromptOpen,
  });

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
    resetAllStoredProgress: actions.handleResetAllStoredProgressWithPlanner,
    handleLoadMiniTask: actions.handleLoadMiniTask,
    onResetActiveBuffer: editorSession.resetActiveBuffer,
    onLoadLessonStarter: editorSession.loadLessonStarter,
    onLoadDrillCode: editorSession.loadDrillCode,
    onEnsureSplitVisible: layout.ensureSplitVisible,
  });

  const ui = useMemo(
    () => ({
      rustRuntime,
      isRulesModalOpen,
      isMentorOpen,
      isAbandonPromptOpen,
      jumpRequest,
      editorResetEpoch,
      diagnostics,
      isOutputStale,
    }),
    [
      diagnostics,
      editorResetEpoch,
      isAbandonPromptOpen,
      isMentorOpen,
      isOutputStale,
      isRulesModalOpen,
      jumpRequest,
      rustRuntime,
    ]
  );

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
      derived,
      actions,
      ui,
    }),
    [
      actions,
      coach,
      derived,
      handlers,
      layout,
      mentor,
      nav,
      planner,
      progress,
      runner,
      ui,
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

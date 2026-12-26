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
import { useCloudSync } from '../hooks/useCloudSync';
import { buildPlannerRestoreBackupPayload } from '../utils/domainValidators';
import {
  toCloudMathProgressBundle,
  type CloudMathProgressBundle,
} from '../utils/math/mathProgressMerge';
import type { RustRuntimeInfo } from '../types/workbench';
import { useWorkbenchLayout } from './useWorkbenchLayout';
import { useWorkbenchHandlers } from './useWorkbenchHandlers';
import { useWorkbenchExecutionCoach } from './useWorkbenchExecutionCoach';
import { useWorkbenchDerivedState } from './useWorkbenchDerivedState';
import { useWorkbenchCoordinatorActions } from './useWorkbenchCoordinatorActions';
import { createWorkbenchStore, type WorkbenchStore } from './workbenchStore';
import { WorkbenchStoreContext, type WorkbenchRootState } from './workbenchSlices';
import { useCourseHubState } from './courseHubContext';
export * from './workbenchSlices';

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const {
    activeCourseId,
    activeCourse,
    selectCourse,
    mathProgressByCourse,
    selectMathModule,
    launchMathModuleItem,
    applyMergedCloudCourseState,
    applyImportedCourseState,
    resetMathProgress,
    openPlannerDrawer,
    closePlannerDrawer,
  } = useCourseHubState();
  const progress = useWorkbenchProgress(activeCourseId);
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
  useEffect(() => {
    if (isRulesModalOpen) {
      progress.ensureFullCurriculumLoaded();
    }
  }, [isRulesModalOpen, progress.ensureFullCurriculumLoaded]);
  const [isMentorOpen, setIsMentorOpen] = useState<boolean>(false);
  const [isMentorRequested, setIsMentorRequested] = useState<boolean>(false);
  const activateMentorEngine = useCallback(() => setIsMentorRequested(true), []);
  const [isAbandonPromptOpen, setIsAbandonPromptOpen] = useState<boolean>(false);
  const [jumpRequest, setJumpRequest] = useState<{ line: number; seq: number } | null>(null);
  const [editorResetEpoch, setEditorResetEpoch] = useState<number>(0);

  const planner = useStudyPlanner({
    activeCourseId,
    mathProgressByCourse,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    gateSnapshot: progress.gateSnapshot,
  });

  const handleApplyMergedCloudState = useCallback(
    (
      merged: Parameters<typeof progress.applyMergedCloudState>[0] & {
        activeCourseId?: typeof activeCourseId;
        plannerState?: Partial<typeof planner.state>;
        mathProgress?: CloudMathProgressBundle;
      }
    ) => {
      progress.applyMergedCloudState(merged);
      if (merged.mathProgress || merged.activeCourseId) {
        applyMergedCloudCourseState({
          activeCourseId: merged.activeCourseId,
          mathProgress: merged.mathProgress,
        });
      }
      if (merged.plannerState && merged.plannerState.isConfigured) {
        void planner.restorePlannerFromBackup(
          buildPlannerRestoreBackupPayload({
            activeCourseId: merged.activeCourseId ?? activeCourseId,
            activeLessonId: merged.activeLessonId,
            completedLessons: merged.completedLessons,
            completedTaskIds: merged.completedTaskIds,
            staleTaskIds: merged.staleTaskIds,
            masteryStats: merged.masteryStats,
            mathProgress: {
              ...toCloudMathProgressBundle(mathProgressByCourse),
              ...(merged.mathProgress ?? {}),
            },
            plannerState: merged.plannerState as typeof planner.state,
          })
        );
      }
    },
    [
      activeCourseId,
      applyMergedCloudCourseState,
      mathProgressByCourse,
      progress.applyMergedCloudState,
      planner.restorePlannerFromBackup,
    ]
  );

  const cloud = useCloudSync({
    activeCourseId,
    activeLessonId: progress.activeLessonId,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    campFrontier: progress.campFrontier,
    plannerState: planner.state,
    mathProgressByCourse,
    aiPredictQuestions: progress.aiPredictQuestions,
    onApplyMergedCloudState: handleApplyMergedCloudState,
  });

  const layout = useWorkbenchLayout({
    isMentorOpen,
    isRulesModalOpen,
    setEditorSplitPct,
  });

  useEffect(() => {
    if (activeCourse.labMode !== 'rustc') return;
    let cancelled = false;
    void fetchRustRuntimeInfo().then((info) => {
      if (!cancelled) setRustRuntime(info);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCourse.labMode]);

  useEffect(() => {
    if (isRulesModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        layout.ensureSplitVisible();
        void import('../utils/guideSpotlight').then((m) => m.focusUnifiedGuideComposer());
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

  const lastLoggedRunSeqRef = useRef<number>(0);
  useEffect(() => {
    if (runner.runSeq <= lastLoggedRunSeqRef.current) return;
    if (!verifier.taskVerification || !activeTaskMeta.id) return;
    lastLoggedRunSeqRef.current = runner.runSeq;
    const passed = verifier.taskVerification.status === 'pass';
    const taskIdx = Math.max(
      0,
      activeLesson.miniTasks.findIndex((t) => t.id === activeTaskMeta.id)
    );
    cloud.recordCloudAttempt({
      courseId: activeCourseId,
      unitId: `lesson-${activeLesson.id}`,
      problemId: activeTaskMeta.id,
      microSkillId: `kc-l${activeLesson.id}-${Math.min(3, taskIdx + 1)}`,
      modality: 'guided-task',
      lessonId: activeLesson.id,
      passed,
      durationMs: runner.executeResult?.durationMs ?? 0,
      errorCode: diagnostics[0]?.code ?? undefined,
    });
    if (cloud.user && passed && latestCodeRef.current.trim().length > 0) {
      cloud.saveCloudCodeDraft({
        courseId: activeCourseId,
        draftKey: `task-${activeTaskMeta.id}`,
        lessonId: activeLesson.id,
        taskId: activeTaskMeta.id,
        code: latestCodeRef.current,
        passed: true,
      });
    }
  }, [
    activeCourseId,
    cloud,
    runner.runSeq,
    runner.executeResult,
    verifier.taskVerification,
    activeTaskMeta.id,
    activeLesson,
    diagnostics,
  ]);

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
    isCodeCourseActive: activeCourseId === 'rust' || activeCourseId === 'ieee754',
    isMentorActive: isMentorOpen || isMentorRequested,
  });

  const mentor = useMasteryMentor({
    snapshot: derived.mentorSnapshot,
    buildSnapshotWithEngine: derived.buildMentorSnapshotWithEngine,
    rules,
    latestCodeRef,
  });

  const actions = useWorkbenchCoordinatorActions({
    activeCourseId,
    activeCourseLabMode: activeCourse.labMode,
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
    applyImportedCourseState,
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
      activateMentorEngine,
      isAbandonPromptOpen,
      jumpRequest,
      editorResetEpoch,
      diagnostics,
      isOutputStale,
    }),
    [
      activateMentorEngine,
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
      cloud,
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
      cloud,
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

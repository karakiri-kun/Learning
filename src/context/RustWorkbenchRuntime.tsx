import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { DEFAULT_RUST_RUNTIME, fetchRustRuntimeInfo } from '../utils/rustExecuteClient';
import { useWorkbenchProgress } from '../hooks/useWorkbenchProgress';
import { useEditorSessionController } from '../hooks/useEditorSessionController';
import { useMasteryMentor } from '../hooks/useMasteryMentor';
import { useWorkbenchNavigation } from '../hooks/useWorkbenchNavigation';
import type { useCloudSync } from '../hooks/useCloudSync';
import type { useStudyPlanner } from '../hooks/useStudyPlanner';
import type { ActiveMathCourseId, MathLaunchIntent } from '../hooks/useCourseHub';
import type { CourseId, CourseLabMode, MathCourseId, MathCourseProgress } from '../types/course';
import type { DrillConfig, RustcDiagnostic, RustRuntimeInfo } from '../types/workbench';
import type { useWorkbenchLayout } from './useWorkbenchLayout';
import { useWorkbenchHandlers } from './useWorkbenchHandlers';
import { useWorkbenchExecutionCoach } from './useWorkbenchExecutionCoach';
import { useWorkbenchDerivedState } from './useWorkbenchDerivedState';
import { useWorkbenchCoordinatorActions } from './useWorkbenchCoordinatorActions';

export interface RustWorkbenchRuntimePayload {
  progress: ReturnType<typeof useWorkbenchProgress>;
  nav: ReturnType<typeof useWorkbenchNavigation>;
  verifier: ReturnType<typeof useWorkbenchExecutionCoach>['verifier'];
  runner: ReturnType<typeof useWorkbenchExecutionCoach>['runner'];
  coach: ReturnType<typeof useWorkbenchExecutionCoach>['coach'];
  mentor: ReturnType<typeof useMasteryMentor>;
  handlers: ReturnType<typeof useWorkbenchHandlers>;
  derived: ReturnType<typeof useWorkbenchDerivedState>;
  actions: ReturnType<typeof useWorkbenchCoordinatorActions>;
  rustUi: {
    rustRuntime: RustRuntimeInfo;
    jumpRequest: { line: number; seq: number } | null;
    editorResetEpoch: number;
    diagnostics: RustcDiagnostic[];
    isOutputStale: boolean;
  };
}

export interface RustWorkbenchRuntimeProps {
  activeCourseId: CourseId;
  activeCourseLabMode: CourseLabMode;
  mathProgressByCourse: Record<MathCourseId, MathCourseProgress>;
  selectCourse: (courseId: CourseId) => void;
  selectMathModule: (courseId: ActiveMathCourseId, moduleId: string) => void;
  launchMathModuleItem: (intent: Omit<MathLaunchIntent, 'seq'>) => void;
  applyImportedCourseState: (imported: {
    activeCourseId?: CourseId;
    mathProgress?: Parameters<ReturnType<typeof useWorkbenchHandlers>['handleImportProgress']>[0]['mathProgress'];
  }) => void;
  resetMathProgress: () => void;
  openPlannerDrawer: () => void;
  closePlannerDrawer: () => void;
  planner: ReturnType<typeof useStudyPlanner>;
  cloud: ReturnType<typeof useCloudSync>;
  layout: ReturnType<typeof useWorkbenchLayout>;
  isRulesModalOpen: boolean;
  setIsRulesModalOpen: Dispatch<SetStateAction<boolean>>;
  isMentorOpen: boolean;
  setIsMentorOpen: Dispatch<SetStateAction<boolean>>;
  isMentorRequested: boolean;
  setIsAbandonPromptOpen: Dispatch<SetStateAction<boolean>>;
  pendingCloudMerge: Parameters<ReturnType<typeof useWorkbenchProgress>['applyMergedCloudState']>[0] | null;
  onConsumePendingCloudMerge: () => void;
  onPublish: (payload: RustWorkbenchRuntimePayload) => void;
}

export function RustWorkbenchRuntime({
  activeCourseId,
  activeCourseLabMode,
  mathProgressByCourse,
  selectCourse,
  selectMathModule,
  launchMathModuleItem,
  applyImportedCourseState,
  resetMathProgress,
  openPlannerDrawer,
  closePlannerDrawer,
  planner,
  cloud,
  layout,
  isRulesModalOpen,
  setIsRulesModalOpen,
  isMentorOpen,
  setIsMentorOpen,
  isMentorRequested,
  setIsAbandonPromptOpen,
  pendingCloudMerge,
  onConsumePendingCloudMerge,
  onPublish,
}: RustWorkbenchRuntimeProps) {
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
    masteryStats,
    applyImportedProgress,
  } = progress;

  useEffect(() => {
    if (isRulesModalOpen) {
      progress.ensureFullCurriculumLoaded();
    }
  }, [isRulesModalOpen, progress.ensureFullCurriculumLoaded]);

  useEffect(() => {
    if (!pendingCloudMerge) return;
    onConsumePendingCloudMerge();
    progress.applyMergedCloudState(pendingCloudMerge);
  }, [onConsumePendingCloudMerge, pendingCloudMerge, progress.applyMergedCloudState]);

  const [rustRuntime, setRustRuntime] = useState<RustRuntimeInfo>(DEFAULT_RUST_RUNTIME);
  const [jumpRequest, setJumpRequest] = useState<{ line: number; seq: number } | null>(null);
  const [editorResetEpoch, setEditorResetEpoch] = useState<number>(0);

  useEffect(() => {
    if (activeCourseLabMode !== 'rustc') return;
    let cancelled = false;
    void fetchRustRuntimeInfo().then((info) => {
      if (!cancelled) setRustRuntime(info);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCourseLabMode]);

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

  const handleCallTutor = useCallback(
    (mode: 'scratch-challenge' | 'fix-bug' | 'check-code', cfg?: DrillConfig) => {
      void coach.callTutor(mode, cfg);
    },
    [coach.callTutor]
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
    onCallTutor: handleCallTutor,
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

  const rustUi = useMemo(
    () => ({
      rustRuntime,
      jumpRequest,
      editorResetEpoch,
      diagnostics,
      isOutputStale,
    }),
    [diagnostics, editorResetEpoch, isOutputStale, jumpRequest, rustRuntime]
  );

  const payload = useMemo<RustWorkbenchRuntimePayload>(
    () => ({
      progress,
      nav,
      verifier,
      runner,
      coach,
      mentor,
      handlers,
      derived,
      actions,
      rustUi,
    }),
    [
      actions,
      coach,
      derived,
      handlers,
      mentor,
      nav,
      progress,
      runner,
      rustUi,
      verifier,
    ]
  );

  useLayoutEffect(() => {
    onPublish(payload);
  }, [onPublish, payload]);

  return null;
}

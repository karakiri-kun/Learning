import {
  lazy,
  Suspense,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getCourseById } from '../data/courseSummaryCatalog';
import { useCloudSync } from '../hooks/useCloudSync';
import {
  toCloudMathProgressBundle,
  type CloudMathProgressBundle,
} from '../utils/math/mathProgressMerge';
import { parseWorkbenchUrl } from '../utils/urlRouter';
import type { CourseId } from '../types/course';
import type { ActiveMathCourseId } from '../hooks/useCourseHub';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type { RustWorkbenchRuntimePayload } from './RustWorkbenchRuntime';
import type { StudyPlannerRuntimePayload } from './StudyPlannerRuntime';
import { useWorkbenchLayout } from './useWorkbenchLayout';
import {
  createWorkbenchStore,
  shallowEqualRecord,
  type WorkbenchStore,
} from './workbenchStore';
import { WorkbenchStoreContext, type WorkbenchRootState } from './workbenchSlices';
import { useCourseHubState } from './courseHubContext';
import { useRuntimeActionQueue } from './runtimeActionQueue';
import {
  createLightPlannerSlice,
  createLightProgressSlice,
  createLightRustDomains,
  hasCloudSyncEnabledHint,
  LIGHT_DEFAULT_RUST_RUNTIME,
  readInitialPlannerSummary,
  readInitialRustProgressSummary,
} from './workbenchLightShell';

export * from './workbenchSlices';

const RustWorkbenchRuntime = lazy(() =>
  import('./RustWorkbenchRuntime').then((m) => ({ default: m.RustWorkbenchRuntime }))
);
const StudyPlannerRuntime = lazy(() =>
  import('./StudyPlannerRuntime').then((m) => ({ default: m.StudyPlannerRuntime }))
);

const EMPTY_DIAGNOSTICS: WorkbenchRootState['ui']['diagnostics'] = [];

function isInitialRustRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
  return parsed.courseId === 'rust';
}

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const {
    activeCourseId, activeCourse, selectCourse, enrolledCourseIds, mathProgressByCourse,
    selectMathModule, launchMathModuleItem, applyMergedCloudCourseState, applyImportedCourseState,
    resetMathProgress, isPlannerDrawerOpen, openPlannerDrawer, closePlannerDrawer,
  } = useCourseHubState();

  const [initialRustSummary] = useState(() => readInitialRustProgressSummary());
  const [initialPlannerSummary] = useState(() => readInitialPlannerSummary());
  const [hasCloudHint] = useState(() => hasCloudSyncEnabledHint());

  const [lightEditorSplitPct, setLightEditorSplitPct] = useState<number>(
    initialRustSummary.editorSplitPct
  );
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);
  const [isMentorOpen, setIsMentorOpen] = useState<boolean>(false);
  const [isMentorRequested, setIsMentorRequested] = useState<boolean>(false);
  const [isAbandonPromptOpen, setIsAbandonPromptOpen] = useState<boolean>(false);

  const [rustRequested, setRustRequested] = useState<boolean>(() => isInitialRustRoute());
  const [plannerRequested, setPlannerRequested] = useState<boolean>(
    () => initialPlannerSummary.hasActiveState
  );

  const [liveRust, setLiveRust] = useState<RustWorkbenchRuntimePayload | null>(null);
  const [livePlanner, setLivePlanner] = useState<StudyPlannerRuntimePayload | null>(null);

  const handlePublishRust = useCallback((next: RustWorkbenchRuntimePayload) => {
    setLiveRust((prev) => (prev && shallowEqualRecord(prev, next) ? prev : next));
  }, []);

  const handlePublishPlanner = useCallback((next: StudyPlannerRuntimePayload) => {
    setLivePlanner((prev) =>
      prev &&
      shallowEqualRecord(prev.planner, next.planner) &&
      shallowEqualRecord(prev.plannerActions, next.plannerActions)
        ? prev
        : next
    );
  }, []);

  const [pendingCloudRustMerge, setPendingCloudRustMerge] = useState<
    Parameters<WorkbenchRootState['progress']['applyMergedCloudState']>[0] | null
  >(null);
  const [pendingCloudPlannerBackup, setPendingCloudPlannerBackup] =
    useState<WorkbenchProgressBackup | null>(null);

  const requestRustRuntime = useCallback(() => setRustRequested(true), []);
  const requestPlannerRuntime = useCallback(() => setPlannerRequested(true), []);
  const activateMentorEngine = useCallback(() => {
    setIsMentorRequested(true);
    setRustRequested(true);
  }, []);

  const liveRustRef = useRef<RustWorkbenchRuntimePayload | null>(liveRust);
  liveRustRef.current = liveRust;
  const livePlannerRef = useRef<StudyPlannerRuntimePayload | null>(livePlanner);
  livePlannerRef.current = livePlanner;

  const { enqueue: enqueueRustAction, waitFor: waitForRustRuntime } = useRuntimeActionQueue({
    runtimeName: 'RustWorkbenchRuntime',
    live: liveRust,
    liveRef: liveRustRef,
    onRequest: requestRustRuntime,
  });
  const { enqueue: enqueuePlannerAction } = useRuntimeActionQueue({
    runtimeName: 'StudyPlannerRuntime',
    live: livePlanner,
    liveRef: livePlannerRef,
    onRequest: requestPlannerRuntime,
  });

  const setEditorSplitPct = useCallback(
    (next: number | ((prev: number) => number)) => {
      if (liveRustRef.current) {
        liveRustRef.current.progress.setEditorSplitPct(next);
      } else {
        setLightEditorSplitPct(next);
      }
    },
    []
  );

  const layout = useWorkbenchLayout({
    isMentorOpen,
    isRulesModalOpen,
    setEditorSplitPct,
  });

  const lightProgress = useMemo(
    () =>
      createLightProgressSlice({
        activeCourseId,
        summary: initialRustSummary,
        editorSplitPct: lightEditorSplitPct,
        setEditorSplitPct: setLightEditorSplitPct,
        ensureFullCurriculumLoaded: requestRustRuntime,
        waitForRustRuntime,
      }),
    [activeCourseId, initialRustSummary, lightEditorSplitPct, requestRustRuntime, waitForRustRuntime]
  );

  const lightPlanner = useMemo(
    () =>
      createLightPlannerSlice({
        summary: initialPlannerSummary,
        requestPlannerRuntime,
        enqueuePlannerAction,
      }),
    [enqueuePlannerAction, initialPlannerSummary, requestPlannerRuntime]
  );

  const activeProgress = liveRust?.progress ?? lightProgress;
  const activePlanner = livePlanner?.planner ?? lightPlanner;

  const handleOpenRulesModal = useCallback(() => {
    setRustRequested(true);
    setPlannerRequested(true);
    setIsRulesModalOpen(true);
  }, []);
  const handleCloseRulesModal = useCallback(() => setIsRulesModalOpen(false), []);
  const handleToggleMentor = useCallback(() => {
    setIsMentorOpen((prev) => !prev);
    setIsMentorRequested(true);
    setRustRequested(true);
  }, []);
  const handleCloseMentor = useCallback(() => setIsMentorOpen(false), []);
  const handleOpenAbandonPrompt = useCallback(() => setIsAbandonPromptOpen(true), []);
  const handleStayFocused = useCallback(() => {
    setIsAbandonPromptOpen(false);
    livePlannerRef.current?.planner.dismissLockInViolation();
  }, []);
  const handleConfirmBreakLockIn = useCallback((reason: string) => {
    setIsAbandonPromptOpen(false);
    livePlannerRef.current?.planner.abandonActiveBlock(reason);
  }, []);

  const handleGuardedSelectCourse = useCallback(
    (targetCourseId: CourseId) => {
      if (targetCourseId === activeCourseId) return;
      const targetCourse = getCourseById(targetCourseId);
      const currentPlanner = livePlannerRef.current?.planner;
      if (
        currentPlanner &&
        !currentPlanner.checkStrictLockIn({
          type: 'switch-course',
          targetCourseId,
          activeCourseId,
          targetLabel: targetCourse.shortTitle,
        })
      ) {
        return;
      }
      if (targetCourseId === 'rust' || targetCourseId === 'ieee754') {
        setRustRequested(true);
      }
      selectCourse(targetCourseId);
    },
    [activeCourseId, selectCourse]
  );

  const handleGuardedSelectMathModule = useCallback(
    (courseId: ActiveMathCourseId, moduleId: string) => {
      const currentModId = mathProgressByCourse[courseId]?.activeModuleId ?? '';
      const currentPlanner = livePlannerRef.current?.planner;
      if (
        currentPlanner &&
        !currentPlanner.checkStrictLockIn({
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
    [mathProgressByCourse, selectMathModule]
  );

  const lightRustDomains = useMemo(
    () =>
      createLightRustDomains({
        activeLessonId: activeProgress.activeLesson.id,
        enqueueRustAction,
        waitForRustRuntime,
        enqueuePlannerAction,
        openRulesModal: handleOpenRulesModal,
        closeRulesModal: handleCloseRulesModal,
        toggleMentor: handleToggleMentor,
        closeMentor: handleCloseMentor,
        openPlannerDrawer,
        openAbandonPrompt: handleOpenAbandonPrompt,
        stayFocused: handleStayFocused,
        confirmBreakLockIn: handleConfirmBreakLockIn,
        guardedSelectCourse: handleGuardedSelectCourse,
        guardedSelectMathModule: handleGuardedSelectMathModule,
      }),
    [
      activeProgress.activeLesson.id, enqueuePlannerAction, enqueueRustAction,
      handleCloseMentor, handleCloseRulesModal, handleConfirmBreakLockIn,
      handleGuardedSelectCourse, handleGuardedSelectMathModule, handleOpenAbandonPrompt,
      handleOpenRulesModal, handleStayFocused, handleToggleMentor,
      openPlannerDrawer, waitForRustRuntime,
    ]
  );

  const handleApplyMergedCloudState = useCallback(
    (
      merged: Parameters<WorkbenchRootState['progress']['applyMergedCloudState']>[0] & {
        activeCourseId?: typeof activeCourseId;
        enrolledCourseIds?: (typeof enrolledCourseIds)[number][];
        plannerState?: Partial<WorkbenchRootState['planner']['state']>;
        mathProgress?: CloudMathProgressBundle;
      }
    ) => {
      if (liveRustRef.current) {
        liveRustRef.current.progress.applyMergedCloudState(merged);
      } else {
        setRustRequested(true);
        setPendingCloudRustMerge(merged);
      }
      if (merged.mathProgress || merged.activeCourseId || merged.enrolledCourseIds) {
        applyMergedCloudCourseState({
          activeCourseId: merged.activeCourseId,
          enrolledCourseIds: merged.enrolledCourseIds,
          mathProgress: merged.mathProgress,
        });
      }
      if (merged.plannerState && merged.plannerState.isConfigured) {
        setPlannerRequested(true);
        void import('../utils/domainValidators').then(({ buildPlannerRestoreBackupPayload }) => {
          const payload = buildPlannerRestoreBackupPayload({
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
            plannerState: merged.plannerState as WorkbenchRootState['planner']['state'],
          });
          if (livePlannerRef.current) {
            void livePlannerRef.current.planner.restorePlannerFromBackup(payload);
          } else {
            setPendingCloudPlannerBackup(payload);
          }
        });
      }
    },
    [activeCourseId, applyMergedCloudCourseState, mathProgressByCourse]
  );

  const cloud = useCloudSync({
    activeCourseId,
    enrolledCourseIds,
    activeLessonId: activeProgress.activeLessonId,
    completedLessons: activeProgress.completedLessons,
    completedTaskIds: activeProgress.completedTaskIds,
    staleTaskIds: activeProgress.staleTaskIds,
    masteryStats: activeProgress.masteryStats,
    campFrontier: activeProgress.campFrontier,
    plannerState: activePlanner.state,
    mathProgressByCourse,
    aiPredictQuestions: activeProgress.aiPredictQuestions,
    onApplyMergedCloudState: handleApplyMergedCloudState,
  });

  const shouldMountRustRuntime =
    rustRequested ||
    isRulesModalOpen ||
    isMentorOpen ||
    isMentorRequested ||
    Boolean(cloud.user) ||
    hasCloudHint;

  const isScheduleLabRoute =
    typeof window !== 'undefined' &&
    parseWorkbenchUrl(window.location.pathname, window.location.search).labId ===
      'schedule-workbench';

  const shouldMountPlannerRuntime =
    plannerRequested ||
    isPlannerDrawerOpen ||
    isScheduleLabRoute ||
    isRulesModalOpen ||
    Boolean(cloud.user) ||
    hasCloudHint;

  const consumePendingCloudRustMerge = useCallback(() => setPendingCloudRustMerge(null), []);
  const consumePendingCloudPlannerBackup = useCallback(
    () => setPendingCloudPlannerBackup(null),
    []
  );

  const mergedActions = useMemo<WorkbenchRootState['actions']>(() => {
    if (liveRust) return liveRust.actions;
    if (livePlanner) {
      return {
        ...lightRustDomains.actions,
        ...livePlanner.plannerActions,
      };
    }
    return lightRustDomains.actions;
  }, [lightRustDomains.actions, livePlanner, liveRust]);

  const mergedHandlers = useMemo<WorkbenchRootState['handlers']>(() => {
    if (liveRust) return liveRust.handlers;
    return lightRustDomains.handlers;
  }, [lightRustDomains.handlers, liveRust]);

  const ui = useMemo<WorkbenchRootState['ui']>(
    () => ({
      rustRuntime: liveRust?.rustUi.rustRuntime ?? LIGHT_DEFAULT_RUST_RUNTIME,
      isRulesModalOpen,
      isMentorOpen,
      activateMentorEngine,
      requestRustRuntime,
      requestPlannerRuntime,
      isAbandonPromptOpen,
      jumpRequest: liveRust?.rustUi.jumpRequest ?? null,
      editorResetEpoch: liveRust?.rustUi.editorResetEpoch ?? 0,
      diagnostics: liveRust?.rustUi.diagnostics ?? EMPTY_DIAGNOSTICS,
      isOutputStale: liveRust?.rustUi.isOutputStale ?? false,
    }),
    [
      activateMentorEngine,
      isAbandonPromptOpen,
      isMentorOpen,
      isRulesModalOpen,
      liveRust?.rustUi,
      requestPlannerRuntime,
      requestRustRuntime,
    ]
  );

  const rootState = useMemo<WorkbenchRootState>(
    () => ({
      progress: activeProgress,
      cloud,
      layout,
      nav: liveRust?.nav ?? lightRustDomains.nav,
      verifier: liveRust?.verifier ?? lightRustDomains.verifier,
      runner: liveRust?.runner ?? lightRustDomains.runner,
      coach: liveRust?.coach ?? lightRustDomains.coach,
      mentor: liveRust?.mentor ?? lightRustDomains.mentor,
      planner: activePlanner,
      handlers: mergedHandlers,
      derived: liveRust?.derived ?? lightRustDomains.derived,
      actions: mergedActions,
      ui,
    }),
    [
      activePlanner,
      activeProgress,
      cloud,
      layout,
      lightRustDomains,
      liveRust,
      mergedActions,
      mergedHandlers,
      ui,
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
      {shouldMountPlannerRuntime && (
        <Suspense fallback={null}>
          <StudyPlannerRuntime
            activeCourseId={activeCourseId}
            activeLessonId={activeProgress.activeLesson.id}
            activeLessonShortLabel={activeProgress.activeLesson.shortLabel}
            mathProgressByCourse={mathProgressByCourse}
            completedLessons={activeProgress.completedLessons}
            completedTaskIds={activeProgress.completedTaskIds}
            staleTaskIds={activeProgress.staleTaskIds}
            masteryStats={activeProgress.masteryStats}
            gateSnapshot={activeProgress.gateSnapshot}
            selectCourse={selectCourse}
            launchMathModuleItem={launchMathModuleItem}
            openPlannerDrawer={openPlannerDrawer}
            closePlannerDrawer={closePlannerDrawer}
            requestRustRuntime={requestRustRuntime}
            pendingBackup={pendingCloudPlannerBackup}
            onConsumePendingBackup={consumePendingCloudPlannerBackup}
            onPublish={handlePublishPlanner}
          />
        </Suspense>
      )}
      {shouldMountRustRuntime && (
        <Suspense fallback={null}>
          <RustWorkbenchRuntime
            activeCourseId={activeCourseId}
            activeCourseLabMode={activeCourse.labMode}
            mathProgressByCourse={mathProgressByCourse}
            selectCourse={selectCourse}
            selectMathModule={selectMathModule}
            launchMathModuleItem={launchMathModuleItem}
            applyImportedCourseState={applyImportedCourseState}
            resetMathProgress={resetMathProgress}
            openPlannerDrawer={openPlannerDrawer}
            closePlannerDrawer={closePlannerDrawer}
            planner={activePlanner}
            cloud={cloud}
            layout={layout}
            isRulesModalOpen={isRulesModalOpen}
            setIsRulesModalOpen={setIsRulesModalOpen}
            isMentorOpen={isMentorOpen}
            setIsMentorOpen={setIsMentorOpen}
            isMentorRequested={isMentorRequested}
            setIsAbandonPromptOpen={setIsAbandonPromptOpen}
            pendingCloudMerge={pendingCloudRustMerge}
            onConsumePendingCloudMerge={consumePendingCloudRustMerge}
            onPublish={handlePublishRust}
          />
        </Suspense>
      )}
      {children}
    </WorkbenchStoreContext.Provider>
  );
}

import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { TopBar } from './components/TopBar';
import { ConnectedCommandPalette } from './components/navigation/ConnectedCommandPalette';
import { PwaUpdateBanner } from './components/navigation/PwaUpdateBanner';
import { WorkbenchMainStage } from './components/navigation/WorkbenchMainStage';
import { MaintenanceBanner } from './components/governance/MaintenanceBanner';
import { CourseHubProvider, useCourseHubState } from './context/courseHubContext';
import { FocusAudioContext } from './context/focusAudioContext';
import { GovernanceProvider, useGovernanceState } from './context/governanceContext';
import {
  WorkbenchProvider,
  useCloudAccountState,
  usePlannerOverlayState,
  useRulesModalState,
  useShellState,
  useWorkbenchUrlRouteSlice,
} from './context/WorkbenchContext';
import { isMathCourseId } from './data/courses/mathCourseMeta';
import { useWorkbenchUrlSync } from './hooks/useWorkbenchUrlSync';
import type { CourseId } from './types/course';
import type { FsrsReviewQueueItem } from './types/fsrs';
import { parseWorkbenchUrl, type RoutableMathTab } from './utils/urlRouter';
import { readPendingChessRoom, savePendingChessRoom, subscribeInteractiveLab, type InteractiveLabId } from './utils/labRegistry';
import { clearLastActiveSession } from './utils/sessionContinuity';

const loadCurriculumRulesModal = () =>
  import('./components/CurriculumRulesModal').then((m) => ({ default: m.CurriculumRulesModal }));

const CurriculumRulesModal = lazy(loadCurriculumRulesModal);
const GovernanceConsoleModal = lazy(() =>
  import('./components/governance/GovernanceConsoleModal').then((m) => ({ default: m.GovernanceConsoleModal }))
);
const FocusAudioDock = lazy(() =>
  import('./components/audio/FocusAudioDock').then((m) => ({ default: m.FocusAudioDock }))
);
const AppPlannerDrawer = lazy(() =>
  import('./components/planner/AppPlannerDrawer').then((m) => ({ default: m.AppPlannerDrawer }))
);
const StrictLockInModal = lazy(() =>
  import('./components/planner/StrictLockInModal').then((m) => ({ default: m.StrictLockInModal }))
);
const NotificationToastStack = lazy(() =>
  import('./components/planner/NotificationToastStack').then((m) => ({ default: m.NotificationToastStack }))
);

const ConnectedRulesModal = memo(function ConnectedRulesModal() {
  const modal = useRulesModalState();
  const gov = useGovernanceState();
  if (!modal.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <CurriculumRulesModal
        isOpen={modal.isOpen}
        isMaintainer={gov.isMaintainer}
        rules={modal.rules}
        progressSummary={modal.progressSummary}
        plannerSummary={{
          isConfigured: modal.plannerIsConfigured,
          dailyMinutes: modal.plannerDailyMinutes,
          scheduledBlocks: modal.plannerScheduledBlocks,
          totalFocusedMinutes: modal.plannerTotalFocusedMinutes,
        }}
        onExportProgress={modal.onExportProgress}
        onImportProgress={modal.onImportProgress}
        onResetAllProgress={modal.onResetAllProgress}
        onOpenWhatsNew={() => {
          modal.onClose();
          gov.openConsole('releases');
        }}
        onSave={modal.onSave}
        onClose={modal.onClose}
      />
    </Suspense>
  );
});

const ConnectedGovernanceModal = memo(function ConnectedGovernanceModal() {
  const gov = useGovernanceState();
  const { selectCourse } = useCourseHubState();
  const { signIn } = useCloudAccountState();

  if (!gov.isConsoleOpen) return null;
  return (
    <Suspense fallback={null}>
      <GovernanceConsoleModal
        isOpen={gov.isConsoleOpen}
        activeTab={gov.consoleTab}
        onTabChange={gov.setConsoleTab}
        onClose={gov.closeConsole}
        config={gov.config}
        isLocalPreview={gov.isLocalPreview}
        isMaintainer={gov.isMaintainer}
        canInspectGovernance={gov.canInspectGovernance}
        cloudStatus={gov.cloudStatus}
        cloudError={gov.cloudError}
        lastMaintenanceMessage={gov.lastMaintenanceMessage}
        pendingUpdates={gov.pendingUpdates}
        healthReport={gov.healthReport}
        onAcknowledgeAllUpdates={gov.acknowledgeAllUpdates}
        onOpenCourse={selectCourse}
        onRerunAudit={() => {
          void gov.runLiveHealthAudit();
        }}
        onClearCaches={gov.clearNonEssentialCaches}
        onExportBundle={() => {
          void gov.exportDiagnosticBundle();
        }}
        onApplyLocalPreview={gov.applyLocalPreviewConfig}
        onPublishCloud={gov.publishGovernanceConfig}
        onRefreshCloud={() => gov.refreshCloudGovernance(true)}
        onSignIn={signIn}
      />
    </Suspense>
  );
});

const ConnectedPlannerOverlays = memo(function ConnectedPlannerOverlays({
  suppressToasts = false,
}: {
  suppressToasts?: boolean;
}) {
  const {
    toasts,
    onDismissToast,
    onTriggerNotificationAction,
    lockInModalMode,
    lockInViolation,
    activeBlockTitle,
    onStayFocused,
    onConfirmBreakLockIn,
  } = usePlannerOverlayState();

  return (
    <>
      {!suppressToasts && toasts.length > 0 && (
        <Suspense fallback={null}>
          <NotificationToastStack
            toasts={toasts}
            onDismiss={onDismissToast}
            onTriggerAction={onTriggerNotificationAction}
          />
        </Suspense>
      )}
      {lockInModalMode !== null && (
        <Suspense fallback={null}>
          <StrictLockInModal
            mode={lockInModalMode}
            violation={lockInViolation}
            activeBlockTitle={activeBlockTitle}
            onStayFocused={onStayFocused}
            onConfirmBreakLockIn={onConfirmBreakLockIn}
          />
        </Suspense>
      )}
    </>
  );
});

function WorkbenchShell() {
  const {
    totalLessons,
    completedLessonsCount,
    rustCompletedLessonsCount,
    ieeeCompletedLessonsCount,
    pendingUpgradeCount,
    isDesktop,
    handleOpenRulesModal,
    ensureFullCurriculumLoaded,
    onGuardedSelectCourse,
    onGuardedSelectMathModule,
  } = useShellState();
  const {
    lesson,
    paneTab,
    gateSnapshot,
    onSelectLesson,
    onPaneTabChange,
  } = useWorkbenchUrlRouteSlice();
  const {
    activeCourseId,
    activeCourse,
    selectCourse,
    isPlannerDrawerOpen,
    openPlannerDrawer,
    mathProgressByCourse,
    markMathProblemPassed,
    markMathTrapPassed,
    setMathItemConfidence,
    markMathCramMilestone,
    recordMathAttempt,
    mathLaunchIntent,
    launchMathModuleItem,
    clearMathLaunchIntent,
    selectMathModule,
  } = useCourseHubState();
  const gov = useGovernanceState();
  const [initialChessRoomCode, setInitialChessRoomCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const urlRoom = parseWorkbenchUrl(window.location.pathname, window.location.search).chessRoomCode ?? null;
    if (urlRoom) savePendingChessRoom(urlRoom);
    return urlRoom ?? readPendingChessRoom();
  });
  const [activeLabId, setActiveLabId] = useState<InteractiveLabId | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseWorkbenchUrl(window.location.pathname, window.location.search).labId ?? (readPendingChessRoom() ? 'chess-workbench' : null);
  });
  const [isHomeView, setIsHomeView] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
    return !parsed.courseId && !parsed.labId && !readPendingChessRoom();
  });
  const [isRustLobby, setIsRustLobby] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
    return parsed.courseId === 'rust' && !parsed.lessonId;
  });
  const [rustInitialTopicMode, setRustInitialTopicMode] = useState<'lesson' | undefined>(undefined);
  const [requestedMathTab, setRequestedMathTab] = useState<{
    tab: RoutableMathTab;
    seq: number;
  } | null>(null);
  const [activeMathTab, setActiveMathTab] = useState<RoutableMathTab>(() => {
    if (typeof window === 'undefined') return 'today';
    const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
    if (parsed.mathTab && parsed.mathTab !== 'home') return parsed.mathTab;
    return 'today';
  });
  const [isInFocusedSession, setIsInFocusedSession] = useState(false);
  const [hasOpenedAudio, setHasOpenedAudio] = useState(false);
  const [isAudioOpen, setIsAudioOpen] = useState(false);
  const [isAudioActive, setIsAudioActive] = useState(false);

  const handleToggleAudio = useCallback(() => { setHasOpenedAudio(true); setIsAudioOpen((prev) => !prev); }, []);
  const handleCloseAudio = useCallback(() => { setIsAudioOpen(false); }, []);
  const focusAudioControl = useMemo(() => ({ isOpen: isAudioOpen, isActive: isAudioActive, onToggle: handleToggleAudio }), [isAudioOpen, isAudioActive, handleToggleAudio]);
  const lastRustLessonRef = useRef<{ id: number; title: string }>({
    id: activeCourseId === 'rust' ? lesson.id : 1,
    title: activeCourseId === 'rust' ? lesson.title : 'First Steps in Rust, Bindings & Booleans',
  });
  if (activeCourseId === 'rust') lastRustLessonRef.current = { id: lesson.id, title: lesson.title };

  const handleOpenLab = useCallback((labId: InteractiveLabId) => { setActiveLabId(labId); setIsHomeView(false); setIsInFocusedSession(false); }, []);
  const handleCloseLab = useCallback(() => { savePendingChessRoom(null); setInitialChessRoomCode(null); setActiveLabId(null); setIsHomeView(true); }, []);
  useEffect(() => subscribeInteractiveLab(handleOpenLab), [handleOpenLab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopstate = () => {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      setActiveLabId(parsed.labId ?? null);
      setIsHomeView(!parsed.courseId && !parsed.labId);
      if (parsed.courseId === 'rust') setIsRustLobby(!parsed.lessonId);
    };
    window.addEventListener('popstate', onPopstate);
    return () => window.removeEventListener('popstate', onPopstate);
  }, []);

  useWorkbenchUrlSync({
    isHomeView,
    isRustLobby,
    activeLabId,
    activeCourseId,
    activeLessonId: lesson.id,
    activeLessonTitle: lesson.title,
    leftPaneTab: paneTab,
    mathProgressByCourse,
    unlockedLessonIds: gateSnapshot.unlockedLessonIds,
    hasPendingUpgrade: pendingUpgradeCount > 0,
    onSelectCourse: selectCourse,
    onSelectLesson,
    onSelectMathModule: selectMathModule,
    onPaneTabChange,
  });

  const handleOpenCourseFromNav = useCallback(
    (courseId: CourseId, options?: { mathTab?: RoutableMathTab }) => {
      if (courseId === 'rust' || courseId === 'ieee754') {
        ensureFullCurriculumLoaded();
      }
      setActiveLabId(null);
      setIsHomeView(false);
      setIsInFocusedSession(false);
      setIsRustLobby(courseId === 'rust');
      onGuardedSelectCourse(courseId);
      setRequestedMathTab(
        options?.mathTab
          ? { tab: options.mathTab, seq: Date.now() }
          : courseId === 'rust'
            ? null
            : { tab: 'today', seq: Date.now() }
      );
    },
    [ensureFullCurriculumLoaded, onGuardedSelectCourse]
  );

  const handleLaunchRustLesson = useCallback(
    (
      lessonId: number,
      targetTab: 'lesson' | 'mastery' | 'quirk' = 'lesson',
      options?: { forceLessonMode?: boolean }
    ) => {
      ensureFullCurriculumLoaded();
      setRustInitialTopicMode(options?.forceLessonMode ? 'lesson' : undefined);
      onSelectLesson(lessonId);
      onPaneTabChange(targetTab);
      setIsRustLobby(false);
    },
    [ensureFullCurriculumLoaded, onPaneTabChange, onSelectLesson]
  );

  const handleBackToRustLobby = useCallback(() => {
    setRustInitialTopicMode(undefined);
    setIsRustLobby(true);
  }, []);

  const handleLaunchFsrsReviewItem = useCallback(
    (item: FsrsReviewQueueItem) => {
      setIsHomeView(false);
      setIsInFocusedSession(false);
      setIsRustLobby(false);
      onGuardedSelectCourse(item.courseId);
      if (isMathCourseId(item.courseId) && item.moduleId) {
        setRequestedMathTab({ tab: 'today', seq: Date.now() });
        launchMathModuleItem({
          courseId: item.courseId,
          moduleId: item.moduleId,
          itemKind: item.subtitle.includes('Trap') ? 'trap' : 'problem',
          itemId: item.itemId,
        });
      } else if (item.lessonId) {
        onSelectLesson(item.lessonId);
        onPaneTabChange('mastery');
      }
    },
    [launchMathModuleItem, onGuardedSelectCourse, onPaneTabChange, onSelectLesson]
  );

  const handlePrefetchRulesModal = useCallback(() => { void loadCurriculumRulesModal(); }, []);

  const isCodeLab = activeCourse.labMode === 'rustc';
  const activeMathCourseId = isMathCourseId(activeCourseId) ? activeCourseId : ('probability' as const);
  const codeTabLabelMap: Record<typeof paneTab, string> = {
    lesson: 'Lesson',
    courses: 'Roadmap',
    mastery: 'Mastery',
    quirk: 'Ref',
    plan: 'Study Plan',
  };
  const formattedCodeTab = codeTabLabelMap[paneTab];
  const activeContextLabel = isCodeLab
    ? isRustLobby
      ? 'Topics'
      : paneTab === 'lesson'
        ? `Topic ${lesson.id}`
        : `Topic ${lesson.id} · ${formattedCodeTab}`
    : activeMathTab === 'cram'
      ? '1-Day Cram'
      : activeMathTab === 'bank'
        ? 'All Problems'
        : 'Topics';
  const handleSelectActiveMathModule = useCallback(
    (moduleId: string) => onGuardedSelectMathModule(activeMathCourseId, moduleId),
    [activeMathCourseId, onGuardedSelectMathModule]
  );
  const handleMarkActiveMathProblemPassed = useCallback(
    (problemId: string, tier?: 'assisted' | 'verified') =>
      markMathProblemPassed(activeMathCourseId, problemId, tier),
    [activeMathCourseId, markMathProblemPassed]
  );
  const handleMarkActiveMathTrapPassed = useCallback(
    (trapId: string, tier?: 'assisted' | 'verified') =>
      markMathTrapPassed(activeMathCourseId, trapId, tier),
    [activeMathCourseId, markMathTrapPassed]
  );
  const handleSetActiveMathConfidence = useCallback(
    (itemId: string, rating: 'guessed' | 'shaky' | 'solid') =>
      setMathItemConfidence(activeMathCourseId, itemId, rating),
    [activeMathCourseId, setMathItemConfidence]
  );
  const handleMarkActiveMathCramMilestone = useCallback(
    (field: 'completedGuidedStageIds' | 'clearedRecallStageIds' | 'pulsedStageIds', id: string) =>
      markMathCramMilestone(activeMathCourseId, field, id),
    [activeMathCourseId, markMathCramMilestone]
  );
  const handleRecordActiveMathAttempt = useCallback(
    (itemId: string) => recordMathAttempt(activeMathCourseId, itemId),
    [activeMathCourseId, recordMathAttempt]
  );

  return (
    <FocusAudioContext.Provider value={focusAudioControl}>
    <div
      style={
        {
          '--course-accent': activeCourse.accentColor,
          '--course-accent-fg': activeCourseId === 'rust' ? '#FFFFFF' : '#0B0D11',
        } as CSSProperties
      }
      className="fixed inset-0 flex flex-col overflow-hidden bg-surface-canvas text-ink-primary"
    >
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {!isInFocusedSession && (
          <TopBar
            isHomeView={isHomeView}
            isLabView={Boolean(activeLabId)}
            activeContextLabel={activeContextLabel}
            totalLessons={totalLessons}
            completedCount={completedLessonsCount}
            rustCompletedCount={rustCompletedLessonsCount}
            ieeeCompletedCount={ieeeCompletedLessonsCount}
            onGoHome={() => {
              clearLastActiveSession();
              setActiveLabId(null);
              setIsInFocusedSession(false);
              setIsHomeView(true);
            }}
            onSelectCourse={(courseId) => handleOpenCourseFromNav(courseId)}
            onOpenRulesModal={handleOpenRulesModal}
            onPrefetchRulesModal={handlePrefetchRulesModal}
            isAudioOpen={isAudioOpen}
            isAudioActive={isAudioActive}
            onToggleAudio={handleToggleAudio}
          />
        )}

        {!isInFocusedSession && (
          <MaintenanceBanner
            config={gov.config}
            isLocalPreview={gov.isLocalPreview}
            pendingUpdates={gov.pendingUpdates}
            onDismissUpdate={gov.dismissUpdateNotice}
            onOpenCourse={(id) => handleOpenCourseFromNav(id)}
            onOpenReleaseNotes={() => gov.openConsole('releases')}
            onSyncPlanner={openPlannerDrawer}
          />
        )}

        <WorkbenchMainStage
          isHomeView={isHomeView}
          isCodeLab={isCodeLab}
          isRustLobby={isRustLobby}
          activeLabId={activeLabId}
          initialChessRoomCode={initialChessRoomCode}
          onCloseLab={handleCloseLab}
          activeCourseId={activeCourseId}
          activeCourse={activeCourse}
          activeMathCourseId={activeMathCourseId}
          mathProgressByCourse={mathProgressByCourse}
          mathLaunchIntent={mathLaunchIntent}
          requestedMathTab={requestedMathTab}
          isDesktop={isDesktop}
          rustCompletedLessonsCount={rustCompletedLessonsCount}
          rustActiveLessonNumber={lastRustLessonRef.current.id}
          rustActiveLessonTitle={lastRustLessonRef.current.title}
          rustInitialTopicMode={rustInitialTopicMode}
          onOpenCourseFromNav={handleOpenCourseFromNav}
          onLaunchRustLesson={handleLaunchRustLesson}
          onBackToRustLobby={handleBackToRustLobby}
          onOpenPlanner={openPlannerDrawer}
          onLaunchFsrsReviewItem={handleLaunchFsrsReviewItem}
          onConsumeRequestedMathTab={() => setRequestedMathTab(null)}
          onActiveMathTabChange={setActiveMathTab}
          onFocusedSessionChange={setIsInFocusedSession}
          onConsumeLaunchIntent={clearMathLaunchIntent}
          onSelectActiveMathModule={handleSelectActiveMathModule}
          onMarkActiveMathProblemPassed={handleMarkActiveMathProblemPassed}
          onMarkActiveMathTrapPassed={handleMarkActiveMathTrapPassed}
          onSetActiveMathConfidence={handleSetActiveMathConfidence}
          onMarkActiveMathCramMilestone={handleMarkActiveMathCramMilestone}
          onRecordActiveMathAttempt={handleRecordActiveMathAttempt}
        />
      </div>

      {isPlannerDrawerOpen && <Suspense fallback={null}><AppPlannerDrawer /></Suspense>}
      <ConnectedRulesModal />
      <ConnectedGovernanceModal />
      <ConnectedPlannerOverlays suppressToasts={isInFocusedSession} />
      <ConnectedCommandPalette
        onGoHome={() => { clearLastActiveSession(); setActiveLabId(null); setIsInFocusedSession(false); setIsHomeView(true); }}
        onOpenCourse={handleOpenCourseFromNav}
        onLaunchRustLesson={handleLaunchRustLesson}
        onToggleAudio={handleToggleAudio}
      />
      {hasOpenedAudio && (
        <Suspense fallback={null}>
          <FocusAudioDock isOpen={isAudioOpen} onClose={handleCloseAudio} onActiveChange={setIsAudioActive} />
        </Suspense>
      )}
      <PwaUpdateBanner />
    </div>
    </FocusAudioContext.Provider>
  );
}

export function App() {
  return <CourseHubProvider><WorkbenchProvider><GovernanceProvider><WorkbenchShell /></GovernanceProvider></WorkbenchProvider></CourseHubProvider>;
}
export default App;

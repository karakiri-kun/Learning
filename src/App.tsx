import { lazy, memo, Suspense, useCallback, useEffect, useState, type CSSProperties } from 'react';
import { TopBar } from './components/TopBar';
import { AppNavRail } from './components/navigation/AppNavRail';
import { PwaUpdateBanner } from './components/navigation/PwaUpdateBanner';
import { WorkbenchMainStage } from './components/navigation/WorkbenchMainStage';
import { MaintenanceBanner } from './components/governance/MaintenanceBanner';
import { AppPlannerDrawer } from './components/planner/AppPlannerDrawer';
import { NotificationToastStack } from './components/planner/NotificationToastStack';
import { StrictLockInModal } from './components/planner/StrictLockInModal';
import { CourseHubProvider, useCourseHubState } from './context/courseHubContext';
import { GovernanceProvider, useGovernanceState } from './context/governanceContext';
import {
  WorkbenchProvider,
  useCloudAccountState,
  usePlannerOverlayState,
  useRulesModalState,
  useShellState,
  useWorkbenchUrlRouteSlice,
} from './context/WorkbenchContext';
import { getCourseById } from './data/courseCatalog';
import { isMathCourseId } from './data/courses/mathCourses';
import { useWorkbenchUrlSync } from './hooks/useWorkbenchUrlSync';
import type { CourseId } from './types/course';
import type { FsrsReviewQueueItem } from './types/fsrs';
import { parseWorkbenchUrl, type RoutableMathTab } from './utils/urlRouter';

const loadCurriculumRulesModal = () =>
  import('./components/CurriculumRulesModal').then((m) => ({
    default: m.CurriculumRulesModal,
  }));

const CurriculumRulesModal = lazy(loadCurriculumRulesModal);
const GovernanceConsoleModal = lazy(() =>
  import('./components/governance/GovernanceConsoleModal').then((m) => ({
    default: m.GovernanceConsoleModal,
  }))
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
        onOpenWhatsNew={modal.onOpenWhatsNew}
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
      {!suppressToasts && (
        <NotificationToastStack
          toasts={toasts}
          onDismiss={onDismissToast}
          onTriggerAction={onTriggerNotificationAction}
        />
      )}
      <StrictLockInModal
        mode={lockInModalMode}
        violation={lockInViolation}
        activeBlockTitle={activeBlockTitle}
        onStayFocused={onStayFocused}
        onConfirmBreakLockIn={onConfirmBreakLockIn}
      />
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
    onOpenUpgradeChecklist,
    isDesktop,
    handleOpenRulesModal,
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
    probabilityProgress,
    selectProbabilityModule,
    signalsProgress,
    selectSignalsModule,
    linalgProgress,
    ieee754Progress,
    selectMathModule,
  } = useCourseHubState();
  const gov = useGovernanceState();
  const [isHomeView, setIsHomeView] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
    return !parsed.courseId;
  });
  const [requestedMathTab, setRequestedMathTab] = useState<{
    tab: RoutableMathTab;
    seq: number;
  } | null>(null);
  const [activeMathTab, setActiveMathTab] = useState<RoutableMathTab>(() => {
    if (typeof window === 'undefined') return 'home';
    const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
    if (parsed.mathTab) return parsed.mathTab;
    if (parsed.itemId || parsed.moduleId) return 'today';
    return 'home';
  });
  const [isInFocusedSession, setIsInFocusedSession] = useState(false);
  const [showCodeCourseLobby, setShowCodeCourseLobby] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopstate = () => {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      setIsHomeView(!parsed.courseId);
    };
    window.addEventListener('popstate', onPopstate);
    return () => window.removeEventListener('popstate', onPopstate);
  }, []);

  const handleSelectLinalgModule = useCallback(
    (moduleId: string) => selectMathModule('linear-algebra', moduleId),
    [selectMathModule]
  );
  const handleSelectIeeeModule = useCallback(
    (moduleId: string) => selectMathModule('ieee754', moduleId),
    [selectMathModule]
  );

  useWorkbenchUrlSync({
    isHomeView,
    activeCourseId,
    activeLessonId: lesson.id,
    activeLessonTitle: lesson.title,
    leftPaneTab: paneTab,
    activeProbabilityModuleId: probabilityProgress.activeModuleId,
    activeSignalsModuleId: signalsProgress.activeModuleId,
    activeLinalgModuleId: linalgProgress.activeModuleId,
    activeIeee754ModuleId: ieee754Progress.activeModuleId,
    unlockedLessonIds: gateSnapshot.unlockedLessonIds,
    hasPendingUpgrade: pendingUpgradeCount > 0,
    onSelectCourse: selectCourse,
    onSelectLesson,
    onSelectProbabilityModule: selectProbabilityModule,
    onSelectSignalsModule: selectSignalsModule,
    onSelectLinalgModule: handleSelectLinalgModule,
    onSelectIeee754Module: handleSelectIeeeModule,
    onPaneTabChange,
  });

  const handleOpenCourseFromNav = useCallback(
    (courseId: CourseId, options?: { mathTab?: RoutableMathTab }) => {
      setIsHomeView(false);
      setIsInFocusedSession(false);
      setShowCodeCourseLobby(courseId === 'rust');
      onGuardedSelectCourse(courseId);
      setRequestedMathTab(
        options?.mathTab
          ? { tab: options.mathTab, seq: Date.now() }
          : courseId === 'rust'
            ? null
            : { tab: 'home', seq: Date.now() }
      );
    },
    [onGuardedSelectCourse]
  );

  const handleOpenActiveCourseHome = useCallback(() => {
    setIsHomeView(false);
    setIsInFocusedSession(false);
    if (activeCourse.labMode === 'rustc') {
      setShowCodeCourseLobby(true);
    } else {
      setRequestedMathTab({ tab: 'home', seq: Date.now() });
    }
  }, [activeCourse.labMode]);

  const handleLaunchFsrsReviewItem = useCallback(
    (item: FsrsReviewQueueItem) => {
      setIsHomeView(false);
      setIsInFocusedSession(false);
      setShowCodeCourseLobby(false);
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

  const handlePrefetchRulesModal = useCallback(() => {
    void loadCurriculumRulesModal();
  }, []);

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
    ? showCodeCourseLobby
      ? 'Course Home'
      : `Lesson ${lesson.id} · ${formattedCodeTab}`
    : activeMathTab === 'home'
      ? 'Course Home'
      : activeMathTab === 'cram'
        ? '1-Day Cram'
        : activeMathTab === 'bank'
          ? 'All Problems'
          : 'Topics';
  const canOpenCourseHome = isCodeLab ? !showCodeCourseLobby : activeMathTab !== 'home';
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
    <div
      style={
        {
          '--course-accent': activeCourse.accentColor,
          '--course-accent-fg': activeCourseId === 'rust' ? '#FFFFFF' : '#0B0D11',
        } as CSSProperties
      }
      className="fixed inset-0 flex flex-row overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)]"
    >
      {!isInFocusedSession && (
        <AppNavRail
          isHomeView={isHomeView}
          isCramActive={
            activeCourse.labMode === 'math' && activeMathTab === 'cram'
          }
          activeCourseId={activeCourseId}
          rustCompletedCount={rustCompletedLessonsCount}
          rustTotalCount={getCourseById('rust').codeLessonIds?.length ?? totalLessons}
          onGoHome={() => {
            setIsInFocusedSession(false);
            setIsHomeView(true);
          }}
          onSelectCourse={handleOpenCourseFromNav}
          onOpenPreferences={handleOpenRulesModal}
        />
      )}

      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {!isInFocusedSession && (
          <TopBar
            isHomeView={isHomeView}
            activeContextLabel={activeContextLabel}
            canOpenCourseHome={canOpenCourseHome}
            totalLessons={totalLessons}
            completedCount={completedLessonsCount}
            rustCompletedCount={rustCompletedLessonsCount}
            ieeeCompletedCount={ieeeCompletedLessonsCount}
            pendingUpgradeCount={pendingUpgradeCount}
            onGoHome={() => {
              setIsInFocusedSession(false);
              setIsHomeView(true);
            }}
            onSelectCourse={(courseId) => handleOpenCourseFromNav(courseId)}
            onOpenCourseHome={handleOpenActiveCourseHome}
            onOpenUpgradeChecklist={onOpenUpgradeChecklist}
            onOpenRulesModal={handleOpenRulesModal}
            onPrefetchRulesModal={handlePrefetchRulesModal}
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
          showCodeCourseLobby={showCodeCourseLobby}
          activeCourseId={activeCourseId}
          activeCourse={activeCourse}
          activeMathCourseId={activeMathCourseId}
          mathProgressByCourse={mathProgressByCourse}
          mathLaunchIntent={mathLaunchIntent}
          requestedMathTab={requestedMathTab}
          isDesktop={isDesktop}
          totalLessons={totalLessons}
          rustCompletedLessonsCount={rustCompletedLessonsCount}
          lesson={lesson}
          onOpenCourseFromNav={handleOpenCourseFromNav}
          onOpenPlanner={openPlannerDrawer}
          onLaunchFsrsReviewItem={handleLaunchFsrsReviewItem}
          onEnterCodeLab={() => setShowCodeCourseLobby(false)}
          onBrowseRoadmap={() => {
            onPaneTabChange('courses');
            setShowCodeCourseLobby(false);
          }}
          onOpenCodeMastery={() => {
            onPaneTabChange('mastery');
            setShowCodeCourseLobby(false);
          }}
          onOpenCodeReference={() => {
            onPaneTabChange('quirk');
            setShowCodeCourseLobby(false);
          }}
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

      <AppPlannerDrawer />
      <ConnectedRulesModal />
      <ConnectedGovernanceModal />
      <ConnectedPlannerOverlays suppressToasts={isInFocusedSession} />
      <PwaUpdateBanner />
    </div>
  );
}

export function App() {
  return (
    <CourseHubProvider><WorkbenchProvider><GovernanceProvider><WorkbenchShell /></GovernanceProvider></WorkbenchProvider></CourseHubProvider>
  );
}
export default App;

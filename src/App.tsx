import { lazy, memo, Suspense, useCallback, type CSSProperties } from 'react';
import { TopBar } from './components/TopBar';
import { PaneErrorBoundary } from './components/PaneErrorBoundary';
import { CodeLabWorkspace } from './components/code/CodeLabWorkspace';
import { MaintenanceBanner } from './components/governance/MaintenanceBanner';
import { AppPlannerDrawer } from './components/planner/AppPlannerDrawer';
import { NotificationToastStack } from './components/planner/NotificationToastStack';
import { StrictLockInModal } from './components/planner/StrictLockInModal';
import { CourseHubProvider, useCourseHubState } from './context/courseHubContext';
import { GovernanceProvider, useGovernanceState } from './context/governanceContext';
import {
  WorkbenchProvider,
  useCloudAccountState,
  useLessonPaneState,
  usePlannerOverlayState,
  useRulesModalState,
  useShellState,
} from './context/WorkbenchContext';
import { useWorkbenchUrlSync } from './hooks/useWorkbenchUrlSync';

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
const MathWorkbenchWorkspace = lazy(() =>
  import('./components/math/MathWorkbenchWorkspace').then((m) => ({
    default: m.MathWorkbenchWorkspace,
  }))
);
const ComingSoonCourseView = lazy(() =>
  import('./components/courses/ComingSoonCourseView').then((m) => ({
    default: m.ComingSoonCourseView,
  }))
);

const ConnectedRulesModal = memo(function ConnectedRulesModal() {
  const modal = useRulesModalState();
  if (!modal.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <CurriculumRulesModal {...modal} />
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

const ConnectedPlannerOverlays = memo(function ConnectedPlannerOverlays() {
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
      <NotificationToastStack
        toasts={toasts}
        onDismiss={onDismissToast}
        onTriggerAction={onTriggerNotificationAction}
      />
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
  } = useLessonPaneState();
  const {
    activeCourseId,
    activeCourse,
    selectCourse,
    openPlannerDrawer,
    mathProgressByCourse,
    markMathProblemPassed,
    markMathTrapPassed,
    recordMathAttempt,
    mathLaunchIntent,
    clearMathLaunchIntent,
    probabilityProgress,
    selectProbabilityModule,
    signalsProgress,
    selectSignalsModule,
  } = useCourseHubState();
  const gov = useGovernanceState();

  useWorkbenchUrlSync({
    activeCourseId,
    activeLessonId: lesson.id,
    activeLessonTitle: lesson.title,
    leftPaneTab: paneTab,
    activeProbabilityModuleId: probabilityProgress.activeModuleId,
    activeSignalsModuleId: signalsProgress.activeModuleId,
    unlockedLessonIds: gateSnapshot.unlockedLessonIds,
    hasPendingUpgrade: pendingUpgradeCount > 0,
    onSelectCourse: selectCourse,
    onSelectLesson,
    onSelectProbabilityModule: selectProbabilityModule,
    onSelectSignalsModule: selectSignalsModule,
    onPaneTabChange,
  });

  const handlePrefetchRulesModal = useCallback(() => {
    void loadCurriculumRulesModal();
  }, []);

  const isCodeLab = activeCourse.labMode === 'rustc';
  const activeMathCourseId =
    activeCourseId === 'signals-systems' ? ('signals-systems' as const) : ('probability' as const);
  const handleSelectActiveMathModule = useCallback(
    (moduleId: string) => onGuardedSelectMathModule(activeMathCourseId, moduleId),
    [activeMathCourseId, onGuardedSelectMathModule]
  );
  const handleMarkActiveMathProblemPassed = useCallback(
    (problemId: string) => markMathProblemPassed(activeMathCourseId, problemId),
    [activeMathCourseId, markMathProblemPassed]
  );
  const handleMarkActiveMathTrapPassed = useCallback(
    (trapId: string) => markMathTrapPassed(activeMathCourseId, trapId),
    [activeMathCourseId, markMathTrapPassed]
  );
  const handleRecordActiveMathAttempt = useCallback(
    (itemId: string) => recordMathAttempt(activeMathCourseId, itemId),
    [activeMathCourseId, recordMathAttempt]
  );

  return (
    <div
      style={{ '--course-accent': activeCourse.accentColor } as CSSProperties}
      className="fixed inset-0 flex flex-col overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)]"
    >
      <TopBar
        totalLessons={totalLessons}
        completedCount={completedLessonsCount}
        rustCompletedCount={rustCompletedLessonsCount}
        ieeeCompletedCount={ieeeCompletedLessonsCount}
        pendingUpgradeCount={pendingUpgradeCount}
        onOpenUpgradeChecklist={onOpenUpgradeChecklist}
        onOpenRulesModal={handleOpenRulesModal}
        onPrefetchRulesModal={handlePrefetchRulesModal}
      />

      <MaintenanceBanner
        config={gov.config}
        isLocalPreview={gov.isLocalPreview}
        pendingUpdates={gov.pendingUpdates}
        onDismissUpdate={gov.dismissUpdateNotice}
        onOpenCourse={onGuardedSelectCourse}
        onOpenReleaseNotes={() => gov.openConsole('releases')}
        onSyncPlanner={openPlannerDrawer}
      />

      {isCodeLab ? (
        <PaneErrorBoundary paneName="Code Lab Workspace">
          <CodeLabWorkspace />
        </PaneErrorBoundary>
      ) : (
        <PaneErrorBoundary paneName={activeCourse.shortTitle}>
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center text-xs font-mono text-[var(--text-muted)]">
                Loading {activeCourse.title} workspace…
              </div>
            }
          >
            {activeCourse.labMode === 'math' ? (
              <MathWorkbenchWorkspace
                key={activeMathCourseId}
                courseId={activeMathCourseId}
                progress={mathProgressByCourse[activeMathCourseId]}
                launchIntent={
                  mathLaunchIntent?.courseId === activeMathCourseId ? mathLaunchIntent : null
                }
                onConsumeLaunchIntent={clearMathLaunchIntent}
                isDesktop={isDesktop}
                onSelectModule={handleSelectActiveMathModule}
                onMarkProblemPassed={handleMarkActiveMathProblemPassed}
                onMarkTrapPassed={handleMarkActiveMathTrapPassed}
                onRecordAttempt={handleRecordActiveMathAttempt}
              />
            ) : (
              <ComingSoonCourseView course={activeCourse} onSwitchCourse={onGuardedSelectCourse} />
            )}
          </Suspense>
        </PaneErrorBoundary>
      )}

      <AppPlannerDrawer />
      <ConnectedRulesModal />
      <ConnectedGovernanceModal />
      <ConnectedPlannerOverlays />
    </div>
  );
}

export function App() {
  return (
    <CourseHubProvider>
      <WorkbenchProvider>
        <GovernanceProvider>
          <WorkbenchShell />
        </GovernanceProvider>
      </WorkbenchProvider>
    </CourseHubProvider>
  );
}

export default App;

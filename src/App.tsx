import { lazy, memo, Suspense, useCallback, type CSSProperties } from 'react';
import { TopBar } from './components/TopBar';
import { CodeLabWorkspace } from './components/code/CodeLabWorkspace';
import { AppPlannerDrawer } from './components/planner/AppPlannerDrawer';
import { NotificationToastStack } from './components/planner/NotificationToastStack';
import { StrictLockInModal } from './components/planner/StrictLockInModal';
import { CourseHubProvider, useCourseHubState } from './context/courseHubContext';
import {
  WorkbenchProvider,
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
    probabilityProgress,
    selectProbabilityModule,
    markProbabilityProblemPassed,
    markProbabilityTrapPassed,
    recordProbabilityAttempt,
  } = useCourseHubState();

  useWorkbenchUrlSync({
    activeCourseId,
    activeLessonId: lesson.id,
    activeLessonTitle: lesson.title,
    leftPaneTab: paneTab,
    activeProbabilityModuleId: probabilityProgress.activeModuleId,
    unlockedLessonIds: gateSnapshot.unlockedLessonIds,
    onSelectCourse: selectCourse,
    onSelectLesson,
    onSelectProbabilityModule: selectProbabilityModule,
    onPaneTabChange,
  });

  const handlePrefetchRulesModal = useCallback(() => {
    void loadCurriculumRulesModal();
  }, []);

  const isCodeLab = activeCourse.labMode === 'rustc';

  return (
    <div
      style={{ '--course-accent': activeCourse.accentColor } as CSSProperties}
      className="fixed inset-0 flex flex-col overflow-hidden bg-[#0D0F13] text-[#ECEEF2]"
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

      {isCodeLab ? (
        <CodeLabWorkspace />
      ) : (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs font-mono text-[#8B92A0]">
              Loading {activeCourse.title} workspace…
            </div>
          }
        >
          {activeCourse.labMode === 'math' ? (
            <MathWorkbenchWorkspace
              progress={probabilityProgress}
              isDesktop={isDesktop}
              onSelectModule={selectProbabilityModule}
              onMarkProblemPassed={markProbabilityProblemPassed}
              onMarkTrapPassed={markProbabilityTrapPassed}
              onRecordAttempt={recordProbabilityAttempt}
            />
          ) : (
            <ComingSoonCourseView course={activeCourse} onSwitchCourse={selectCourse} />
          )}
        </Suspense>
      )}

      <AppPlannerDrawer />
      <ConnectedRulesModal />
      <ConnectedPlannerOverlays />
    </div>
  );
}

export function App() {
  return (
    <CourseHubProvider>
      <WorkbenchProvider>
        <WorkbenchShell />
      </WorkbenchProvider>
    </CourseHubProvider>
  );
}

export default App;

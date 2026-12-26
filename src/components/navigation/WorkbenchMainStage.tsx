import { lazy, memo, Suspense } from 'react';
import { PaneErrorBoundary } from '../PaneErrorBoundary';
import { HomeSkeleton, WorkspaceSkeleton } from '../ui/WorkspaceSkeleton';
import type { CourseCatalogEntry, CourseId, MathConfidenceRating, MathCourseId, MathCourseProgress, MathCramMilestoneField, MathMasteryTier } from '../../types/course';
import type { FsrsReviewQueueItem } from '../../types/fsrs';
import type { LeftPaneTab } from '../LessonPane';
import type { MathLaunchIntent } from '../../hooks/useCourseHub';
import type { RoutableMathTab } from '../../utils/urlRouter';

const HomeDashboardView = lazy(() =>
  import('../home/HomeDashboardView').then((m) => ({
    default: m.HomeDashboardView,
  }))
);
const CodeLabWorkspace = lazy(() =>
  import('../code/CodeLabWorkspace').then((m) => ({
    default: m.CodeLabWorkspace,
  }))
);
const RustCourseLobbyView = lazy(() =>
  import('../code/RustCourseLobbyView').then((m) => ({
    default: m.RustCourseLobbyView,
  }))
);
const MathWorkbenchWorkspace = lazy(() =>
  import('../math/MathWorkbenchWorkspace').then((m) => ({
    default: m.MathWorkbenchWorkspace,
  }))
);
const InterpretiveWorkspace = lazy(() =>
  import('../interpretive/InterpretiveWorkspace').then((m) => ({
    default: m.InterpretiveWorkspace,
  }))
);
const ComingSoonCourseView = lazy(() =>
  import('../courses/ComingSoonCourseView').then((m) => ({
    default: m.ComingSoonCourseView,
  }))
);

interface WorkbenchMainStageProps {
  isHomeView: boolean;
  isCodeLab: boolean;
  isRustLobby: boolean;
  activeCourseId: CourseId;
  activeCourse: CourseCatalogEntry;
  activeMathCourseId: MathCourseId;
  mathProgressByCourse: Record<MathCourseId, MathCourseProgress>;
  mathLaunchIntent: MathLaunchIntent | null;
  requestedMathTab: { tab: RoutableMathTab; seq: number } | null;
  isDesktop: boolean;
  rustCompletedLessonsCount: number;
  rustActiveLessonNumber: number;
  rustActiveLessonTitle: string;
  onOpenCourseFromNav: (courseId: CourseId, options?: { mathTab?: RoutableMathTab }) => void;
  onLaunchRustLesson: (lessonId: number, targetTab?: 'lesson' | 'mastery' | 'quirk') => void;
  onBackToRustLobby: () => void;
  onOpenPlanner: () => void;
  onLaunchFsrsReviewItem: (item: FsrsReviewQueueItem) => void;
  onConsumeRequestedMathTab: () => void;
  onActiveMathTabChange: (tab: RoutableMathTab) => void;
  onFocusedSessionChange: (active: boolean) => void;
  onConsumeLaunchIntent: () => void;
  onSelectActiveMathModule: (moduleId: string) => void;
  onMarkActiveMathProblemPassed: (problemId: string, tier?: MathMasteryTier) => void;
  onMarkActiveMathTrapPassed: (trapId: string, tier?: MathMasteryTier) => void;
  onSetActiveMathConfidence: (itemId: string, rating: MathConfidenceRating) => void;
  onMarkActiveMathCramMilestone: (field: MathCramMilestoneField, id: string) => void;
  onRecordActiveMathAttempt: (itemId: string) => void;
}

export const WorkbenchMainStage = memo(function WorkbenchMainStage(
  props: WorkbenchMainStageProps
) {
  const {
    isHomeView,
    isCodeLab,
    isRustLobby,
    activeCourse,
    activeMathCourseId,
    mathProgressByCourse,
    mathLaunchIntent,
    requestedMathTab,
    isDesktop,
    rustCompletedLessonsCount,
    rustActiveLessonNumber,
    rustActiveLessonTitle,
    onOpenCourseFromNav,
    onLaunchRustLesson,
    onBackToRustLobby,
    onOpenPlanner,
    onLaunchFsrsReviewItem,
    onConsumeRequestedMathTab,
    onActiveMathTabChange,
    onFocusedSessionChange,
    onConsumeLaunchIntent,
    onSelectActiveMathModule,
    onMarkActiveMathProblemPassed,
    onMarkActiveMathTrapPassed,
    onSetActiveMathConfidence,
    onMarkActiveMathCramMilestone,
    onRecordActiveMathAttempt,
  } = props;

  if (isHomeView) {
    return (
      <PaneErrorBoundary paneName="Home Dashboard">
        <Suspense fallback={<HomeSkeleton />}>
          <HomeDashboardView
            rustCompletedCount={rustCompletedLessonsCount}
            rustActiveLessonNumber={rustActiveLessonNumber}
            rustActiveLessonTitle={rustActiveLessonTitle}
            onOpenCourse={onOpenCourseFromNav}
            onLaunchRustLesson={onLaunchRustLesson}
            onOpenPlanner={onOpenPlanner}
            onLaunchReviewItem={onLaunchFsrsReviewItem}
          />
        </Suspense>
      </PaneErrorBoundary>
    );
  }

  if (isCodeLab) {
    if (isRustLobby) {
      return (
        <PaneErrorBoundary paneName="Rust Lessons">
          <Suspense fallback={<WorkspaceSkeleton />}>
            <RustCourseLobbyView onLaunchLesson={onLaunchRustLesson} />
          </Suspense>
        </PaneErrorBoundary>
      );
    }
    return (
      <PaneErrorBoundary paneName="Code Lab Workspace">
        <Suspense fallback={<WorkspaceSkeleton />}>
          <CodeLabWorkspace onBackToLessons={onBackToRustLobby} />
        </Suspense>
      </PaneErrorBoundary>
    );
  }

  return (
    <PaneErrorBoundary paneName={activeCourse.shortTitle}>
      <Suspense fallback={<WorkspaceSkeleton />}>
        {activeCourse.labMode === 'math' ? (
          <MathWorkbenchWorkspace
            key={activeMathCourseId}
            courseId={activeMathCourseId}
            progress={mathProgressByCourse[activeMathCourseId]}
            launchIntent={
              mathLaunchIntent?.courseId === activeMathCourseId ? mathLaunchIntent : null
            }
            requestedMathTab={requestedMathTab}
            onConsumeRequestedMathTab={onConsumeRequestedMathTab}
            onActiveMathTabChange={onActiveMathTabChange}
            onFocusedSessionChange={onFocusedSessionChange}
            onConsumeLaunchIntent={onConsumeLaunchIntent}
            isDesktop={isDesktop}
            onSelectModule={onSelectActiveMathModule}
            onMarkProblemPassed={onMarkActiveMathProblemPassed}
            onMarkTrapPassed={onMarkActiveMathTrapPassed}
            onSetConfidence={onSetActiveMathConfidence}
            onMarkCramMilestone={onMarkActiveMathCramMilestone}
            onRecordAttempt={onRecordActiveMathAttempt}
          />
        ) : activeCourse.labMode === 'interpretive' ? (
          <InterpretiveWorkspace
            key={activeCourse.id}
            courseId={activeCourse.id}
          />
        ) : (
          <ComingSoonCourseView
            course={activeCourse}
            onSwitchCourse={(id) => onOpenCourseFromNav(id)}
          />
        )}
      </Suspense>
    </PaneErrorBoundary>
  );
});

export type { LeftPaneTab };

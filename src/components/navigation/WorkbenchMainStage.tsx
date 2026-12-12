import { lazy, memo, Suspense } from 'react';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
import { PaneErrorBoundary } from '../PaneErrorBoundary';
import { CourseLobbyCard } from '../courses/CourseLobbyCard';
import { HomeSkeleton, WorkspaceSkeleton } from '../ui/WorkspaceSkeleton';
import type { CourseCatalogEntry, CourseId, MathConfidenceRating, MathCourseId, MathCourseProgress, MathCramMilestoneField, MathMasteryTier } from '../../types/course';
import type { FsrsReviewQueueItem } from '../../types/fsrs';
import type { LessonSpec } from '../../types/workbench';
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
const MathWorkbenchWorkspace = lazy(() =>
  import('../math/MathWorkbenchWorkspace').then((m) => ({
    default: m.MathWorkbenchWorkspace,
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
  showCodeCourseLobby: boolean;
  activeCourseId: CourseId;
  activeCourse: CourseCatalogEntry;
  activeMathCourseId: MathCourseId;
  mathProgressByCourse: Record<MathCourseId, MathCourseProgress>;
  mathLaunchIntent: MathLaunchIntent | null;
  requestedMathTab: { tab: RoutableMathTab; seq: number } | null;
  isDesktop: boolean;
  totalLessons: number;
  rustCompletedLessonsCount: number;
  lesson: LessonSpec;
  onOpenCourseFromNav: (courseId: CourseId, options?: { mathTab?: RoutableMathTab }) => void;
  onOpenPlanner: () => void;
  onLaunchFsrsReviewItem: (item: FsrsReviewQueueItem) => void;
  onEnterCodeLab: () => void;
  onBrowseRoadmap: () => void;
  onOpenCodeMastery?: () => void;
  onOpenCodeReference?: () => void;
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
    showCodeCourseLobby,
    activeCourseId,
    activeCourse,
    activeMathCourseId,
    mathProgressByCourse,
    mathLaunchIntent,
    requestedMathTab,
    isDesktop,
    totalLessons,
    rustCompletedLessonsCount,
    lesson,
    onOpenCourseFromNav,
    onOpenPlanner,
    onLaunchFsrsReviewItem,
    onEnterCodeLab,
    onBrowseRoadmap,
    onOpenCodeMastery,
    onOpenCodeReference,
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
            onOpenCourse={onOpenCourseFromNav}
            onOpenPlanner={onOpenPlanner}
            onLaunchReviewItem={onLaunchFsrsReviewItem}
          />
        </Suspense>
      </PaneErrorBoundary>
    );
  }

  if (isCodeLab && showCodeCourseLobby) {
    return (
      <CourseLobbyCard
        course={activeCourse}
        completedLessonsCount={rustCompletedLessonsCount}
        totalLessonsCount={activeCourse.codeLessonIds?.length ?? totalLessons}
        activeLessonNumber={getCourseDisplayLessonNumber(lesson.id, activeCourseId)}
        activeLessonTitle={lesson.title}
        activeLessonSummary={lesson.summary}
        onEnterCodeLab={onEnterCodeLab}
        onBrowseRoadmap={onBrowseRoadmap}
        onOpenMastery={onOpenCodeMastery}
        onOpenReference={onOpenCodeReference}
        onOpenPlanner={onOpenPlanner}
      />
    );
  }

  if (isCodeLab) {
    return (
      <PaneErrorBoundary paneName="Code Lab Workspace">
        <Suspense fallback={<WorkspaceSkeleton />}>
          <CodeLabWorkspace />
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

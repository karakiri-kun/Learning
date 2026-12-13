import { memo, useMemo, useState } from 'react';
import {
  BookOpen,
  Code2,
  Cpu,
  Flame,
  Sigma,
  Waves,
} from 'lucide-react';
import {
  COURSE_CATALOG,
  IEEE754_CURATED_ITEM_ID_SET,
  IEEE754_PLANNER_MODULES,
  IEEE754_TOTAL_ITEMS,
  LINALG_CURATED_ITEM_ID_SET,
  LINALG_PLANNER_MODULES,
  LINALG_TOTAL_ITEMS,
  PROBABILITY_CURATED_ITEM_ID_SET,
  PROBABILITY_PLANNER_MODULES,
  PROBABILITY_TOTAL_ITEMS,
  SIGNALS_CURATED_ITEM_ID_SET,
  SIGNALS_PLANNER_MODULES,
  SIGNALS_TOTAL_ITEMS,
  getCourseById,
  hasMathCramPack,
  type MathPlannerModuleMeta,
} from '../../data/courseCatalog';
import type { CourseId, MathCourseProgress } from '../../types/course';
import type { FsrsReviewQueueItem } from '../../types/fsrs';
import { isCourseVisibleInSwitcher } from '../../utils/governance/governancePolicy';
import { useCourseHubState } from '../../context/courseHubContext';
import { useGovernanceState } from '../../context/governanceContext';
import { usePlannerTopBarState } from '../../context/WorkbenchContext';
import { useFsrsRetention } from '../../hooks/useFsrsRetention';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
import { loadMockExamHistory } from '../../utils/diagnostics/mockExamHistory';
import { buildSurgicalDrillSet, type SurgicalDrillItem } from '../../utils/diagnostics/surgicalDrillEngine';
import { recordFsrsReviewEvent } from '../../utils/fsrs/fsrsRuntime';
import { resolveHomeLayoutState } from '../../utils/ui/adaptiveShellState';
import { HomeActiveFocusRow } from './HomeActiveFocusRow';
import { HomeCourseBentoGrid } from './HomeCourseBentoGrid';
import { CalibrationCribModal } from '../retention/CalibrationCribModal';
import { ReviewNudgeStrip, ReviewQueueDrawer } from '../retention/ReviewQueueDrawer';
import { SurgicalDrillModal } from '../retention/SurgicalDrillModal';

interface HomeDashboardViewProps {
  rustCompletedCount: number;
  rustActiveLessonNumber?: number;
  rustActiveLessonTitle?: string;
  onOpenCourse: (courseId: CourseId, options?: { mathTab?: 'today' | 'cram' }) => void;
  onOpenPlanner: () => void;
  onLaunchReviewItem?: (item: FsrsReviewQueueItem) => void;
}

const COURSE_ICONS: Record<CourseId, typeof Flame> = {
  probability: Sigma,
  'signals-systems': Waves,
  rust: Code2,
  ieee754: Cpu,
  'linear-algebra': BookOpen,
};

const MATH_COURSE_CARD_META: Record<
  Exclude<CourseId, 'rust'>,
  {
    idSet: ReadonlySet<string>;
    total: number;
    modules: readonly MathPlannerModuleMeta[];
  }
> = {
  probability: {
    idSet: PROBABILITY_CURATED_ITEM_ID_SET,
    total: PROBABILITY_TOTAL_ITEMS,
    modules: PROBABILITY_PLANNER_MODULES,
  },
  'signals-systems': {
    idSet: SIGNALS_CURATED_ITEM_ID_SET,
    total: SIGNALS_TOTAL_ITEMS,
    modules: SIGNALS_PLANNER_MODULES,
  },
  'linear-algebra': {
    idSet: LINALG_CURATED_ITEM_ID_SET,
    total: LINALG_TOTAL_ITEMS,
    modules: LINALG_PLANNER_MODULES,
  },
  ieee754: {
    idSet: IEEE754_CURATED_ITEM_ID_SET,
    total: IEEE754_TOTAL_ITEMS,
    modules: IEEE754_PLANNER_MODULES,
  },
};

export const HomeDashboardView = memo(function HomeDashboardView({
  rustCompletedCount,
  rustActiveLessonNumber = 1,
  rustActiveLessonTitle = 'First Steps in Rust, Bindings & Booleans',
  onOpenCourse,
  onOpenPlanner,
  onLaunchReviewItem,
}: HomeDashboardViewProps) {
  const planner = usePlannerTopBarState();
  const gov = useGovernanceState();
  const { lang, t, pick } = useLanguage();
  const {
    activeCourseId,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    markMathProblemPassed,
    markMathTrapPassed,
  } = useCourseHubState();

  const visibleCourseIds = useMemo(
    () =>
      new Set<CourseId>(
        COURSE_CATALOG.filter(
          (c) => c.status === 'active' && isCourseVisibleInSwitcher(c.id, gov.config, gov.isMaintainer)
        ).map((c) => c.id)
      ),
    [gov.config, gov.isMaintainer]
  );

  const { deck: fsrsDeck, summary: fsrsSummary } = useFsrsRetention({
    mathProgressByCourse,
    visibleCourseIds,
    maxQueueItems: 5,
  });
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [cribModalTab, setCribModalTab] = useState<'calibration' | 'crib' | null>(null);
  const [surgicalItems, setSurgicalItems] = useState<SurgicalDrillItem[] | null>(null);

  const openSurgicalDrill = () => {
    setSurgicalItems(
      buildSurgicalDrillSet({
        deck: fsrsDeck,
        probabilityProgress,
        signalsProgress,
        linalgProgress,
        ieee754Progress,
        mockHistory: loadMockExamHistory(),
        limit: 5,
      })
    );
  };

  const handleGraduateSurgicalItem = (item: SurgicalDrillItem) => {
    if (item.kind === 'trap') {
      markMathTrapPassed(item.courseId, item.itemId, 'verified');
    } else {
      markMathProblemPassed(item.courseId, item.itemId, 'verified');
    }
  };

  const courseCards = useMemo(() => {
    const countDone = (prog: MathCourseProgress, idSet: ReadonlySet<string>) =>
      prog.completedProblemIds.filter((id) => idSet.has(id)).length +
      prog.passedTrapIds.filter((id) => idSet.has(id)).length;

    return COURSE_CATALOG.filter(
      (c) => c.status === 'active' && isCourseVisibleInSwitcher(c.id, gov.config, gov.isMaintainer)
    ).map((course) => {
      if (course.id === 'rust') {
        const done = rustCompletedCount;
        const total = course.codeLessonIds?.length ?? 14;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        return {
          course,
          done,
          total,
          pct,
          nextLabel: `${pick('Lesson', 'Bab')} ${rustActiveLessonNumber} · ${rustActiveLessonTitle}`,
          ctaLabel:
            done >= total
              ? pick('Review Rust', 'Ulas Rust')
              : done > 0
                ? pick(`Continue Lesson ${rustActiveLessonNumber}`, `Lanjut Bab ${rustActiveLessonNumber}`)
                : pick(`Start Lesson ${rustActiveLessonNumber}`, `Mulai Bab ${rustActiveLessonNumber}`),
          hasCram: false,
        };
      }

      const meta = MATH_COURSE_CARD_META[course.id];
      const prog = mathProgressByCourse[course.id];
      const done = countDone(prog, meta.idSet);
      const total = meta.total;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const activeMod =
        meta.modules.find((m) => m.id === prog.activeModuleId) ?? meta.modules[0];
      const localized = getLocalizedCourseText(course, lang);

      return {
        course,
        done,
        total,
        pct,
        nextLabel: activeMod ? `${pick('Topic', 'Topik')} ${activeMod.number} · ${activeMod.shortTitle}` : localized.title,
        ctaLabel:
          done >= total
            ? pick(`Review ${localized.shortTitle}`, `Ulas ${localized.shortTitle}`)
            : done > 0 && activeMod
              ? pick(`Continue Topic ${activeMod.number}`, `Lanjut Topik ${activeMod.number}`)
              : activeMod
                ? pick(`Start Topic ${activeMod.number}`, `Mulai Topik ${activeMod.number}`)
                : pick(`Open ${localized.shortTitle}`, `Buka ${localized.shortTitle}`),
        hasCram: hasMathCramPack(course.id),
      };
    });
  }, [
    gov.config,
    gov.isMaintainer,
    lang,
    mathProgressByCourse,
    pick,
    rustActiveLessonNumber,
    rustActiveLessonTitle,
    rustCompletedCount,
  ]);

  const totalCompletedAcrossCourses = useMemo(
    () => courseCards.reduce((sum, item) => sum + item.done, 0),
    [courseCards]
  );

  // Pick the active course if it has progress, otherwise the most recently progressed course
  const activeFocus = useMemo(() => {
    const activeMatch = visibleCourseIds.has(activeCourseId)
      ? courseCards.find((c) => c.course.id === activeCourseId)
      : undefined;
    if (activeMatch && activeMatch.done > 0) return activeMatch;
    const progressed = courseCards.find((c) => c.done > 0);
    if (progressed) return progressed;
    return (
      activeMatch ??
      courseCards[0] ?? {
        course: getCourseById('rust'),
        done: 0,
        total: 14,
        pct: 0,
        nextLabel: '',
        ctaLabel: 'Open Course',
        hasCram: false,
      }
    );
  }, [activeCourseId, courseCards, visibleCourseIds]);

  const timerActive = planner.timer.phase !== 'idle';
  const hasPlannerActivity =
    planner.isConfigured ||
    planner.todayTotalBlocks > 0 ||
    planner.todayFocusedMinutes > 0 ||
    timerActive;

  const layout = useMemo(
    () =>
      resolveHomeLayoutState({
        totalCompletedAcrossCourses,
        activeCourseDone: activeFocus.done,
        activeCourseTotal: activeFocus.total,
        hasPlannerActivity,
        timerActive,
        dueReviewCount: fsrsSummary.totalDue,
        totalTrackedReviews: fsrsSummary.totalTracked,
      }),
    [
      activeFocus.done,
      activeFocus.total,
      fsrsSummary.totalDue,
      fsrsSummary.totalTracked,
      hasPlannerActivity,
      timerActive,
      totalCompletedAcrossCourses,
    ]
  );

  const gridCourses = useMemo(
    () =>
      layout.excludeActiveCourseFromGrid
        ? courseCards.filter((c) => c.course.id !== activeFocus.course.id)
        : courseCards,
    [activeFocus.course.id, courseCards, layout.excludeActiveCourseFromGrid]
  );

  const nextIncompleteCourse = useMemo(
    () => courseCards.find((c) => c.course.id !== activeFocus.course.id && c.done < c.total),
    [activeFocus.course.id, courseCards]
  );

  const ActiveIcon = COURSE_ICONS[activeFocus.course.id];
  const activeCourseDueCount = fsrsSummary.byCourse[activeFocus.course.id]?.dueCount ?? 0;

  const handleLaunchReview = (item: FsrsReviewQueueItem) => {
    if (onLaunchReviewItem) {
      onLaunchReviewItem(item);
    } else {
      onOpenCourse(item.courseId);
    }
  };

  const handleLaunchActiveCourseReview = () => {
    const courseDueItem = fsrsSummary.queue.find(
      (item) => item.courseId === activeFocus.course.id
    );
    if (courseDueItem) {
      handleLaunchReview(courseDueItem);
    } else {
      setReviewDrawerOpen(true);
    }
  };

  return (
    <main
      data-testid="home-dashboard-view"
      data-home-mode={layout.mode}
      className="flex-1 min-h-0 overflow-y-auto bg-[var(--surface-canvas)]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Ultra-slim 1-line review nudge appears ONLY when reviews are due */}
        {layout.reviewPlacement === 'priority-top' && (
          <ReviewNudgeStrip
            summary={fsrsSummary}
            onLaunchReviewItem={handleLaunchReview}
            onOpenDrawer={() => setReviewDrawerOpen(true)}
          />
        )}

        {/* Returning Top Row: Continue Hero (only when progress > 0) + Today Card (only when planner/timer active) */}
        <HomeActiveFocusRow
          showContinueHero={layout.showContinueHero}
          showTodayCard={layout.showTodayCard}
          activeCourseCompleted={layout.activeCourseCompleted}
          activeFocus={activeFocus}
          ActiveIcon={ActiveIcon}
          activeCourseDueCount={layout.reviewPlacement === 'priority-top' ? 0 : activeCourseDueCount}
          nextIncompleteCourse={nextIncompleteCourse}
          timerActive={timerActive}
          timerRemainingSeconds={planner.timer.remainingSeconds}
          todayFocusedMinutes={planner.todayFocusedMinutes}
          dailyMinutes={planner.dailyMinutes}
          isPlannerConfigured={planner.isConfigured}
          todayCompletedCount={planner.todayCompletedCount}
          todayTotalBlocks={planner.todayTotalBlocks}
          nextTodayBlockTitle={planner.nextTodayBlock?.title}
          onOpenCourse={onOpenCourse}
          onLaunchActiveCourseReview={handleLaunchActiveCourseReview}
          onOpenPlanner={onOpenPlanner}
        />

        {/* Courses Bento (5 courses = 2+3 flush grid) or Specimen Shelf (4 remaining courses = 4-col row) */}
        <HomeCourseBentoGrid
          mode={layout.mode}
          heading={
            layout.mode === 'onboarding'
              ? t('home.coursesHeadingOnboarding')
              : t('home.coursesHeadingReturning')
          }
          courses={gridCourses}
          courseIcons={COURSE_ICONS}
          fsrsSummary={fsrsSummary}
          showCaughtUpReviewsLink={layout.reviewPlacement === 'compact-bottom'}
          showQuickGoalLink={layout.showQuickGoalLink}
          onOpenCourse={onOpenCourse}
          onOpenReviewDrawer={() => setReviewDrawerOpen(true)}
          onOpenPlanner={onOpenPlanner}
        />

        <ReviewQueueDrawer
          isOpen={reviewDrawerOpen}
          summary={fsrsSummary}
          onClose={() => setReviewDrawerOpen(false)}
          onLaunchReviewItem={handleLaunchReview}
          onOpenSurgicalDrill={openSurgicalDrill}
          onOpenCalibrationCrib={() => setCribModalTab('calibration')}
        />
        <SurgicalDrillModal
          isOpen={surgicalItems !== null}
          items={surgicalItems ?? []}
          onGraduateItem={handleGraduateSurgicalItem}
          onRecordMiss={(item) =>
            recordFsrsReviewEvent({ courseId: item.courseId, itemId: item.itemId, rating: 1 })
          }
          onRestart={openSurgicalDrill}
          onClose={() => setSurgicalItems(null)}
        />
        <CalibrationCribModal
          isOpen={cribModalTab !== null}
          initialTab={cribModalTab ?? 'calibration'}
          deck={fsrsDeck}
          mathProgressByCourse={mathProgressByCourse}
          probabilityProgress={probabilityProgress}
          signalsProgress={signalsProgress}
          onClose={() => setCribModalTab(null)}
          onLaunchSurgicalDrill={openSurgicalDrill}
          onLaunchReviewItem={handleLaunchReview}
        />
      </div>
    </main>
  );
});

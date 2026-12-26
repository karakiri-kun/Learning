import { lazy, memo, Suspense, useMemo, useState } from 'react';
import { ArrowRight, Binary, BookOpen, Code2, Compass, Cpu, Flame, Sigma, Waves, X } from 'lucide-react';
import { COURSE_CATALOG, FIRST_MATH_MODULE_SUMMARY, getCourseById, getMathCourseTotalItems, hasMathCramPack } from '../../data/courseSummaryCatalog';
import { useLazyMathModuleCatalog } from '../../hooks/useLazyMathModuleCatalog';
import type { CourseId, MathCourseProgress } from '../../types/course';
import type { FsrsReviewQueueItem } from '../../types/fsrs';
import { isCourseVisibleInSwitcher } from '../../utils/governance/governancePolicy';
import { useCourseHubState } from '../../context/courseHubContext';
import { useGovernanceState } from '../../context/governanceContext';
import { usePlannerTopBarState, useShellState } from '../../context/WorkbenchContext';
import { useFsrsRetention } from '../../hooks/useFsrsRetention';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
import { loadMockExamHistory } from '../../utils/diagnostics/mockExamHistory';
import type { SurgicalDrillItem } from '../../utils/diagnostics/surgicalDrillEngine';
import { recordFsrsReviewEvent, restoreAllSuspendedFsrsCards, restoreCourseFsrsCards, snoozeFsrsCard, suspendCourseFsrsCards, suspendFsrsCard } from '../../utils/fsrs/fsrsRuntime';
import { resolveHomeLayoutState } from '../../utils/ui/adaptiveShellState';
import { clearLastActiveSession, loadLastActiveSession, type LastActiveSessionCheckpoint } from '../../utils/sessionContinuity';
import { HomeActiveFocusRow } from './HomeActiveFocusRow';
import { HomeCourseBentoGrid } from './HomeCourseBentoGrid';
import { Button } from '../ui/Button';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ReviewNudgeStrip } from '../retention/ReviewNudgeStrip';

const CalibrationCribModal = lazy(() => import('../retention/CalibrationCribModal').then((m) => ({ default: m.CalibrationCribModal })));
const DailyWarmupModal = lazy(() => import('../retention/DailyWarmupModal').then((m) => ({ default: m.DailyWarmupModal })));
const ReviewQueueDrawer = lazy(() => import('../retention/ReviewQueueDrawer').then((m) => ({ default: m.ReviewQueueDrawer })));
const SurgicalDrillModal = lazy(() => import('../retention/SurgicalDrillModal').then((m) => ({ default: m.SurgicalDrillModal })));
const KnowledgeGraphModal = lazy(() => import('../navigation/KnowledgeGraphModal').then((m) => ({ default: m.KnowledgeGraphModal })));
const MethodDiscriminationModal = lazy(() => import('../mastery/MethodDiscriminationModal'));
const MasteryObservatoryModal = lazy(() => import('../diagnostics/MasteryObservatoryModal'));

interface HomeDashboardViewProps {
  rustCompletedCount: number;
  rustActiveLessonNumber?: number;
  rustActiveLessonTitle?: string;
  onOpenCourse: (courseId: CourseId, options?: { mathTab?: 'today' | 'cram' }) => void;
  onLaunchRustLesson?: (lessonId: number) => void;
  onOpenPlanner: () => void;
  onLaunchReviewItem?: (item: FsrsReviewQueueItem) => void;
}

const COURSE_ICONS: Record<CourseId, typeof Flame> = {
  probability: Sigma,
  'signals-systems': Waves,
  rust: Code2,
  ieee754: Binary,
  'linear-algebra': BookOpen,
  'engineering-math': Compass,
  microprocessor: Cpu,
  'german-reading': BookOpen,
};

export const HomeDashboardView = memo(function HomeDashboardView({
  rustCompletedCount,
  rustActiveLessonNumber = 1,
  rustActiveLessonTitle = 'First Steps in Rust, Bindings & Booleans',
  onOpenCourse,
  onLaunchRustLesson,
  onOpenPlanner,
  onLaunchReviewItem,
}: HomeDashboardViewProps) {
  const planner = usePlannerTopBarState();
  const { completedLessons, onGuardedSelectMathModule } = useShellState();
  const gov = useGovernanceState();
  const { lang, t, pick } = useLanguage();
  const {
    activeCourseId,
    mathProgressByCourse,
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
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [cribModalTab, setCribModalTab] = useState<'calibration' | 'crib' | null>(null);
  const [surgicalItems, setSurgicalItems] = useState<SurgicalDrillItem[] | null>(null);
  const [graphOpen, setGraphOpen] = useState(false);
  const [methodDrillOpen, setMethodDrillOpen] = useState(false);
  const [observatoryOpen, setObservatoryOpen] = useState(false);
  const [lastSession, setLastSession] = useState<LastActiveSessionCheckpoint | null>(() =>
    loadLastActiveSession()
  );

  const handleResumeLastSession = () => {
    if (!lastSession || typeof window === 'undefined') return;
    window.history.pushState(null, '', lastSession.url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const handleDismissLastSession = () => {
    clearLastActiveSession();
    setLastSession(null);
  };

  const openSurgicalDrill = () => {
    void import('../../utils/diagnostics/surgicalDrillEngine').then(
      ({ buildSurgicalDrillSet }) => {
        setSurgicalItems(
          buildSurgicalDrillSet({
            deck: fsrsDeck,
            mathProgressByCourse,
            mockHistory: loadMockExamHistory(),
            limit: 5,
          })
        );
      }
    );
  };

  const handleGraduateSurgicalItem = (item: SurgicalDrillItem) => {
    if (item.kind === 'trap') {
      markMathTrapPassed(item.courseId, item.itemId, 'verified');
    } else {
      markMathProblemPassed(item.courseId, item.itemId, 'verified');
    }
  };

  const moduleCatalog = useLazyMathModuleCatalog(mathProgressByCourse);

  const courseCards = useMemo(() => {
    const countDone = (prog: MathCourseProgress, idSet: ReadonlySet<string> | null, total: number) =>
      idSet
        ? prog.completedProblemIds.filter((id) => idSet.has(id)).length +
          prog.passedTrapIds.filter((id) => idSet.has(id)).length
        : Math.min(total, prog.completedProblemIds.length + prog.passedTrapIds.length);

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
          nextLabel: `${pick('Topic', 'Topik')} ${rustActiveLessonNumber} · ${rustActiveLessonTitle}`,
          ctaLabel:
            done >= total
              ? pick('Review Rust', 'Ulas Rust')
              : done > 0
                ? pick(`Continue Topic ${rustActiveLessonNumber}`, `Lanjut Topik ${rustActiveLessonNumber}`)
                : pick(`Start Topic ${rustActiveLessonNumber}`, `Mulai Topik ${rustActiveLessonNumber}`),
          hasCram: false,
        };
      }

      const idSet = moduleCatalog ? moduleCatalog.getMathCuratedItemIdSet(course.id) : null;
      const modules = moduleCatalog ? moduleCatalog.getMathPlannerModules(course.id) : null;
      const prog = mathProgressByCourse[course.id];
      const total = getMathCourseTotalItems(course.id);
      const done = countDone(prog, idSet, total);
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const fallbackMod = FIRST_MATH_MODULE_SUMMARY[course.id];
      const activeMod = modules
        ? modules.find((m) => m.id === prog.activeModuleId) ?? modules[0]
        : fallbackMod;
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
    moduleCatalog,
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
      className="flex-1 min-h-0 overflow-y-auto bg-surface-canvas"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        {lastSession && (
          <SurfaceCard
            elevation="panel"
            padding="none"
            role="region"
            aria-label={pick('Resume last session', 'Lanjutkan sesi terakhir')}
            data-testid="home-resume-session-strip"
            className="rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="flex-1 min-w-0 text-xs text-ink-secondary truncate">
              <span>{pick('Continue where you left off', 'Lanjutkan dari terakhir')}</span>
              <span aria-hidden="true" className="mx-1.5 text-ink-muted/50">
                ·
              </span>
              <span className="font-medium text-ink-primary">{lastSession.label}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
              <Button
                variant={layout.showContinueHero ? 'secondary' : 'primary'}
                size="sm"
                data-testid="home-resume-session-btn"
                onClick={handleResumeLastSession}
                className="py-1.5 px-3"
              >
                <span>{pick('Resume', 'Lanjutkan')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                data-testid="home-dismiss-session-btn"
                onClick={handleDismissLastSession}
                aria-label={pick('Dismiss resume prompt', 'Tutup pengingat sesi')}
                title={pick('Dismiss', 'Tutup')}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
          </SurfaceCard>
        )}

        {/* Ultra-slim 1-line review nudge appears ONLY when reviews are due */}
        {layout.reviewPlacement === 'priority-top' && (
          <ReviewNudgeStrip
            summary={fsrsSummary}
            onLaunchReviewItem={handleLaunchReview}
            onOpenDrawer={() => setReviewDrawerOpen(true)}
            onOpenWarmup={() => setWarmupOpen(true)}
            onDismissTopItem={(cardKey) => suspendFsrsCard(cardKey)}
          />
        )}

        <div data-primary-instrument="true" className="space-y-6">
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

        {/* Flush zero-orphan Bento Grid for any number of visible courses (N = 1..12) */}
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
          onOpenKnowledgeGraph={() => setGraphOpen(true)}
          onOpenMethodDrill={() => setMethodDrillOpen(true)}
          onOpenObservatory={() => setObservatoryOpen(true)}
        />
        </div>

        {warmupOpen && (
          <Suspense fallback={null}>
            <DailyWarmupModal
              isOpen={warmupOpen}
              deck={fsrsDeck}
              visibleCourseIds={visibleCourseIds}
              onRateCard={(item, rating) =>
                recordFsrsReviewEvent({
                  courseId: item.courseId,
                  itemId: item.itemId,
                  rating,
                  force: true,
                })
              }
              onLaunchReviewItem={handleLaunchReview}
              onClose={() => setWarmupOpen(false)}
            />
          </Suspense>
        )}
        {reviewDrawerOpen && (
          <Suspense fallback={null}>
            <ReviewQueueDrawer
              isOpen={reviewDrawerOpen}
              summary={fsrsSummary}
              onClose={() => setReviewDrawerOpen(false)}
              onLaunchReviewItem={handleLaunchReview}
              onOpenSurgicalDrill={openSurgicalDrill}
              onOpenCalibrationCrib={() => setCribModalTab('calibration')}
              onDismissItem={(cardKey) => suspendFsrsCard(cardKey)}
              onSnoozeItem={(cardKey) => snoozeFsrsCard(cardKey, 7)}
              onPauseCourse={(courseId) => suspendCourseFsrsCards(courseId)}
              onRestoreCourse={(courseId) => restoreCourseFsrsCards(courseId)}
              onRestoreAllPaused={() => restoreAllSuspendedFsrsCards()}
            />
          </Suspense>
        )}
        {surgicalItems !== null && (
          <Suspense fallback={null}>
            <SurgicalDrillModal
              isOpen
              items={surgicalItems}
              onGraduateItem={handleGraduateSurgicalItem}
              onRecordMiss={(item) =>
                recordFsrsReviewEvent({ courseId: item.courseId, itemId: item.itemId, rating: 1 })
              }
              onRestart={openSurgicalDrill}
              onClose={() => setSurgicalItems(null)}
            />
          </Suspense>
        )}
        {cribModalTab !== null && (
          <Suspense fallback={null}>
            <CalibrationCribModal
              isOpen
              initialTab={cribModalTab}
              deck={fsrsDeck}
              mathProgressByCourse={mathProgressByCourse}
              onClose={() => setCribModalTab(null)}
              onLaunchSurgicalDrill={openSurgicalDrill}
              onLaunchReviewItem={handleLaunchReview}
            />
          </Suspense>
        )}
        {graphOpen && (
          <Suspense fallback={null}>
            <KnowledgeGraphModal
              isOpen
              onClose={() => setGraphOpen(false)}
              completedLessons={completedLessons}
              mathProgressByCourse={mathProgressByCourse}
              fsrsDueItemIds={fsrsSummary.queue.filter((q) => q.isDue).map((q) => q.cardKey)}
              onJumpToTarget={(target) => {
                onOpenCourse(target.courseId);
                if (target.courseId === 'rust' && target.lessonId) onLaunchRustLesson?.(target.lessonId);
                else if (target.courseId !== 'rust' && target.moduleId) onGuardedSelectMathModule(target.courseId, target.moduleId);
              }}
            />
          </Suspense>
        )}
        {methodDrillOpen && (
          <Suspense fallback={null}>
            <MethodDiscriminationModal isOpen onClose={() => setMethodDrillOpen(false)} />
          </Suspense>
        )}
        {observatoryOpen && (
          <Suspense fallback={null}>
            <MasteryObservatoryModal isOpen onClose={() => setObservatoryOpen(false)} completedLessons={completedLessons} mathProgressByCourse={mathProgressByCourse} onOpenCourse={(id) => { setObservatoryOpen(false); onOpenCourse(id); }} />
          </Suspense>
        )}
      </div>
    </main>
  );
});

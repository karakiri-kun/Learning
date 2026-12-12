import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Code2,
  Cpu,
  Flame,
  Sigma,
  Timer,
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
} from '../../data/courseCatalog';
import type { CourseId, MathCourseProgress } from '../../types/course';
import type { FsrsReviewQueueItem } from '../../types/fsrs';
import { computeProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import { getMathCramPack, hasMathCramPack } from '../../data/courses/mathCramPacks';
import { isCourseVisibleInSwitcher } from '../../utils/governance/governancePolicy';
import { useCourseHubState } from '../../context/courseHubContext';
import { useGovernanceState } from '../../context/governanceContext';
import { usePlannerTopBarState } from '../../context/WorkbenchContext';
import { useFsrsRetention } from '../../hooks/useFsrsRetention';
import { loadMockExamHistory } from '../../utils/diagnostics/mockExamHistory';
import { buildSurgicalDrillSet, type SurgicalDrillItem } from '../../utils/diagnostics/surgicalDrillEngine';
import { recordFsrsReviewEvent } from '../../utils/fsrs/fsrsRuntime';
import { CalibrationCribModal } from '../retention/CalibrationCribModal';
import { DailyReviewQueueCard } from '../retention/DailyReviewQueueCard';
import { SurgicalDrillModal } from '../retention/SurgicalDrillModal';

interface HomeDashboardViewProps {
  rustCompletedCount: number;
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

const MATH_COURSE_CARD_META = {
  probability: {
    idSet: PROBABILITY_CURATED_ITEM_ID_SET,
    total: PROBABILITY_TOTAL_ITEMS,
    topicsCount: PROBABILITY_PLANNER_MODULES.length,
  },
  'signals-systems': {
    idSet: SIGNALS_CURATED_ITEM_ID_SET,
    total: SIGNALS_TOTAL_ITEMS,
    topicsCount: SIGNALS_PLANNER_MODULES.length,
  },
  'linear-algebra': {
    idSet: LINALG_CURATED_ITEM_ID_SET,
    total: LINALG_TOTAL_ITEMS,
    topicsCount: LINALG_PLANNER_MODULES.length,
  },
  ieee754: {
    idSet: IEEE754_CURATED_ITEM_ID_SET,
    total: IEEE754_TOTAL_ITEMS,
    topicsCount: IEEE754_PLANNER_MODULES.length,
  },
} as const;

export const HomeDashboardView = memo(function HomeDashboardView({
  rustCompletedCount,
  onOpenCourse,
  onOpenPlanner,
  onLaunchReviewItem,
}: HomeDashboardViewProps) {
  const planner = usePlannerTopBarState();
  const gov = useGovernanceState();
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
      let done = 0;
      let total = 1;
      let structureLabel = '';
      if (course.id === 'rust') {
        done = rustCompletedCount;
        total = course.codeLessonIds?.length ?? 14;
        structureLabel = `${total} lessons`;
      } else {
        const meta = MATH_COURSE_CARD_META[course.id];
        done = countDone(mathProgressByCourse[course.id], meta.idSet);
        total = meta.total;
        structureLabel = `${meta.topicsCount} topics`;
      }
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return { course, done, total, structureLabel, pct };
    });
  }, [gov.config, gov.isMaintainer, mathProgressByCourse, rustCompletedCount]);

  const totalDoneAcrossCourses = useMemo(
    () => courseCards.reduce((sum, c) => sum + c.done, 0),
    [courseCards]
  );

  const heroCourse = useMemo(() => {
    const candidate = visibleCourseIds.has(activeCourseId)
      ? getCourseById(activeCourseId)
      : courseCards[0]?.course ?? getCourseById('rust');
    const card = courseCards.find((c) => c.course.id === candidate.id);
    const cram = hasMathCramPack(candidate.id)
      ? (() => {
          const pack = getMathCramPack(candidate.id);
          const readiness = computeProbabilityCramReadiness(
            mathProgressByCourse[candidate.id],
            pack.stages,
            pack.modules,
            { courseId: pack.courseId }
          );
          return { pack, readiness };
        })()
      : null;
    return {
      course: candidate,
      done: card?.done ?? 0,
      total: card?.total ?? 1,
      pct: card?.pct ?? 0,
      structureLabel: card?.structureLabel ?? '',
      cram,
    };
  }, [activeCourseId, courseCards, mathProgressByCourse, visibleCourseIds]);

  const HeroIcon = COURSE_ICONS[heroCourse.course.id];

  return (
    <main
      data-testid="home-dashboard-view"
      className="flex-1 min-h-0 overflow-y-auto bg-[var(--surface-canvas)]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Welcome Context Panel */}
        <header className="rounded-xl bg-[var(--surface-panel)]/55 border border-[var(--border-subtle)] px-6 py-5">
          <div className="space-y-1">
            <p className="text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
              Home
            </p>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {totalDoneAcrossCourses > 0 ? 'Pick up where you left off' : 'Ready to learn?'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              Choose any course below to start a guided topic, or open your study plan to pace your week.
            </p>
          </div>
        </header>

        {/* Top Row: Active Course Focus + Today's Study Plan */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <section
            aria-label="Current course focus"
            className="lg:col-span-8 rounded-xl bg-[var(--surface-panel)]/85 border border-[var(--border-subtle)] overflow-hidden flex flex-col justify-between"
          >
            <div className="px-6 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between gap-3 flex-wrap">
              <div
                className="inline-flex items-center gap-1.5 text-xs font-mono font-medium"
                style={{ color: heroCourse.course.accentColor }}
              >
                <HeroIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {heroCourse.done > 0 ? 'Current Course' : 'Recommended Start'} · {heroCourse.course.courseCode}
                </span>
              </div>
              <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                {heroCourse.done > 0
                  ? `${heroCourse.done} of ${heroCourse.total} completed`
                  : heroCourse.structureLabel}
              </span>
            </div>

            <div className="p-6 flex flex-col justify-between gap-6 flex-1">
              <div className="space-y-2 min-w-0">
                <h2 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
                  {heroCourse.course.title}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
                  {heroCourse.done > 0 && heroCourse.cram?.readiness.nextTarget
                    ? `Up next in 1-Day Cram: ${heroCourse.cram.readiness.nextTarget.label}`
                    : heroCourse.course.tagline}
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  data-testid="home-hero-open-active"
                  onClick={() => onOpenCourse(heroCourse.course.id)}
                  style={{ backgroundColor: heroCourse.course.accentColor, color: '#0B0D11' }}
                  className="px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold hover:brightness-110 inline-flex items-center gap-2 whitespace-nowrap transition-all"
                >
                  <span>
                    {heroCourse.done > 0
                      ? `Continue ${heroCourse.course.shortTitle}`
                      : `Start ${heroCourse.course.shortTitle}`}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                {heroCourse.cram && (
                  <button
                    type="button"
                    data-testid="home-hero-continue-cram"
                    onClick={() => onOpenCourse(heroCourse.course.id, { mathTab: 'cram' })}
                    className="px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Flame className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>1-Day Exam Cram</span>
                  </button>
                )}
              </div>

              {heroCourse.done > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    <span>Course progress</span>
                    <span className="text-[var(--text-primary)] font-medium">{heroCourse.pct}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${heroCourse.course.shortTitle} course progress`}
                    aria-valuenow={heroCourse.pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2 rounded-full bg-white/[0.07] overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${heroCourse.pct}%`,
                        backgroundColor: heroCourse.course.accentColor,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Today's Study Plan Compartment */}
          <section
            aria-label="Today's study plan"
            className="lg:col-span-4 rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden flex flex-col justify-between"
          >
            <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
              <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Study Plan</span>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-5">
              {planner.isConfigured || planner.todayTotalBlocks > 0 || planner.todayFocusedMinutes > 0 ? (
                <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums space-y-2">
                  <div className="flex items-center justify-between">
                    <span>Focused today</span>
                    <span className="text-[var(--text-primary)]">
                      {planner.todayFocusedMinutes}m
                      {planner.isConfigured ? ` / ${planner.dailyMinutes}m` : ''}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Sessions done</span>
                    <span className="text-[var(--text-primary)]">
                      {planner.todayCompletedCount}/{planner.todayTotalBlocks}
                    </span>
                  </div>
                  {planner.nextTodayBlock && (
                    <div className="text-[var(--text-secondary)] truncate pt-1 border-t border-[var(--border-subtle)]">
                      Next: {planner.nextTodayBlock.title}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  Set a daily study goal to schedule short practice sessions across your courses.
                </p>
              )}

              <button
                type="button"
                data-testid="home-open-planner-btn"
                onClick={onOpenPlanner}
                className="w-full justify-center px-4 py-2.5 rounded-lg text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.11] border border-[var(--border-subtle)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Timer className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span>{planner.isConfigured ? 'Open Study Plan' : 'Set Up Study Plan'}</span>
              </button>
            </div>
          </section>
        </div>

        {/* Course Tracks Matrix Compartment */}
        <section
          aria-label="Your courses"
          className="rounded-xl bg-[var(--surface-panel)]/55 border border-[var(--border-subtle)] overflow-hidden"
        >
          <div className="px-6 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Courses
            </h2>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {courseCards.map(({ course, done, total, structureLabel, pct }) => {
              const Icon = COURSE_ICONS[course.id];
              return (
                <button
                  key={course.id}
                  type="button"
                  data-testid={`home-course-card-${course.id}`}
                  onClick={() => onOpenCourse(course.id)}
                  className="group text-left rounded-xl bg-[var(--surface-canvas)]/70 hover:bg-[var(--surface-elevated)]/80 border border-[var(--border-subtle)] hover:border-[var(--border-strong)] p-5 space-y-4 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${course.accentColor} 16%, transparent)`,
                            color: course.accentColor,
                          }}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono text-[var(--text-muted)]">
                            {course.courseCode}
                          </div>
                          <div className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                            {course.title}
                          </div>
                        </div>
                      </div>
                      <ArrowRight
                        className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 shrink-0 transition-all"
                        aria-hidden="true"
                      />
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {course.tagline}
                    </p>
                  </div>

                  {done > 0 ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                        <span>
                          {done} of {total} completed
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: course.accentColor }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]/70">
                      <span>{structureLabel}</span>
                      <span className="text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
                        Open course
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Adaptive Retention Queue */}
        <DailyReviewQueueCard
          summary={fsrsSummary}
          onOpenSurgicalDrill={openSurgicalDrill}
          onOpenCalibrationCrib={(initialTab) => setCribModalTab(initialTab ?? 'calibration')}
          onLaunchReviewItem={(item) => {
            if (onLaunchReviewItem) {
              onLaunchReviewItem(item);
            } else {
              onOpenCourse(item.courseId);
            }
          }}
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
          probabilityProgress={probabilityProgress}
          signalsProgress={signalsProgress}
          onClose={() => setCribModalTab(null)}
          onLaunchSurgicalDrill={openSurgicalDrill}
          onLaunchReviewItem={(item) => {
            if (onLaunchReviewItem) {
              onLaunchReviewItem(item);
            } else {
              onOpenCourse(item.courseId);
            }
          }}
        />
      </div>
    </main>
  );
});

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
  IEEE754_TOTAL_ITEMS,
  LINALG_CURATED_ITEM_ID_SET,
  LINALG_TOTAL_ITEMS,
  PROBABILITY_CURATED_ITEM_ID_SET,
  PROBABILITY_TOTAL_ITEMS,
  SIGNALS_CURATED_ITEM_ID_SET,
  SIGNALS_TOTAL_ITEMS,
} from '../../data/courseCatalog';
import type { CourseId, MathCourseProgress } from '../../types/course';
import type { FsrsReviewQueueItem } from '../../types/fsrs';
import { computeProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import {
  getMathCramPack,
  hasMathCramPack,
  MATH_CRAM_PACK_LIST,
} from '../../data/courses/mathCramPacks';
import type { MathCramCourseId } from '../../types/mathCramPack';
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
  probabilityProgress: MathCourseProgress;
  signalsProgress: MathCourseProgress;
  rustCompletedCount: number;
  ieeeCompletedCount: number;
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

export const HomeDashboardView = memo(function HomeDashboardView({
  probabilityProgress,
  signalsProgress,
  rustCompletedCount,
  ieeeCompletedCount,
  onOpenCourse,
  onOpenPlanner,
  onLaunchReviewItem,
}: HomeDashboardViewProps) {
  const planner = usePlannerTopBarState();
  const gov = useGovernanceState();
  const { activeCourseId, linalgProgress, ieee754Progress, markMathProblemPassed, markMathTrapPassed } =
    useCourseHubState();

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
    probabilityProgress,
    signalsProgress,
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

  const [heroCramCourse, setHeroCramCourse] = useState<MathCramCourseId>(() =>
    hasMathCramPack(activeCourseId) ? activeCourseId : MATH_CRAM_PACK_LIST[0].courseId
  );
  const heroCramPack = useMemo(() => getMathCramPack(heroCramCourse), [heroCramCourse]);
  const heroCramProgress =
    heroCramCourse === 'signals-systems'
      ? signalsProgress
      : heroCramCourse === 'linear-algebra'
        ? linalgProgress
        : heroCramCourse === 'ieee754'
          ? ieee754Progress
          : probabilityProgress;
  const probReadiness = useMemo(
    () =>
      computeProbabilityCramReadiness(heroCramProgress, heroCramPack.stages, heroCramPack.modules, {
        courseId: heroCramPack.courseId,
      }),
    [heroCramPack.courseId, heroCramPack.modules, heroCramPack.stages, heroCramProgress]
  );

  const courseCards = useMemo(() => {
    const countDone = (prog: MathCourseProgress, idSet: ReadonlySet<string>) =>
      prog.completedProblemIds.filter((id) => idSet.has(id)).length +
      prog.passedTrapIds.filter((id) => idSet.has(id)).length;
    const probDone = countDone(probabilityProgress, PROBABILITY_CURATED_ITEM_ID_SET);
    const snsDone = countDone(signalsProgress, SIGNALS_CURATED_ITEM_ID_SET);
    const laDone = countDone(linalgProgress, LINALG_CURATED_ITEM_ID_SET);
    const ieeeDone = countDone(ieee754Progress, IEEE754_CURATED_ITEM_ID_SET);
    void ieeeCompletedCount;

    return COURSE_CATALOG.filter(
      (c) => c.status === 'active' && isCourseVisibleInSwitcher(c.id, gov.config, gov.isMaintainer)
    ).map((course) => {
      let done = 0;
      let total = 1;
      let unitLabel = 'items';
      if (course.id === 'probability') {
        done = probDone;
        total = PROBABILITY_TOTAL_ITEMS;
      } else if (course.id === 'signals-systems') {
        done = snsDone;
        total = SIGNALS_TOTAL_ITEMS;
      } else if (course.id === 'linear-algebra') {
        done = laDone;
        total = LINALG_TOTAL_ITEMS;
      } else if (course.id === 'ieee754') {
        done = ieeeDone;
        total = IEEE754_TOTAL_ITEMS;
      } else if (course.id === 'rust') {
        done = rustCompletedCount;
        total = course.codeLessonIds?.length ?? 14;
        unitLabel = 'lessons';
      }
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return { course, done, total, unitLabel, pct };
    });
  }, [gov.config, gov.isMaintainer, ieee754Progress, ieeeCompletedCount, linalgProgress, probabilityProgress, rustCompletedCount, signalsProgress]);

  return (
    <main
      data-testid="home-dashboard-view"
      className="flex-1 min-h-0 overflow-y-auto bg-[var(--surface-canvas)]"
    >
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-8">
        {/* Welcome Header */}
        <header className="space-y-1.5">
          <p className="text-xs font-mono text-[var(--text-muted)] uppercase tracking-wider">
            Mastery Workbench
          </p>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--text-primary)]">
            Pick up where you left off
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Choose a focused study session below — tools stay out of the way until you need them.
          </p>
        </header>

        {/* Hero Priority Card: Probability 1-Day Cram */}
        <section
          aria-label="Primary study focus"
          className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-strong)] p-5 sm:p-6 space-y-5 shadow-lg"
        >
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-mono"
                  style={{ color: heroCramPack.accentColor }}
                >
                  <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Priority · {heroCramPack.courseCodeLabel}</span>
                </div>
                <div className="inline-flex items-center rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[10px] font-mono">
                  {MATH_CRAM_PACK_LIST.map((p) => {
                    const active = heroCramCourse === p.courseId;
                    return (
                      <button
                        key={p.courseId}
                        type="button"
                        onClick={() => setHeroCramCourse(p.courseId)}
                        style={
                          active
                            ? {
                                backgroundColor: `color-mix(in srgb, ${p.accentColor} 22%, transparent)`,
                                color: p.accentColor,
                              }
                            : undefined
                        }
                        className={`px-2 py-0.5 rounded ${
                          active ? 'font-semibold' : 'text-[var(--text-muted)] hover:text-white'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
              <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-tight">
                1-Day Exam Cram Studio
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-xl">
                {probReadiness.nextTarget
                  ? `Next up in Stage ${probReadiness.nextTarget.stageNumber}: ${probReadiness.nextTarget.label}`
                  : 'All 5 cram stages verified — run a timed No-Hints Mock Exam to lock in readiness.'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="home-hero-continue-cram"
                onClick={() => onOpenCourse(heroCramCourse, { mathTab: 'cram' })}
                style={{ backgroundColor: heroCramPack.accentColor, color: '#0B0D11' }}
                className="px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold hover:brightness-110 inline-flex items-center gap-1.5 whitespace-nowrap transition-all"
              >
                <span>Continue 1-Day Cram</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)] tabular-nums">
              <span>
                Anchors {probReadiness.totalAnchorsDone}/{probReadiness.totalAnchors} · Exam Traps{' '}
                {probReadiness.totalTrapsDone}/{probReadiness.totalTraps}
              </span>
              <span className="text-[var(--text-primary)] font-medium">
                {probReadiness.overallReadinessPct}% ready
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={`${heroCramPack.courseCodeLabel} 1-day cram readiness`}
              aria-valuenow={probReadiness.overallReadinessPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 rounded-full bg-white/[0.07] overflow-hidden"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${probReadiness.overallReadinessPct}%`,
                  backgroundColor: heroCramPack.accentColor,
                }}
              />
            </div>
          </div>
        </section>

        {/* FSRS-6 Adaptive Retention Queue */}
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

        {/* Course Cards Grid */}
        <section aria-label="Your courses" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Courses</h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {courseCards.length} active tracks
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {courseCards.map(({ course, done, total, unitLabel, pct }) => {
              const Icon = COURSE_ICONS[course.id];
              return (
                <button
                  key={course.id}
                  type="button"
                  data-testid={`home-course-card-${course.id}`}
                  onClick={() => onOpenCourse(course.id)}
                  className="group text-left rounded-xl bg-[var(--surface-panel)] hover:bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] p-4 sm:p-5 space-y-3.5 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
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
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {course.title}
                        </div>
                      </div>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 shrink-0 transition-all"
                      aria-hidden="true"
                    />
                  </div>

                  <p className="text-xs text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                    {course.tagline}
                  </p>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      <span>
                        {done}/{total} {unitLabel} verified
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
                </button>
              );
            })}
          </div>
        </section>

        {/* Today's Study Plan Card */}
        <section
          aria-label="Today's study plan"
          className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0 text-[var(--text-secondary)]">
              <CalendarClock className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="space-y-0.5 min-w-0">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                Today&apos;s Study Plan
              </div>
              <div className="text-xs text-[var(--text-muted)] font-mono tabular-nums flex items-center gap-2 flex-wrap">
                <span>
                  Focused: {planner.todayFocusedMinutes}m
                  {planner.isConfigured ? ` / ${planner.dailyMinutes}m` : ''}
                </span>
                <span aria-hidden="true" className="opacity-40">·</span>
                <span>
                  Blocks: {planner.todayCompletedCount}/{planner.todayTotalBlocks}
                </span>
                {planner.nextTodayBlock && (
                  <>
                    <span aria-hidden="true" className="opacity-40">·</span>
                    <span className="text-[var(--text-secondary)] truncate max-w-[260px]">
                      Next: {planner.nextTodayBlock.title}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="home-open-planner-btn"
            onClick={onOpenPlanner}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.11] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Timer className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <span>Open Study Plan</span>
          </button>
        </section>
      </div>
    </main>
  );
});

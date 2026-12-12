import { memo, useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Flame,
  Sigma,
  Waves,
} from 'lucide-react';
import type { CourseCatalogEntry, MathCourseProgress, MathCourseSpec, MathModuleSpec } from '../../types/course';
import { getMathCramPack, hasMathCramPack } from '../../data/courses/mathCramPacks';
import { computeProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import type { RoutableMathTab } from '../../utils/urlRouter';
import { MathInlineText } from './MathInlineText';

interface MathCourseHomeViewProps {
  course: MathCourseSpec;
  catalogEntry: CourseCatalogEntry;
  activeModule: MathModuleSpec;
  progress: MathCourseProgress;
  onOpenTab: (tab: RoutableMathTab) => void;
  onContinueNextItem: (moduleId: string, itemKind: 'problem' | 'trap', itemId: string) => void;
}

const COURSE_HEADER_ICON = {
  probability: Sigma,
  'signals-systems': Waves,
  ieee754: Cpu,
  'linear-algebra': BookOpen,
} as const;

export const MathCourseHomeView = memo(function MathCourseHomeView({
  course,
  catalogEntry,
  activeModule,
  progress,
  onOpenTab,
  onContinueNextItem,
}: MathCourseHomeViewProps) {
  const CourseIcon =
    COURSE_HEADER_ICON[course.courseId as keyof typeof COURSE_HEADER_ICON] ?? Sigma;

  const completedProblemSet = useMemo(
    () => new Set(progress.completedProblemIds),
    [progress.completedProblemIds]
  );
  const passedTrapSet = useMemo(() => new Set(progress.passedTrapIds), [progress.passedTrapIds]);

  const stats = useMemo(() => {
    let totalItems = 0;
    let doneItems = 0;

    for (const mod of course.modules) {
      totalItems += mod.problems.length + mod.traps.length;
      doneItems +=
        mod.problems.filter((p) => completedProblemSet.has(p.id)).length +
        mod.traps.filter((t) => passedTrapSet.has(t.id)).length;
    }

    const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
    return { totalItems, doneItems, pct };
  }, [completedProblemSet, course.modules, passedTrapSet]);

  const activeModuleNext = useMemo(() => {
    const nextProb = activeModule.problems.find((p) => !completedProblemSet.has(p.id));
    if (nextProb) {
      return {
        kind: 'problem' as const,
        id: nextProb.id,
        label:
          stats.doneItems === 0
            ? `Start Topic ${activeModule.number}`
            : `Continue: Problem ${nextProb.stepNumber}`,
        sublabel: nextProb.title,
      };
    }
    const nextTrap = activeModule.traps.find((t) => !passedTrapSet.has(t.id));
    if (nextTrap) {
      return {
        kind: 'trap' as const,
        id: nextTrap.id,
        label: 'Continue: Concept Check',
        sublabel: nextTrap.title,
      };
    }
    const fallbackProb = activeModule.problems[0];
    return fallbackProb
      ? {
          kind: 'problem' as const,
          id: fallbackProb.id,
          label: `Review Topic ${activeModule.number}`,
          sublabel: fallbackProb.title,
        }
      : null;
  }, [activeModule, completedProblemSet, passedTrapSet, stats.doneItems]);

  const cramSummary = useMemo(() => {
    if (!hasMathCramPack(course.courseId)) return null;
    const pack = getMathCramPack(course.courseId);
    const readiness = computeProbabilityCramReadiness(progress, pack.stages, pack.modules, {
      courseId: pack.courseId,
    });
    return { pack, readiness };
  }, [course.courseId, progress]);

  return (
    <div data-testid="math-course-home-view" className="max-w-5xl mx-auto space-y-6">
      {/* Compartment 1: Calm Course Welcome Header */}
      <header className="rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden">
        <div className="px-6 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between gap-x-3 gap-y-1 flex-wrap text-xs font-mono">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 min-w-0">
            <CourseIcon
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span
              className="font-semibold whitespace-nowrap shrink-0"
              style={{ color: 'var(--course-accent)' }}
            >
              {course.courseCode}
            </span>
            <span aria-hidden="true" className="text-white/25">·</span>
            <span className="text-[var(--text-secondary)]">
              {course.modules.length} Topics
            </span>
          </div>
          {stats.doneItems > 0 && (
            <span className="text-[var(--text-muted)] tabular-nums shrink-0">
              {stats.doneItems} of {stats.totalItems} completed
            </span>
          )}
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-[26px] font-semibold text-[var(--text-primary)] tracking-tight text-balance">
              {course.title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl">
              {course.examFocusNote || catalogEntry.tagline}
            </p>
          </div>

          {stats.doneItems > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)] tabular-nums">
                <span>Progress</span>
                <span className="text-[var(--text-primary)] font-medium">{stats.pct}%</span>
              </div>
              <div
                role="progressbar"
                aria-label={`${catalogEntry.shortTitle} progress`}
                aria-valuenow={stats.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 rounded-full bg-white/[0.07] overflow-hidden"
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${stats.pct}%`, backgroundColor: 'var(--course-accent)' }}
                />
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Compartment 2: Next Topic Focus + Optional 1-Day Cram Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section
          aria-label="Current topic focus"
          className={`${
            cramSummary ? 'lg:col-span-7' : 'lg:col-span-12'
          } rounded-xl bg-[var(--surface-panel)]/80 border border-[var(--border-subtle)] overflow-hidden flex flex-col justify-between`}
        >
          <div className="px-6 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between gap-x-2 gap-y-1 flex-wrap text-xs font-mono">
            <span className="font-semibold whitespace-nowrap" style={{ color: 'var(--course-accent)' }}>
              {stats.doneItems === 0
                ? `Start Here · Topic ${activeModule.number} of ${course.modules.length}`
                : `Up Next · Topic ${activeModule.number} of ${course.modules.length}`}
            </span>
            <span className="text-[var(--text-muted)] whitespace-nowrap">{activeModule.weekLabel}</span>
          </div>

          <div className="p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                {activeModule.title}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                <MathInlineText text={activeModule.summary} />
              </p>
              {activeModuleNext && (
                <p className="text-xs font-mono text-[var(--text-muted)] pt-1">
                  Next: {activeModuleNext.sublabel}
                </p>
              )}
            </div>

            {activeModuleNext && (
              <div>
                <button
                  type="button"
                  data-testid="math-course-home-continue-btn"
                  onClick={() =>
                    onContinueNextItem(activeModule.id, activeModuleNext.kind, activeModuleNext.id)
                  }
                  style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                  className="tactile-primary px-4 py-2.5 rounded-lg text-xs sm:text-[13px] font-semibold hover:brightness-110 inline-flex items-center gap-2 whitespace-nowrap transition-all"
                >
                  <span>{activeModuleNext.label}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </section>

        {cramSummary && (
          <section
            aria-label="Course 1-Day Cram Studio"
            className="lg:col-span-5 rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden flex flex-col justify-between"
          >
            <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between gap-2 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>1-Day Exam Cram</span>
              </span>
              {cramSummary.readiness.overallReadinessPct > 0 && (
                <span className="text-[var(--text-muted)] tabular-nums">
                  {cramSummary.readiness.overallReadinessPct}% ready
                </span>
              )}
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  {cramSummary.readiness.overallReadinessPct > 0 && cramSummary.readiness.nextTarget
                    ? `Up next: ${cramSummary.readiness.nextTarget.label}`
                    : cramSummary.readiness.overallReadinessPct > 0
                      ? 'All review stages done. Try a timed mock exam whenever you want a final check.'
                      : 'Need a fast review before an exam? Walk through the core ideas and common mistakes in one guided session.'}
                </p>
                {cramSummary.readiness.overallReadinessPct > 0 && (
                  <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${cramSummary.readiness.overallReadinessPct}%` }}
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                data-testid="math-course-home-cram-btn"
                onClick={() => onOpenTab('cram')}
                className="w-full justify-center px-4 py-2.5 rounded-lg text-xs font-semibold text-emerald-950 bg-emerald-400 hover:bg-emerald-300 inline-flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <span>Open 1-Day Cram</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
});

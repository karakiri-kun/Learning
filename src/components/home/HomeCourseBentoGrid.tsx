import { memo, type ComponentType, type CSSProperties } from 'react';
import { ArrowRight, Activity, CheckCircle2, Layers, Network, Timer } from 'lucide-react';
import type { CourseId } from '../../types/course';
import type { FsrsDeckSummary } from '../../types/fsrs';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
import { resolveBentoColumnSpans } from '../../utils/ui/adaptiveShellState';
import type { HomeCourseSummary } from './HomeActiveFocusRow';
import { CourseSpecimenArt } from './CourseSpecimenArt';

interface HomeCourseBentoGridProps {
  mode: 'onboarding' | 'returning';
  heading: string;
  courses: HomeCourseSummary[];
  courseIcons: Record<CourseId, ComponentType<{ className?: string; style?: CSSProperties }>>;
  fsrsSummary: FsrsDeckSummary;
  showCaughtUpReviewsLink: boolean;
  showQuickGoalLink: boolean;
  onOpenCourse: (courseId: CourseId) => void;
  onOpenReviewDrawer: () => void;
  onOpenPlanner: () => void;
  onOpenKnowledgeGraph?: () => void;
  onOpenMethodDrill?: () => void;
  onOpenObservatory?: () => void;
}

export const HomeCourseBentoGrid = memo(function HomeCourseBentoGrid({
  mode,
  heading,
  courses,
  courseIcons,
  fsrsSummary,
  showCaughtUpReviewsLink,
  showQuickGoalLink,
  onOpenCourse,
  onOpenReviewDrawer,
  onOpenPlanner,
  onOpenKnowledgeGraph,
  onOpenMethodDrill,
  onOpenObservatory,
}: HomeCourseBentoGridProps) {
  const bentoSpans = resolveBentoColumnSpans(courses.length);
  const { lang, t } = useLanguage();

  return (
    <section aria-label="Courses" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {mode === 'onboarding' ? (
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink-primary">
            {heading}
          </h1>
        ) : (
          <h2 className="text-xs font-mono uppercase tracking-wider text-ink-muted">
            {heading}
          </h2>
        )}

        <div className="flex items-center gap-4">
          {onOpenObservatory && (
            <button
              type="button"
              data-testid="home-open-observatory-btn"
              onClick={onOpenObservatory}
              className="text-xs font-medium text-ink-muted hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors"
            >
              <Activity className="w-3.5 h-3.5 text-tone-ok" aria-hidden="true" />
              <span>Observatory</span>
            </button>
          )}

          {onOpenMethodDrill && (
            <button
              type="button"
              data-testid="home-open-method-drill-btn"
              onClick={onOpenMethodDrill}
              className="text-xs font-medium text-ink-muted hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>Method Drill</span>
            </button>
          )}

          {onOpenKnowledgeGraph && (
            <button
              type="button"
              data-testid="home-open-knowledge-graph-btn"
              onClick={onOpenKnowledgeGraph}
              className="text-xs font-medium text-ink-muted hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors"
            >
              <Network className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              <span>Knowledge Graph</span>
            </button>
          )}

          {showCaughtUpReviewsLink && (
            <button
              type="button"
              data-testid="fsrs-open-review-drawer-btn"
              onClick={onOpenReviewDrawer}
              className="text-xs font-medium text-ink-muted hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-tone-ok" aria-hidden="true" />
              <span>{t('home.reviewsCaughtUp')}</span>
            </button>
          )}

          {showQuickGoalLink && (
            <button
              type="button"
              data-testid="home-open-planner-btn"
              onClick={onOpenPlanner}
              className="text-xs font-medium text-ink-muted hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors"
            >
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('home.setDailyGoal')}</span>
            </button>
          )}
        </div>
      </div>

      <div
        data-testid="home-course-bento-grid"
        className="grid grid-cols-1 md:grid-cols-6 gap-4"
      >
        {courses.map(({ course, done, total, pct, nextLabel }, idx) => {
          const Icon = courseIcons[course.id];
          const isComplete = done > 0 && done >= total;
          const dueCount = fsrsSummary.byCourse[course.id]?.dueCount ?? 0;
          const span = bentoSpans[idx] ?? 2;
          const bentoSpan =
            span === 6 ? 'md:col-span-6' : span === 3 ? 'md:col-span-3' : 'md:col-span-2';

          return (
            <button
              key={course.id}
              type="button"
              data-testid={`home-course-card-${course.id}`}
              onClick={() => onOpenCourse(course.id)}
              className={`${bentoSpan} group text-left rounded-2xl bg-surface-panel hover:bg-surface-elevated border border-subtle hover:border-strong p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-colors`}
            >
              <div className="relative">
                <CourseSpecimenArt
                  courseId={course.id}
                  accentColor={course.accentColor}
                  variant="card"
                />
                {dueCount > 0 && (
                  <span className="absolute top-2 right-2.5 text-[11px] font-mono font-semibold text-amber-300 tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                    {t('home.dueCount', { count: dueCount })}
                  </span>
                )}
              </div>

              <div className="space-y-2.5 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: course.accentColor }}
                        aria-hidden="true"
                      />
                      <span className="text-sm sm:text-[15px] font-semibold text-ink-primary truncate">
                        {getLocalizedCourseText(course, lang).title}
                      </span>
                    </div>
                    {isComplete ? (
                      <CheckCircle2
                        className="w-4 h-4 text-tone-ok shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink-primary group-hover:translate-x-0.5 shrink-0 transition-all"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <p className="text-xs text-ink-secondary truncate">
                    {isComplete ? 'Completed · Ready to review' : nextLabel}
                  </p>
                </div>

                {done > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted tabular-nums">
                      <span>
                        {done}/{total}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isComplete ? 'var(--tone-ok)' : course.accentColor,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
});

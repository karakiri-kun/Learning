import { memo, type ComponentType, type CSSProperties } from 'react';
import { ArrowRight, CheckCircle2, Timer } from 'lucide-react';
import type { CourseId } from '../../types/course';
import type { FsrsDeckSummary } from '../../types/fsrs';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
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
}: HomeCourseBentoGridProps) {
  const isFiveCardBento = courses.length === 5;
  const { lang, t } = useLanguage();

  return (
    <section aria-label="Courses" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {mode === 'onboarding' ? (
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {heading}
          </h1>
        ) : (
          <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
            {heading}
          </h2>
        )}

        <div className="flex items-center gap-4">
          {showCaughtUpReviewsLink && (
            <button
              type="button"
              data-testid="fsrs-open-review-drawer-btn"
              onClick={onOpenReviewDrawer}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>{t('home.reviewsCaughtUp')}</span>
            </button>
          )}

          {showQuickGoalLink && (
            <button
              type="button"
              data-testid="home-open-planner-btn"
              onClick={onOpenPlanner}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
            >
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('home.setDailyGoal')}</span>
            </button>
          )}
        </div>
      </div>

      <div
        className={
          isFiveCardBento
            ? 'grid grid-cols-1 md:grid-cols-6 gap-4'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
        }
      >
        {courses.map(({ course, done, total, pct, nextLabel }, idx) => {
          const Icon = courseIcons[course.id];
          const isComplete = done > 0 && done >= total;
          const dueCount = fsrsSummary.byCourse[course.id]?.dueCount ?? 0;
          const bentoSpan = isFiveCardBento
            ? idx < 2
              ? 'md:col-span-3'
              : 'md:col-span-2'
            : '';

          return (
            <button
              key={course.id}
              type="button"
              data-testid={`home-course-card-${course.id}`}
              onClick={() => onOpenCourse(course.id)}
              className={`${bentoSpan} group text-left rounded-xl bg-[var(--surface-panel)]/75 hover:bg-[var(--surface-elevated)]/80 border border-[var(--border-subtle)] hover:border-[var(--border-strong)] p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-colors`}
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
                      <span
                        className={`${
                          isFiveCardBento ? 'text-[15px]' : 'text-[14px]'
                        } font-semibold text-[var(--text-primary)] truncate`}
                      >
                        {getLocalizedCourseText(course, lang).title}
                      </span>
                    </div>
                    {isComplete ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 shrink-0 transition-all"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {isComplete ? 'Completed · Ready to review' : nextLabel}
                  </p>
                </div>

                {done > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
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
                          backgroundColor: isComplete ? '#10B981' : course.accentColor,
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

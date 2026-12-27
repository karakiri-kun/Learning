import { memo, useState, type ComponentType, type CSSProperties } from 'react';
import { ArrowRight, Activity, CheckCircle2, ChevronDown, ChevronRight, Network, Plus, SlidersHorizontal, Timer, X } from 'lucide-react';
import type { CourseId } from '../../types/course';
import type { FsrsDeckSummary } from '../../types/fsrs';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
import type { HomeCourseSummary } from './HomeActiveFocusRow';
import { CourseSpecimenArt } from './CourseSpecimenArt';
import {
  resolveSymmetricalColumns,
  SymmetricalCardGrid,
  SymmetricalCardGridItem,
} from '../ui/SymmetricalCardGrid';

interface HomeCourseBentoGridProps {
  mode: 'onboarding' | 'returning';
  heading: string;
  courses: HomeCourseSummary[];
  activeCourseId?: CourseId;
  catalogCourses?: HomeCourseSummary[];
  courseIcons: Record<CourseId, ComponentType<{ className?: string; style?: CSSProperties }>>;
  fsrsSummary: FsrsDeckSummary;
  showCaughtUpReviewsLink: boolean;
  showQuickGoalLink: boolean;
  onOpenCourse: (courseId: CourseId) => void;
  onEnrollCourse?: (courseId: CourseId) => void;
  onUnenrollCourse?: (courseId: CourseId) => void;
  onOpenReviewDrawer: () => void;
  onOpenPlanner: () => void;
  onOpenKnowledgeGraph?: () => void;
  onOpenObservatory?: () => void;
  onManageCourses?: () => void;
}

export const HomeCourseBentoGrid = memo(function HomeCourseBentoGrid({
  mode,
  heading,
  courses,
  activeCourseId,
  catalogCourses = [],
  courseIcons,
  fsrsSummary,
  showCaughtUpReviewsLink,
  showQuickGoalLink,
  onOpenCourse,
  onEnrollCourse,
  onUnenrollCourse,
  onOpenReviewDrawer,
  onOpenPlanner,
  onOpenKnowledgeGraph,
  onOpenObservatory,
  onManageCourses,
}: HomeCourseBentoGridProps) {
  const { lang, t, pick } = useLanguage();
  const [catalogExpanded, setCatalogExpanded] = useState(() => courses.length <= 2);

  const courseGridCols = resolveSymmetricalColumns(courses.length);

  const contextualAction = showQuickGoalLink
    ? {
        testId: 'home-open-planner-btn',
        onClick: onOpenPlanner,
        icon: Timer,
        iconClassName: '',
        label: t('home.setDailyGoal'),
      }
    : showCaughtUpReviewsLink
      ? {
          testId: 'fsrs-open-review-drawer-btn',
          onClick: onOpenReviewDrawer,
          icon: CheckCircle2,
          iconClassName: 'text-tone-ok',
          label: t('home.reviewsCaughtUp'),
        }
      : null;
  const ContextualIcon = contextualAction?.icon;

  return (
    <section aria-label="Courses" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {mode === 'onboarding' ? (
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink-primary">
            {heading}
          </h1>
        ) : (
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            {heading}
          </h2>
        )}

        {mode !== 'onboarding' && (
          <div className="flex items-center gap-4">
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

            {contextualAction && ContextualIcon && (
              <button
                type="button"
                data-testid={contextualAction.testId}
                onClick={contextualAction.onClick}
                className="text-xs font-medium text-ink-muted hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors"
              >
                <ContextualIcon
                  className={`w-3.5 h-3.5 ${contextualAction.iconClassName}`}
                  aria-hidden="true"
                />
                <span>{contextualAction.label}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {courses.length > 0 && (
        <SymmetricalCardGrid
          itemCount={courses.length}
          testId="home-course-bento-grid"
        >
          {courses.map(({ course, done, total, pct, nextLabel }) => {
            const Icon = courseIcons[course.id];
            const isComplete = done > 0 && done >= total;
            const isActiveCourse = activeCourseId === course.id;
            const dueCount = fsrsSummary.byCourse[course.id]?.dueCount ?? 0;
            const localizedTitle = getLocalizedCourseText(course, lang).title;

            return (
              <SymmetricalCardGridItem
                key={course.id}
                cols={courseGridCols}
                className="relative group"
              >
                <button
                  type="button"
                  data-testid={`home-course-card-${course.id}`}
                  onClick={() => onOpenCourse(course.id)}
                  style={isActiveCourse ? { borderColor: `${course.accentColor}55` } : undefined}
                  className="w-full h-full text-left rounded-2xl bg-surface-panel hover:bg-surface-elevated border border-subtle hover:border-strong p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-colors"
                >
                  <div
                    data-testid={`home-course-specimen-${course.id}`}
                    className="relative"
                  >
                    <CourseSpecimenArt
                      courseId={course.id}
                      accentColor={course.accentColor}
                      variant="card"
                    />
                    {dueCount > 0 && (
                      <span className="absolute bottom-2 right-2.5 text-[11px] font-mono font-semibold text-amber-300 tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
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
                          <span className="text-sm font-semibold text-ink-primary truncate">
                            {localizedTitle}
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

                    <div
                      data-testid={`home-course-footer-${course.id}`}
                      className="space-y-1.5 pt-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted tabular-nums">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span>
                            {done}/{total}
                          </span>
                          {isActiveCourse && done > 0 && (
                            <span
                              data-testid={`home-course-active-indicator-${course.id}`}
                              className="inline-flex items-center gap-1 text-ink-secondary"
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: course.accentColor }}
                                aria-hidden="true"
                              />
                              <span>{pick('Active', 'Aktif')}</span>
                            </span>
                          )}
                        </span>
                        {done > 0 ? (
                          <span>{pct}%</span>
                        ) : isActiveCourse ? (
                          <span
                            data-testid={`home-course-active-indicator-${course.id}`}
                            className="inline-flex items-center gap-1 text-ink-secondary"
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: course.accentColor }}
                              aria-hidden="true"
                            />
                            <span>{pick('Active', 'Aktif')}</span>
                          </span>
                        ) : (
                          <span>{pick('Not started', 'Belum mulai')}</span>
                        )}
                      </div>
                      <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                        {done > 0 && (
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: isComplete ? 'var(--tone-ok)' : course.accentColor,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </button>
                {onUnenrollCourse && (
                  <button
                    type="button"
                    data-testid={`home-unenroll-course-${course.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUnenrollCourse(course.id);
                    }}
                    aria-label={pick(`Remove ${localizedTitle} from My Courses`, `Hapus ${localizedTitle} dari Kursus Saya`)}
                    title={pick('Remove from My Courses (keeps progress)', 'Hapus dari Kursus Saya (progres tetap tersimpan)')}
                    className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-md border border-subtle bg-surface-overlay/85 px-2 py-0.5 text-[11px] font-medium text-ink-muted opacity-60 group-hover:opacity-100 focus-visible:opacity-100 hover:border-strong hover:text-ink-primary backdrop-blur-sm transition-opacity"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                    <span>{pick('Remove', 'Hapus')}</span>
                  </button>
                )}
              </SymmetricalCardGridItem>
            );
          })}
        </SymmetricalCardGrid>
      )}

      {(catalogCourses.length > 0 || (mode !== 'onboarding' && onManageCourses)) && (
        <div className="pt-2 border-t border-subtle/70 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            {catalogCourses.length > 0 && (
              <button
                type="button"
                data-testid="home-browse-catalog-toggle"
                aria-expanded={catalogExpanded}
                onClick={() => setCatalogExpanded((prev) => !prev)}
                className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted hover:text-ink-primary transition-colors"
              >
                {catalogExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {pick(
                    `Browse More Courses (${catalogCourses.length} available)`,
                    `Jelajahi Kursus Lain (${catalogCourses.length} tersedia)`
                  )}
                </span>
              </button>
            )}

            {mode !== 'onboarding' && onManageCourses && (
              <button
                type="button"
                data-testid="home-manage-courses-btn"
                onClick={onManageCourses}
                className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{pick('Manage Courses', 'Kelola Kursus')}</span>
              </button>
            )}
          </div>

          {catalogCourses.length > 0 && catalogExpanded && (
            <div
              data-testid="home-browse-catalog-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              {catalogCourses.map(({ course, done, total }) => {
                const Icon = courseIcons[course.id];
                const localized = getLocalizedCourseText(course, lang);
                return (
                  <div
                    key={course.id}
                    data-testid={`home-catalog-card-${course.id}`}
                    className="rounded-xl bg-surface-panel/60 border border-subtle p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon
                          className="w-4 h-4 shrink-0"
                          style={{ color: course.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-ink-primary truncate">
                          {localized.title}
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted truncate">
                        {course.courseCode}
                        {done > 0 ? ` · ${done}/${total} ${pick('saved', 'tersimpan')}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      {onEnrollCourse && (
                        <button
                          type="button"
                          data-testid={`home-enroll-course-${course.id}`}
                          onClick={() => onEnrollCourse(course.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong hover:text-ink-primary px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{pick('Add to My Courses', 'Tambah ke Kursus Saya')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenCourse(course.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink-primary transition-colors ml-auto"
                      >
                        <span>{pick('Open', 'Buka')}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
});

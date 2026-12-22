import { memo, type ComponentType } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Flame,
  RotateCcw,
  Timer,
} from 'lucide-react';
import type { CourseCatalogEntry, CourseId } from '../../types/course';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
import { formatSecondsClock } from '../../utils/studyPlannerEngine';
import { Button } from '../ui/Button';
import { CourseSpecimenArt } from './CourseSpecimenArt';

export interface HomeCourseSummary {
  course: CourseCatalogEntry;
  done: number;
  total: number;
  pct: number;
  nextLabel: string;
  ctaLabel: string;
  hasCram: boolean;
}

interface HomeActiveFocusRowProps {
  showContinueHero: boolean;
  showTodayCard: boolean;
  activeCourseCompleted: boolean;
  activeFocus: HomeCourseSummary;
  ActiveIcon: ComponentType<{ className?: string }>;
  activeCourseDueCount?: number;
  nextIncompleteCourse?: HomeCourseSummary;
  timerActive: boolean;
  timerRemainingSeconds: number;
  todayFocusedMinutes: number;
  dailyMinutes: number;
  isPlannerConfigured: boolean;
  todayCompletedCount: number;
  todayTotalBlocks: number;
  nextTodayBlockTitle?: string;
  onOpenCourse: (courseId: CourseId, options?: { mathTab?: 'today' | 'cram' }) => void;
  onLaunchActiveCourseReview?: () => void;
  onOpenPlanner: () => void;
}

export const HomeActiveFocusRow = memo(function HomeActiveFocusRow({
  showContinueHero,
  showTodayCard,
  activeCourseCompleted,
  activeFocus,
  ActiveIcon,
  activeCourseDueCount = 0,
  nextIncompleteCourse,
  timerActive,
  timerRemainingSeconds,
  todayFocusedMinutes,
  dailyMinutes,
  isPlannerConfigured,
  todayCompletedCount,
  todayTotalBlocks,
  nextTodayBlockTitle,
  onOpenCourse,
  onLaunchActiveCourseReview,
  onOpenPlanner,
}: HomeActiveFocusRowProps) {
  const { lang, t, pick } = useLanguage();
  if (!showContinueHero && !showTodayCard) return null;
  const activeLocalized = getLocalizedCourseText(activeFocus.course, lang);
  const nextLocalized = nextIncompleteCourse
    ? getLocalizedCourseText(nextIncompleteCourse.course, lang)
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {showContinueHero && (
        <section
          aria-label={t('home.currentCourseFocus')}
          className={`${
            showTodayCard ? 'lg:col-span-8' : 'lg:col-span-12'
          } group rounded-2xl bg-surface-panel border border-subtle p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center`}
        >
          <div className="md:col-span-7 flex flex-col justify-between gap-4 min-w-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: activeFocus.course.accentColor }}
                >
                  <ActiveIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{activeLocalized.title}</span>
                </span>
                {activeCourseCompleted ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-tone-ok">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('home.completed')}</span>
                  </span>
                ) : (
                  <span className="text-xs font-mono text-ink-muted tabular-nums">
                    {activeFocus.done}/{activeFocus.total} · {activeFocus.pct}%
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink-primary leading-snug">
                {activeCourseCompleted
                  ? t('home.courseComplete', { title: activeLocalized.title })
                  : activeFocus.nextLabel}
              </h1>
            </div>

            <div
              role="progressbar"
              aria-label={`${activeFocus.course.shortTitle} progress`}
              aria-valuenow={activeFocus.pct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${activeFocus.pct}%`,
                  backgroundColor: activeCourseCompleted
                    ? 'var(--tone-ok)'
                    : activeFocus.course.accentColor,
                }}
              />
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <Button
                variant="primary"
                data-testid="home-hero-open-active"
                onClick={() => onOpenCourse(activeFocus.course.id)}
                style={{
                  backgroundColor: activeFocus.course.accentColor,
                  color: activeFocus.course.id === 'rust' ? 'var(--course-accent-fg)' : 'var(--surface-canvas)',
                }}
                className="px-4 py-2 text-xs sm:text-[13px] gap-2"
              >
                <span>{activeFocus.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>

              {activeFocus.hasCram && (
                <Button
                  variant="secondary"
                  data-testid="home-hero-continue-cram"
                  onClick={() => onOpenCourse(activeFocus.course.id, { mathTab: 'cram' })}
                  className="px-3.5 py-2 text-xs sm:text-[13px] border-subtle text-ink-secondary hover:text-ink-primary"
                >
                  <Flame className="w-3.5 h-3.5 text-tone-ok" aria-hidden="true" />
                  <span>{t('home.oneDayCram')}</span>
                </Button>
              )}

              {activeCourseDueCount > 0 && onLaunchActiveCourseReview && (
                <Button
                  variant="secondary"
                  onClick={onLaunchActiveCourseReview}
                  className="px-3 py-2 text-xs sm:text-[13px] border-subtle text-amber-300 hover:text-amber-200 tabular-nums"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{pick(`Review (${activeCourseDueCount})`, `Ulas (${activeCourseDueCount})`)}</span>
                </Button>
              )}

              {activeCourseCompleted && nextIncompleteCourse && (
                <Button
                  variant="secondary"
                  onClick={() => onOpenCourse(nextIncompleteCourse.course.id)}
                  className="px-3.5 py-2 text-xs sm:text-[13px] border-subtle text-ink-secondary hover:text-ink-primary"
                >
                  <span>{pick(`Start ${nextLocalized?.shortTitle ?? ''}`, `Mulai ${nextLocalized?.shortTitle ?? ''}`)}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>

          <div className="md:col-span-5 hidden sm:block">
            <CourseSpecimenArt
              courseId={activeFocus.course.id}
              accentColor={activeFocus.course.accentColor}
              variant="hero"
            />
          </div>
        </section>
      )}

      {showTodayCard && (
        <section
          aria-label={t('nav.studyPlan')}
          className={`${
            showContinueHero ? 'lg:col-span-4' : 'lg:col-span-12'
          } rounded-2xl bg-surface-panel border border-subtle p-5 flex flex-col justify-between gap-4`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase tracking-wider text-ink-muted">
              <span className="inline-flex items-center gap-2">
                <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{pick('Today', 'Hari Ini')}</span>
              </span>
              {timerActive && (
                <span className="text-[var(--course-accent)] tabular-nums">
                  {formatSecondsClock(timerRemainingSeconds)}
                </span>
              )}
            </div>

            <div className="text-xs font-mono tabular-nums space-y-2 text-ink-muted">
              <div className="flex items-center justify-between">
                <span>{pick('Focused', 'Fokus')}</span>
                <span className="text-ink-primary">
                  {todayFocusedMinutes}m
                  {isPlannerConfigured ? ` / ${dailyMinutes}m` : ''}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{pick('Sessions', 'Sesi')}</span>
                <span className="text-ink-primary">
                  {todayCompletedCount}/{todayTotalBlocks}
                </span>
              </div>
              {nextTodayBlockTitle && (
                <div className="text-ink-secondary truncate pt-1.5 border-t border-subtle">
                  {nextTodayBlockTitle}
                </div>
              )}
            </div>
          </div>

          <Button
            variant="secondary"
            data-testid="home-open-planner-btn"
            onClick={onOpenPlanner}
            className="w-full justify-center py-2 border-subtle"
          >
            <Timer className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            <span>{timerActive ? pick('View Active Session', 'Lihat Sesi Aktif') : t('nav.openStudyPlan')}</span>
          </Button>
        </section>
      )}
    </div>
  );
});

import { memo } from 'react';
import { CalendarClock, Timer } from 'lucide-react';
import type { CourseCatalogEntry } from '../../types/course';
import { useLanguage } from '../../hooks/useLanguage';
import { formatSecondsClock } from '../../utils/formatClock';
import { Button } from '../ui/Button';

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
  showTodayCard: boolean;
  timerActive: boolean;
  timerRemainingSeconds: number;
  todayFocusedMinutes: number;
  dailyMinutes: number;
  isPlannerConfigured: boolean;
  todayCompletedCount: number;
  todayTotalBlocks: number;
  nextTodayBlockTitle?: string;
  onOpenPlanner: () => void;
}

export const HomeActiveFocusRow = memo(function HomeActiveFocusRow({
  showTodayCard,
  timerActive,
  timerRemainingSeconds,
  todayFocusedMinutes,
  dailyMinutes,
  isPlannerConfigured,
  todayCompletedCount,
  todayTotalBlocks,
  nextTodayBlockTitle,
  onOpenPlanner,
}: HomeActiveFocusRowProps) {
  const { t, pick } = useLanguage();
  if (!showTodayCard) return null;

  return (
    <section
      aria-label={t('nav.studyPlan')}
      className="rounded-xl bg-surface-panel border border-subtle px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-x-4 gap-y-1.5 flex-wrap min-w-0 text-xs font-mono tabular-nums text-ink-muted">
        <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-ink-secondary">
          <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{pick('Today', 'Hari Ini')}</span>
        </span>
        {timerActive && (
          <span className="font-semibold text-[var(--course-accent)]">
            {formatSecondsClock(timerRemainingSeconds)}
          </span>
        )}
        <span>
          {pick('Focused', 'Fokus')}{' '}
          <strong className="font-medium text-ink-primary">
            {todayFocusedMinutes}m{isPlannerConfigured ? ` / ${dailyMinutes}m` : ''}
          </strong>
        </span>
        <span>
          {pick('Sessions', 'Sesi')}{' '}
          <strong className="font-medium text-ink-primary">
            {todayCompletedCount}/{todayTotalBlocks}
          </strong>
        </span>
        {nextTodayBlockTitle && (
          <span className="text-ink-secondary truncate max-w-[260px]">
            {nextTodayBlockTitle}
          </span>
        )}
      </div>

      <Button
        variant="secondary"
        size="sm"
        data-testid="home-open-planner-btn"
        onClick={onOpenPlanner}
        className="shrink-0 py-1.5 px-3 border-subtle self-end sm:self-center"
      >
        <Timer className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
        <span>
          {timerActive
            ? pick('View Active Session', 'Lihat Sesi Aktif')
            : t('nav.openStudyPlan')}
        </span>
      </Button>
    </section>
  );
});

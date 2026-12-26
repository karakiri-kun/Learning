import { memo } from 'react';
import { ArrowRight, Flame, X } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
import type { FsrsDeckSummary, FsrsReviewQueueItem } from '../../types/fsrs';

const COURSE_BY_ID = new Map(COURSE_CATALOG.map((c) => [c.id, c]));

export interface ReviewNudgeStripProps {
  summary: FsrsDeckSummary;
  onLaunchReviewItem: (item: FsrsReviewQueueItem) => void;
  onOpenDrawer: () => void;
  onOpenWarmup?: () => void;
  onDismissTopItem?: (cardKey: string) => void;
}

/**
 * Ultra-slim one-line bar that only appears when reviews are actually due.
 * Zero pill clutter, zero repeated course rows — opens the full Review Drawer on demand.
 */
export const ReviewNudgeStrip = memo(function ReviewNudgeStrip({
  summary,
  onLaunchReviewItem,
  onOpenDrawer,
  onOpenWarmup,
  onDismissTopItem,
}: ReviewNudgeStripProps) {
  const { lang, pick } = useLanguage();
  const topItem = summary.queue[0];
  if (summary.totalDue <= 0 || !topItem) return null;

  const topCourse = COURSE_BY_ID.get(topItem.courseId);
  const topCourseLocalized = topCourse ? getLocalizedCourseText(topCourse, lang) : null;

  return (
    <section
      aria-label="Reviews due"
      data-testid="fsrs-retention-queue-card"
      className="rounded-xl bg-surface-panel/85 border border-subtle px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1 text-xs">
        <span className="font-mono font-semibold text-amber-300 tabular-nums shrink-0">
          {pick(
            `${summary.totalDue} ${summary.totalDue === 1 ? 'review' : 'reviews'} due`,
            `${summary.totalDue} ulasan jatuh tempo`
          )}
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-white/20 shrink-0">
          ·
        </span>
        <span className="hidden sm:inline text-ink-primary font-medium truncate">
          {topItem.title}
        </span>
        {topCourseLocalized && (
          <span className="hidden md:inline text-ink-muted shrink-0">
            ({topCourseLocalized.shortTitle})
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        {onOpenWarmup && (
          <button
            type="button"
            data-testid="fsrs-open-warmup-btn"
            onClick={onOpenWarmup}
            className="px-2.5 py-1.5 rounded-md text-xs font-medium text-ink-primary bg-surface-elevated border border-subtle hover:border-strong inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Flame className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>{pick('5-Min Warm-Up', 'Pemanasan 5 Menit')}</span>
          </button>
        )}
        <button
          type="button"
          data-testid="fsrs-open-review-drawer-btn"
          onClick={onOpenDrawer}
          className="px-2.5 py-1.5 rounded-md text-xs font-medium text-ink-secondary hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
        >
          {pick('View queue', 'Lihat antrean')}
        </button>
        <button
          type="button"
          data-testid="fsrs-launch-top-btn"
          onClick={() => onLaunchReviewItem(topItem)}
          className="px-3 py-1.5 rounded-md text-xs font-semibold text-surface-canvas bg-amber-300 hover:bg-amber-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <span>{pick('Review Now', 'Ulas Sekarang')}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        {onDismissTopItem && (
          <button
            type="button"
            data-testid="fsrs-dismiss-top-btn"
            onClick={() => onDismissTopItem(topItem.cardKey)}
            aria-label={pick('Dismiss this review', 'Hapus ulasan ini')}
            title={pick('Remove from review queue', 'Hapus dari antrean ulasan')}
            className="p-1.5 rounded-md text-ink-muted hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
});

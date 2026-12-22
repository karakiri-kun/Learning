import { memo, useEffect } from 'react';
import { ArrowRight, CheckCircle2, Clock, Crosshair, FileText, RotateCcw, X } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseCatalog';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
import type { CourseId } from '../../types/course';
import type { FsrsDeckSummary, FsrsReviewQueueItem } from '../../types/fsrs';

const COURSE_BY_ID = new Map(COURSE_CATALOG.map((c) => [c.id, c]));

interface ReviewNudgeStripProps {
  summary: FsrsDeckSummary;
  onLaunchReviewItem: (item: FsrsReviewQueueItem) => void;
  onOpenDrawer: () => void;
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
      className="rounded-xl bg-[var(--surface-panel)]/85 border border-[var(--border-subtle)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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
        <span className="hidden sm:inline text-[var(--text-primary)] font-medium truncate">
          {topItem.title}
        </span>
        {topCourseLocalized && (
          <span className="hidden md:inline text-[var(--text-muted)] shrink-0">
            ({topCourseLocalized.shortTitle})
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          type="button"
          data-testid="fsrs-open-review-drawer-btn"
          onClick={onOpenDrawer}
          className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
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
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
});

interface ReviewQueueDrawerProps {
  isOpen: boolean;
  summary: FsrsDeckSummary;
  onClose: () => void;
  onLaunchReviewItem: (item: FsrsReviewQueueItem) => void;
  onOpenSurgicalDrill: () => void;
  onOpenCalibrationCrib: () => void;
  onDismissItem?: (cardKey: string) => void;
  onSnoozeItem?: (cardKey: string) => void;
  onPauseCourse?: (courseId: CourseId) => void;
  onRestoreCourse?: (courseId: CourseId) => void;
  onRestoreAllPaused?: () => void;
}

export const ReviewQueueDrawer = memo(function ReviewQueueDrawer({
  isOpen,
  summary,
  onClose,
  onLaunchReviewItem,
  onOpenSurgicalDrill,
  onOpenCalibrationCrib,
  onDismissItem,
  onSnoozeItem,
  onPauseCourse,
  onRestoreCourse,
  onRestoreAllPaused,
}: ReviewQueueDrawerProps) {
  const { lang, t, pick } = useLanguage();
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label={pick('Review Queue', 'Antrean Ulasan')}
        data-testid="review-queue-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[var(--surface-panel)] border-l border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="h-12 px-5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <span>{pick('Review Queue', 'Antrean Ulasan')}</span>
            <span className="font-mono text-[var(--text-muted)] tabular-nums">
              {summary.totalDue > 0 ? t('home.dueCount', { count: summary.totalDue }) : t('retention.allCaughtUp')}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Close review queue', 'Tutup antrean ulasan')}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {/* Quick review tools */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="fsrs-open-surgical-drill-btn"
              onClick={() => {
                onClose();
                onOpenSurgicalDrill();
              }}
              className="px-3 py-2.5 rounded-lg text-xs font-medium text-[var(--text-primary)] bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
              <span>{t('retention.weakSpotDrill')}</span>
            </button>
            <button
              type="button"
              data-testid="fsrs-open-calibration-crib-btn"
              onClick={() => {
                onClose();
                onOpenCalibrationCrib();
              }}
              className="px-3 py-2.5 rounded-lg text-xs font-medium text-[var(--text-primary)] bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
              <span>{pick('Weak Spots', 'Titik Lemah')}</span>
            </button>
          </div>

          {/* Course Pause Pills */}
          {onPauseCourse && Object.keys(summary.byCourse).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(Object.entries(summary.byCourse) as Array<[CourseId, NonNullable<FsrsDeckSummary['byCourse'][CourseId]>]>).map(
                ([courseId, health]) => {
                  const course = COURSE_BY_ID.get(courseId);
                  const shortTitle = course ? getLocalizedCourseText(course, lang).shortTitle : courseId;
                  const count = health.dueCount > 0 ? health.dueCount : health.trackedCount;
                  return (
                    <button
                      key={courseId}
                      type="button"
                      data-testid="fsrs-pause-course-btn"
                      onClick={() => onPauseCourse(courseId)}
                      title={pick(`Pause all ${shortTitle} reviews`, `Jeda semua ulasan ${shortTitle}`)}
                      className="px-2 py-1 rounded-md text-[11px] font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-[var(--border-subtle)] inline-flex items-center gap-1 transition-colors"
                    >
                      <span>{pick(`Pause ${shortTitle}`, `Jeda ${shortTitle}`)}</span>
                      <span className="font-mono text-[var(--text-muted)] tabular-nums">({count})</span>
                      <X className="w-3 h-3 text-[var(--text-muted)]" aria-hidden="true" />
                    </button>
                  );
                }
              )}
            </div>
          )}

          {/* Queue List */}
          {summary.queue.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                <span>{pick('Up next', 'Berikutnya')}</span>
                <span>{summary.avgRetrievabilityPct}% {pick('avg recall', 'rata-rata ingatan')}</span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/55 overflow-hidden">
                {summary.queue.map((item) => {
                  const course = COURSE_BY_ID.get(item.courseId);
                  return (
                    <div
                      key={item.cardKey}
                      className="flex items-center gap-1 px-2 py-1 hover:bg-white/[0.04] transition-colors group"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onLaunchReviewItem(item);
                        }}
                        className="flex-1 min-w-0 px-1.5 py-2 flex items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            {(course ? getLocalizedCourseText(course, lang).shortTitle : item.courseId)} · {item.statusLabel}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-[11px] font-mono tabular-nums ${
                            item.isDue || item.retrievabilityPct < 80
                              ? 'text-amber-300'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {item.retrievabilityPct}%
                        </span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {onSnoozeItem && (
                          <button
                            type="button"
                            data-testid="fsrs-snooze-item-btn"
                            onClick={() => onSnoozeItem(item.cardKey)}
                            title={pick('Snooze 7 days', 'Tunda 7 hari')}
                            aria-label={pick('Snooze 7 days', 'Tunda 7 hari')}
                            className="px-1.5 py-1 rounded text-[11px] font-mono text-[var(--text-muted)] hover:text-amber-200 hover:bg-white/[0.08] transition-colors"
                          >
                            +7d
                          </button>
                        )}
                        {onDismissItem && (
                          <button
                            type="button"
                            data-testid="fsrs-dismiss-item-btn"
                            onClick={() => onDismissItem(item.cardKey)}
                            title={pick('Remove from review queue', 'Hapus dari antrean ulasan')}
                            aria-label={pick('Remove from review queue', 'Hapus dari antrean ulasan')}
                            className="p-1 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.08] transition-colors"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                        {!onSnoozeItem && !onDismissItem && (
                          <ArrowRight
                            className="w-3.5 h-3.5 mr-1 text-[var(--text-muted)] group-hover:text-white group-hover:translate-x-0.5 transition-all"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/40 p-5 text-center space-y-1.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 mx-auto" aria-hidden="true" />
              <p className="text-xs font-medium text-[var(--text-primary)]">{t('retention.allCaughtUp')}</p>
              <p className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
                <Clock className="w-3 h-3" aria-hidden="true" />
                <span>{summary.totalTracked} {pick('items tracked', 'item dipantau')}</span>
              </p>
            </div>
          )}

          {/* Quiet Paused / Restore Footer */}
          {(summary.suspendedCount ?? 0) > 0 && (
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span className="font-mono tabular-nums">
                  {summary.suspendedCount} {pick('paused', 'dijeda')}
                </span>
                {onRestoreAllPaused && (
                  <button
                    type="button"
                    data-testid="fsrs-restore-paused-btn"
                    onClick={onRestoreAllPaused}
                    className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-white transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{pick('Restore all', 'Pulihkan semua')}</span>
                  </button>
                )}
              </div>
              {onRestoreCourse && summary.suspendedByCourse && (
                <div className="flex flex-wrap gap-1.5">
                  {(Object.entries(summary.suspendedByCourse) as Array<[CourseId, number]>)
                    .filter(([, count]) => count > 0)
                    .map(([courseId, count]) => {
                      const course = COURSE_BY_ID.get(courseId);
                      const shortTitle = course ? getLocalizedCourseText(course, lang).shortTitle : courseId;
                      return (
                        <button
                          key={courseId}
                          type="button"
                          onClick={() => onRestoreCourse(courseId)}
                          className="px-2 py-0.5 rounded text-[11px] text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-[var(--border-subtle)] inline-flex items-center gap-1 transition-colors"
                        >
                          <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>{shortTitle}</span>
                          <span className="font-mono text-[var(--text-muted)] tabular-nums">({count})</span>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
});

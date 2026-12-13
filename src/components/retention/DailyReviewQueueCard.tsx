import { memo } from 'react';
import { ArrowRight, Brain, CheckCircle2, Clock, Crosshair, FileText } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseCatalog';
import type { CourseId } from '../../types/course';
import type { FsrsDeckSummary, FsrsReviewQueueItem } from '../../types/fsrs';

interface DailyReviewQueueCardProps {
  summary: FsrsDeckSummary;
  compact?: boolean;
  onLaunchReviewItem: (item: FsrsReviewQueueItem) => void;
  onOpenCalibrationCrib?: (initialTab?: 'calibration' | 'crib') => void;
  onOpenSurgicalDrill?: () => void;
}

const COURSE_BY_ID = new Map(COURSE_CATALOG.map((c) => [c.id, c]));

function recallToneClasses(pct: number, isDue: boolean): string {
  if (isDue || pct < 80) {
    return 'text-amber-300 bg-amber-500/15 border-amber-500/30';
  }
  if (pct < 90) {
    return 'text-sky-300 bg-sky-500/15 border-sky-500/30';
  }
  return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30';
}

export const DailyReviewQueueCard = memo(function DailyReviewQueueCard({
  summary,
  compact = false,
  onLaunchReviewItem,
  onOpenCalibrationCrib,
  onOpenSurgicalDrill,
}: DailyReviewQueueCardProps) {
  const courseSummaries = Object.values(summary.byCourse).filter(
    (c): c is NonNullable<typeof c> => Boolean(c && c.trackedCount > 0)
  );
  const topItem = summary.queue[0];

  const hasTracked = summary.totalTracked > 0;
  if (!hasTracked) return null;

  // Compact single-row bar when everything is caught up
  if (compact && summary.totalDue === 0) {
    return (
      <section
        aria-label="Spaced Review"
        data-testid="fsrs-retention-queue-card"
        className="rounded-xl bg-[var(--surface-panel)]/65 border border-[var(--border-subtle)] px-4 py-3 flex items-center justify-between gap-3 flex-wrap"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium text-[var(--text-primary)]">
            Reviews caught up
          </span>
          <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
            · {summary.totalTracked} tracked · {summary.avgRetrievabilityPct}% avg recall
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onOpenCalibrationCrib && (
            <button
              type="button"
              data-testid="fsrs-open-calibration-crib-btn"
              onClick={() => onOpenCalibrationCrib('calibration')}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-[var(--border-subtle)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
              <span>Memory &amp; Weak Spots</span>
            </button>
          )}
          {onOpenSurgicalDrill && (
            <button
              type="button"
              data-testid="fsrs-open-surgical-drill-btn"
              onClick={onOpenSurgicalDrill}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-[var(--border-subtle)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
              <span>5-Question Weak-Spot Drill</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Spaced Review"
      data-testid="fsrs-retention-queue-card"
      className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0 text-violet-300">
            <Brain className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Due for Review
              </h2>
              {summary.totalDue > 0 ? (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 tabular-nums">
                  {summary.totalDue} due
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  All caught up
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
              {summary.totalTracked} tracked · {summary.avgRetrievabilityPct}% avg recall
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onOpenSurgicalDrill && (
            <button
              type="button"
              data-testid="fsrs-open-surgical-drill-btn"
              onClick={onOpenSurgicalDrill}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
              <span>5-Question Weak-Spot Drill</span>
            </button>
          )}
          {onOpenCalibrationCrib && (
            <button
              type="button"
              data-testid="fsrs-open-calibration-crib-btn"
              onClick={() => onOpenCalibrationCrib('calibration')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
              <span>Memory &amp; Weak Spots</span>
            </button>
          )}
          {topItem && (
            <button
              type="button"
              data-testid="fsrs-launch-top-btn"
              onClick={() => onLaunchReviewItem(topItem)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{topItem.isDue ? 'Review Now' : 'Practice Next Up'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Per-Course Memory Health Pills */}
      {courseSummaries.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          {courseSummaries.map((cs) => {
            const meta = COURSE_BY_ID.get(cs.courseId as CourseId);
            return (
              <div
                key={cs.courseId}
                className="px-2.5 py-1 rounded-md bg-white/[0.03] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-secondary)] flex items-center gap-2 tabular-nums"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: meta?.accentColor ?? '#a78bfa' }}
                />
                <span>{meta?.shortTitle ?? cs.courseId}</span>
                <span className="text-[var(--text-primary)] font-semibold">
                  {cs.avgRetrievabilityPct}%
                </span>
                {cs.dueCount > 0 && (
                  <span className="text-amber-300">({cs.dueCount} due)</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Priority Queue Rows */}
      {summary.queue.length > 0 && (
        <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-black/20 overflow-hidden">
          {summary.queue.slice(0, 5).map((item) => {
            const course = COURSE_BY_ID.get(item.courseId);
            return (
              <button
                key={item.cardKey}
                type="button"
                onClick={() => onLaunchReviewItem(item)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] transition-colors group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: course?.accentColor ?? '#a78bfa' }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {course?.shortTitle ?? item.courseId} · {item.subtitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                    <Clock className="w-3 h-3 opacity-70" aria-hidden="true" />
                    {item.statusLabel}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-mono font-semibold tabular-nums ${recallToneClasses(
                      item.retrievabilityPct,
                      item.isDue
                    )}`}
                  >
                    {item.retrievabilityPct}%
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-all"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
});

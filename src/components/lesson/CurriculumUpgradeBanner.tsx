import { Fragment, memo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CurriculumUpgradeRecommendation,
  ReconciledUpgradeReport,
  ResolvedCurriculumUpgradeRecommendation,
} from '../../types/workbench';

interface CurriculumUpgradeBannerProps {
  report: ReconciledUpgradeReport;
  isMinimized?: boolean;
  onToggleMinimize?: () => void;
  onApplyRecommendation: (recommendation: CurriculumUpgradeRecommendation) => void;
  onDismiss: () => void;
}

function getKindBadge(rec: ResolvedCurriculumUpgradeRecommendation): {
  label: string;
  className: string;
} {
  if (rec.verified) {
    return {
      label: 'Verified',
      className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    };
  }
  if (rec.kind === 'mastery-gate') {
    return {
      label: 'Mastery Gate',
      className: 'bg-[var(--course-accent)]/15 text-[var(--course-accent)] border-[var(--course-accent)]/40',
    };
  }
  if (rec.kind === 'redo-step') {
    return {
      label: 'Re-verify Step',
      className: 'bg-[var(--course-accent)]/15 text-[var(--course-accent)] border-[var(--course-accent)]/35',
    };
  }
  if (rec.kind === 'new-lesson') {
    return {
      label: 'New Topic',
      className: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    };
  }
  return {
    label: 'Updated Concept',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  };
}

function renderInlineCodeText(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[11px] text-ink-primary bg-surface-overlay border border-strong px-1 py-0.5 rounded"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export const CurriculumUpgradeBanner = memo(function CurriculumUpgradeBanner({
  report,
  isMinimized = false,
  onToggleMinimize,
  onApplyRecommendation,
  onDismiss,
}: CurriculumUpgradeBannerProps) {
  const isMandatoryObligation = !report.manualPreview && !report.allSatisfied;
  const canDismiss = Boolean(report.manualPreview || report.allSatisfied);
  const progressPct =
    report.totalCount > 0 ? Math.round((report.verifiedCount / report.totalCount) * 100) : 100;

  const hasRetractionNotice =
    !report.manualPreview &&
    ((report.retractedLessonIds && report.retractedLessonIds.length > 0) ||
      typeof report.retractedFromLessonId === 'number');

  // Compact persistent bar when minimized while unverified obligations still remain
  if (isMinimized && isMandatoryObligation) {
    return (
      <section
        data-testid="curriculum-upgrade-minimized"
        aria-label="Pending curriculum verification checklist"
        className="rounded-md bg-amber-950/30 border border-amber-500/45 px-3 py-2 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium text-ink-primary truncate">
            v{report.toVersion} Check:{' '}
            <span className="font-mono text-amber-300">
              {report.verifiedCount}/{report.totalCount} verified
            </span>
            <span className="text-[11px] font-mono text-ink-muted">
              {' '}
              · {report.remainingCount} left
            </span>
            {hasRetractionNotice && (
              <span
                data-testid="curriculum-retraction-notice"
                className="text-[11px] text-amber-200/85 ml-1.5"
              >
                · Completion bar retracted until mastery verified (scores preserved)
              </span>
            )}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMinimize}
          className="px-2 py-1 text-[11px] font-semibold rounded-[4px] bg-amber-950/45 hover:bg-amber-900/45 text-amber-200 border border-amber-500/35 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
        >
          <span>Show checklist</span>
          <ChevronDown className="w-3 h-3" aria-hidden="true" />
        </button>
      </section>
    );
  }

  const isCompletedCelebration = !report.manualPreview && report.allSatisfied;

  return (
    <section
      data-testid="curriculum-upgrade-banner"
      aria-label={report.headline}
      className={`rounded-md p-3.5 space-y-3 border ${
        isCompletedCelebration
          ? 'bg-emerald-950/30 border-emerald-500/45'
          : 'bg-surface-elevated border-[var(--course-accent)]/45'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1 flex-1">
          <div
            className={`flex items-center gap-1.5 text-[11px] font-mono font-semibold ${
              isCompletedCelebration ? 'text-emerald-400' : 'text-[var(--course-accent)]'
            }`}
          >
            {isCompletedCelebration ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : isMandatoryObligation ? (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isCompletedCelebration
                ? `All v${report.toVersion} curriculum checks verified`
                : report.headline}
            </span>
          </div>
          {!hasRetractionNotice && (
            <p className="text-xs leading-relaxed text-ink-secondary">
              {isCompletedCelebration
                ? 'Every required curriculum update and mastery check in your checklist has been verified.'
                : renderInlineCodeText(report.summary)}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isMandatoryObligation && onToggleMinimize && (
            <button
              type="button"
              onClick={onToggleMinimize}
              aria-label="Minimize verification checklist"
              title="Minimize checklist (stays active until verified)"
              className="px-2 py-1 rounded-[4px] text-[11px] font-medium text-ink-muted hover:text-white hover:bg-surface-interactive transition-colors flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              <span>Minimize</span>
              <ChevronUp className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
          {canDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={
                isCompletedCelebration
                  ? 'Clear completed upgrade checklist'
                  : 'Close What is new preview'
              }
              title={isCompletedCelebration ? 'Done' : 'Close'}
              className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-white hover:bg-surface-interactive transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Explicit Retraction Notice for Previous-Version Learners (single source, no duplicate summary) */}
      {hasRetractionNotice && (
        <div
          data-testid="curriculum-retraction-notice"
          className="rounded-[4px] bg-amber-950/30 border border-amber-500/40 px-3 py-2 text-xs leading-relaxed text-amber-200/95"
        >
          <span className="font-mono font-semibold text-amber-300">
            Completion Bar Retracted:{' '}
          </span>
          {report.retractedLessonIds && report.retractedLessonIds.length > 0 ? (
            <span>
              {report.retractedLessonIds.length} previously marked{' '}
              {report.retractedLessonIds.length === 1 ? 'topic' : 'topics'} (L
              {report.retractedLessonIds.join(', L')}) were locked under the v4 Mastery Gate
              Standard. Your historical mastery scores, drill history, and compiler error metrics
              were preserved.
            </span>
          ) : (
            <span>
              Topic {report.retractedFromLessonId} was locked until prior Mastery Gates pass. All
              your historical mastery scores and compiler metrics were preserved.
            </span>
          )}
        </div>
      )}

      {/* Live Verification Progress Bar */}
      {report.totalCount > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono tabular-nums">
            <span className={isCompletedCelebration ? 'text-emerald-400' : 'text-amber-300'}>
              {report.verifiedCount}/{report.totalCount} verified with rustc
            </span>
            <span className="text-[var(--text-muted)]">
              {report.remainingCount === 0
                ? '100% proven'
                : 'Clicking a button loads it — only rustc pass clears it'}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Curriculum v3 upgrade verification progress"
            className="h-1.5 w-full rounded-full bg-surface-canvas border border-subtle overflow-hidden"
          >
            <div
              className={`h-full transition-all duration-300 ${
                report.allSatisfied ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {report.recommendations.length > 0 && (
        <ul className="space-y-2">
          {report.recommendations.map((rec) => {
            const badge = getKindBadge(rec);
            const isRedo = rec.kind === 'redo-step';
            return (
              <li
                key={rec.id}
                data-testid={`upgrade-item-${rec.id}`}
                data-verified={rec.verified ? 'true' : 'false'}
                className={`rounded p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border ${
                  rec.verified
                    ? 'bg-emerald-500/[0.04] border-emerald-500/30'
                    : 'bg-surface-panel border-subtle'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap inline-flex items-center gap-1 ${badge.className}`}
                    >
                      {rec.verified && (
                        <CheckCircle2 className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{badge.label}</span>
                    </span>
                    {rec.microSkillCode && (
                      <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-surface-overlay border border-strong text-ink-primary whitespace-nowrap">
                        {rec.microSkillCode}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-ink-primary">{rec.title}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {renderInlineCodeText(rec.reason)}
                  </p>
                  <div
                    className={`text-[11px] font-mono ${
                      rec.verified
                        ? 'text-emerald-400'
                        : rec.status === 'in-progress'
                          ? 'text-sky-300'
                          : 'text-amber-300/90'
                    }`}
                  >
                    Status: {rec.progressLabel}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onApplyRecommendation(rec)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-[4px] border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                    rec.verified
                      ? 'bg-surface-elevated hover:bg-surface-interactive text-ink-secondary hover:text-white border-strong'
                      : 'bg-surface-overlay hover:bg-[var(--course-accent)] text-ink-primary hover:text-white border-strong hover:border-[var(--course-accent)]'
                  }`}
                >
                  {isRedo ? (
                    <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>{rec.verified ? 'Revisit' : rec.actionLabel}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
});

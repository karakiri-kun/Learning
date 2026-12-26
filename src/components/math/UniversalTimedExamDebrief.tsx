import { memo, useState } from 'react';
import {
  AlertTriangle, BookmarkPlus, CheckCircle2, ChevronDown, ChevronUp, RotateCcw, XCircle,
} from 'lucide-react';
import type { UniversalExamGradeResult } from '../../utils/diagnostics/universalExamEngine';
import { formatSecondsClock } from '../../utils/planner/plannerDateAndDefaults';
import { MathInlineText } from './MathInlineText';

export interface UniversalTimedExamDebriefProps {
  readonly gradeResult: UniversalExamGradeResult;
  readonly sentMissedCount: number | null;
  readonly onSendAllMissed: () => void;
  readonly onNewExam: () => void;
  readonly onClose: () => void;
}

export const UniversalTimedExamDebrief = memo(function UniversalTimedExamDebrief({
  gradeResult,
  sentMissedCount,
  onSendAllMissed,
  onNewExam,
  onClose,
}: UniversalTimedExamDebriefProps) {
  const [expandedMissed, setExpandedMissed] = useState<Record<string, boolean>>({});

  return (
    <div data-testid="timed-exam-debrief" className="space-y-5">
      {/* Score & Time Summary */}
      <div className="rounded-xl border border-subtle bg-surface-canvas p-4 flex items-center justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {gradeResult.passedExam ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> PASS (&ge;{gradeResult.passThresholdPct}%)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <XCircle className="w-3 h-3" aria-hidden="true" /> NEEDS REVIEW
              </span>
            )}
            <span className="text-xs font-mono text-ink-muted tabular-nums">
              {gradeResult.passedCount}/{gradeResult.totalCount} correct
            </span>
          </div>
          <div className="text-xs text-ink-secondary font-mono tabular-nums">
            Total: {formatSecondsClock(gradeResult.totalElapsedSeconds)} · Median: {formatSecondsClock(gradeResult.medianQuestionSeconds)}/Q · Target: {formatSecondsClock(gradeResult.targetPaceSeconds)}/Q
          </div>
        </div>

        <div
          data-testid="timed-exam-score-pct"
          className="text-3xl font-bold font-mono tabular-nums"
          style={{ color: gradeResult.passedExam ? 'var(--tone-ok)' : 'var(--course-accent)' }}
        >
          {gradeResult.scorePct}%
        </div>
      </div>

      {/* Per-Module Accuracy Bars */}
      <div className="space-y-2">
        <div className="text-xs font-mono uppercase tracking-wider text-ink-muted">
          Module Accuracy Breakdown (Weakest First)
        </div>
        <div className="space-y-2">
          {gradeResult.moduleBreakdown.map((m) => (
            <div key={m.moduleId} className="rounded-lg border border-subtle bg-surface-canvas/60 px-3 py-2 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink-primary font-medium truncate">
                  <span className="font-mono text-ink-muted mr-1.5">{String(m.moduleNumber).padStart(2, '0')}</span>
                  {m.moduleShortTitle}
                </span>
                <span className={`font-mono tabular-nums ${m.accuracyPct >= 70 ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {m.passed}/{m.total} ({m.accuracyPct}%)
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full rounded-full ${m.accuracyPct >= 70 ? '' : 'bg-amber-400'}`}
                  style={m.accuracyPct >= 70 ? { width: `${m.accuracyPct}%`, backgroundColor: 'var(--tone-ok)' } : { width: `${m.accuracyPct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Time-Stall Outlier Callouts */}
      {gradeResult.timeOutliers.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Time-Stall Outliers ({gradeResult.timeOutliers.length})</span>
          </div>
          <div className="space-y-1.5">
            {gradeResult.timeOutliers.map((o) => (
              <div key={o.itemId} className="flex items-center justify-between gap-2 text-xs text-amber-100/90">
                <span className="truncate">{o.title}</span>
                <span className="font-mono tabular-nums shrink-0">
                  {formatSecondsClock(o.elapsedSeconds)} ({o.outlierReason === 'both' ? 'median + pace' : o.outlierReason === 'median-spike' ? '>1.75× median' : '>2× pace'})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Missed Questions + 1-Click FSRS & Mistake Notebook Capture */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-xs font-mono uppercase tracking-wider text-ink-muted">
            Missed &amp; Skipped Questions ({gradeResult.missedItems.length})
          </div>
          {gradeResult.missedItems.length > 0 && (
            <button
              type="button"
              data-testid="timed-exam-send-missed-btn"
              disabled={sentMissedCount !== null}
              onClick={onSendAllMissed}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-opacity disabled:opacity-70 cursor-pointer ${sentMissedCount !== null ? 'bg-emerald-600' : ''}`}
              style={sentMissedCount !== null ? undefined : { backgroundColor: 'var(--course-accent)' }}
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {sentMissedCount !== null
                  ? `Sent ${sentMissedCount} to FSRS & Mistake Notebook`
                  : 'Send All Missed to FSRS & Mistake Notebook'}
              </span>
            </button>
          )}
        </div>

        {gradeResult.missedItems.length === 0 ? (
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-200">
            Clean sweep — zero missed questions on this timed run!
          </div>
        ) : (
          <div className="space-y-2">
            {gradeResult.missedItems.map((item) => {
              const open = Boolean(expandedMissed[item.itemId]);
              return (
                <div key={item.itemId} className="rounded-xl border border-subtle bg-surface-canvas/70 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedMissed((prev) => ({ ...prev, [item.itemId]: !prev[item.itemId] }))}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-ink-primary truncate">{item.title}</div>
                      <div className="text-[11px] font-mono text-ink-muted">
                        Topic {String(item.moduleNumber).padStart(2, '0')} · {item.answered ? `Your answer: ${item.userAnswer}` : 'Skipped'} · {formatSecondsClock(item.elapsedSeconds)}
                      </div>
                    </div>
                    {open ? <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" /> : <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />}
                  </button>

                  {open && (
                    <div className="px-3.5 pb-3.5 pt-1 border-t border-subtle space-y-2 text-xs">
                      <div className="text-ink-secondary"><MathInlineText text={item.prompt} /></div>
                      <div className="text-emerald-300 font-mono">
                        Correct Answer: <MathInlineText text={item.canonicalAnswer} />
                      </div>
                      {item.solutionSteps.length > 0 && (
                        <ol className="list-decimal pl-4 space-y-1 text-ink-secondary">
                          {item.solutionSteps.map((step, i) => (
                            <li key={i}><MathInlineText text={step} /></li>
                          ))}
                        </ol>
                      )}
                      <p className="text-ink-muted">{item.explanation}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-subtle">
        <button
          type="button"
          onClick={onNewExam}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-subtle bg-surface-canvas text-xs font-medium text-ink-secondary hover:text-ink-primary cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New Timed Exam</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--course-accent)' }}
        >
          Done
        </button>
      </div>
    </div>
  );
});

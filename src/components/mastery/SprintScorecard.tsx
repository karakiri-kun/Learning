import { memo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { formatCountdown } from '../../utils/masteryEngine';
import { InlineFormattedText } from '../InlineFormattedText';
import type {
  PredictQuestion,
  SprintRoundResult,
  SprintSummary,
} from '../../types/workbench';

interface SprintScorecardProps {
  sprintSummary: SprintSummary;
  sprintRounds: SprintRoundResult[];
  sprintDeck: PredictQuestion[];
  loadedSnippetId: string | null;
  onLoadIntoEditor: (code: string, title: string, id: string) => void;
  onDrillMissedProperties: () => void;
  onNewSprint: () => void;
}

export const SprintScorecard = memo(function SprintScorecard({
  sprintSummary,
  sprintRounds,
  sprintDeck,
  loadedSnippetId,
  onLoadIntoEditor,
  onDrillMissedProperties,
  onNewSprint,
}: SprintScorecardProps) {
  return (
    <article
      aria-label="Mastery Sprint Scorecard"
      className="p-3.5 rounded-md bg-surface-elevated border border-subtle space-y-4"
    >
      <div className="space-y-1.5">
        <div className="text-[11px] font-mono text-[var(--course-accent)]">
          Mastery Sprint Scorecard
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-ink-primary">
            {sprintSummary.gradeLabel}
          </h2>
          <span
            className={`text-lg font-mono font-semibold tabular-nums ${
              sprintSummary.accuracyPct >= 85
                ? 'text-emerald-400'
                : sprintSummary.accuracyPct >= 60
                  ? 'text-amber-300'
                  : 'text-red-300'
            }`}
          >
            {sprintSummary.accuracyPct}%
          </span>
        </div>
        <div className="text-xs font-mono tabular-nums text-ink-muted">
          {sprintSummary.correctCount}/{sprintSummary.totalCount} correct · Avg{' '}
          {sprintSummary.avgSecondsPerRound}s/round · Total{' '}
          {formatCountdown(sprintSummary.totalElapsedSec)}
        </div>
      </div>

      {sprintSummary.missedProperties.length > 0 && (
        <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30 space-y-2">
          <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Missed Rust Properties ({sprintSummary.missedProperties.length})
            </span>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-ink-primary">
            {sprintSummary.missedProperties.map((prop) => (
              <li key={prop.questionId} className="space-y-0.5">
                <div className="font-medium text-white">
                  <InlineFormattedText text={prop.title} />{' '}
                  <span className="font-mono text-[11px] text-amber-300">
                    ({prop.specRefs.join(', ')}
                    {prop.timedOut ? ' · Timed out' : ''})
                  </span>
                </div>
                <p className="text-ink-secondary">
                  <InlineFormattedText text={prop.propertyTakeaway} />
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Round Breakdown */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-mono text-ink-muted">Round Breakdown</div>
        <ul className="space-y-1.5">
          {sprintRounds.map((round, i) => {
            const qObj = sprintDeck.find((item) => item.id === round.questionId);
            return (
              <li
                key={`${round.questionId}-${i}`}
                className="px-2.5 py-2 rounded bg-surface-panel border border-subtle flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {round.correct ? (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="w-3.5 h-3.5 text-red-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-ink-primary truncate">
                    <InlineFormattedText text={round.title} />
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    {round.timedOut ? 'Timeout' : `${round.elapsedSec}s`}
                  </span>
                  {qObj && (
                    <button
                      type="button"
                      onClick={() =>
                        onLoadIntoEditor(
                          qObj.code,
                          `Sprint: ${qObj.title}`,
                          qObj.id
                        )
                      }
                      className="text-[11px] font-medium text-[var(--course-accent)] hover:brightness-110 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                    >
                      {loadedSnippetId === qObj.id ? 'Loaded' : 'Load'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex items-center gap-2 flex-wrap pt-1">
        <button
          type="button"
          onClick={onDrillMissedProperties}
          className="tactile-primary flex-1 px-3 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
        >
          <span>
            {sprintSummary.missedQuestionIds.length > 0
              ? 'Drill Missed Properties'
              : 'Launch Multi-Lesson Drill'}
          </span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onNewSprint}
          className="px-3 py-2 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New Sprint</span>
        </button>
      </div>
    </article>
  );
});

import { memo } from 'react';
import {
  ArrowRight,
  Clock,
} from 'lucide-react';
import { DIFFICULTY_META } from '../../data/masteryBank';
import { formatCountdown, resolveQuestionMicroSkill } from '../../utils/masteryEngine';
import { formatRustCode } from '../../utils/rustFormatter';
import { InlineFormattedText } from '../InlineFormattedText';
import type { PredictQuestion } from '../../types/workbench';

interface SprintRoundCardProps {
  question: PredictQuestion;
  roundIdx: number;
  totalRounds: number;
  remainingSec: number;
  selectedChoiceId: string | null;
  onSelectChoice: (choiceId: string) => void;
  onSubmitRound: () => void;
  onEndSprint: () => void;
}

export const SprintRoundCard = memo(function SprintRoundCard({
  question,
  roundIdx,
  totalRounds,
  remainingSec,
  selectedChoiceId,
  onSelectChoice,
  onSubmitRound,
  onEndSprint,
}: SprintRoundCardProps) {
  const kc = resolveQuestionMicroSkill(question);
  return (
    <article
      aria-label="Active Timed Sprint Round"
      className="p-3.5 rounded-md bg-surface-elevated border border-subtle space-y-3"
    >
      {/* Sprint HUD */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-mono tabular-nums text-[var(--course-accent)] flex items-center gap-1.5 flex-wrap">
          <span>
            Round {roundIdx + 1}/{totalRounds}
          </span>
          <span
            data-testid="sprint-round-kc-badge"
            className="px-1.5 py-0.5 rounded bg-surface-panel border border-strong text-[var(--course-accent)]"
          >
            {kc.code} · {kc.shortLabel}
          </span>
          <span>
            · L{question.lessons.join('+')} · {DIFFICULTY_META[question.difficulty].shortLabel}
          </span>
        </div>
        <div
          className={`flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums ${
            remainingSec <= 30 ? 'text-amber-300' : 'text-ink-primary'
          }`}
        >
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{formatCountdown(remainingSec)}</span>
          {remainingSec <= 30 && (
            <span className="text-[11px] font-sans font-medium">Low time</span>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-valuenow={roundIdx}
        aria-valuemin={0}
        aria-valuemax={totalRounds}
        aria-label="Sprint progress"
        className="h-1.5 w-full rounded-full bg-surface-canvas border border-subtle overflow-hidden"
      >
        <div
          className="h-full bg-[var(--course-accent)] transition-all duration-200"
          style={{
            width: `${Math.round((roundIdx / totalRounds) * 100)}%`,
          }}
        />
      </div>

      <h2 className="text-[14px] @2xl:text-[16px] font-semibold text-ink-primary leading-snug">
        <InlineFormattedText text={question.title} />
      </h2>

      <div className="grid grid-cols-1 @3xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-3.5 @3xl:gap-5 items-start">
        <div className="space-y-3 min-w-0">
          <pre className="p-3.5 @2xl:p-4 rounded bg-surface-canvas border border-subtle font-mono text-xs @2xl:text-[13px] leading-relaxed text-ink-primary whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
            {formatRustCode(question.code)}
          </pre>

          <p className="text-xs @2xl:text-[13px] leading-relaxed font-medium text-ink-secondary">
            <InlineFormattedText text={question.prompt} />
          </p>
        </div>

        <div className="space-y-3 min-w-0">
          <div role="radiogroup" aria-label="Sprint choices" className="space-y-2">
            {question.choices.map((choice, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isSelected = selectedChoiceId === choice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectChoice(choice.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-[4px] border text-xs @2xl:text-[13px] leading-relaxed transition-colors flex items-start gap-2.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                    isSelected
                      ? 'bg-surface-overlay border-[var(--course-accent)]/70 text-white'
                      : 'bg-surface-panel border-subtle text-ink-secondary hover:border-strong'
                  }`}
                >
                  <span className="font-mono text-[11px] font-semibold mt-0.5 shrink-0 text-[var(--course-accent)]">
                    {letter}.
                  </span>
                  <span className="flex-1 min-w-0">
                    <InlineFormattedText text={choice.label} />
                  </span>
                  <kbd
                    aria-hidden="true"
                    className="hidden sm:inline-flex items-center justify-center w-4 h-4 text-[11px] font-mono text-[var(--text-muted)] bg-surface-elevated border border-subtle rounded-[3px] shrink-0 mt-0.5"
                  >
                    {idx + 1}
                  </kbd>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center justify-end text-[11px] font-mono text-[var(--text-muted)]">
            <span>Keys 1–4 select · Enter submit</span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onEndSprint}
              className="px-2.5 py-1.5 text-xs text-ink-muted hover:text-white rounded-[4px] focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              End Sprint
            </button>

            <button
              type="button"
              disabled={!selectedChoiceId}
              onClick={onSubmitRound}
              className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 disabled:opacity-45 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              <span>
                {roundIdx + 1 >= totalRounds
                  ? 'Finish Sprint'
                  : 'Submit & Next'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
});

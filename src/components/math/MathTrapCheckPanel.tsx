import { memo } from 'react';
import { ArrowRight, HelpCircle, RefreshCw } from 'lucide-react';
import type { MathTrapCheck } from '../../types/course';
import { MathInlineText } from './MathInlineText';

interface MathTrapCheckPanelProps {
  trap: MathTrapCheck;
  selectedChoiceId: string | null;
  trapChecked: boolean;
  hasNextItem: boolean;
  diagnosticBug?: string;
  onSelectChoice: (choiceId: string) => void;
  onCheckTrap: () => void;
  onNextItem: () => void;
  onFreshVariation?: () => void;
}

export const MathTrapCheckPanel = memo(function MathTrapCheckPanel({
  trap,
  selectedChoiceId,
  trapChecked,
  hasNextItem,
  diagnosticBug,
  onSelectChoice,
  onCheckTrap,
  onNextItem,
  onFreshVariation,
}: MathTrapCheckPanelProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="text-xs font-mono text-amber-300 inline-flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Exam-Trap Rapid Check</span>
        </div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
          <MathInlineText text={trap.title} />
        </h2>
        <p data-testid="trap-statement-text" className="text-sm leading-relaxed text-[var(--text-secondary)]">
          <MathInlineText text={trap.statement} />
        </p>
      </div>

      <div className="space-y-2">
        {trap.choices.map((choice, idx) => {
          const isChosen = selectedChoiceId === choice.id;
          const isCorrect = choice.id === trap.correctChoiceId;
          let borderClass =
            'bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:border-white/25';
          if (trapChecked && isCorrect) {
            borderClass = 'bg-emerald-500/15 border-emerald-500 text-emerald-100';
          } else if (trapChecked && isChosen && !isCorrect) {
            borderClass = 'bg-amber-500/15 border-amber-500 text-amber-100';
          } else if (isChosen) {
            borderClass = 'bg-[var(--surface-interactive)] border-[var(--course-accent)] text-[var(--text-primary)]';
          }

          return (
            <button
              key={choice.id}
              type="button"
              data-testid={`trap-choice-${choice.id}`}
              onClick={() => onSelectChoice(choice.id)}
              className={`w-full text-left px-3.5 py-3 rounded-md border text-xs leading-relaxed transition-colors ${borderClass}`}
            >
              <kbd className="hidden sm:inline-block px-1 py-0.2 mr-2 rounded bg-white/[0.08] font-mono text-[10px] text-[var(--text-muted)]">
                {idx + 1}
              </kbd>
              <span className="font-mono text-[var(--text-muted)] mr-2 uppercase">
                {String.fromCharCode(65 + idx)}.
              </span>
              <span>
                <MathInlineText text={choice.label} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        {!(trapChecked && selectedChoiceId === trap.correctChoiceId) ? (
          <button
            type="button"
            data-testid="check-trap-btn"
            disabled={!selectedChoiceId}
            onClick={onCheckTrap}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="min-h-9 px-4 py-2 rounded-md hover:brightness-110 disabled:opacity-45 text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-all"
          >
            <span>Check Reasoning</span>
            <kbd className="hidden sm:inline px-1 py-0.2 rounded bg-black/25 text-[10px] font-mono">↵</kbd>
          </button>
        ) : (
          <span
            data-testid="check-trap-verified-badge"
            className="min-h-9 px-3 py-2 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            Verified ✓
          </span>
        )}
        {trapChecked && selectedChoiceId === trap.correctChoiceId && hasNextItem && (
          <button
            type="button"
            onClick={onNextItem}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="tactile-primary min-h-9 px-4 py-2 rounded-md hover:brightness-110 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all"
          >
            <span>Next Item</span>
            <kbd className="hidden sm:inline px-1 py-0.2 rounded bg-black/25 text-[10px] font-mono">N</kbd>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
        {trapChecked && onFreshVariation && (
          <button
            type="button"
            data-testid="trap-next-variation-btn"
            onClick={onFreshVariation}
            className="min-h-9 px-3.5 py-2 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fresh Trap Variation</span>
          </button>
        )}
      </div>

      {trapChecked && (
        <div
          data-testid="trap-feedback-box"
          className={`p-4 rounded-md border text-xs space-y-2 ${
            selectedChoiceId === trap.correctChoiceId
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-100'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-100'
          }`}
        >
          <div className="font-semibold">
            {selectedChoiceId === trap.correctChoiceId
              ? 'Correct — trap avoided.'
              : 'Caught by the exam trap — review the invariant below.'}
          </div>
          {diagnosticBug && selectedChoiceId !== trap.correctChoiceId && (
            <p className="text-amber-200 font-medium leading-relaxed">
              Why that option failed: <MathInlineText text={diagnosticBug} />
            </p>
          )}
          <p className="text-[var(--text-secondary)] leading-relaxed">
            <MathInlineText text={trap.explanation} />
          </p>
          <p className="pt-1.5 border-t border-white/10 font-mono text-xs text-emerald-300">
            Exam Rule: <MathInlineText text={trap.examRule} />
          </p>
        </div>
      )}
    </div>
  );
});

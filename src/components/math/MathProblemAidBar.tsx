import { memo } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Lightbulb,
  RefreshCw,
  Sigma,
  Sparkles,
} from 'lucide-react';

interface MathProblemAidBarProps {
  formulasCount: number;
  showFormulas: boolean;
  onToggleFormulas: () => void;
  hasSetupCheck: boolean;
  showSetupCheck: boolean;
  onToggleSetupCheck: () => void;
  showStepCheck: boolean;
  onToggleStepCheck: () => void;
  nextHintLabel: string | null;
  hasExpandedHints: boolean;
  allStepsRevealed: boolean;
  onAdvanceHint: () => void;
  onHideHints: () => void;
  onRevealAllSteps: () => void;
  hasProceduralVariation: boolean;
  onGenerateVariation: () => void;
}

/**
 * Single quiet hairline aid strip below the answer form so learners enter a calm
 * problem stage first and open formulas, setup checks, hints, or variations on demand.
 */
export const MathProblemAidBar = memo(function MathProblemAidBar({
  formulasCount,
  showFormulas,
  onToggleFormulas,
  hasSetupCheck,
  showSetupCheck,
  onToggleSetupCheck,
  showStepCheck,
  onToggleStepCheck,
  nextHintLabel,
  hasExpandedHints,
  allStepsRevealed,
  onAdvanceHint,
  onHideHints,
  onRevealAllSteps,
  hasProceduralVariation,
  onGenerateVariation,
}: MathProblemAidBarProps) {
  return (
    <div
      data-testid="math-problem-aid-bar"
      className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-x-2.5 gap-y-2 flex-wrap text-xs"
    >
      <div className="flex items-center gap-x-2.5 gap-y-2 flex-wrap">
        {nextHintLabel && (
          <button
            type="button"
            data-testid="math-scaffold-advance-btn"
            onClick={onAdvanceHint}
            className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-white transition-colors whitespace-nowrap"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{nextHintLabel}</span>
            <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" aria-hidden="true" />
          </button>
        )}

        {hasExpandedHints && (
          <button
            type="button"
            onClick={onHideHints}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
          >
            Hide hints
          </button>
        )}

        {formulasCount > 0 && (
          <button
            type="button"
            data-testid="math-lab-topic-formulas-toggle"
            aria-expanded={showFormulas}
            onClick={onToggleFormulas}
            className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              showFormulas
                ? 'font-medium text-white'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sigma
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span>Formulas ({formulasCount})</span>
          </button>
        )}

        {hasSetupCheck && (
          <button
            type="button"
            data-testid="math-setup-check-toggle"
            aria-expanded={showSetupCheck}
            onClick={onToggleSetupCheck}
            className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              showSetupCheck
                ? 'font-medium text-white'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>Check setup</span>
          </button>
        )}

        <button
          type="button"
          data-testid="math-socratic-step-toggle"
          aria-expanded={showStepCheck}
          onClick={onToggleStepCheck}
          className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            showStepCheck
              ? 'font-medium text-white'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" aria-hidden="true" />
          <span>Step check</span>
        </button>

        {hasProceduralVariation && (
          <button
            type="button"
            data-testid="lab-fresh-variation-btn"
            onClick={onGenerateVariation}
            className="inline-flex items-center gap-1.5 text-[var(--text-muted)] hover:text-emerald-300 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Variation</span>
          </button>
        )}
      </div>

      {!allStepsRevealed && (
        <button
          type="button"
          data-testid="toggle-worked-solution-btn"
          onClick={onRevealAllSteps}
          className="ml-auto inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
        >
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reveal steps</span>
        </button>
      )}
    </div>
  );
});

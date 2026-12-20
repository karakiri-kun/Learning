import { memo } from 'react';
import { ArrowRight, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { MathInlineText } from './MathInlineText';

export interface CramDrillAnswerFeedback {
  readonly isCorrect: boolean;
  readonly chosenChoiceId?: string;
  readonly submittedNumericText?: string;
  readonly prevMasteryPct: number;
  readonly nextMasteryPct: number;
  readonly diagnosticBug?: string;
  readonly escalatedTier: boolean;
  readonly newlyMasteredConcept: boolean;
}

interface CramDrillFeedbackCardProps {
  readonly feedback: CramDrillAnswerFeedback;
  readonly conceptShortTag: string;
  readonly stepByStepSolution: readonly string[];
  readonly stageMastered?: boolean;
  readonly onAnotherVariation: () => void;
  readonly onNextAdaptive: () => void;
}

export const CramDrillFeedbackCard = memo(function CramDrillFeedbackCard({
  feedback,
  conceptShortTag,
  stepByStepSolution,
  stageMastered = false,
  onAnotherVariation,
  onNextAdaptive,
}: CramDrillFeedbackCardProps) {
  return (
    <div
      data-testid="cram-drill-feedback"
      className={`rounded-lg border p-3.5 space-y-3 text-[13px] leading-relaxed ${
        feedback.isCorrect
          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-100'
          : 'bg-amber-500/10 border-amber-500/35 text-amber-100'
      }`}
    >
      <div className="flex items-start gap-2">
        {feedback.isCorrect ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        ) : (
          <XCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        )}
        <div className="space-y-2 min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="font-semibold">
              {feedback.isCorrect
                ? feedback.newlyMasteredConcept
                  ? `${conceptShortTag} mastered (≥ 90%)!`
                  : feedback.escalatedTier
                    ? 'Spot on — difficulty escalated to the next tier!'
                    : 'Spot on!'
                : 'Not quite — mastery recalibrated & a fresh variation is queued!'}
            </span>
            <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              Mastery {feedback.prevMasteryPct}% → {feedback.nextMasteryPct}%
            </span>
          </div>

          {feedback.diagnosticBug && (
            <p className="text-xs text-amber-200 font-medium">
              Why your answer missed: <MathInlineText text={feedback.diagnosticBug} />
            </p>
          )}

          <ol className="list-decimal pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
            {stepByStepSolution.map((line, i) => (
              <li key={i}>
                <MathInlineText text={line} />
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-white/[0.08]">
        <button
          type="button"
          data-testid="cram-drill-same-again-btn"
          onClick={onAnotherVariation}
          className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.10] inline-flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Another Variation of {conceptShortTag}</span>
        </button>
        <button
          type="button"
          data-testid="cram-drill-next-btn"
          onClick={onNextAdaptive}
          style={
            stageMastered
              ? undefined
              : { backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }
          }
          className={
            stageMastered
              ? 'ml-auto px-3.5 py-1.5 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.06] hover:bg-white/[0.11] inline-flex items-center gap-1.5 transition-colors'
              : 'ml-auto px-4 py-1.5 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5'
          }
        >
          <span>{stageMastered ? 'Extra Practice (Optional)' : 'Next Adaptive Rep'}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});

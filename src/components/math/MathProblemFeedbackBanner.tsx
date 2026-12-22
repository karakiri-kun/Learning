import { ArrowLeft, ArrowRight, CheckCircle2, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import type { MathConfidenceRating, MathMasteryTier } from '../../types/course';
import type { MathVerificationResult } from '../../utils/math/mathAnswerVerifier';
import { MathMasteryConfidenceBar } from './MathMasteryConfidenceBar';
import { MathInlineText } from './MathInlineText';

interface MathProblemFeedbackBannerProps {
  verification: MathVerificationResult;
  itemId: string;
  itemTitle: string;
  tier: MathMasteryTier;
  confidenceRating?: MathConfidenceRating;
  hasProceduralFamily: boolean;
  hasNextItem: boolean;
  backLabel?: string;
  onGenerateVariation: () => void;
  onNextItem: () => void;
  onBack?: () => void;
  onSoloRetry: () => void;
  onSetConfidence?: (itemId: string, rating: MathConfidenceRating) => void;
  onAskCoach?: (prompt: string) => void;
}

export function MathProblemFeedbackBanner({
  verification,
  itemId,
  itemTitle,
  tier,
  confidenceRating,
  hasProceduralFamily,
  hasNextItem,
  backLabel,
  onGenerateVariation,
  onNextItem,
  onBack,
  onSoloRetry,
  onSetConfidence,
  onAskCoach,
}: MathProblemFeedbackBannerProps) {
  return (
    <div
      data-testid="math-verification-feedback"
      data-passed={verification.passed ? 'true' : 'false'}
      className={`p-4 rounded-xl border text-[13px] space-y-2 ${
        verification.passed
          ? 'animate-pop bg-emerald-500/12 border-emerald-500/40 text-emerald-100'
          : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 font-semibold">
        <span className="flex items-start gap-1.5 min-w-0 flex-1">
          {verification.passed ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{verification.feedback}</span>
        </span>
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          {hasProceduralFamily && (
            <button
              type="button"
              data-testid="math-feedback-fresh-variation-btn"
              onClick={onGenerateVariation}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Drill Fresh Variation</span>
            </button>
          )}
          {verification.passed && hasNextItem && (
            <button
              type="button"
              data-testid="math-next-item-btn"
              onClick={onNextItem}
              style={{
                backgroundColor: 'var(--course-accent)',
                color: 'var(--course-accent-fg)',
              }}
              className="tactile-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md hover:brightness-110 text-xs font-semibold whitespace-nowrap transition-all"
            >
              <span>Next</span>
              <kbd className="hidden sm:inline px-1 py-0.2 rounded bg-black/25 text-[11px] font-mono">N</kbd>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {verification.passed && !hasNextItem && onBack && (
            <button
              type="button"
              data-testid="math-complete-back-btn"
              onClick={onBack}
              style={{
                backgroundColor: 'var(--course-accent)',
                color: 'var(--course-accent-fg)',
              }}
              className="tactile-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md hover:brightness-110 text-xs font-semibold whitespace-nowrap transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Done · Back to {backLabel ?? 'Overview'}</span>
            </button>
          )}
        </div>
      </div>
      {verification.checks && verification.checks.length > 0 && (
        <ul
          data-testid="design-constraint-checklist"
          className="space-y-1.5 pt-2 border-t border-white/[0.08]"
        >
          {verification.checks.map((chk) => (
            <li
              key={chk.id}
              data-passed={chk.passed ? 'true' : 'false'}
              className={`flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
                chk.passed
                  ? 'bg-emerald-500/10 text-emerald-100'
                  : 'bg-amber-500/10 text-amber-100'
              }`}
            >
              {chk.passed ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <XCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="font-medium">
                  <MathInlineText text={chk.label} />
                  {chk.detail && (
                    <span className="ml-1.5 font-mono text-[11px] opacity-85">
                      ({chk.detail})
                    </span>
                  )}
                </div>
                {!chk.passed && chk.hint && (
                  <div className="text-[11px] text-amber-200/85">
                    <MathInlineText text={chk.hint} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {verification.formatTip && (
        <p className="text-xs text-[var(--text-secondary)]">{verification.formatTip}</p>
      )}
      {verification.passed && (
        <MathMasteryConfidenceBar
          itemId={itemId}
          itemTitle={itemTitle}
          tier={tier}
          confidenceRating={confidenceRating}
          onSoloRetry={onSoloRetry}
          onSetConfidence={onSetConfidence}
          onAskCoach={onAskCoach}
        />
      )}
    </div>
  );
}

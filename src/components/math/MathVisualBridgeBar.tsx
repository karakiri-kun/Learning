import { memo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { MathProblem } from '../../types/course';
import type { MathVerificationResult } from '../../utils/math/mathAnswerVerifier';
import { buildGeneralVisualBridgeSummary } from '../../utils/visualizers/problemVisualState';

interface MathVisualBridgeBarProps {
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  verification?: MathVerificationResult | null;
  quickSend?: { label: string; value: string } | null;
  onSendToAnswer?: (value: string) => void;
}

/**
 * Slim real-time problem-to-visual bridge bar displayed underneath the interactive visual stage.
 * Reacts live as the learner types into `#math-answer-input` and lets visual tools push computed results back.
 */
export const MathVisualBridgeBar = memo(function MathVisualBridgeBar({
  activeProblem,
  draftAnswerText = '',
  verification,
  quickSend,
  onSendToAnswer,
}: MathVisualBridgeBarProps) {
  const hasActiveProbe = draftAnswerText.trim().length > 0 || Boolean(verification);
  if (!hasActiveProbe && !(quickSend && onSendToAnswer)) {
    return null;
  }

  const summary = buildGeneralVisualBridgeSummary(
    activeProblem,
    draftAnswerText,
    verification
  );

  const dotClass =
    summary.statusTone === 'passed'
      ? 'bg-emerald-400'
      : summary.statusTone === 'error'
        ? 'bg-amber-400'
        : summary.statusTone === 'probing'
          ? 'bg-sky-400 animate-pulse'
          : 'bg-white/30';

  const textClass =
    summary.statusTone === 'passed'
      ? 'text-emerald-300'
      : summary.statusTone === 'error'
        ? 'text-amber-300'
        : summary.statusTone === 'probing'
          ? 'text-sky-200'
          : 'text-[var(--text-muted)]';

  return (
    <div
      data-testid="math-visual-bridge-bar"
      className="pt-2.5 border-t border-[var(--border-subtle)]/80 flex items-center justify-between gap-3 flex-wrap text-[11px]"
    >
      <div className="flex items-start gap-2 min-w-0">
        <span className={`w-2 h-2 rounded-full mt-1 shrink-0 ${dotClass}`} aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          <div className={`font-mono font-semibold truncate ${textClass}`}>
            {summary.headline}
          </div>
          {summary.subline && (
            <div className="text-[11px] text-[var(--text-muted)] line-clamp-1">
              {summary.subline}
            </div>
          )}
        </div>
      </div>

      {quickSend && onSendToAnswer && (
        <button
          type="button"
          data-testid="visual-send-to-answer-btn"
          onClick={() => onSendToAnswer(quickSend.value)}
          className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] font-mono text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{quickSend.label}</span>
          <ArrowUpRight className="w-3 h-3" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
        </button>
      )}
    </div>
  );
});

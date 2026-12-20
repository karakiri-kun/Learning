import { memo } from 'react';
import { MessageSquare, Sparkles, X } from 'lucide-react';

export type CoachNudgeReason = 'consecutive-wrong' | 'dwell-freeze' | 'instant-reveal';

interface MathCoachNudgeProps {
  reason: CoachNudgeReason;
  problemTitle: string;
  diagnosticDetail?: string | null;
  onOpenCoach: (prompt: string) => void;
  onDefer: () => void;
}

export const MathCoachNudge = memo(function MathCoachNudge({
  reason,
  problemTitle,
  diagnosticDetail,
  onOpenCoach,
  onDefer,
}: MathCoachNudgeProps) {
  const copy =
    reason === 'consecutive-wrong'
      ? diagnosticDetail
        ? `Two misses (${diagnosticDetail}) — want a quick setup hint?`
        : 'Two misses in a row — want a quick setup hint?'
      : reason === 'instant-reveal'
        ? 'Want a quick check on why this setup works?'
        : 'Taking your time — AI Guide is here if you want a hint on Step 1.';

  const prompt =
    reason === 'consecutive-wrong'
      ? `Socratic coaching request for "${problemTitle}": I missed this problem twice in a row${
          diagnosticDetail ? ` (diagnostic: ${diagnosticDetail})` : ''
        }. Do NOT give me the final numeric answer — ask me 1 short guiding question to fix my setup.`
      : reason === 'instant-reveal'
        ? `I revealed the derivation steps for "${problemTitle}" without trying first. Explain in 2 plain-English sentences WHY that model/formula applies here, then ask me 1 quick check question.`
        : `I've been stuck for a while on "${problemTitle}". Give me a 1-sentence Socratic nudge for Step 1 without spoiling the calculation.`;

  return (
    <div
      role="status"
      data-testid="math-coach-nudge"
      data-reason={reason}
      className="rounded-lg bg-white/[0.025] border border-white/[0.08] px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
    >
      <div className="flex items-start gap-2 min-w-0 flex-1 text-[var(--text-secondary)]">
        <Sparkles className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" aria-hidden="true" />
        <span className="leading-snug">{copy}</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
        <button
          type="button"
          data-testid="math-coach-nudge-open-btn"
          onClick={() => onOpenCoach(prompt)}
          className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[var(--text-primary)] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <MessageSquare className="w-3 h-3" aria-hidden="true" />
          <span>Ask AI Guide</span>
        </button>
        <button
          type="button"
          data-testid="math-coach-nudge-defer-btn"
          onClick={onDefer}
          aria-label="Dismiss hint"
          title="Dismiss for this problem"
          className="p-1 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.07] transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});

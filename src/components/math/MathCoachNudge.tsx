import { memo } from 'react';
import { MessageSquare, Sparkles } from 'lucide-react';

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
  const headline =
    reason === 'consecutive-wrong'
      ? 'Hit a snag on this setup?'
      : reason === 'instant-reveal'
        ? 'Revealed the derivation right away'
        : 'Thinking on this one for a bit?';

  const body =
    reason === 'consecutive-wrong'
      ? diagnosticDetail
        ? `I noticed two misses (${diagnosticDetail}). Want me to walk through the setup step by step without spoiling the final number?`
        : 'I noticed two misses in a row. Want a 1-sentence Socratic nudge on which model/setup fits here?'
      : reason === 'instant-reveal'
        ? 'Reading a derivation feels clear, but exam recall needs the "why". Want a quick 20-second walkthrough of why this formula was chosen?'
        : 'You have been quiet on this problem for 90s — want a quick Socratic hint to unblock the first step?';

  const prompt =
    reason === 'consecutive-wrong'
      ? `Socratic coaching request for "${problemTitle}": I missed this problem twice in a row${
          diagnosticDetail ? ` (diagnostic: ${diagnosticDetail})` : ''
        }. Do NOT give me the final numeric answer — ask me 1 short guiding question to fix my setup.`
      : reason === 'instant-reveal'
        ? `I revealed the derivation steps for "${problemTitle}" without trying first. Explain in 2 plain-English sentences WHY that model/formula applies here, then ask me 1 quick check question.`
        : `I've been stuck for 90 seconds on "${problemTitle}". Give me a 1-sentence Socratic nudge for Step 1 without spoiling the calculation.`;

  return (
    <div
      role="status"
      data-testid="math-coach-nudge"
      data-reason={reason}
      className="rounded-xl bg-sky-500/10 border border-sky-500/35 px-4 py-3 space-y-2.5 text-xs"
    >
      <div className="flex items-start gap-2.5">
        <Sparkles className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1 min-w-0">
          <div className="font-semibold text-sky-100">{headline}</div>
          <p className="text-[var(--text-secondary)] leading-relaxed">{body}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap pl-6">
        <button
          type="button"
          data-testid="math-coach-nudge-open-btn"
          onClick={() => onOpenCoach(prompt)}
          className="px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 font-semibold inline-flex items-center gap-1.5 transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Talk it through with AI Guide →</span>
        </button>
        <button
          type="button"
          data-testid="math-coach-nudge-defer-btn"
          onClick={onDefer}
          className="px-2.5 py-1.5 rounded-md text-[var(--text-muted)] hover:text-white transition-colors"
        >
          Give me 2 more minutes
        </button>
      </div>
    </div>
  );
});

import { memo, useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { MathInlineText } from './MathInlineText';
import type { ModuleBridgeSpec } from './moduleBridgeRegistry';

interface MathModuleBridgeCardProps {
  spec: ModuleBridgeSpec;
  onComplete: () => void;
}

/**
 * 60-second warm-up bridge card for Module 2+ transitions:
 * connects what the learner already knows to the single new mechanism introduced
 * in this module, followed by a low-stakes 1-click intuition check.
 */
export const MathModuleBridgeCard = memo(function MathModuleBridgeCard({
  spec,
  onComplete,
}: MathModuleBridgeCardProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const isCorrect = selectedIdx === spec.quickCheck.correctIndex;

  const handleChoose = (idx: number) => {
    setSelectedIdx(idx);
    if (idx === spec.quickCheck.correctIndex) {
      onComplete();
    }
  };

  return (
    <div
      data-testid={`module-bridge-${spec.moduleId}`}
      className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-4 sm:p-5 space-y-4"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-1">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
            What You Already Know
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
            <MathInlineText text={spec.fromPrior} />
          </p>
        </div>

        <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.05] p-3.5 space-y-1">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-1.5">
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
            <span>One New Step</span>
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-primary)] leading-relaxed">
            <MathInlineText text={spec.toNewIdea} />
          </p>
        </div>
      </div>

      {spec.anchorTable && (
        <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3 space-y-2 overflow-x-auto">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
            {spec.anchorTable.title}
          </div>
          <table className="w-full text-left text-[11.5px] font-mono border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-[var(--text-muted)]">
                {spec.anchorTable.headers.map((h) => (
                  <th key={h} className="py-1.5 pr-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {spec.anchorTable.rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-b border-white/[0.05] last:border-b-0 text-[var(--text-secondary)]">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className={`py-1.5 pr-3 ${cIdx === 0 ? 'text-[var(--text-primary)] font-semibold' : ''}`}>
                      <MathInlineText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3.5 space-y-3">
        <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Quick 10-Second Check</span>
        </div>
        <p className="text-xs sm:text-sm font-medium text-[var(--text-primary)]">
          <MathInlineText text={spec.quickCheck.prompt} />
        </p>

        <div className="space-y-2">
          {spec.quickCheck.choices.map((choice, idx) => {
            const picked = selectedIdx === idx;
            const right = idx === spec.quickCheck.correctIndex;
            const tone =
              picked && right
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                : picked && !right
                  ? 'border-rose-400/45 bg-rose-500/12 text-rose-200'
                  : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-[var(--text-secondary)]';
            return (
              <button
                key={choice}
                type="button"
                data-testid={`bridge-choice-${idx}`}
                onClick={() => handleChoose(idx)}
                className={`w-full text-left px-3 py-2 rounded-lg border text-xs sm:text-[13px] transition-colors ${tone}`}
              >
                <MathInlineText text={choice} />
              </button>
            );
          })}
        </div>

        {selectedIdx !== null && (
          <div
            className={`rounded-lg px-3 py-2 text-xs flex items-start gap-2 ${
              isCorrect
                ? 'bg-emerald-500/12 border border-emerald-400/30 text-emerald-200'
                : 'bg-amber-500/12 border border-amber-400/30 text-amber-200'
            }`}
          >
            {isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" aria-hidden="true" />}
            <span>
              {isCorrect ? (
                <MathInlineText text={spec.quickCheck.ahaText} />
              ) : (
                'Close — re-read the "One New Step" card above and try another option.'
              )}
            </span>
          </div>
        )}
      </div>
    </div>
  );
});

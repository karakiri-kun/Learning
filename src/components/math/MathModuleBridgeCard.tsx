import { memo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { MathInlineText } from './MathInlineText';
import { resolveBridgeSteps, type ModuleBridgeSpec } from './moduleBridgeRegistry';

interface MathModuleBridgeCardProps {
  spec: ModuleBridgeSpec;
  onComplete: () => void;
}

/**
 * Atomic Stepper bridge card for Module transitions:
 * unpacks each bridge into 1–3 calm micro-steps (Step 1 of N, max 1–2 new ideas per step)
 * so learners never face a static 5-concept wall before entering the lab.
 */
export const MathModuleBridgeCard = memo(function MathModuleBridgeCard({
  spec,
  onComplete,
}: MathModuleBridgeCardProps) {
  const steps = resolveBridgeSteps(spec);
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedByStep, setSelectedByStep] = useState<Record<number, number | null>>({});

  const safeIdx = Math.max(0, Math.min(steps.length - 1, stepIdx));
  const activeStep = steps[safeIdx];
  const isLastStep = safeIdx === steps.length - 1;
  const check = activeStep.quickCheck;
  const selectedIdx = selectedByStep[safeIdx] ?? null;
  const isCheckPassed = check ? selectedIdx === check.correctIndex : true;

  const handleChoose = (idx: number) => {
    setSelectedByStep((prev) => ({ ...prev, [safeIdx]: idx }));
    if (check && idx === check.correctIndex && isLastStep) {
      onComplete();
    }
  };

  return (
    <div
      data-testid={`module-bridge-${spec.moduleId}`}
      className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-4 sm:p-5 space-y-4"
    >
      {/* Atomic Stepper Header (shown whenever a bridge unpacks into 2+ micro-steps) */}
      {steps.length > 1 && (
        <div
          data-testid="bridge-atomic-stepper"
          className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]"
        >
          <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
            Step {safeIdx + 1} of {steps.length} · <MathInlineText text={activeStep.title} />
          </div>
          <div className="flex items-center gap-1.5">
            {steps.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                data-testid={`bridge-step-dot-${idx}`}
                aria-label={`Step ${idx + 1}: ${s.title}`}
                onClick={() => setStepIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === safeIdx
                    ? 'w-6 bg-sky-400'
                    : idx < safeIdx
                      ? 'w-2.5 bg-emerald-400/70'
                      : 'w-2.5 bg-white/15 hover:bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-1">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
            What You Already Know
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
            <MathInlineText text={activeStep.fromPrior} />
          </p>
        </div>

        <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.05] p-3.5 space-y-1">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-1.5">
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
            <span>One New Step</span>
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-primary)] leading-relaxed">
            <MathInlineText text={activeStep.toNewIdea} />
          </p>
        </div>
      </div>

      {activeStep.anchorTable && (
        <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3 space-y-2 overflow-x-auto">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
            <MathInlineText text={activeStep.anchorTable.title} />
          </div>
          <table className="w-full text-left text-[11.5px] font-mono border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-[var(--text-muted)]">
                {activeStep.anchorTable.headers.map((h) => (
                  <th key={h} className="py-1.5 pr-3 font-semibold"><MathInlineText text={h} /></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeStep.anchorTable.rows.map((row, rIdx) => (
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

      {check && (
        <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3.5 space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quick 10-Second Check</span>
          </div>
          <p className="text-xs sm:text-sm font-medium text-[var(--text-primary)]">
            <MathInlineText text={check.prompt} />
          </p>

          <div className="space-y-2">
            {check.choices.map((choice, idx) => {
              const picked = selectedIdx === idx;
              const right = idx === check.correctIndex;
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
                isCheckPassed
                  ? 'bg-emerald-500/12 border border-emerald-400/30 text-emerald-200'
                  : 'bg-amber-500/12 border border-amber-400/30 text-amber-200'
              }`}
            >
              {isCheckPassed && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" aria-hidden="true" />}
              <span>
                {isCheckPassed ? (
                  <MathInlineText text={check.ahaText} />
                ) : (
                  'Close — re-read the "One New Step" card above and try another option.'
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Stepper Navigation Controls */}
      {steps.length > 1 && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            data-testid="bridge-prev-step"
            disabled={safeIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] disabled:opacity-35 text-xs font-mono text-[var(--text-secondary)] inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Previous Step</span>
          </button>

          {!isLastStep && (
            <button
              type="button"
              data-testid="bridge-next-step"
              disabled={!isCheckPassed}
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="px-3.5 py-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-35 text-xs font-mono text-sky-100 inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Next Step ({safeIdx + 2}/{steps.length})</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
});

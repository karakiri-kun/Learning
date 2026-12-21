import { memo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { DecisionFlowCase, DecisionFlowSpec } from './types';

interface DecisionFlowPrimitiveProps {
  spec: DecisionFlowSpec;
  onInteract?: () => void;
}

type FlowTone = DecisionFlowCase['tone'];

const TONE_STYLES: Record<
  FlowTone,
  {
    btnActive: string;
    gateBox: string;
    outputBox: string;
    callout: string;
    label: string;
  }
> = {
  sky: {
    btnActive: 'bg-sky-500/20 border-sky-400/75 text-white shadow-[0_0_14px_rgba(56,189,248,0.18)]',
    gateBox: 'bg-sky-500/[0.10] border-sky-400/45',
    outputBox: 'bg-sky-500/20 border-sky-300/65 text-sky-50',
    callout: 'bg-sky-500/12 border-sky-400/40',
    label: 'text-sky-300',
  },
  amber: {
    btnActive: 'bg-amber-500/20 border-amber-400/75 text-white shadow-[0_0_14px_rgba(251,191,36,0.18)]',
    gateBox: 'bg-amber-500/[0.10] border-amber-400/45',
    outputBox: 'bg-amber-500/20 border-amber-300/65 text-amber-50',
    callout: 'bg-amber-500/12 border-amber-400/40',
    label: 'text-amber-300',
  },
  emerald: {
    btnActive: 'bg-emerald-500/20 border-emerald-400/75 text-white shadow-[0_0_14px_rgba(52,211,153,0.18)]',
    gateBox: 'bg-emerald-500/[0.10] border-emerald-400/45',
    outputBox: 'bg-emerald-500/20 border-emerald-300/65 text-emerald-50',
    callout: 'bg-emerald-500/12 border-emerald-400/40',
    label: 'text-emerald-300',
  },
  rose: {
    btnActive: 'bg-rose-500/20 border-rose-400/75 text-white shadow-[0_0_14px_rgba(251,113,133,0.18)]',
    gateBox: 'bg-rose-500/[0.10] border-rose-400/45',
    outputBox: 'bg-rose-500/20 border-rose-300/65 text-rose-50',
    callout: 'bg-rose-500/12 border-rose-400/40',
    label: 'text-rose-300',
  },
};

export const DecisionFlowPrimitive = memo(function DecisionFlowPrimitive({
  spec,
  onInteract,
}: DecisionFlowPrimitiveProps) {
  const [selectedId, setSelectedId] = useState(spec.cases[0]?.id ?? '');
  const active = spec.cases.find((c) => c.id === selectedId) ?? spec.cases[0];
  if (!active) return null;

  const styles = TONE_STYLES[active.tone];

  const handleSelect = (id: string) => {
    setSelectedId(id);
    onInteract?.();
  };

  return (
    <div data-testid="decision-flow-primitive" className="space-y-4">
      <div className="space-y-2">
        {spec.promptLabel && (
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            {spec.promptLabel}
          </div>
        )}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose an input case">
          {spec.cases.map((item) => {
            const isSelected = item.id === active.id;
            const itemStyle = TONE_STYLES[item.tone];
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isSelected}
                data-testid={`decision-case-${item.id}`}
                onClick={() => handleSelect(item.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-mono font-semibold transition-colors ${
                  isSelected
                    ? itemStyle.btnActive
                    : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                {item.inputLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Box Visual Flow: Input -> Rule Gate -> Result */}
      <div className="rounded-2xl bg-[#090D14] border border-white/[0.08] p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch gap-2">
          <div className="flex-1 min-w-0 rounded-xl border border-white/[0.12] bg-white/[0.04] p-3 flex flex-col justify-between gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Input
            </span>
            <span className="text-sm sm:text-base font-mono font-bold text-white break-words">
              {active.inputLabel}
            </span>
          </div>

          <div className="flex items-center justify-center shrink-0 text-[var(--text-muted)]">
            <ArrowRight className="w-4 h-4 rotate-90 sm:rotate-0" aria-hidden="true" />
          </div>

          <div className={`flex-[1.35] min-w-0 rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-colors ${styles.gateBox}`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${styles.label}`}>
              Rule Gate
            </span>
            <span className="text-xs sm:text-[13px] font-medium text-white leading-snug">
              {active.ruleHeadline}
            </span>
          </div>

          <div className="flex items-center justify-center shrink-0 text-[var(--text-muted)]">
            <ArrowRight className="w-4 h-4 rotate-90 sm:rotate-0" aria-hidden="true" />
          </div>

          <div className={`flex-1 min-w-0 rounded-xl border p-3 flex flex-col justify-between gap-1.5 transition-colors ${styles.outputBox}`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${styles.label}`}>
              Result
            </span>
            <span className="text-sm sm:text-base font-mono font-bold text-white break-words">
              {active.outputValue}
            </span>
          </div>
        </div>

        {/* Plain-English explanation FIRST, subtle formal rule SECOND */}
        <div
          data-testid="decision-flow-callout"
          className={`rounded-xl border p-3 sm:p-3.5 space-y-2 transition-colors ${styles.callout}`}
        >
          <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed">
            {active.plainWhy}
          </p>
          {active.formalRule && (
            <div className="pt-1 border-t border-white/10">
              <span className="inline-block rounded-lg bg-[#090D14]/65 border border-white/10 px-2.5 py-1 text-[11px] font-mono text-white/80">
                {active.formalRule}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

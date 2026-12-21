import { memo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { SwitchBarBuilderSpec } from './types';

interface SwitchBarBuilderProps {
  spec: SwitchBarBuilderSpec;
  onInteract?: () => void;
}

export const SwitchBarBuilder = memo(function SwitchBarBuilder({
  spec,
  onInteract,
}: SwitchBarBuilderProps) {
  const [onIds, setOnIds] = useState<Set<string>>(() => new Set());

  const maxDenom = spec.switches[spec.switches.length - 1]?.denominator ?? 1024;
  let fracSum = 0;
  let activeNumerator = 0;
  for (const sw of spec.switches) {
    if (onIds.has(sw.id)) {
      fracSum += 1 / sw.denominator;
      activeNumerator += maxDenom / sw.denominator;
    }
  }

  const total = spec.leadingBase + fracSum;
  const allOn = onIds.size === spec.switches.length;
  const gapNumerator = maxDenom - activeNumerator;
  const barPct = Math.min(100, (total / spec.targetCeiling) * 100);
  const copy = spec.switchCopy;
  const scaledValue = copy?.valueMultiplier != null
    ? total * copy.valueMultiplier
    : total * Math.pow(2, spec.exponentPower);
  const displayValue = allOn
    ? spec.finalProductLabel
    : copy?.valueUnit
      ? `${scaledValue.toFixed(2).replace(/\.?0+$/, '')} ${copy.valueUnit}`
      : Math.round(scaledValue).toLocaleString('en-US');

  const handleToggle = (id: string) => {
    setOnIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    onInteract?.();
  };

  const handleAllOn = () => {
    setOnIds(new Set(spec.switches.map((sw) => sw.id)));
    onInteract?.();
  };

  const handleReset = () => {
    setOnIds(new Set());
    onInteract?.();
  };

  return (
    <div data-testid="switch-bar-builder" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[var(--text-secondary)]">
          {copy ? (
            copy.headerText
          ) : (
            <>
              Hidden <strong className="text-white font-mono">{spec.leadingBase}.</strong> is locked ON — flip the fraction switches to climb toward{' '}
              <strong className="text-emerald-300 font-mono">{spec.targetCeiling}.0</strong>.
            </>
          )}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="switch-bar-all-on-btn"
            onClick={handleAllOn}
            className="rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 px-2.5 py-1 text-xs font-mono font-semibold text-emerald-100 transition-colors"
          >
            Turn All ON
          </button>
          <button
            type="button"
            data-testid="switch-bar-reset-btn"
            onClick={handleReset}
            className="rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] px-2.5 py-1 text-xs font-mono text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#090D14] border border-white/[0.08] p-3 sm:p-4 space-y-3.5">
        {/* Proportional Meter Bar approaching targetCeiling */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
            <span className="text-[var(--text-muted)]">0</span>
            <span className="text-white font-semibold">
              {spec.leadingBase} + {activeNumerator}/{maxDenom} = {total.toFixed(6).replace(/\.?0+$/, '')}
            </span>
            <span className="text-emerald-300 font-semibold">Ceiling: {spec.targetCeiling}.0</span>
          </div>
          <div className="relative h-5 rounded-lg bg-white/[0.06] border border-white/[0.1] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500/55 to-emerald-400/70 transition-all duration-150"
              style={{ width: `${barPct}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-1/2 w-px bg-white/40"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
            <span>
              {copy?.hideAnchor ? 'Base floor: 0' : `${copy?.anchorLabel ?? 'Hidden anchor'}: ${spec.leadingBase}.0`}
            </span>
            <span className={allOn ? 'text-emerald-300 font-semibold' : ''}>
              Gap left to {spec.targetCeiling}.0: {gapNumerator}/{maxDenom}
            </span>
          </div>
        </div>

        {/* Hidden anchor + clickable fraction switches */}
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
          {!copy?.hideAnchor && (
            <div className="rounded-xl border border-sky-400/60 bg-sky-500/15 py-2 px-1.5 flex flex-col items-center justify-center gap-0.5 text-center">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-sky-300">
                {copy?.anchorLabel ?? 'Hidden'}
              </span>
              <span className="text-base font-mono font-bold text-white leading-none">{spec.leadingBase}.</span>
              <span className="text-[9.5px] font-mono text-sky-200/85">
                {copy?.anchorSubLabel ?? 'Always ON'}
              </span>
            </div>
          )}

          {spec.switches.map((sw) => {
            const isOn = onIds.has(sw.id);
            return (
              <button
                key={sw.id}
                type="button"
                aria-pressed={isOn}
                data-testid={`switch-bar-btn-${sw.id}`}
                onClick={() => handleToggle(sw.id)}
                className={`rounded-xl border py-2 px-1.5 flex flex-col items-center justify-center gap-0.5 transition-all ${
                  isOn
                    ? 'bg-emerald-500/20 border-emerald-400/75 text-emerald-100 shadow-[0_0_14px_rgba(52,211,153,0.18)]'
                    : 'bg-white/[0.025] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <span className="text-xs font-mono font-semibold leading-none">{sw.label}</span>
                <span className={`text-[9.5px] font-mono uppercase ${isOn ? 'text-emerald-300' : 'text-[var(--text-muted)]/70'}`}>
                  {isOn ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live scaled product readout */}
        <div
          data-testid="switch-bar-product"
          className="rounded-xl border border-emerald-400/30 bg-emerald-500/[0.08] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono"
        >
          <div className="space-y-0.5 flex-1 min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
              {copy ? copy.readoutLabel : `Multiplied by biggest normal jump (2^${spec.exponentPower})`}
            </div>
            <div className="text-[11px] text-white/75">{spec.formulaReveal}</div>
          </div>
          <div className="text-right shrink-0 self-end sm:self-center">
            <div className="text-lg sm:text-xl font-bold text-white tabular-nums">
              {displayValue}
            </div>
            <div className="text-[10px] text-emerald-200/80">
              {allOn
                ? (copy?.readoutAllOnNote ?? 'Maximum finite normal value')
                : (copy?.readoutDefaultNote ?? 'Turn all switches ON to reach max')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

import { memo, useMemo } from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import {
  getDefaultDesignValues,
  parseDesignValues,
  serializeDesignValues,
  type DesignAnswerSpec,
  type DesignParamValue,
} from '../../utils/math/designConstraintVerifier';
import { MathInlineText } from './MathInlineText';

interface DesignWorkbenchFormProps {
  spec: DesignAnswerSpec;
  serializedValues: string;
  isVerified: boolean;
  onChangeSerialized: (next: string) => void;
}

/**
 * Accessible parametric engineering design workbench (`kind: 'design'`).
 * Displays live derived physical readouts (e.g. I_coil, T_period, x_max) while
 * deferring constraint pass/fail grading to Submit so learners reason before verifying.
 */
export const DesignWorkbenchForm = memo(function DesignWorkbenchForm({
  spec,
  serializedValues,
  isVerified,
  onChangeSerialized,
}: DesignWorkbenchFormProps) {
  const values = useMemo(
    () => parseDesignValues(serializedValues, spec),
    [serializedValues, spec]
  );

  const liveMetrics = useMemo(() => spec.evaluate(values).metrics, [spec, values]);

  const updateParam = (id: string, nextVal: DesignParamValue) => {
    const next = { ...values, [id]: nextVal };
    onChangeSerialized(serializeDesignValues(next));
  };

  const handleReset = () => {
    onChangeSerialized(serializeDesignValues(getDefaultDesignValues(spec)));
  };

  return (
    <div
      data-testid="design-workbench-form"
      className="rounded-xl border border-white/[0.09] bg-[#0D1119] p-4 space-y-4"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
          <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Engineering Design Workbench</span>
        </div>
        <button
          type="button"
          data-testid="design-reset-btn"
          onClick={handleReset}
          className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)] hover:text-white transition-colors"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Live Derived Physical Readouts (no spoilers — pass/fail graded on Verify) */}
      {liveMetrics.length > 0 && (
        <div
          data-testid="design-live-metrics"
          className="grid grid-cols-2 sm:grid-cols-3 gap-2"
        >
          {liveMetrics.map((m) => (
            <div
              key={m.label}
              className="rounded-lg bg-black/30 border border-white/[0.07] px-3 py-2 space-y-0.5"
            >
              <div className="text-[10.5px] font-mono text-[var(--text-muted)]">
                <MathInlineText text={m.label} />
              </div>
              <div
                className={`text-xs sm:text-[13px] font-mono font-semibold tabular-nums ${
                  m.tone === 'warn'
                    ? 'text-amber-300'
                    : m.tone === 'accent'
                      ? 'text-sky-200'
                      : 'text-[var(--text-primary)]'
                }`}
              >
                {m.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Parameter Controls */}
      <div className="space-y-3.5">
        {spec.params.map((param) => {
          const current = values[param.id];
          if (param.kind === 'number') {
            const numVal = typeof current === 'number' ? current : param.defaultValue;
            return (
              <div key={param.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor={`design-param-${param.id}`}
                    className="font-medium text-[var(--text-primary)]"
                  >
                    <MathInlineText text={param.label} />
                  </label>
                  <div className="inline-flex items-center gap-1.5 font-mono">
                    <input
                      id={`design-param-${param.id}`}
                      data-testid={`design-num-${param.id}`}
                      type="number"
                      min={param.min}
                      max={param.max}
                      step={param.step}
                      value={numVal}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        if (Number.isFinite(parsed)) updateParam(param.id, parsed);
                      }}
                      className="w-24 px-2 py-1 rounded-md bg-black/40 border border-white/[0.12] text-right text-xs text-white tabular-nums focus:outline-none focus:border-sky-400"
                    />
                    {param.unit && (
                      <span className="text-[11px] text-[var(--text-muted)]">{param.unit}</span>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  aria-label={param.label}
                  min={param.min}
                  max={param.max}
                  step={param.step}
                  value={Math.max(param.min, Math.min(param.max, numVal))}
                  onChange={(e) => updateParam(param.id, Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
                {param.helper && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    <MathInlineText text={param.helper} />
                  </p>
                )}
              </div>
            );
          }

          if (param.kind === 'select') {
            const selVal = typeof current === 'string' ? current : param.defaultValue;
            return (
              <div key={param.id} className="space-y-1.5">
                <div className="text-xs font-medium text-[var(--text-primary)]">
                  <MathInlineText text={param.label} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {param.options.map((opt) => {
                    const active = selVal === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`design-select-${param.id}-${opt.id}`}
                        onClick={() => updateParam(param.id, opt.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs transition-colors ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-100 font-semibold'
                            : 'bg-white/[0.03] border-white/[0.09] text-[var(--text-secondary)] hover:bg-white/[0.07]'
                        }`}
                      >
                        <MathInlineText text={opt.label} />
                      </button>
                    );
                  })}
                </div>
                {param.helper && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    <MathInlineText text={param.helper} />
                  </p>
                )}
              </div>
            );
          }

          if (param.kind === 'boolean') {
            const boolVal = typeof current === 'boolean' ? current : param.defaultValue;
            return (
              <div
                key={param.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.02] border border-white/[0.07] px-3 py-2"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-[var(--text-primary)]">
                    <MathInlineText text={param.label} />
                  </div>
                  {param.helper && (
                    <div className="text-[11px] text-[var(--text-muted)]">
                      <MathInlineText text={param.helper} />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={boolVal}
                  data-testid={`design-toggle-${param.id}`}
                  onClick={() => updateParam(param.id, !boolVal)}
                  className={`px-3 py-1 rounded-md border text-xs font-mono font-semibold shrink-0 transition-colors ${
                    boolVal
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-white/[0.04] border-white/[0.12] text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {boolVal ? (param.trueLabel ?? 'Included') : (param.falseLabel ?? 'Omitted')}
                </button>
              </div>
            );
          }

          // bitmask
          const maskVal = typeof current === 'number' ? current : param.defaultValue;
          const bitIndices = Array.from({ length: param.bits }, (_, i) => param.bits - 1 - i);
          return (
            <div key={param.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-primary)]">
                  <MathInlineText text={param.label} />
                </span>
                <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                  0x{maskVal.toString(16).toUpperCase().padStart(2, '0')} ({maskVal})
                </span>
              </div>
              <div className="grid grid-cols-8 gap-1.5 font-mono">
                {bitIndices.map((bit) => {
                  const on = ((maskVal >> bit) & 1) === 1;
                  return (
                    <button
                      key={bit}
                      type="button"
                      data-testid={`design-bit-${param.id}-${bit}`}
                      onClick={() => updateParam(param.id, maskVal ^ (1 << bit))}
                      className={`py-1.5 rounded-md border text-center transition-colors ${
                        on
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100 font-bold'
                          : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-muted)] hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="text-[9.5px] opacity-75">
                        {param.bitPrefix ?? 'b'}
                        {bit}
                      </div>
                      <div className="text-xs">{on ? 1 : 0}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-2 border-t border-white/[0.07]">
        <button
          type="submit"
          data-testid="math-verify-btn"
          disabled={isVerified}
          style={
            isVerified
              ? undefined
              : {
                  backgroundColor: 'var(--course-accent)',
                  color: 'var(--course-accent-fg)',
                }
          }
          className={
            isVerified
              ? 'px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium whitespace-nowrap'
              : 'tactile-primary px-5 py-2.5 rounded-lg hover:brightness-110 disabled:opacity-45 text-xs font-semibold whitespace-nowrap transition-all'
          }
        >
          {isVerified ? 'Design Verified ✓' : 'Verify Design Constraints'}
        </button>
      </div>
    </div>
  );
});

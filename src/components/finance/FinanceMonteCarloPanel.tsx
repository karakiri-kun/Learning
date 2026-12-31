import { memo, useMemo, useState } from 'react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import { useSequenceKeyboardNav } from '../../hooks/useSequenceKeyboardNav';
import {
  formatMinorUnits,
  majorToMinor,
  minorToMajor,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import { computeFeeDragComparison } from '../../utils/finance/financeOracle';
import type { MonteCarloForecastResult } from '../../utils/finance/financeMonteCarlo';

interface FinanceMonteCarloPanelProps {
  profile: FinanceProfile;
  forecast: MonteCarloForecastResult;
  realMode: boolean;
  onToggleRealMode: (next: boolean) => void;
  onChange: (next: FinanceProfile) => void;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-subtle bg-surface-canvas px-3 py-1.5 text-xs text-ink-primary focus:border-accent-amber focus:outline-none';

export const FinanceMonteCarloPanel = memo(function FinanceMonteCarloPanel({
  profile,
  forecast,
  realMode,
  onToggleRealMode,
  onChange,
}: FinanceMonteCarloPanelProps) {
  const { currency } = profile;
  const [selectedYearIdx, setSelectedYearIdx] = useState(() =>
    Math.max(0, forecast.yearlyPercentiles.length - 1)
  );

  const feeDrag = useMemo(() => computeFeeDragComparison(profile, 1.0), [profile]);
  const maxIdx = Math.max(0, forecast.yearlyPercentiles.length - 1);
  const clampedIdx = Math.min(selectedYearIdx, maxIdx);
  const inspected = forecast.yearlyPercentiles[clampedIdx] ?? forecast.yearlyPercentiles[0];

  useSequenceKeyboardNav({
    onPrev: () => setSelectedYearIdx((i) => Math.max(0, i - 1)),
    onNext: () => setSelectedYearIdx((i) => Math.min(maxIdx, i + 1)),
    onStart: () => setSelectedYearIdx(0),
    onEnd: () => setSelectedYearIdx(maxIdx),
  });

  const maxY = Math.max(
    profile.goalTargetMinor,
    ...forecast.yearlyPercentiles.map((p) => p.p90Minor),
    1
  );
  const svgW = 640;
  const svgH = 210;
  const pad = 22;
  const toX = (i: number) => pad + (i / Math.max(maxIdx, 1)) * (svgW - pad * 2);
  const toY = (val: number) => svgH - pad - (val / maxY) * (svgH - pad * 2);
  const polyline = (fn: (p: typeof inspected) => number) =>
    forecast.yearlyPercentiles.map((p, i) => `${toX(i).toFixed(1)},${toY(fn(p)).toFixed(1)}`).join(' ');

  const goalY = toY(profile.goalTargetMinor);
  const cursorX = toX(clampedIdx);

  return (
    <div className="space-y-5" data-testid="finance-forecast-panel">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Success Probability</div>
          <div className={`mt-1 text-xl font-semibold ${forecast.successProbabilityPct >= 75 ? 'text-emerald-400' : forecast.successProbabilityPct >= 50 ? 'text-amber-400' : 'text-rose-400'}`}>
            {forecast.successProbabilityPct}%
          </div>
          <div className="text-xs text-ink-muted">{forecast.pathsCount.toLocaleString()} seeded paths</div>
        </div>
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Median (P50)</div>
          <div className="mt-1 text-lg font-semibold text-ink-primary">
            {formatMinorUnits(forecast.medianTerminalMinor, currency, { compact: true })}
          </div>
          <div className="text-xs text-ink-muted">{realMode ? 'Inflation-adjusted' : 'Nominal'}</div>
        </div>
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">P10 – P90 Range</div>
          <div className="mt-1 text-sm font-semibold text-ink-primary">
            {formatMinorUnits(forecast.p10TerminalMinor, currency, { compact: true })} –{' '}
            {formatMinorUnits(forecast.p90TerminalMinor, currency, { compact: true })}
          </div>
          <div className="text-xs text-ink-muted">
            Shortfall at P50: {formatMinorUnits(forecast.shortfallAtP50Minor, currency, { compact: true })}
          </div>
        </div>
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Fee Drag vs 1.0% ER</div>
          <div className="mt-1 text-lg font-semibold text-amber-400">
            {formatMinorUnits(feeDrag.feeDragRealMinor, currency, { compact: true })}
          </div>
          <div className="text-xs text-ink-muted">{feeDrag.feeDragPctOfWealth}% of real wealth</div>
        </div>
      </div>

      {/* SVG Fan Chart */}
      <div className="rounded-2xl border border-subtle bg-surface-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-ink-primary">
            Year {inspected?.year ?? 0} Forecast (← / → arrows to inspect)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleRealMode(true)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${realMode ? 'bg-accent-amber text-black' : 'bg-surface-canvas text-ink-muted'}`}
            >
              Real (Inflation-Adj.)
            </button>
            <button
              type="button"
              onClick={() => onToggleRealMode(false)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${!realMode ? 'bg-accent-amber text-black' : 'bg-surface-canvas text-ink-muted'}`}
            >
              Nominal
            </button>
          </div>
        </div>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-52 overflow-visible" aria-label="Monte Carlo fan chart">
          <line x1={pad} y1={goalY} x2={svgW - pad} y2={goalY} stroke="currentColor" className="text-amber-400" strokeDasharray="6 4" strokeOpacity="0.8" />
          <line x1={cursorX} y1={pad} x2={cursorX} y2={svgH - pad} stroke="currentColor" strokeOpacity="0.3" strokeDasharray="3 3" />
          <polyline fill="none" stroke="currentColor" className="text-ink-muted" strokeWidth="1.5" strokeDasharray="4 4" points={polyline((p) => p.contributedMinor)} />
          <polyline fill="none" stroke="currentColor" className="text-rose-400" strokeWidth="2" points={polyline((p) => p.p10Minor)} />
          <polyline fill="none" stroke="currentColor" className="text-emerald-400" strokeWidth="2.5" points={polyline((p) => p.p50Minor)} />
          <polyline fill="none" stroke="currentColor" className="text-sky-400" strokeWidth="2" points={polyline((p) => p.p90Minor)} />
        </svg>
        <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
          <span className="text-sky-400">P90: {formatMinorUnits(inspected?.p90Minor ?? 0, currency)}</span>
          <span className="text-emerald-400">P50: {formatMinorUnits(inspected?.p50Minor ?? 0, currency)}</span>
          <span className="text-rose-400">P10: {formatMinorUnits(inspected?.p10Minor ?? 0, currency)}</span>
          <span>Contributed: {formatMinorUnits(inspected?.contributedMinor ?? 0, currency)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-2xl border border-subtle bg-surface-panel p-5 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-ink-muted">Target Goal ({currency})</span>
          <NumericDraftInput value={minorToMajor(profile.goalTargetMinor, currency)} min={0} onCommit={(v) => onChange({ ...profile, goalTargetMinor: majorToMinor(v, currency) })} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">Horizon (Years)</span>
          <NumericDraftInput value={profile.goalHorizonYears} min={0} max={60} integer onCommit={(v) => onChange({ ...profile, goalHorizonYears: v })} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">Monthly Contribution</span>
          <NumericDraftInput value={minorToMajor(profile.monthlyInvestContributionMinor, currency)} min={0} onCommit={(v) => onChange({ ...profile, monthlyInvestContributionMinor: majorToMinor(v, currency) })} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">Expected Return (%)</span>
          <NumericDraftInput value={profile.expectedAnnualReturnPct} min={-20} max={30} onCommit={(v) => onChange({ ...profile, expectedAnnualReturnPct: v })} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">Volatility (%)</span>
          <NumericDraftInput value={profile.annualVolatilityPct} min={0} max={80} onCommit={(v) => onChange({ ...profile, annualVolatilityPct: v })} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">Inflation (%)</span>
          <NumericDraftInput value={profile.annualInflationPct} min={0} max={25} onCommit={(v) => onChange({ ...profile, annualInflationPct: v })} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">Annual Fee / ER (%)</span>
          <NumericDraftInput value={profile.annualFeePct} min={0} max={5} onCommit={(v) => onChange({ ...profile, annualFeePct: v })} className={INPUT_CLASS} />
        </label>
      </div>
    </div>
  );
});

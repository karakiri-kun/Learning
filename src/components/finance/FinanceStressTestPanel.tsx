import { memo, useMemo, useState } from 'react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import { useSequenceKeyboardNav } from '../../hooks/useSequenceKeyboardNav';
import {
  formatMinorUnits,
  majorToMinor,
  minorToMajor,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import { simulateStressTest } from '../../utils/finance/financeOracle';

interface FinanceStressTestPanelProps {
  profile: FinanceProfile;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-subtle bg-surface-canvas px-3 py-1.5 text-xs text-ink-primary focus:border-brand-accent focus:outline-none';

export const FinanceStressTestPanel = memo(function FinanceStressTestPanel({
  profile,
}: FinanceStressTestPanelProps) {
  const { currency } = profile;
  const [incomeDropPct, setIncomeDropPct] = useState(50);
  const [shockDurationMonths, setShockDurationMonths] = useState(6);
  const [oneTimeShockMajor, setOneTimeShockMajor] = useState(() =>
    minorToMajor(Math.round(profile.liquidCashMinor * 0.2), currency)
  );
  const [expenseCutPct, setExpenseCutPct] = useState(15);
  const [selectedMonth, setSelectedMonth] = useState(0);

  const result = useMemo(
    () =>
      simulateStressTest(profile, {
        incomeDropPct,
        shockDurationMonths,
        oneTimeShockMinor: majorToMinor(oneTimeShockMajor, currency),
        expenseCutPct,
        horizonMonths: 24,
      }),
    [profile, incomeDropPct, shockDurationMonths, oneTimeShockMajor, currency, expenseCutPct]
  );

  const maxIdx = Math.max(0, result.timeline.length - 1);
  const clampedMonth = Math.min(selectedMonth, maxIdx);
  const point = result.timeline[clampedMonth] ?? result.timeline[0];

  useSequenceKeyboardNav({
    onPrev: () => setSelectedMonth((m) => Math.max(0, m - 1)),
    onNext: () => setSelectedMonth((m) => Math.min(maxIdx, m + 1)),
    onStart: () => setSelectedMonth(0),
    onEnd: () => setSelectedMonth(maxIdx),
  });

  const minVal = Math.min(0, ...result.timeline.map((p) => p.cashMinor));
  const maxVal = Math.max(1, ...result.timeline.map((p) => p.cashMinor));
  const range = Math.max(1, maxVal - minVal);
  const svgW = 640;
  const svgH = 190;
  const pad = 22;
  const toX = (i: number) => pad + (i / Math.max(maxIdx, 1)) * (svgW - pad * 2);
  const toY = (v: number) => svgH - pad - ((v - minVal) / range) * (svgH - pad * 2);
  const zeroY = toY(0);
  const cursorX = toX(clampedMonth);
  const linePoints = result.timeline
    .map((p, i) => `${toX(i).toFixed(1)},${toY(p.cashMinor).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-5" data-testid="finance-stress-panel">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Outcome</div>
          <div className={`mt-1 text-xl font-semibold ${result.survived ? 'text-emerald-400' : 'text-rose-400'}`}>
            {result.survived ? 'Survived' : `Depleted Month ${result.depletionMonth}`}
          </div>
          <div className="text-xs text-ink-muted">24-month liquidity horizon</div>
        </div>
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Lowest Cash Balance</div>
          <div className={`mt-1 text-xl font-semibold ${result.lowestCashMinor >= 0 ? 'text-ink-primary' : 'text-rose-400'}`}>
            {formatMinorUnits(result.lowestCashMinor, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Month {point.month} Balance</div>
          <div className="mt-1 text-xl font-semibold text-ink-primary">
            {formatMinorUnits(point.cashMinor, currency)}
          </div>
          <div className="text-xs text-ink-muted">
            Net flow: {formatMinorUnits(point.netFlowMinor, currency, { signed: true })}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-subtle bg-surface-panel p-4 space-y-2">
        <div className="text-xs font-semibold text-ink-primary">
          Cash Runway Timeline (← / → arrows to inspect Month {point.month})
        </div>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-48 overflow-visible" aria-label="Stress test cash timeline">
          <line x1={pad} y1={zeroY} x2={svgW - pad} y2={zeroY} stroke="currentColor" className="text-rose-400" strokeDasharray="5 4" strokeOpacity="0.6" />
          <line x1={cursorX} y1={pad} x2={cursorX} y2={svgH - pad} stroke="currentColor" strokeOpacity="0.3" strokeDasharray="3 3" />
          <polyline fill="none" stroke="currentColor" className={result.survived ? 'text-emerald-400' : 'text-rose-400'} strokeWidth="2.5" points={linePoints} />
        </svg>
      </div>

      <div className="rounded-2xl border border-subtle bg-surface-panel p-5 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-ink-muted">Income Drop (%)</span>
          <NumericDraftInput value={incomeDropPct} min={0} max={100} integer onCommit={setIncomeDropPct} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">Shock Duration (Months)</span>
          <NumericDraftInput value={shockDurationMonths} min={0} max={24} integer onCommit={setShockDurationMonths} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">One-Time Shock ({currency})</span>
          <NumericDraftInput value={oneTimeShockMajor} min={0} integer onCommit={setOneTimeShockMajor} className={INPUT_CLASS} />
        </label>
        <label className="space-y-1">
          <span className="text-ink-muted">Austerity Expense Cut (%)</span>
          <NumericDraftInput value={expenseCutPct} min={0} max={80} integer onCommit={setExpenseCutPct} className={INPUT_CLASS} />
        </label>
      </div>
    </div>
  );
});

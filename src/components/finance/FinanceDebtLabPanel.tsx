import { memo, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import { useSequenceKeyboardNav } from '../../hooks/useSequenceKeyboardNav';
import {
  formatMinorUnits,
  majorToMinor,
  minorToMajor,
  type FinanceDebtAccount,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import { compareDebtStrategies } from '../../utils/finance/financeOracle';

interface FinanceDebtLabPanelProps {
  profile: FinanceProfile;
  onChange: (next: FinanceProfile) => void;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs text-ink-primary focus:border-brand-accent focus:outline-none';

export const FinanceDebtLabPanel = memo(function FinanceDebtLabPanel({
  profile,
  onChange,
}: FinanceDebtLabPanelProps) {
  const { currency, debts } = profile;
  const [extraMonthlyMajor, setExtraMonthlyMajor] = useState<number>(() =>
    minorToMajor(Math.max(0, Math.round(profile.monthlyNetIncomeMinor * 0.05)), currency)
  );
  const [selectedMonth, setSelectedMonth] = useState(0);

  const extraMonthlyMinor = majorToMinor(extraMonthlyMajor, currency);
  const comparison = useMemo(
    () => compareDebtStrategies(debts, extraMonthlyMinor),
    [debts, extraMonthlyMinor]
  );

  const maxScheduleLen = Math.max(
    comparison.avalanche.schedule.length,
    comparison.snowball.schedule.length,
    1
  );
  const clampedMonth = Math.min(selectedMonth, maxScheduleLen - 1);

  useSequenceKeyboardNav({
    onPrev: () => setSelectedMonth((m) => Math.max(0, m - 1)),
    onNext: () => setSelectedMonth((m) => Math.min(maxScheduleLen - 1, m + 1)),
    onStart: () => setSelectedMonth(0),
    onEnd: () => setSelectedMonth(maxScheduleLen - 1),
  });

  const updateDebt = (id: string, patch: Partial<FinanceDebtAccount>) => {
    onChange({
      ...profile,
      debts: debts.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    });
  };

  const addDebt = () => {
    const newDebt: FinanceDebtAccount = {
      id: `debt-${Date.now()}`,
      name: `Debt ${debts.length + 1}`,
      balanceMinor: majorToMinor(2000, currency),
      aprPct: 12.0,
      minPaymentMinor: majorToMinor(75, currency),
    };
    onChange({ ...profile, debts: [...debts, newDebt] });
  };

  const removeDebt = (id: string) => {
    onChange({ ...profile, debts: debts.filter((d) => d.id !== id) });
  };

  const avPoint =
    comparison.avalanche.schedule[Math.min(clampedMonth, comparison.avalanche.schedule.length - 1)];
  const snPoint =
    comparison.snowball.schedule[Math.min(clampedMonth, comparison.snowball.schedule.length - 1)];

  const maxBal = Math.max(
    comparison.avalanche.schedule[0]?.totalRemainingMinor ?? 1,
    1
  );
  const svgW = 640;
  const svgH = 190;
  const pad = 20;

  const toPolyline = (schedule: typeof comparison.avalanche.schedule) =>
    schedule
      .map((pt, i) => {
        const x = pad + (i / Math.max(maxScheduleLen - 1, 1)) * (svgW - pad * 2);
        const y = svgH - pad - (pt.totalRemainingMinor / maxBal) * (svgH - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const cursorX = pad + (clampedMonth / Math.max(maxScheduleLen - 1, 1)) * (svgW - pad * 2);

  return (
    <div className="space-y-5" data-testid="finance-debt-panel">
      {/* Comparison Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-emerald-400">Avalanche (Highest APR)</div>
          <div className="mt-1 text-lg font-semibold text-ink-primary">
            {comparison.avalanche.monthsToDebtFree ?? '600+'} mo
          </div>
          <div className="text-xs text-ink-muted">
            Total interest: {formatMinorUnits(comparison.avalanche.totalInterestMinor, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-sky-400">Snowball (Smallest Balance)</div>
          <div className="mt-1 text-lg font-semibold text-ink-primary">
            {comparison.snowball.monthsToDebtFree ?? '600+'} mo
          </div>
          <div className="text-xs text-ink-muted">
            Total interest: {formatMinorUnits(comparison.snowball.totalInterestMinor, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Avalanche Advantage</div>
          <div className="mt-1 text-lg font-semibold text-emerald-400">
            {formatMinorUnits(comparison.interestSavedMinor, currency)}
          </div>
          <div className="text-xs text-ink-muted">
            Interest saved · {comparison.monthsSaved} mo faster
          </div>
        </div>
      </div>

      {/* Payoff Curve SVG */}
      <div className="rounded-2xl border border-subtle bg-surface-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-ink-primary">
            Amortization Curve (Arrow keys ← / → to inspect Month {clampedMonth})
          </span>
          <div className="flex items-center gap-4 text-ink-muted">
            <span>
              Avalanche:{' '}
              <strong className="text-emerald-400">
                {formatMinorUnits(avPoint?.totalRemainingMinor ?? 0, currency)}
              </strong>
            </span>
            <span>
              Snowball:{' '}
              <strong className="text-sky-400">
                {formatMinorUnits(snPoint?.totalRemainingMinor ?? 0, currency)}
              </strong>
            </span>
          </div>
        </div>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-48 overflow-visible" aria-label="Debt payoff curve">
          <line x1={pad} y1={svgH - pad} x2={svgW - pad} y2={svgH - pad} stroke="currentColor" strokeOpacity="0.15" />
          <line x1={cursorX} y1={pad} x2={cursorX} y2={svgH - pad} stroke="currentColor" strokeOpacity="0.3" strokeDasharray="4 4" />
          <polyline fill="none" stroke="currentColor" className="text-sky-400" strokeWidth="2.5" points={toPolyline(comparison.snowball.schedule)} />
          <polyline fill="none" stroke="currentColor" className="text-emerald-400" strokeWidth="2.5" points={toPolyline(comparison.avalanche.schedule)} />
        </svg>
      </div>

      {/* Debts List & Extra Payment */}
      <div className="rounded-2xl border border-subtle bg-surface-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            <span>Extra Monthly Payment ({currency})</span>
            <NumericDraftInput
              value={extraMonthlyMajor}
              min={0}
              integer
              onCommit={setExtraMonthlyMajor}
              className="w-36 rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs text-ink-primary"
              aria-label="Extra Monthly Payment"
            />
          </label>
          <button
            type="button"
            onClick={addDebt}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface-interactive cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Debt
          </button>
        </div>

        {debts.length === 0 ? (
          <p className="text-xs text-ink-muted py-4 text-center">No debts added. Click &ldquo;Add Debt&rdquo; to simulate payoff strategies.</p>
        ) : (
          <div className="space-y-2.5">
            {debts.map((d) => (
              <div
                key={d.id}
                className="grid grid-cols-1 sm:grid-cols-[1.5fr_1fr_0.7fr_1fr_auto] gap-2 items-center rounded-xl border border-subtle bg-surface-canvas/50 p-3"
              >
                <input
                  type="text"
                  value={d.name}
                  onChange={(e) => updateDebt(d.id, { name: e.target.value })}
                  aria-label="Debt name"
                  className={INPUT_CLASS}
                />
                <NumericDraftInput
                  value={minorToMajor(d.balanceMinor, currency)}
                  min={0}
                  integer
                  onCommit={(v) => updateDebt(d.id, { balanceMinor: majorToMinor(v, currency) })}
                  className={INPUT_CLASS}
                  aria-label={`${d.name} balance`}
                />
                <NumericDraftInput
                  value={d.aprPct}
                  min={0}
                  max={100}
                  onCommit={(v) => updateDebt(d.id, { aprPct: v })}
                  className={INPUT_CLASS}
                  aria-label={`${d.name} APR percent`}
                />
                <NumericDraftInput
                  value={minorToMajor(d.minPaymentMinor, currency)}
                  min={0}
                  integer
                  onCommit={(v) => updateDebt(d.id, { minPaymentMinor: majorToMinor(v, currency) })}
                  className={INPUT_CLASS}
                  aria-label={`${d.name} minimum payment`}
                />
                <button
                  type="button"
                  onClick={() => removeDebt(d.id)}
                  aria-label={`Remove ${d.name}`}
                  className="p-1.5 rounded-lg text-ink-muted hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

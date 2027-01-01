import { memo } from 'react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import {
  formatMinorUnits,
  majorToMinor,
  minorToMajor,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import type { CashFlowMetrics } from '../../utils/finance/financeOracle';

interface FinanceIncomeModeFieldsProps {
  profile: FinanceProfile;
  metrics: CashFlowMetrics;
  inputClass: string;
  onChange: (next: FinanceProfile) => void;
}

export const FinanceIncomeModeFields = memo(function FinanceIncomeModeFields({
  profile,
  metrics,
  inputClass,
  onChange,
}: FinanceIncomeModeFieldsProps) {
  const { currency, incomeMode } = profile;

  const updateMinor = (field: keyof FinanceProfile, majorValue: number) => {
    onChange({ ...profile, [field]: majorToMinor(majorValue, currency) });
  };

  if (incomeMode === 'none') {
    return (
      <div
        className="rounded-xl border border-subtle bg-surface-canvas/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
        data-testid="income-mode-none-summary"
      >
        <div className="space-y-0.5">
          <div className="font-medium text-ink-primary">
            Rp 0 income · Cash-Burn &amp; Runway Mode
          </div>
          <div className="text-ink-muted">
            Daily Burn:{' '}
            <strong className="text-ink-secondary">
              {formatMinorUnits(metrics.dailyBurnMinor, currency)}/hari
            </strong>
          </div>
        </div>
        {metrics.netCashOutMonths !== null && (
          <div className="text-rose-400 font-medium">
            Cash-Out Countdown: {metrics.netCashOutMonths.toFixed(1)} mo
          </div>
        )}
      </div>
    );
  }

  if (incomeMode === 'daily') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
        <label className="space-y-1.5 text-xs">
          <span className="text-ink-muted">Daily Net Income ({currency})</span>
          <NumericDraftInput
            value={minorToMajor(profile.dailyIncomeMinor, currency)}
            min={0}
            onCommit={(v) => updateMinor('dailyIncomeMinor', v)}
            className={inputClass}
            aria-label="Daily Net Income"
          />
        </label>

        <label className="space-y-1.5 text-xs">
          <span className="text-ink-muted">Working Days / mo (1–31)</span>
          <NumericDraftInput
            value={profile.workingDaysPerMonth}
            min={1}
            max={31}
            onCommit={(v) =>
              onChange({
                ...profile,
                workingDaysPerMonth: Math.min(31, Math.max(1, Math.round(v))),
              })
            }
            className={inputClass}
            aria-label="Working Days Per Month"
          />
        </label>

        <div className="rounded-lg border border-subtle bg-surface-canvas px-3 py-2 text-xs text-ink-muted">
          ≈{' '}
          <strong className="text-ink-primary">
            {formatMinorUnits(metrics.effectiveMonthlyIncomeMinor, currency)}/mo
          </strong>
        </div>
      </div>
    );
  }

  if (incomeMode === 'weekly') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
        <label className="space-y-1.5 text-xs">
          <span className="text-ink-muted">Weekly Net Income ({currency})</span>
          <NumericDraftInput
            value={minorToMajor(profile.weeklyIncomeMinor, currency)}
            min={0}
            onCommit={(v) => updateMinor('weeklyIncomeMinor', v)}
            className={inputClass}
            aria-label="Weekly Net Income"
          />
        </label>

        <div className="rounded-lg border border-subtle bg-surface-canvas px-3 py-2 text-xs text-ink-muted">
          ≈{' '}
          <strong className="text-ink-primary">
            {formatMinorUnits(metrics.effectiveMonthlyIncomeMinor, currency)}/mo
          </strong>{' '}
          (×52/12)
        </div>
      </div>
    );
  }

  if (incomeMode === 'irregular') {
    const floorSurplus = metrics.floorSurplusMinor ?? 0;
    const isFloorPositive = floorSurplus >= 0;
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Slow Month / Floor ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.irregularFloorMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('irregularFloorMinor', v)}
              className={inputClass}
              aria-label="Slow Month Floor Income"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Typical Month ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.irregularTypicalMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('irregularTypicalMinor', v)}
              className={inputClass}
              aria-label="Typical Month Income"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Peak Month ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.irregularPeakMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('irregularPeakMinor', v)}
              className={inputClass}
              aria-label="Peak Month Income"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
          <span>
            Slow-Month Surplus/Deficit:{' '}
            <strong
              className={isFloorPositive ? 'text-emerald-400' : 'text-rose-400'}
            >
              {formatMinorUnits(floorSurplus, currency, { signed: true })}
            </strong>
          </span>
          {metrics.incomeSpreadPct !== null && (
            <span>
              Spread: <strong className="text-ink-primary">{metrics.incomeSpreadPct}%</strong>
            </span>
          )}
          <span className="text-ink-secondary">Recommended buffer: 6–12 mo</span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <label className="space-y-1.5 text-xs">
        <span className="text-ink-muted">Monthly Net Income ({currency})</span>
        <NumericDraftInput
          value={minorToMajor(profile.monthlyNetIncomeMinor, currency)}
          min={0}
          onCommit={(v) => updateMinor('monthlyNetIncomeMinor', v)}
          className={inputClass}
          aria-label="Monthly Net Income"
        />
      </label>
    </div>
  );
});

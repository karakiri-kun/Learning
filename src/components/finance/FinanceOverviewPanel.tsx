import { memo } from 'react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import {
  SUPPORTED_CURRENCIES,
  formatMinorUnits,
  majorToMinor,
  minorToMajor,
  type FinanceCurrencyCode,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import type { CashFlowMetrics } from '../../utils/finance/financeOracle';

interface FinanceOverviewPanelProps {
  profile: FinanceProfile;
  metrics: CashFlowMetrics;
  successProbabilityPct: number;
  onChange: (next: FinanceProfile) => void;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary focus:border-accent-amber focus:outline-none';

export const FinanceOverviewPanel = memo(function FinanceOverviewPanel({
  profile,
  metrics,
  successProbabilityPct,
  onChange,
}: FinanceOverviewPanelProps) {
  const { currency } = profile;

  const updateMinor = (field: keyof FinanceProfile, majorValue: number) => {
    onChange({ ...profile, [field]: majorToMinor(majorValue, currency) });
  };

  const handleCurrencyChange = (nextCurrency: FinanceCurrencyCode) => {
    onChange({ ...profile, currency: nextCurrency });
  };

  return (
    <div className="space-y-6" data-testid="finance-overview-panel">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Monthly Surplus</div>
          <div
            className={`mt-1 text-xl font-semibold ${
              metrics.monthlySurplusMinor >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatMinorUnits(metrics.monthlySurplusMinor, currency, { signed: true })}
          </div>
          <div className="mt-1 text-xs text-ink-muted">Savings rate: {metrics.savingsRatePct}%</div>
        </div>

        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Emergency Runway</div>
          <div className="mt-1 text-xl font-semibold text-ink-primary">
            {metrics.normalRunwayMonths >= 999 ? '∞' : `${metrics.normalRunwayMonths} mo`}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            Austerity (fixed only):{' '}
            {metrics.austerityRunwayMonths >= 999 ? '∞' : `${metrics.austerityRunwayMonths} mo`}
          </div>
        </div>

        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Net Worth</div>
          <div
            className={`mt-1 text-xl font-semibold ${
              metrics.netWorthMinor >= 0 ? 'text-ink-primary' : 'text-rose-400'
            }`}
          >
            {formatMinorUnits(metrics.netWorthMinor, currency)}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            Total debt: {formatMinorUnits(metrics.totalDebtMinor, currency)}
          </div>
        </div>

        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">
            {profile.goalHorizonYears}y Goal Probability
          </div>
          <div
            className={`mt-1 text-xl font-semibold ${
              successProbabilityPct >= 75
                ? 'text-emerald-400'
                : successProbabilityPct >= 50
                  ? 'text-amber-400'
                  : 'text-rose-400'
            }`}
          >
            {successProbabilityPct}%
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            Target: {formatMinorUnits(profile.goalTargetMinor, currency, { compact: true })}
          </div>
        </div>
      </div>

      {/* Inputs */}
      <div className="rounded-2xl border border-subtle bg-surface-panel p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">Baseline Cash Flow & Balances</h2>
            <p className="text-xs text-ink-muted">
              Values are stored locally in integer minor units for exact ledger arithmetic.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            <span>Currency</span>
            <select
              value={currency}
              onChange={(e) => handleCurrencyChange(e.target.value as FinanceCurrencyCode)}
              className="rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs font-medium text-ink-primary focus:border-accent-amber focus:outline-none"
              data-testid="finance-currency-select"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Monthly Net Income ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.monthlyNetIncomeMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('monthlyNetIncomeMinor', v)}
              className={INPUT_CLASS}
              aria-label="Monthly Net Income"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Fixed Expenses / mo ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.monthlyFixedExpensesMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('monthlyFixedExpensesMinor', v)}
              className={INPUT_CLASS}
              aria-label="Monthly Fixed Expenses"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Variable Expenses / mo ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.monthlyVariableExpensesMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('monthlyVariableExpensesMinor', v)}
              className={INPUT_CLASS}
              aria-label="Monthly Variable Expenses"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Liquid Cash ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.liquidCashMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('liquidCashMinor', v)}
              className={INPUT_CLASS}
              aria-label="Liquid Cash"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Invested Assets ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.investedAssetsMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('investedAssetsMinor', v)}
              className={INPUT_CLASS}
              aria-label="Invested Assets"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Monthly Invest Contribution ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.monthlyInvestContributionMinor, currency)}
              min={0}
              onCommit={(v) => updateMinor('monthlyInvestContributionMinor', v)}
              className={INPUT_CLASS}
              aria-label="Monthly Investment Contribution"
            />
          </label>
        </div>

        <div className="pt-2 border-t border-subtle flex flex-wrap gap-6 text-xs text-ink-muted">
          <span>
            Total Expenses:{' '}
            <strong className="text-ink-primary">
              {formatMinorUnits(metrics.totalMonthlyExpensesMinor, currency)}
            </strong>
          </span>
          <span>
            Debt Min Payments:{' '}
            <strong className="text-ink-primary">
              {formatMinorUnits(metrics.totalDebtMinPaymentsMinor, currency)}
            </strong>
          </span>
          <span>
            Debt-to-Income:{' '}
            <strong className="text-ink-primary">{metrics.debtToIncomePct}%</strong>
          </span>
        </div>
      </div>
    </div>
  );
});

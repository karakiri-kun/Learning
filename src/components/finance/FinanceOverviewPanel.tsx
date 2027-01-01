import { memo } from 'react';
import { Sparkles, Upload } from 'lucide-react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import { FinanceAccountsCard } from './FinanceAccountsCard';
import { FinanceIncomeModeFields } from './FinanceIncomeModeFields';
import { FinanceQuickLogBar } from './FinanceQuickLogBar';
import type {
  EmpiricalIrregularIncomeEstimate,
  EmpiricalVariableExpenseEstimate,
} from '../../utils/finance/financeEmpiricalEstimator';
import type { FinanceTransaction } from '../../utils/finance/financeLedgerTypes';
import {
  formatMinorUnits,
  majorToMinor,
  minorToMajor,
  type FinanceIncomeMode,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import type { CashFlowMetrics } from '../../utils/finance/financeOracle';
import {
  evaluateFinanceGoal,
  summarizeFinanceGoals,
} from '../../utils/finance/financeGoalOracle';

const GOAL_PRIORITY_RANK: Record<string, number> = {
  essential: 0,
  high: 1,
  normal: 2,
};

const INCOME_MODE_OPTIONS: readonly {
  value: FinanceIncomeMode;
  label: string;
  testId: string;
}[] = [
  { value: 'none', label: 'None', testId: 'income-mode-none' },
  { value: 'daily', label: 'Daily', testId: 'income-mode-daily' },
  { value: 'weekly', label: 'Weekly', testId: 'income-mode-weekly' },
  { value: 'monthly', label: 'Monthly', testId: 'income-mode-monthly' },
  { value: 'irregular', label: 'Irregular', testId: 'income-mode-irregular' },
];

interface FinanceOverviewPanelProps {
  profile: FinanceProfile;
  metrics: CashFlowMetrics;
  successProbabilityPct: number;
  hydrated?: boolean;
  isEmpty?: boolean;
  isSampleData?: boolean;
  variableEstimate?: EmpiricalVariableExpenseEstimate;
  irregularIncomeEstimate?: EmpiricalIrregularIncomeEstimate;
  onQuickLogTransaction?: (tx: FinanceTransaction) => void;
  onTransferAccounts?: (params: {
    fromAccountId: string;
    toAccountId: string;
    amountMinor: number;
    feeMinor?: number;
    note?: string;
  }) => void;
  onCloseAccount?: (accountId: string, transferToAccountId: string | null) => void;
  onLoadSample?: () => void;
  onOpenLedger?: () => void;
  onOpenGoals?: () => void;
  onChange: (next: FinanceProfile) => void;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary focus:border-brand-accent focus:outline-none';

export const FinanceOverviewPanel = memo(function FinanceOverviewPanel({
  profile,
  metrics,
  successProbabilityPct,
  hydrated = true,
  isEmpty = false,
  isSampleData = false,
  variableEstimate,
  irregularIncomeEstimate,
  onQuickLogTransaction,
  onTransferAccounts,
  onCloseAccount,
  onLoadSample,
  onOpenLedger,
  onOpenGoals,
  onChange,
}: FinanceOverviewPanelProps) {
  const { currency } = profile;

  const updateMinor = (field: keyof FinanceProfile, majorValue: number) => {
    onChange({ ...profile, [field]: majorToMinor(majorValue, currency) });
  };

  const hasExpenses = metrics.totalMonthlyExpensesMinor > 0;
  const hasGoal = profile.goalTargetMinor > 0;
  const isCashBurnMode = profile.incomeMode === 'none' && hasExpenses;
  const hasIncome = metrics.effectiveMonthlyIncomeMinor > 0;
  const isVarCalibrated = variableEstimate?.confidence === 'calibrated';
  const isVarUnobserved = !variableEstimate || variableEstimate.confidence === 'unobserved';
  const uncertaintyNote = isVarUnobserved
    ? 'Fixed-only · variable unobserved'
    : !isVarCalibrated && variableEstimate
      ? `Uncertain · ${variableEstimate.entryCount} variable ${variableEstimate.entryCount === 1 ? 'entry' : 'entries'}`
      : null;

  const goalEvalContext = {
    metrics,
    variableConfidence: variableEstimate?.confidence,
  };
  const goalsSummary =
    profile.goals.length > 0
      ? summarizeFinanceGoals(
          profile.goals,
          profile.accounts,
          metrics.monthlySurplusMinor,
          goalEvalContext
        )
      : null;
  const topActiveGoalEntry =
    profile.goals.length > 0
      ? profile.goals
          .map((goal) => ({
            goal,
            evaluation: evaluateFinanceGoal(goal, profile.accounts, goalEvalContext),
          }))
          .filter(({ evaluation }) => evaluation.status !== 'achieved')
          .sort(
            (a, b) =>
              (GOAL_PRIORITY_RANK[a.goal.priority] ?? 9) -
              (GOAL_PRIORITY_RANK[b.goal.priority] ?? 9)
          )[0] ?? null
      : null;

  return (
    <div className="space-y-6" data-testid="finance-overview-panel">
      {onQuickLogTransaction && (
        <FinanceQuickLogBar
          accounts={profile.accounts}
          onQuickLogTransaction={onQuickLogTransaction}
          onTransferAccounts={onTransferAccounts}
        />
      )}
      {isSampleData && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300"
          data-testid="finance-sample-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Sample Indonesian Profile Active — edit any field or import your bank CSV to replace.
          </span>
        </div>
      )}

      {hydrated && isEmpty && (
        <div
          className="rounded-2xl border border-subtle bg-surface-panel p-5 flex flex-wrap items-center justify-between gap-4"
          data-testid="finance-empty-onboarding"
        >
          <div className="space-y-1 max-w-xl">
            <h2 className="text-sm font-semibold text-ink-primary">
              Start with your real Rupiah numbers
            </h2>
            <p className="text-xs text-ink-muted">
              Enter your monthly income, expenses, and balances below, import a bank statement CSV in{' '}
              <strong className="text-ink-secondary">Ledger &amp; CSV</strong>, or load an optional
              sample Indonesian profile to explore the simulators.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenLedger && (
              <button
                type="button"
                onClick={onOpenLedger}
                className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-3 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Import CSV
              </button>
            )}
            {onLoadSample && (
              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface-elevated cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Load Sample Profile
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">
            {isCashBurnMode ? 'Monthly Cash Burn' : 'Monthly Surplus'}
          </div>
          <div
            className={`mt-1 text-xl font-semibold ${
              !hasIncome && !hasExpenses
                ? 'text-ink-muted'
                : metrics.monthlySurplusMinor >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
            }`}
          >
            {!hasIncome && !hasExpenses
              ? '—'
              : formatMinorUnits(metrics.monthlySurplusMinor, currency, { signed: true })}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {isCashBurnMode
              ? `Daily burn: ${formatMinorUnits(metrics.dailyBurnMinor, currency)}/day`
              : `Savings rate: ${metrics.savingsRatePct === null ? '—' : `${metrics.savingsRatePct}%`}`}
          </div>
          {uncertaintyNote && (
            <div className="mt-1 text-[11px] text-tone-warn">{uncertaintyNote}</div>
          )}
        </div>

        <div className="rounded-xl border border-subtle bg-surface-panel p-4">
          <div className="text-[11px] uppercase tracking-wider text-ink-muted">Emergency Runway</div>
          <div
            className={`mt-1 text-xl font-semibold ${
              hasExpenses ? 'text-ink-primary' : 'text-ink-muted'
            }`}
          >
            {!hasExpenses
              ? '—'
              : metrics.normalRunwayMonths >= 999
                ? '∞'
                : `${metrics.normalRunwayMonths} mo`}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {isCashBurnMode && metrics.netCashOutMonths !== null
              ? `Net cash-out: ${metrics.netCashOutMonths} mo`
              : `${metrics.runwayTargetSource === 'goal' ? 'Goal buffer' : 'Target buffer'}: ${metrics.recommendedRunwayMonths} mo`}
          </div>
          {uncertaintyNote && (
            <div className="mt-1 text-[11px] text-tone-warn">{uncertaintyNote}</div>
          )}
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

        {profile.goals.length > 0 && goalsSummary ? (
          <button
            type="button"
            onClick={onOpenGoals}
            data-testid="overview-financial-goals-kpi"
            className="rounded-xl border border-subtle bg-surface-panel p-4 text-left transition-colors hover:border-brand-accent/40 hover:bg-surface-elevated/40 cursor-pointer"
          >
            <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
              FINANCIAL GOALS
            </div>
            {goalsSummary.achievedCount === goalsSummary.totalGoals ? (
              <>
                <div className="mt-1 text-xl font-semibold text-tone-ok">All achieved</div>
                <div className="mt-1 text-xs text-ink-muted">
                  {goalsSummary.achievedCount}/{goalsSummary.totalGoals} done
                </div>
              </>
            ) : topActiveGoalEntry ? (
              <>
                <div
                  className={`mt-1 text-xl font-semibold ${
                    topActiveGoalEntry.evaluation.status === 'achieved' ||
                    topActiveGoalEntry.evaluation.status === 'on_track'
                      ? 'text-tone-ok'
                      : topActiveGoalEntry.evaluation.status === 'behind'
                        ? 'text-tone-warn'
                        : 'text-ink-primary'
                  }`}
                >
                  {topActiveGoalEntry.evaluation.progressPct}%
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  {topActiveGoalEntry.goal.name} ·{' '}
                  {topActiveGoalEntry.evaluation.status.replace('_', ' ')}
                  {profile.goals.length > 1 ? ` · ${profile.goals.length} goals` : ''}
                </div>
              </>
            ) : null}
            {onOpenGoals && (
              <div className="mt-1 text-[11px] text-ink-muted">Open Goals →</div>
            )}
          </button>
        ) : hasGoal ? (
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
              {successProbabilityPct.toFixed(1)}%
            </div>
            <div className="mt-1 text-xs text-ink-muted">
              Target: {formatMinorUnits(profile.goalTargetMinor, currency, { compact: true })}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenGoals}
            data-testid="overview-financial-goals-kpi"
            className="rounded-xl border border-subtle bg-surface-panel p-4 text-left transition-colors hover:border-brand-accent/40 hover:bg-surface-elevated/40 cursor-pointer"
          >
            <div className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
              FINANCIAL GOALS
            </div>
            <div className="mt-1 text-xl font-semibold text-ink-muted">0 active</div>
            <div className="mt-1 text-xs text-ink-muted">Add a goal in Goals →</div>
          </button>
        )}
      </div>

      {/* Inputs */}
      <div className="rounded-2xl border border-subtle bg-surface-panel p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">Baseline Cash Flow</h2>
            <p className="text-xs text-ink-muted">
              Values are stored locally as exact integer Rupiah amounts.
            </p>
          </div>
          <div
            className="rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs font-medium text-ink-secondary"
            data-testid="finance-currency-badge"
          >
            IDR · Rupiah (Rp)
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-secondary">Income Pattern</span>
            <SegmentedControl
              options={INCOME_MODE_OPTIONS}
              value={profile.incomeMode}
              onChange={(incomeMode) => onChange({ ...profile, incomeMode })}
              ariaLabel="Income Pattern"
              size="sm"
            />
          </div>

          <FinanceIncomeModeFields
            profile={profile}
            metrics={metrics}
            inputClass={INPUT_CLASS}
            irregularIncomeEstimate={irregularIncomeEstimate}
            onChange={onChange}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Fixed Expenses / mo ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.monthlyFixedExpensesMinor, currency)}
              min={0}
              integer
              onCommit={(v) => updateMinor('monthlyFixedExpensesMinor', v)}
              className={INPUT_CLASS}
              aria-label="Monthly Fixed Expenses"
            />
          </label>

          <div
            className="space-y-1.5 text-xs"
            data-testid="variable-expenses-empirical-box"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">Variable Expenses / mo ({currency})</span>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  isVarCalibrated
                    ? 'border-tone-ok/30 bg-tone-ok/15 text-tone-ok'
                    : 'border-tone-warn/30 bg-tone-warn/15 text-tone-warn'
                }`}
              >
                {isVarUnobserved
                  ? 'Uncertain · Unobserved'
                  : variableEstimate.label}
              </span>
            </div>
            <div className="w-full rounded-lg border border-subtle bg-surface-canvas/70 px-3 py-2 text-sm font-semibold text-ink-primary">
              {isVarUnobserved
                ? '—'
                : formatMinorUnits(variableEstimate.estimatedMonthlyMinor, currency)}
            </div>
            {variableEstimate && variableEstimate.monthsObserved >= 2 && (
              <div className="text-[11px] text-ink-muted">
                Range: {formatMinorUnits(variableEstimate.minMonthlyMinor, currency)} –{' '}
                {formatMinorUnits(variableEstimate.maxMonthlyMinor, currency)}/mo
              </div>
            )}
          </div>

          <label className="space-y-1.5 text-xs">
            <span className="text-ink-muted">Monthly Invest Contribution ({currency})</span>
            <NumericDraftInput
              value={minorToMajor(profile.monthlyInvestContributionMinor, currency)}
              min={0}
              integer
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
            <strong className={metrics.debtToIncomePct === null ? 'text-ink-muted' : 'text-ink-primary'}>
              {metrics.debtToIncomePct === null ? '—' : `${metrics.debtToIncomePct}%`}
            </strong>
          </span>
        </div>
      </div>

      <FinanceAccountsCard
        profile={profile}
        onChange={onChange}
        onCloseAccount={onCloseAccount}
      />
    </div>
  );
});

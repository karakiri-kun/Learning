import { memo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import {
  formatMinorUnits,
  type FinanceAccount,
  type FinanceCurrencyCode,
  type FinanceGoal,
  type FinanceGoalCategory,
  type FinanceGoalPriority,
  type FinanceGoalTargetKind,
} from '../../utils/finance/financeTypes';

interface FinanceAddGoalFormProps {
  currency: FinanceCurrencyCode;
  accounts: readonly FinanceAccount[];
  recommendedRunwayMonths?: number;
  onAdd: (goal: FinanceGoal) => void;
}

const TARGET_KIND_OPTIONS: readonly { value: FinanceGoalTargetKind; label: string }[] = [
  { value: 'fixed_amount', label: 'Fixed IDR' },
  { value: 'runway_months', label: 'Runway (mo)' },
  { value: 'debt_free', label: 'Debt-Free' },
  { value: 'savings_rate_pct', label: 'Savings Rate %' },
];

export const GOAL_CATEGORY_OPTIONS: readonly { value: FinanceGoalCategory; label: string }[] = [
  { value: 'emergency', label: 'Emergency Fund' },
  { value: 'home', label: 'Home Down Payment' },
  { value: 'education', label: 'Education' },
  { value: 'retirement', label: 'Retirement' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'travel', label: 'Travel' },
  { value: 'custom', label: 'Custom' },
];

export const GOAL_PRIORITY_OPTIONS: readonly { value: FinanceGoalPriority; label: string }[] = [
  { value: 'essential', label: 'Essential' },
  { value: 'high', label: 'High' },
  { value: 'normal', label: 'Normal' },
];

export const FinanceAddGoalForm = memo(function FinanceAddGoalForm({
  currency,
  accounts,
  recommendedRunwayMonths,
  onAdd,
}: FinanceAddGoalFormProps) {
  const defaultRunwayMonths =
    typeof recommendedRunwayMonths === 'number' && Number.isFinite(recommendedRunwayMonths)
      ? Math.max(1, Math.min(60, Math.round(recommendedRunwayMonths)))
      : 6;

  const [targetKind, setTargetKind] = useState<FinanceGoalTargetKind>('fixed_amount');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FinanceGoalCategory>('emergency');
  const [priority, setPriority] = useState<FinanceGoalPriority>('high');
  const [targetMinor, setTargetMinor] = useState(0);
  const [targetRunwayMonths, setTargetRunwayMonths] = useState(defaultRunwayMonths);
  const [targetSavingsRatePct, setTargetSavingsRatePct] = useState(20);
  const [currentSavedMinor, setCurrentSavedMinor] = useState(0);
  const [monthlyContributionMinor, setMonthlyContributionMinor] = useState(0);
  const [targetMonths, setTargetMonths] = useState(0);
  const [linkedAccountId, setLinkedAccountId] = useState('');

  const handleTargetKindChange = (nextKind: FinanceGoalTargetKind) => {
    setTargetKind(nextKind);
    if (nextKind === 'runway_months') {
      setTargetRunwayMonths(defaultRunwayMonths);
    }
  };

  const fmt = (minor: number, compact = false) =>
    formatMinorUnits(minor, currency, { compact });

  const canSubmit =
    Boolean(name.trim()) &&
    (targetKind !== 'fixed_amount' || targetMinor > 0) &&
    (targetKind !== 'runway_months' || targetRunwayMonths >= 1) &&
    (targetKind !== 'savings_rate_pct' || targetSavingsRatePct >= 1);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !canSubmit) return;

    const newGoal: FinanceGoal = {
      id: `goal-${Date.now()}`,
      name: trimmedName,
      category,
      priority,
      targetKind,
      targetMinor: targetKind === 'fixed_amount' ? Math.max(1, Math.round(targetMinor)) : 0,
      ...(targetKind === 'runway_months'
        ? { targetRunwayMonths: Math.max(1, Math.min(60, Math.round(targetRunwayMonths))) }
        : {}),
      ...(targetKind === 'savings_rate_pct'
        ? { targetSavingsRatePct: Math.max(1, Math.min(90, Math.round(targetSavingsRatePct))) }
        : {}),
      currentSavedMinor:
        targetKind === 'fixed_amount' || targetKind === 'runway_months'
          ? Math.max(0, Math.round(currentSavedMinor))
          : 0,
      monthlyContributionMinor:
        targetKind === 'savings_rate_pct' ? 0 : Math.max(0, Math.round(monthlyContributionMinor)),
      targetMonths: Math.max(0, Math.min(600, Math.round(targetMonths))),
      ...((targetKind === 'fixed_amount' || targetKind === 'runway_months') && linkedAccountId
        ? { linkedAccountId }
        : {}),
    };

    onAdd(newGoal);
    setName('');
    setTargetMinor(0);
    setCurrentSavedMinor(0);
    setMonthlyContributionMinor(0);
    setLinkedAccountId('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
          <Plus className="w-4 h-4 text-ink-muted" aria-hidden="true" />
          Add Financial Goal
        </div>

        <SegmentedControl
          options={TARGET_KIND_OPTIONS}
          value={targetKind}
          onChange={handleTargetKindChange}
          ariaLabel="Goal target mode"
          size="sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="space-y-1">
          <span className="block text-[11px] text-ink-muted">Goal Name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              targetKind === 'runway_months'
                ? 'e.g., Emergency Fund 12 mo'
                : targetKind === 'debt_free'
                  ? 'e.g., Debt-Free Plan'
                  : targetKind === 'savings_rate_pct'
                    ? 'e.g., 25% Savings Rate'
                    : 'e.g., Home Down Payment'
            }
            className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-1 focus:ring-brand-accent"
          />
        </label>

        <label className="space-y-1">
          <span className="block text-[11px] text-ink-muted">Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as FinanceGoalCategory)}
            className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
          >
            {GOAL_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="block text-[11px] text-ink-muted">Priority</span>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as FinanceGoalPriority)}
            className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
          >
            {GOAL_PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {(targetKind === 'fixed_amount' || targetKind === 'runway_months') && (
          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">
              {targetKind === 'runway_months'
                ? 'Link Account (Default: All Liquid)'
                : 'Link to Account (Optional)'}
            </span>
            <select
              value={linkedAccountId}
              onChange={(e) => setLinkedAccountId(e.target.value)}
              className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
            >
              <option value="">
                {targetKind === 'runway_months' ? 'All Liquid Cash' : 'Manual saved balance'}
              </option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({fmt(acc.balanceMinor, true)})
                </option>
              ))}
            </select>
          </label>
        )}

        {targetKind === 'fixed_amount' && (
          <>
            <label className="space-y-1">
              <span className="block text-[11px] text-ink-muted">Target (IDR)</span>
              <NumericDraftInput
                value={targetMinor}
                onCommit={setTargetMinor}
                min={0}
                integer
                ariaLabel="Goal target in IDR"
                className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
              />
            </label>

            {!linkedAccountId && (
              <label className="space-y-1">
                <span className="block text-[11px] text-ink-muted">Current Saved (IDR)</span>
                <NumericDraftInput
                  value={currentSavedMinor}
                  onCommit={setCurrentSavedMinor}
                  min={0}
                  integer
                  ariaLabel="Goal current saved in IDR"
                  className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
                />
              </label>
            )}
          </>
        )}

        {targetKind === 'runway_months' && (
          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">
              Buffer Size (Months of Expenses)
            </span>
            <NumericDraftInput
              value={targetRunwayMonths}
              onCommit={setTargetRunwayMonths}
              min={1}
              max={60}
              integer
              ariaLabel="Buffer size in months of expenses"
              className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
            />
          </label>
        )}

        {targetKind === 'savings_rate_pct' && (
          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">Target Savings Rate (%)</span>
            <NumericDraftInput
              value={targetSavingsRatePct}
              onCommit={setTargetSavingsRatePct}
              min={1}
              max={90}
              integer
              ariaLabel="Target savings rate percent"
              className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
            />
          </label>
        )}

        {targetKind !== 'savings_rate_pct' && (
          <>
            <label className="space-y-1">
              <span className="block text-[11px] text-ink-muted">
                {targetKind === 'debt_free'
                  ? 'Extra Monthly Payment (IDR)'
                  : 'Monthly Pace (Optional · Auto)'}
              </span>
              <NumericDraftInput
                value={monthlyContributionMinor}
                onCommit={setMonthlyContributionMinor}
                min={0}
                integer
                placeholder="Auto from surplus"
                ariaLabel="Goal monthly pace in IDR"
                className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] text-ink-muted">
                Deadline in Months (Optional · Auto ETA)
              </span>
              <NumericDraftInput
                value={targetMonths}
                onCommit={setTargetMonths}
                min={0}
                max={600}
                integer
                placeholder="Auto ETA"
                ariaLabel="Goal deadline in months"
                className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
              />
            </label>
          </>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-accent px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add Goal
        </button>
      </div>
    </form>
  );
});

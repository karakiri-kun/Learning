import { memo, useMemo, useState, type FormEvent } from 'react';
import { Link2, Plus, Target, Trash2 } from 'lucide-react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import {
  evaluateFinanceGoal,
  summarizeFinanceGoals,
  type FinanceGoalStatus,
} from '../../utils/finance/financeGoalOracle';
import {
  formatMinorUnits,
  type FinanceGoal,
  type FinanceGoalCategory,
  type FinanceGoalPriority,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';

interface FinanceGoalsPanelProps {
  profile: FinanceProfile;
  monthlySurplusMinor: number;
  onChange: (next: FinanceProfile) => void;
}

const CATEGORY_OPTIONS: readonly { value: FinanceGoalCategory; label: string }[] = [
  { value: 'emergency', label: 'Emergency Fund' },
  { value: 'home', label: 'Home / DP Rumah' },
  { value: 'education', label: 'Education' },
  { value: 'retirement', label: 'Retirement' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'travel', label: 'Travel' },
  { value: 'custom', label: 'Custom' },
];

const PRIORITY_OPTIONS: readonly { value: FinanceGoalPriority; label: string }[] = [
  { value: 'essential', label: 'Essential' },
  { value: 'high', label: 'High' },
  { value: 'normal', label: 'Normal' },
];

const STATUS_META: Record<
  FinanceGoalStatus,
  { label: string; textClass: string; badgeClass: string }
> = {
  achieved: {
    label: 'Achieved',
    textClass: 'text-tone-ok',
    badgeClass: 'border-subtle bg-surface-elevated text-tone-ok',
  },
  on_track: {
    label: 'On Track',
    textClass: 'text-tone-ok',
    badgeClass: 'border-subtle bg-surface-elevated text-tone-ok',
  },
  behind: {
    label: 'Behind',
    textClass: 'text-tone-warn',
    badgeClass: 'border-subtle bg-surface-elevated text-tone-warn',
  },
  stalled: {
    label: 'Stalled',
    textClass: 'text-tone-error',
    badgeClass: 'border-subtle bg-surface-elevated text-tone-error',
  },
};

function getCategoryLabel(category: FinanceGoalCategory): string {
  return CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label ?? category;
}

function getPriorityLabel(priority: FinanceGoalPriority): string {
  return PRIORITY_OPTIONS.find((opt) => opt.value === priority)?.label ?? priority;
}

export const FinanceGoalsPanel = memo(function FinanceGoalsPanel({
  profile,
  monthlySurplusMinor,
  onChange,
}: FinanceGoalsPanelProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FinanceGoalCategory>('emergency');
  const [priority, setPriority] = useState<FinanceGoalPriority>('high');
  const [targetMinor, setTargetMinor] = useState(50_000_000);
  const [currentSavedMinor, setCurrentSavedMinor] = useState(0);
  const [monthlyContributionMinor, setMonthlyContributionMinor] = useState(2_000_000);
  const [targetMonths, setTargetMonths] = useState(24);
  const [linkedAccountId, setLinkedAccountId] = useState('');

  const fmt = (minor: number, compact = false) =>
    formatMinorUnits(minor, profile.currency, { compact });

  const summary = useMemo(
    () => summarizeFinanceGoals(profile.goals, profile.accounts, monthlySurplusMinor),
    [profile.goals, profile.accounts, monthlySurplusMinor]
  );

  const handleAddGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || targetMinor <= 0) return;

    const newGoal: FinanceGoal = {
      id: `goal-${Date.now()}`,
      name: trimmedName,
      category,
      priority,
      targetMinor: Math.max(1, Math.round(targetMinor)),
      currentSavedMinor: Math.max(0, Math.round(currentSavedMinor)),
      monthlyContributionMinor: Math.max(0, Math.round(monthlyContributionMinor)),
      targetMonths: Math.max(1, Math.min(600, Math.round(targetMonths))),
      ...(linkedAccountId ? { linkedAccountId } : {}),
    };

    onChange({
      ...profile,
      goals: [...profile.goals, newGoal],
      updatedAtIso: new Date().toISOString(),
    });

    setName('');
    setCurrentSavedMinor(0);
    setLinkedAccountId('');
  };

  const handleUpdateGoal = (goalId: string, patch: Partial<FinanceGoal>) => {
    onChange({
      ...profile,
      goals: profile.goals.map((g) => (g.id === goalId ? { ...g, ...patch } : g)),
      updatedAtIso: new Date().toISOString(),
    });
  };

  const handleDeleteGoal = (goalId: string) => {
    onChange({
      ...profile,
      goals: profile.goals.filter((g) => g.id !== goalId),
      updatedAtIso: new Date().toISOString(),
    });
  };

  const overallPct =
    summary.totalTargetMinor > 0
      ? Math.min(100, Math.round((summary.totalSavedMinor / summary.totalTargetMinor) * 1000) / 10)
      : 0;

  return (
    <div className="space-y-4" data-testid="finance-goals-panel">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-1">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Total Saved / Target
          </div>
          <div className="text-lg font-semibold tabular-nums text-ink-primary">
            {fmt(summary.totalSavedMinor, true)}{' '}
            <span className="text-xs font-normal text-ink-muted">
              / {fmt(summary.totalTargetMinor, true)} ({overallPct}%)
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-1">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">Active Goals</div>
          <div className="text-lg font-semibold tabular-nums text-ink-primary">
            {summary.totalGoals}{' '}
            <span className="text-xs font-normal text-ink-muted">
              ({summary.achievedCount} achieved)
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-1">
          <div className="text-[11px] uppercase tracking-wide text-ink-muted">
            Monthly Committed vs. Surplus
          </div>
          <div className="text-lg font-semibold tabular-nums text-ink-primary">
            {fmt(summary.totalCommittedMonthlyMinor, true)}{' '}
            <span className="text-xs font-normal text-ink-muted">
              / {fmt(summary.availableSurplusMinor, true)}
            </span>
          </div>
          {summary.overcommittedByMinor > 0 && (
            <p className="text-xs font-medium text-tone-warn">
              Overcommitted by {fmt(summary.overcommittedByMinor)}/mo beyond current surplus.
            </p>
          )}
        </div>
      </div>

      {/* Add Financial Goal Form */}
      <form
        onSubmit={handleAddGoal}
        className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
          <Plus className="w-4 h-4 text-ink-muted" aria-hidden="true" />
          Add Financial Goal
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">Goal Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Dana Darurat 6 Bulan"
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
              {CATEGORY_OPTIONS.map((opt) => (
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
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">Link to Account (Optional)</span>
            <select
              value={linkedAccountId}
              onChange={(e) => setLinkedAccountId(e.target.value)}
              className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
            >
              <option value="">Manual saved balance</option>
              {profile.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({fmt(acc.balanceMinor, true)})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">Target (IDR)</span>
            <NumericDraftInput
              value={targetMinor}
              onCommit={setTargetMinor}
              min={1}
              integer
              ariaLabel="Goal target in IDR"
              className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">
              Current Saved (IDR){linkedAccountId ? ' — linked' : ''}
            </span>
            <NumericDraftInput
              value={currentSavedMinor}
              onCommit={setCurrentSavedMinor}
              min={0}
              integer
              disabled={Boolean(linkedAccountId)}
              ariaLabel="Goal current saved in IDR"
              className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary disabled:opacity-50 focus:outline-none focus:ring-1 focus:ring-brand-accent"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">Monthly Contribution (IDR)</span>
            <NumericDraftInput
              value={monthlyContributionMinor}
              onCommit={setMonthlyContributionMinor}
              min={0}
              integer
              ariaLabel="Goal monthly contribution in IDR"
              className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] text-ink-muted">Target Horizon (Months)</span>
            <NumericDraftInput
              value={targetMonths}
              onCommit={setTargetMonths}
              min={1}
              max={600}
              integer
              ariaLabel="Goal target horizon in months"
              className="w-full rounded-lg border border-subtle bg-surface-elevated px-3 py-1.5 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!name.trim() || targetMinor <= 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-accent px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Goal
          </button>
        </div>
      </form>

      {/* Goals List */}
      {profile.goals.length === 0 ? (
        <div className="rounded-xl border border-subtle bg-surface-panel p-8 text-center space-y-2">
          <Target className="w-6 h-6 mx-auto text-ink-muted" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-ink-primary">No financial goals yet</h3>
          <p className="text-xs text-ink-muted max-w-md mx-auto">
            Add your first target above — such as Dana Darurat 6 Bulan or DP Rumah — to track deterministic monthly pace and account-linked progress.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {profile.goals.map((goal) => {
            const evalResult = evaluateFinanceGoal(goal, profile.accounts);
            const statusMeta = STATUS_META[evalResult.status];
            const barClass = evalResult.status === 'achieved' ? 'bg-tone-ok' : 'bg-brand-accent';

            return (
              <div
                key={goal.id}
                className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink-primary">{goal.name}</h3>
                      <span className="rounded-md border border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                        {getCategoryLabel(goal.category)}
                      </span>
                      <span className="rounded-md border border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                        {getPriorityLabel(goal.priority)}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <div className="text-xs tabular-nums text-ink-secondary">
                      {fmt(evalResult.effectiveSavedMinor)} / {fmt(goal.targetMinor)}{' '}
                      <span className="text-ink-muted">({evalResult.progressPct}%)</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteGoal(goal.id)}
                    aria-label={`Delete ${goal.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2 py-1 text-[11px] text-ink-muted hover:text-tone-error hover:bg-surface-elevated cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className={`h-full transition-all ${barClass}`}
                    style={{ width: `${Math.max(0, Math.min(100, evalResult.progressPct))}%` }}
                  />
                </div>

                {/* Deterministic Pace Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="text-[11px] text-ink-muted">Required / mo</div>
                    <div className="font-medium tabular-nums text-ink-primary">
                      {fmt(evalResult.requiredMonthlyMinor)}
                    </div>
                  </div>

                  <label className="space-y-1">
                    <span className="block text-[11px] text-ink-muted">Your pace / mo (IDR)</span>
                    <NumericDraftInput
                      value={goal.monthlyContributionMinor}
                      onCommit={(next) =>
                        handleUpdateGoal(goal.id, { monthlyContributionMinor: next })
                      }
                      min={0}
                      integer
                      ariaLabel={`${goal.name} monthly contribution`}
                      className="w-full rounded-lg border border-subtle bg-surface-elevated px-2.5 py-1 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
                    />
                  </label>

                  <div className="space-y-1">
                    <div className="text-[11px] text-ink-muted">Projected ETA</div>
                    <div className="font-medium tabular-nums text-ink-primary">
                      {evalResult.projectedMonthsAtPace === null
                        ? '—'
                        : `${evalResult.projectedMonthsAtPace} mo`}
                      {evalResult.status === 'behind' && evalResult.monthlyGapMinor > 0 && (
                        <span className="block text-[11px] font-normal text-tone-warn">
                          Gap: {fmt(evalResult.monthlyGapMinor)}/mo
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    {evalResult.linkedAccountName ? (
                      <>
                        <div className="text-[11px] text-ink-muted">Saved Source</div>
                        <div className="inline-flex items-center gap-1 rounded-md border border-subtle bg-surface-elevated px-2 py-1 text-[11px] text-ink-secondary">
                          <Link2 className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                          Linked to {evalResult.linkedAccountName}
                        </div>
                      </>
                    ) : (
                      <label className="space-y-1 block">
                        <span className="block text-[11px] text-ink-muted">Saved (IDR)</span>
                        <NumericDraftInput
                          value={goal.currentSavedMinor}
                          onCommit={(next) =>
                            handleUpdateGoal(goal.id, { currentSavedMinor: next })
                          }
                          min={0}
                          integer
                          ariaLabel={`${goal.name} saved amount`}
                          className="w-full rounded-lg border border-subtle bg-surface-elevated px-2.5 py-1 text-xs tabular-nums text-ink-primary focus:outline-none focus:ring-1 focus:ring-brand-accent"
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

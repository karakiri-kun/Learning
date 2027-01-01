import { memo, useMemo } from 'react';
import { Link2, Target, Trash2 } from 'lucide-react';
import { MorphingNumericField } from '../ui/MorphingNumericField';
import {
  FinanceAddGoalForm,
  GOAL_CATEGORY_OPTIONS,
  GOAL_PRIORITY_OPTIONS,
} from './FinanceAddGoalForm';
import type { EmpiricalConfidence } from '../../utils/finance/financeEmpiricalEstimator';
import type { CashFlowMetrics } from '../../utils/finance/financeOracle';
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
  metrics?: CashFlowMetrics;
  variableConfidence?: EmpiricalConfidence;
  onChange: (next: FinanceProfile) => void;
}

const STATUS_META: Record<
  FinanceGoalStatus,
  { label: string; badgeClass: string }
> = {
  achieved: {
    label: 'Achieved',
    badgeClass: 'border-subtle bg-surface-elevated text-tone-ok',
  },
  on_track: {
    label: 'On Track',
    badgeClass: 'border-subtle bg-surface-elevated text-tone-ok',
  },
  behind: {
    label: 'Behind',
    badgeClass: 'border-subtle bg-surface-elevated text-tone-warn',
  },
  stalled: {
    label: 'Stalled',
    badgeClass: 'border-subtle bg-surface-elevated text-tone-error',
  },
};

function getCategoryLabel(category: FinanceGoalCategory): string {
  return GOAL_CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label ?? category;
}

function getPriorityLabel(priority: FinanceGoalPriority): string {
  return GOAL_PRIORITY_OPTIONS.find((opt) => opt.value === priority)?.label ?? priority;
}

export const FinanceGoalsPanel = memo(function FinanceGoalsPanel({
  profile,
  monthlySurplusMinor,
  metrics,
  variableConfidence,
  onChange,
}: FinanceGoalsPanelProps) {
  const fmt = (minor: number, compact = false) =>
    formatMinorUnits(minor, profile.currency, { compact });

  const goalContext = useMemo(
    () => ({ metrics, variableConfidence }),
    [metrics, variableConfidence]
  );

  const summary = useMemo(
    () => summarizeFinanceGoals(profile.goals, profile.accounts, monthlySurplusMinor, goalContext),
    [profile.goals, profile.accounts, monthlySurplusMinor, goalContext]
  );

  const handleAddGoal = (newGoal: FinanceGoal) => {
    onChange({
      ...profile,
      goals: [...profile.goals, newGoal],
      updatedAtIso: new Date().toISOString(),
    });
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
      <FinanceAddGoalForm
        currency={profile.currency}
        accounts={profile.accounts}
        recommendedRunwayMonths={metrics?.recommendedRunwayMonths}
        onAdd={handleAddGoal}
      />

      {/* Goals List */}
      {profile.goals.length === 0 ? (
        <div className="rounded-xl border border-subtle bg-surface-panel p-8 text-center space-y-2">
          <Target className="w-6 h-6 mx-auto text-ink-muted" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-ink-primary">No financial goals yet</h3>
          <p className="text-xs text-ink-muted max-w-md mx-auto">
            Add your first target above — such as a dynamic runway fund, debt-free plan, savings rate target, or fixed IDR goal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {profile.goals.map((goal) => {
            const evalResult = evaluateFinanceGoal(goal, profile.accounts, goalContext);
            const statusMeta = STATUS_META[evalResult.status];
            const barClass = evalResult.status === 'achieved' ? 'bg-tone-ok' : 'bg-brand-accent';
            const kind = goal.targetKind ?? 'fixed_amount';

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
                      {evalResult.isUncertain && (
                        <span className="text-[11px] font-medium text-tone-warn">Uncertain</span>
                      )}
                    </div>
                    <div className="text-xs tabular-nums text-ink-secondary">
                      {evalResult.targetSummaryLabel}{' '}
                      <span className="text-ink-muted">({evalResult.progressPct}%)</span>
                    </div>
                    {evalResult.subtitle && (
                      <p className="text-[11px] text-tone-warn">{evalResult.subtitle}</p>
                    )}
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
                {kind !== 'savings_rate_pct' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="text-[11px] text-ink-muted">
                        {evalResult.hasDeadline ? 'Required / mo' : 'Auto ETA'}
                      </div>
                      <div className="font-medium tabular-nums text-ink-primary">
                        {evalResult.hasDeadline
                          ? fmt(evalResult.requiredMonthlyMinor)
                          : evalResult.projectedMonthsAtPace !== null
                            ? `~${evalResult.projectedMonthsAtPace} mo at current pace`
                            : 'Needs positive surplus'}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="block text-[11px] text-ink-muted">
                        {kind === 'debt_free' ? 'Extra payment / mo' : 'Your pace / mo'}
                      </span>
                      <MorphingNumericField
                        mode="morph"
                        value={goal.monthlyContributionMinor}
                        formatDisplay={() =>
                          evalResult.isAutoPace
                            ? `Auto pace · ${fmt(evalResult.effectiveMonthlyPaceMinor)}/mo`
                            : `${fmt(evalResult.effectiveMonthlyPaceMinor)}/mo`
                        }
                        onCommit={(next) =>
                          handleUpdateGoal(goal.id, { monthlyContributionMinor: next })
                        }
                        min={0}
                        integer
                        ariaLabel={`${goal.name} monthly contribution`}
                        displayClassName="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 font-mono tabular-nums text-xs font-semibold text-ink-primary hover:bg-surface-elevated transition-colors cursor-pointer"
                      />
                    </div>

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

                    {kind !== 'debt_free' && (
                      <div className="space-y-1">
                        {evalResult.linkedAccountName ? (
                          <>
                            <div className="text-[11px] text-ink-muted">Saved Source</div>
                            <div className="flex flex-wrap items-center gap-2">
                              <MorphingNumericField
                                mode="display"
                                value={evalResult.effectiveSavedMinor}
                                formatDisplay={(v) => fmt(v)}
                                displayClassName="font-mono tabular-nums text-xs font-semibold text-ink-primary"
                              />
                              <div className="inline-flex items-center gap-1 rounded-md border border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] text-ink-secondary">
                                <Link2 className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                                Linked to {evalResult.linkedAccountName}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="space-y-1">
                            <span className="block text-[11px] text-ink-muted">Saved</span>
                            <MorphingNumericField
                              mode="morph"
                              value={goal.currentSavedMinor}
                              formatDisplay={(v) => fmt(v)}
                              onCommit={(next) =>
                                handleUpdateGoal(goal.id, { currentSavedMinor: next })
                              }
                              min={0}
                              integer
                              ariaLabel={`${goal.name} saved amount`}
                              displayClassName="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 font-mono tabular-nums text-xs font-semibold text-ink-primary hover:bg-surface-elevated transition-colors cursor-pointer"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

import type { FinanceAccount, FinanceGoal } from './financeTypes.ts';

export type FinanceGoalStatus = 'achieved' | 'on_track' | 'behind' | 'stalled';

export interface FinanceGoalEvaluation {
  readonly goalId: string;
  readonly effectiveSavedMinor: number;
  readonly linkedAccountName: string | null;
  readonly remainingMinor: number;
  readonly progressPct: number;
  readonly requiredMonthlyMinor: number;
  readonly projectedMonthsAtPace: number | null;
  readonly monthlyGapMinor: number;
  readonly status: FinanceGoalStatus;
}

export interface FinanceGoalsSummary {
  readonly totalGoals: number;
  readonly achievedCount: number;
  readonly totalTargetMinor: number;
  readonly totalSavedMinor: number;
  readonly totalCommittedMonthlyMinor: number;
  readonly availableSurplusMinor: number;
  readonly overcommittedByMinor: number;
}

export function evaluateFinanceGoal(
  goal: FinanceGoal,
  accounts: readonly FinanceAccount[]
): FinanceGoalEvaluation {
  const linkedAccount = goal.linkedAccountId
    ? accounts.find((a) => a.id === goal.linkedAccountId) ?? null
    : null;

  const effectiveSavedMinor = linkedAccount
    ? Math.max(0, Math.round(linkedAccount.balanceMinor))
    : Math.max(0, Math.round(goal.currentSavedMinor));

  const safeTargetMinor = Math.max(0, Math.round(goal.targetMinor));
  const safeTargetMonths = Math.max(1, Math.round(goal.targetMonths));
  const safeContributionMinor = Math.max(0, Math.round(goal.monthlyContributionMinor));

  const remainingMinor = Math.max(0, safeTargetMinor - effectiveSavedMinor);
  const progressPct =
    safeTargetMinor > 0
      ? Math.min(100, Math.round((effectiveSavedMinor / safeTargetMinor) * 1000) / 10)
      : 0;

  const requiredMonthlyMinor =
    remainingMinor > 0 ? Math.ceil(remainingMinor / safeTargetMonths) : 0;

  const projectedMonthsAtPace =
    remainingMinor === 0
      ? 0
      : safeContributionMinor > 0
        ? Math.ceil(remainingMinor / safeContributionMinor)
        : null;

  const monthlyGapMinor = Math.max(0, requiredMonthlyMinor - safeContributionMinor);

  let status: FinanceGoalStatus;
  if (remainingMinor === 0) {
    status = 'achieved';
  } else if (safeContributionMinor <= 0) {
    status = 'stalled';
  } else if (projectedMonthsAtPace !== null && projectedMonthsAtPace <= safeTargetMonths) {
    status = 'on_track';
  } else {
    status = 'behind';
  }

  return {
    goalId: goal.id,
    effectiveSavedMinor,
    linkedAccountName: linkedAccount ? linkedAccount.name : null,
    remainingMinor,
    progressPct,
    requiredMonthlyMinor,
    projectedMonthsAtPace,
    monthlyGapMinor,
    status,
  };
}

export function summarizeFinanceGoals(
  goals: readonly FinanceGoal[],
  accounts: readonly FinanceAccount[],
  monthlySurplusMinor: number
): FinanceGoalsSummary {
  let achievedCount = 0;
  let totalTargetMinor = 0;
  let totalSavedMinor = 0;
  let totalCommittedMonthlyMinor = 0;

  for (const goal of goals) {
    const evalResult = evaluateFinanceGoal(goal, accounts);
    if (evalResult.status === 'achieved') {
      achievedCount += 1;
    }
    totalTargetMinor += Math.max(0, Math.round(goal.targetMinor));
    totalSavedMinor += evalResult.effectiveSavedMinor;
    if (evalResult.status !== 'achieved') {
      totalCommittedMonthlyMinor += Math.max(0, Math.round(goal.monthlyContributionMinor));
    }
  }

  const availableSurplusMinor = Math.max(0, Math.round(monthlySurplusMinor));
  const overcommittedByMinor = Math.max(0, totalCommittedMonthlyMinor - availableSurplusMinor);

  return {
    totalGoals: goals.length,
    achievedCount,
    totalTargetMinor,
    totalSavedMinor,
    totalCommittedMonthlyMinor,
    availableSurplusMinor,
    overcommittedByMinor,
  };
}

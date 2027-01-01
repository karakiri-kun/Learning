import type { EmpiricalConfidence } from './financeEmpiricalEstimator.ts';
import type { CashFlowMetrics } from './financeOracle.ts';
import { formatMinorUnits, type FinanceAccount, type FinanceGoal } from './financeTypes.ts';

export type FinanceGoalStatus = 'achieved' | 'on_track' | 'behind' | 'stalled';

export interface FinanceGoalEvalContext {
  readonly metrics?: CashFlowMetrics;
  readonly variableConfidence?: EmpiricalConfidence;
}

export interface FinanceGoalEvaluation {
  readonly goalId: string;
  readonly effectiveSavedMinor: number;
  readonly effectiveTargetMinor: number;
  readonly linkedAccountName: string | null;
  readonly remainingMinor: number;
  readonly progressPct: number;
  readonly effectiveMonthlyPaceMinor: number;
  readonly isAutoPace: boolean;
  readonly hasDeadline: boolean;
  readonly requiredMonthlyMinor: number;
  readonly projectedMonthsAtPace: number | null;
  readonly monthlyGapMinor: number;
  readonly status: FinanceGoalStatus;
  readonly isUncertain: boolean;
  readonly targetSummaryLabel: string;
  readonly subtitle?: string;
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
  accounts: readonly FinanceAccount[],
  context?: FinanceGoalEvalContext
): FinanceGoalEvaluation {
  const targetKind = goal.targetKind ?? 'fixed_amount';
  const safeTargetMonths = Math.max(0, Math.round(goal.targetMonths));
  const hasDeadline = safeTargetMonths > 0;
  const safeContributionMinor = Math.max(0, Math.round(goal.monthlyContributionMinor));
  const isAutoPace = safeContributionMinor === 0;
  const effectiveMonthlyPaceMinor = isAutoPace
    ? Math.max(0, Math.round(context?.metrics?.monthlySurplusMinor ?? 0))
    : safeContributionMinor;
  const linkedAccount = goal.linkedAccountId
    ? accounts.find((a) => a.id === goal.linkedAccountId) ?? null
    : null;

  if (targetKind === 'runway_months') {
    const months = Math.max(1, Math.round(goal.targetRunwayMonths ?? 6));
    const monthlyExpenses = Math.max(0, Math.round(context?.metrics?.totalMonthlyExpensesMinor ?? 0));
    const effectiveTargetMinor = months * monthlyExpenses;

    const totalLiquidCash = accounts
      .filter((a) => a.isLiquid)
      .reduce((sum, a) => sum + Math.max(0, Math.round(a.balanceMinor)), 0);

    const effectiveSavedMinor = linkedAccount
      ? Math.max(0, Math.round(linkedAccount.balanceMinor))
      : accounts.length > 0
        ? totalLiquidCash
        : Math.max(0, Math.round(goal.currentSavedMinor));

    const linkedAccountName = linkedAccount
      ? linkedAccount.name
      : accounts.length > 0
        ? 'All Liquid Cash'
        : null;

    if (monthlyExpenses === 0) {
      return {
        goalId: goal.id,
        effectiveSavedMinor,
        effectiveTargetMinor: 0,
        linkedAccountName,
        remainingMinor: 0,
        progressPct: 0,
        effectiveMonthlyPaceMinor,
        isAutoPace,
        hasDeadline,
        requiredMonthlyMinor: 0,
        projectedMonthsAtPace: null,
        monthlyGapMinor: 0,
        status: 'stalled',
        isUncertain: true,
        targetSummaryLabel: `${months} mo expenses (target pending)`,
        subtitle: 'Enter fixed expenses or log spending to compute target',
      };
    }

    const remainingMinor = Math.max(0, effectiveTargetMinor - effectiveSavedMinor);
    const progressPct = Math.min(
      100,
      Math.round((effectiveSavedMinor / effectiveTargetMinor) * 1000) / 10
    );
    const requiredMonthlyMinor = hasDeadline
      ? remainingMinor > 0
        ? Math.ceil(remainingMinor / safeTargetMonths)
        : 0
      : 0;
    const projectedMonthsAtPace =
      remainingMinor === 0
        ? 0
        : effectiveMonthlyPaceMinor > 0
          ? Math.ceil(remainingMinor / effectiveMonthlyPaceMinor)
          : null;
    const monthlyGapMinor = hasDeadline
      ? Math.max(0, requiredMonthlyMinor - effectiveMonthlyPaceMinor)
      : 0;

    let status: FinanceGoalStatus;
    if (remainingMinor === 0) {
      status = 'achieved';
    } else if (effectiveMonthlyPaceMinor <= 0) {
      status = 'stalled';
    } else if (!hasDeadline) {
      status = 'on_track';
    } else if (projectedMonthsAtPace !== null && projectedMonthsAtPace <= safeTargetMonths) {
      status = 'on_track';
    } else {
      status = 'behind';
    }

    const isUncertain = context?.variableConfidence !== 'calibrated';

    return {
      goalId: goal.id,
      effectiveSavedMinor,
      effectiveTargetMinor,
      linkedAccountName,
      remainingMinor,
      progressPct,
      effectiveMonthlyPaceMinor,
      isAutoPace,
      hasDeadline,
      requiredMonthlyMinor,
      projectedMonthsAtPace,
      monthlyGapMinor,
      status,
      isUncertain,
      targetSummaryLabel: `${months} mo × ${formatMinorUnits(monthlyExpenses, 'IDR', { compact: true })} = ${formatMinorUnits(effectiveTargetMinor, 'IDR')}`,
    };
  }

  if (targetKind === 'debt_free') {
    const totalDebt = Math.max(0, Math.round(context?.metrics?.totalDebtMinor ?? 0));
    if (totalDebt === 0) {
      return {
        goalId: goal.id,
        effectiveSavedMinor: 0,
        effectiveTargetMinor: 0,
        linkedAccountName: null,
        remainingMinor: 0,
        progressPct: 100,
        effectiveMonthlyPaceMinor,
        isAutoPace,
        hasDeadline,
        requiredMonthlyMinor: 0,
        projectedMonthsAtPace: 0,
        monthlyGapMinor: 0,
        status: 'achieved',
        isUncertain: false,
        targetSummaryLabel: 'Debt-Free (Rp 0 debt)',
      };
    }

    const requiredMonthlyMinor = hasDeadline ? Math.ceil(totalDebt / safeTargetMonths) : 0;
    const projectedMonthsAtPace =
      effectiveMonthlyPaceMinor > 0 ? Math.ceil(totalDebt / effectiveMonthlyPaceMinor) : null;
    const monthlyGapMinor = hasDeadline
      ? Math.max(0, requiredMonthlyMinor - effectiveMonthlyPaceMinor)
      : 0;

    let status: FinanceGoalStatus;
    if (effectiveMonthlyPaceMinor <= 0) {
      status = 'stalled';
    } else if (!hasDeadline) {
      status = 'on_track';
    } else if (projectedMonthsAtPace !== null && projectedMonthsAtPace <= safeTargetMonths) {
      status = 'on_track';
    } else {
      status = 'behind';
    }

    return {
      goalId: goal.id,
      effectiveSavedMinor: 0,
      effectiveTargetMinor: totalDebt,
      linkedAccountName: null,
      remainingMinor: totalDebt,
      progressPct: 0,
      effectiveMonthlyPaceMinor,
      isAutoPace,
      hasDeadline,
      requiredMonthlyMinor,
      projectedMonthsAtPace,
      monthlyGapMinor,
      status,
      isUncertain: false,
      targetSummaryLabel: `Remaining Debt: ${formatMinorUnits(totalDebt, 'IDR')}`,
    };
  }

  if (targetKind === 'savings_rate_pct') {
    const targetPct = Math.max(1, Math.min(95, Math.round(goal.targetSavingsRatePct ?? 20)));
    const actualPct = context?.metrics?.savingsRatePct ?? null;

    if (actualPct === null) {
      return {
        goalId: goal.id,
        effectiveSavedMinor: 0,
        effectiveTargetMinor: 0,
        linkedAccountName: null,
        remainingMinor: 0,
        progressPct: 0,
        effectiveMonthlyPaceMinor: 0,
        isAutoPace: false,
        hasDeadline: false,
        requiredMonthlyMinor: 0,
        projectedMonthsAtPace: null,
        monthlyGapMinor: 0,
        status: 'stalled',
        isUncertain: true,
        targetSummaryLabel: `${targetPct}% savings rate`,
        subtitle: 'No income recorded to compute savings rate',
      };
    }

    const progressPct = Math.max(0, Math.min(100, Math.round((actualPct / targetPct) * 1000) / 10));
    const status: FinanceGoalStatus = actualPct >= targetPct ? 'achieved' : 'behind';

    return {
      goalId: goal.id,
      effectiveSavedMinor: 0,
      effectiveTargetMinor: 0,
      linkedAccountName: null,
      remainingMinor: 0,
      progressPct,
      effectiveMonthlyPaceMinor: 0,
      isAutoPace: false,
      hasDeadline: false,
      requiredMonthlyMinor: 0,
      projectedMonthsAtPace: null,
      monthlyGapMinor: 0,
      status,
      isUncertain: false,
      targetSummaryLabel: `Current: ${actualPct.toFixed(1)}% / Target: ${targetPct}%`,
    };
  }

  // Default: 'fixed_amount'
  const effectiveSavedMinor = linkedAccount
    ? Math.max(0, Math.round(linkedAccount.balanceMinor))
    : Math.max(0, Math.round(goal.currentSavedMinor));

  const effectiveTargetMinor = Math.max(0, Math.round(goal.targetMinor));
  const remainingMinor = Math.max(0, effectiveTargetMinor - effectiveSavedMinor);
  const progressPct =
    effectiveTargetMinor > 0
      ? Math.min(100, Math.round((effectiveSavedMinor / effectiveTargetMinor) * 1000) / 10)
      : 0;

  const requiredMonthlyMinor = hasDeadline
    ? remainingMinor > 0
      ? Math.ceil(remainingMinor / safeTargetMonths)
      : 0
    : 0;

  const projectedMonthsAtPace =
    remainingMinor === 0
      ? 0
      : effectiveMonthlyPaceMinor > 0
        ? Math.ceil(remainingMinor / effectiveMonthlyPaceMinor)
        : null;

  const monthlyGapMinor = hasDeadline
    ? Math.max(0, requiredMonthlyMinor - effectiveMonthlyPaceMinor)
    : 0;

  let status: FinanceGoalStatus;
  if (remainingMinor === 0) {
    status = 'achieved';
  } else if (effectiveMonthlyPaceMinor <= 0) {
    status = 'stalled';
  } else if (!hasDeadline) {
    status = 'on_track';
  } else if (projectedMonthsAtPace !== null && projectedMonthsAtPace <= safeTargetMonths) {
    status = 'on_track';
  } else {
    status = 'behind';
  }

  return {
    goalId: goal.id,
    effectiveSavedMinor,
    effectiveTargetMinor,
    linkedAccountName: linkedAccount ? linkedAccount.name : null,
    remainingMinor,
    progressPct,
    effectiveMonthlyPaceMinor,
    isAutoPace,
    hasDeadline,
    requiredMonthlyMinor,
    projectedMonthsAtPace,
    monthlyGapMinor,
    status,
    isUncertain: false,
    targetSummaryLabel: formatMinorUnits(effectiveTargetMinor, 'IDR', { compact: true }),
  };
}

export function summarizeFinanceGoals(
  goals: readonly FinanceGoal[],
  accounts: readonly FinanceAccount[],
  monthlySurplusMinor: number,
  context?: FinanceGoalEvalContext
): FinanceGoalsSummary {
  let achievedCount = 0;
  let totalTargetMinor = 0;
  let totalSavedMinor = 0;
  let totalCommittedMonthlyMinor = 0;

  for (const goal of goals) {
    const evalResult = evaluateFinanceGoal(goal, accounts, context);
    if (evalResult.status === 'achieved') {
      achievedCount += 1;
    }
    if ((goal.targetKind ?? 'fixed_amount') !== 'savings_rate_pct') {
      totalTargetMinor += evalResult.effectiveTargetMinor;
      totalSavedMinor += evalResult.effectiveSavedMinor;
    }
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

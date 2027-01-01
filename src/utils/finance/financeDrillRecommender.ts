import {
  FINANCE_CONCEPT_DRILLS,
  type FinanceConceptCategory,
  type FinanceConceptDrill,
} from '../../data/finance/financeConceptDrills.ts';
import type { FinanceLedgerAnalytics } from './financeLedgerAnalytics.ts';
import type { MonteCarloForecastResult } from './financeMonteCarlo.ts';
import type { CashFlowMetrics } from './financeOracle.ts';
import type { FinanceProfile } from './financeTypes.ts';

export interface RecommendedFinanceDrill {
  readonly drill: FinanceConceptDrill;
  readonly score: number;
  readonly reason: string | null;
  readonly completed: boolean;
}

interface CategorySignal {
  readonly score: number;
  readonly reason: string;
}

/**
 * Pure deterministic recommender that ranks curated Personal Finance Concept Drills
 * against the user's live telemetry (debts, runway, fees, inflation, Monte Carlo, ledger).
 */
export function recommendFinanceDrills(
  profile: FinanceProfile,
  metrics: CashFlowMetrics,
  monteCarlo: MonteCarloForecastResult,
  ledgerAnalytics: FinanceLedgerAnalytics | null,
  completedDrillIds: readonly string[]
): RecommendedFinanceDrill[] {
  const completedSet = new Set(completedDrillIds);
  const signals = new Map<FinanceConceptCategory, CategorySignal>();

  const maxApr = profile.debts.reduce((max, d) => Math.max(max, d.aprPct), 0);
  if (maxApr > 10) {
    signals.set('debt_priority', {
      score: 95,
      reason: `Matched to your ${maxApr.toFixed(1)}% APR debt`,
    });
  } else if (profile.debts.length >= 2) {
    signals.set('debt_priority', {
      score: 70,
      reason: `Matched to your ${profile.debts.length}-account debt payoff plan`,
    });
  }

  if (
    metrics.totalMonthlyExpensesMinor > 0 &&
    metrics.normalRunwayMonths < metrics.recommendedRunwayMonths
  ) {
    signals.set('emergency_runway', {
      score: 90,
      reason: `Matched to your ${metrics.normalRunwayMonths.toFixed(1)} mo emergency runway (target: ${metrics.recommendedRunwayMonths} mo)`,
    });
  }

  if (profile.annualFeePct > 0.35) {
    signals.set('fee_drag', {
      score: 85,
      reason: `Matched to your ${profile.annualFeePct.toFixed(2)}% annual fee drag`,
    });
  }

  const realReturnPct =
    ((1 + (profile.expectedAnnualReturnPct - profile.annualFeePct) / 100) /
      (1 + profile.annualInflationPct / 100) -
      1) *
    100;
  if (profile.annualInflationPct > 3 || realReturnPct < 3.5) {
    signals.set('real_vs_nominal', {
      score: 80,
      reason: `Matched to ${profile.annualInflationPct.toFixed(1)}% inflation (${realReturnPct.toFixed(1)}% real return)`,
    });
  }

  if (monteCarlo.successProbabilityPct < 75) {
    signals.set('sequence_risk', {
      score: 78,
      reason: `Matched to ${monteCarlo.successProbabilityPct.toFixed(1)}% goal probability`,
    });
    signals.set('opportunity_cost', {
      score: 72,
      reason: `Matched to ${monteCarlo.successProbabilityPct.toFixed(1)}% goal probability`,
    });
  }

  if (
    ledgerAnalytics &&
    ledgerAnalytics.totalTransactions > 0 &&
    ledgerAnalytics.avgMonthlyIncomeMinor > 0
  ) {
    const varPct =
      (ledgerAnalytics.avgMonthlyVariableMinor / ledgerAnalytics.avgMonthlyIncomeMinor) * 100;
    if (varPct > 40) {
      signals.set('cashflow_leakage', {
        score: 82,
        reason: `Matched to ${varPct.toFixed(0)}% variable spend in your ledger`,
      });
    }
  } else if (
    metrics.effectiveMonthlyIncomeMinor > 0 &&
    (profile.monthlyVariableExpensesMinor / metrics.effectiveMonthlyIncomeMinor) * 100 > 40
  ) {
    const varPct =
      (profile.monthlyVariableExpensesMinor / metrics.effectiveMonthlyIncomeMinor) * 100;
    signals.set('cashflow_leakage', {
      score: 75,
      reason: `Matched to ${varPct.toFixed(0)}% variable spend share`,
    });
  }

  return FINANCE_CONCEPT_DRILLS.map((drill, index) => {
    const signal = signals.get(drill.category);
    const completed = completedSet.has(drill.id);
    const baseScore = signal ? signal.score : 20;
    const completionPenalty = completed ? -100 : 0;
    return {
      drill,
      score: baseScore + completionPenalty - index * 0.01,
      reason: signal ? signal.reason : null,
      completed,
    };
  }).sort((a, b) => b.score - a.score);
}

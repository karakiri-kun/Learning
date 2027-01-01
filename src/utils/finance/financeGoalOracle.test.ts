import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFinanceGoal, summarizeFinanceGoals } from './financeGoalOracle.ts';
import type { CashFlowMetrics } from './financeOracle.ts';
import type { FinanceAccount, FinanceGoal } from './financeTypes.ts';

const SAMPLE_ACCOUNTS: FinanceAccount[] = [
  { id: 'acc-bca', name: 'BCA Tabungan', type: 'bank', balanceMinor: 30_000_000, isLiquid: true },
  { id: 'acc-cash', name: 'Tunai', type: 'cash', balanceMinor: 10_000_000, isLiquid: true },
  { id: 'acc-bibit', name: 'Bibit RDPU', type: 'investment', balanceMinor: 65_000_000, isLiquid: false },
];

function makeMetrics(overrides?: Partial<CashFlowMetrics>): CashFlowMetrics {
  return {
    effectiveMonthlyIncomeMinor: 15_000_000,
    dailyBurnMinor: 333_333,
    totalMonthlyExpensesMinor: 10_000_000,
    totalDebtMinPaymentsMinor: 0,
    monthlySurplusMinor: 5_000_000,
    savingsRatePct: 33.3,
    debtToIncomePct: 0,
    normalRunwayMonths: 4,
    austerityRunwayMonths: 6,
    netCashOutMonths: null,
    recommendedRunwayMonths: 6,
    runwayTargetSource: 'recommended',
    floorSurplusMinor: null,
    incomeSpreadPct: null,
    totalDebtMinor: 18_000_000,
    netWorthMinor: 87_000_000,
    ...overrides,
  };
}

test('evaluateFinanceGoal handles achieved, on_track, behind, and stalled statuses for fixed_amount', () => {
  const achievedGoal: FinanceGoal = {
    id: 'g-achieved',
    name: 'Dana Darurat',
    category: 'emergency',
    priority: 'essential',
    targetKind: 'fixed_amount',
    targetMinor: 50_000_000,
    currentSavedMinor: 55_000_000,
    monthlyContributionMinor: 0,
    targetMonths: 12,
  };
  const achievedEval = evaluateFinanceGoal(achievedGoal, []);
  assert.equal(achievedEval.status, 'achieved');
  assert.equal(achievedEval.remainingMinor, 0);
  assert.equal(achievedEval.progressPct, 100);
  assert.equal(achievedEval.effectiveTargetMinor, 50_000_000);
  assert.equal(achievedEval.isUncertain, false);

  const onTrackGoal: FinanceGoal = {
    id: 'g-ontrack',
    name: 'Liburan Jepang',
    category: 'travel',
    priority: 'normal',
    targetKind: 'fixed_amount',
    targetMinor: 24_000_000,
    currentSavedMinor: 12_000_000,
    monthlyContributionMinor: 2_000_000,
    targetMonths: 6,
  };
  const onTrackEval = evaluateFinanceGoal(onTrackGoal, []);
  assert.equal(onTrackEval.status, 'on_track');
  assert.equal(onTrackEval.remainingMinor, 12_000_000);
  assert.equal(onTrackEval.progressPct, 50);
  assert.equal(onTrackEval.requiredMonthlyMinor, 2_000_000);
  assert.equal(onTrackEval.projectedMonthsAtPace, 6);

  const behindGoal: FinanceGoal = {
    id: 'g-behind',
    name: 'DP Rumah',
    category: 'home',
    priority: 'high',
    targetKind: 'fixed_amount',
    targetMinor: 100_000_000,
    currentSavedMinor: 20_000_000,
    monthlyContributionMinor: 1_000_000,
    targetMonths: 40,
  };
  const behindEval = evaluateFinanceGoal(behindGoal, []);
  assert.equal(behindEval.status, 'behind');
  assert.equal(behindEval.monthlyGapMinor, 1_000_000);

  const stalledGoal: FinanceGoal = {
    id: 'g-stalled',
    name: 'Pendidikan Anak',
    category: 'education',
    priority: 'high',
    targetKind: 'fixed_amount',
    targetMinor: 120_000_000,
    currentSavedMinor: 10_000_000,
    monthlyContributionMinor: 0,
    targetMonths: 60,
  };
  const stalledEval = evaluateFinanceGoal(stalledGoal, []);
  assert.equal(stalledEval.status, 'stalled');
  assert.equal(stalledEval.projectedMonthsAtPace, null);
});

test('evaluateFinanceGoal computes runway_months dynamically using all liquid cash when unlinked', () => {
  const runwayGoal: FinanceGoal = {
    id: 'g-runway',
    name: 'Emergency Fund 6 mo',
    category: 'emergency',
    priority: 'essential',
    targetKind: 'runway_months',
    targetRunwayMonths: 6,
    targetMinor: 0,
    currentSavedMinor: 0,
    monthlyContributionMinor: 2_000_000,
    targetMonths: 12,
  };

  // Unobserved variable spending flags uncertainty
  const uncertainEval = evaluateFinanceGoal(runwayGoal, SAMPLE_ACCOUNTS, {
    metrics: makeMetrics({ totalMonthlyExpensesMinor: 10_000_000 }),
    variableConfidence: 'unobserved',
  });
  assert.equal(uncertainEval.effectiveTargetMinor, 60_000_000);
  // 30jt (BCA) + 10jt (Tunai) = 40jt liquid (excludes 65jt investment)
  assert.equal(uncertainEval.effectiveSavedMinor, 40_000_000);
  assert.equal(uncertainEval.linkedAccountName, 'All Liquid Cash');
  assert.equal(uncertainEval.remainingMinor, 20_000_000);
  assert.equal(uncertainEval.progressPct, 66.7);
  assert.equal(uncertainEval.status, 'on_track');
  assert.equal(uncertainEval.isUncertain, true);

  // Calibrated variable spending clears uncertainty flag
  const calibratedEval = evaluateFinanceGoal(runwayGoal, SAMPLE_ACCOUNTS, {
    metrics: makeMetrics({ totalMonthlyExpensesMinor: 10_000_000 }),
    variableConfidence: 'calibrated',
  });
  assert.equal(calibratedEval.isUncertain, false);

  // Zero expenses stalls target computation
  const zeroExpEval = evaluateFinanceGoal(runwayGoal, SAMPLE_ACCOUNTS, {
    metrics: makeMetrics({ totalMonthlyExpensesMinor: 0 }),
    variableConfidence: 'unobserved',
  });
  assert.equal(zeroExpEval.status, 'stalled');
  assert.equal(zeroExpEval.isUncertain, true);
  assert.ok(zeroExpEval.subtitle?.includes('Enter fixed expenses'));
});

test('evaluateFinanceGoal handles debt_free mode for active debt and zero debt', () => {
  const debtGoal: FinanceGoal = {
    id: 'g-debt',
    name: 'Debt-Free',
    category: 'custom',
    priority: 'essential',
    targetKind: 'debt_free',
    targetMinor: 0,
    currentSavedMinor: 0,
    monthlyContributionMinor: 2_000_000,
    targetMonths: 12,
  };

  const activeEval = evaluateFinanceGoal(debtGoal, SAMPLE_ACCOUNTS, {
    metrics: makeMetrics({ totalDebtMinor: 18_000_000 }),
  });
  assert.equal(activeEval.effectiveTargetMinor, 18_000_000);
  assert.equal(activeEval.remainingMinor, 18_000_000);
  assert.equal(activeEval.requiredMonthlyMinor, 1_500_000);
  assert.equal(activeEval.projectedMonthsAtPace, 9);
  assert.equal(activeEval.status, 'on_track');

  const clearedEval = evaluateFinanceGoal(debtGoal, SAMPLE_ACCOUNTS, {
    metrics: makeMetrics({ totalDebtMinor: 0 }),
  });
  assert.equal(clearedEval.status, 'achieved');
  assert.equal(clearedEval.progressPct, 100);
  assert.equal(clearedEval.effectiveTargetMinor, 0);
});

test('evaluateFinanceGoal handles savings_rate_pct mode and excludes it from monetary totals', () => {
  const srGoal: FinanceGoal = {
    id: 'g-sr',
    name: '30% Savings Rate',
    category: 'custom',
    priority: 'high',
    targetKind: 'savings_rate_pct',
    targetSavingsRatePct: 30,
    targetMinor: 0,
    currentSavedMinor: 0,
    monthlyContributionMinor: 0,
    targetMonths: 12,
  };

  const achievedEval = evaluateFinanceGoal(srGoal, SAMPLE_ACCOUNTS, {
    metrics: makeMetrics({ savingsRatePct: 33.3 }),
  });
  assert.equal(achievedEval.status, 'achieved');
  assert.equal(achievedEval.progressPct, 100);
  assert.ok(achievedEval.targetSummaryLabel.includes('33.3%'));

  const behindEval = evaluateFinanceGoal(srGoal, SAMPLE_ACCOUNTS, {
    metrics: makeMetrics({ savingsRatePct: 15 }),
  });
  assert.equal(behindEval.status, 'behind');
  assert.equal(behindEval.progressPct, 50);

  const noIncomeEval = evaluateFinanceGoal(srGoal, SAMPLE_ACCOUNTS, {
    metrics: makeMetrics({ savingsRatePct: null }),
  });
  assert.equal(noIncomeEval.status, 'stalled');
  assert.equal(noIncomeEval.isUncertain, true);

  const summary = summarizeFinanceGoals(
    [
      srGoal,
      {
        id: 'g-fixed',
        name: 'Laptop',
        category: 'custom',
        priority: 'normal',
        targetKind: 'fixed_amount',
        targetMinor: 15_000_000,
        currentSavedMinor: 5_000_000,
        monthlyContributionMinor: 2_000_000,
        targetMonths: 5,
      },
    ],
    SAMPLE_ACCOUNTS,
    5_000_000,
    { metrics: makeMetrics({ savingsRatePct: 15 }) }
  );
  assert.equal(summary.totalGoals, 2);
  assert.equal(summary.totalTargetMinor, 15_000_000);
  assert.equal(summary.totalSavedMinor, 5_000_000);
});

test('evaluateFinanceGoal auto-derives monthly pace from surplus when monthlyContributionMinor is 0', () => {
  const autoPaceGoal: FinanceGoal = {
    id: 'g-auto-pace',
    name: 'Dana Darurat',
    category: 'emergency',
    priority: 'essential',
    targetKind: 'fixed_amount',
    targetMinor: 30_000_000,
    currentSavedMinor: 10_000_000,
    monthlyContributionMinor: 0,
    targetMonths: 6,
  };

  const evalResult = evaluateFinanceGoal(autoPaceGoal, [], {
    metrics: makeMetrics({ monthlySurplusMinor: 5_000_000 }),
  });

  assert.equal(evalResult.isAutoPace, true);
  assert.equal(evalResult.effectiveMonthlyPaceMinor, 5_000_000);
  assert.equal(evalResult.projectedMonthsAtPace, 4);
  assert.equal(evalResult.status, 'on_track');
});

test('evaluateFinanceGoal supports Auto ETA when targetMonths is 0', () => {
  const autoEtaGoal: FinanceGoal = {
    id: 'g-auto-eta',
    name: 'Tabungan Fleksibel',
    category: 'custom',
    priority: 'normal',
    targetKind: 'fixed_amount',
    targetMinor: 20_000_000,
    currentSavedMinor: 5_000_000,
    monthlyContributionMinor: 0,
    targetMonths: 0,
  };

  const onTrackEval = evaluateFinanceGoal(autoEtaGoal, [], {
    metrics: makeMetrics({ monthlySurplusMinor: 5_000_000 }),
  });
  assert.equal(onTrackEval.hasDeadline, false);
  assert.equal(onTrackEval.requiredMonthlyMinor, 0);
  assert.equal(onTrackEval.monthlyGapMinor, 0);
  assert.equal(onTrackEval.projectedMonthsAtPace, 3);
  assert.equal(onTrackEval.status, 'on_track');

  const stalledEval = evaluateFinanceGoal(autoEtaGoal, [], {
    metrics: makeMetrics({ monthlySurplusMinor: 0 }),
  });
  assert.equal(stalledEval.hasDeadline, false);
  assert.equal(stalledEval.requiredMonthlyMinor, 0);
  assert.equal(stalledEval.projectedMonthsAtPace, null);
  assert.equal(stalledEval.status, 'stalled');
});

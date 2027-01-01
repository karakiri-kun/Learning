import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyFinanceProfile,
  createSampleFinanceProfile,
  formatMinorUnits,
  isEmptyFinanceProfile,
  majorToMinor,
  minorToMajor,
  normalizeFinanceProfile,
  resolveEffectiveMonthlyIncomeMinor,
} from './financeTypes.ts';
import {
  compareDebtStrategies,
  computeCashFlowMetrics,
  computeFeeDragComparison,
  simulateDebtPayoff,
  simulateStressTest,
} from './financeOracle.ts';
import {
  deleteFinanceDebt,
  exportFinanceBackupJson,
  parseFinanceBackupJson,
} from './financeStorageDb.ts';

test('currency minor-unit conversions and formatting handle 0-decimal IDR with English compact suffixes', () => {
  assert.equal(majorToMinor(5000000, 'IDR'), 5000000);
  assert.equal(minorToMajor(5000000, 'IDR'), 5000000);

  const idrFormatted = formatMinorUnits(5000000, 'IDR');
  assert.ok(idrFormatted.includes('5.000.000') || idrFormatted.includes('5,000,000'));
  assert.ok(!idrFormatted.includes(',00'));

  assert.equal(formatMinorUnits(235_800, 'IDR', { compact: true }), 'Rp 235.8K');
  assert.equal(formatMinorUnits(12_500_000, 'IDR', { compact: true }), 'Rp 12.5M');
  assert.equal(formatMinorUnits(1_200_000_000, 'IDR', { compact: true }), 'Rp 1.2B');
  assert.equal(formatMinorUnits(2_500_000_000_000, 'IDR', { compact: true }), 'Rp 2.5T');
});

test('computeCashFlowMetrics computes surplus, savings rate, runways, and net worth accurately', () => {
  const profile = createSampleFinanceProfile();
  const m = computeCashFlowMetrics(profile);

  assert.equal(m.totalMonthlyExpensesMinor, 10_000_000);
  assert.equal(m.monthlySurplusMinor, 5_000_000);
  assert.equal(m.savingsRatePct, 33.3);
  assert.equal(m.totalDebtMinor, 63_000_000);
  assert.equal(m.netWorthMinor, 40_000_000 + 120_000_000 - 63_000_000);
  assert.ok(m.austerityRunwayMonths > m.normalRunwayMonths);
});

test('avalanche strategy pays <= snowball total interest', () => {
  const debts = [
    { id: 'd1', name: 'Small Low APR', balanceMinor: 150000, aprPct: 5.0, minPaymentMinor: 5000 },
    { id: 'd2', name: 'Large High APR', balanceMinor: 800000, aprPct: 24.0, minPaymentMinor: 20000 },
    { id: 'd3', name: 'Medium Mid APR', balanceMinor: 400000, aprPct: 14.0, minPaymentMinor: 12000 },
  ];
  const cmp = compareDebtStrategies(debts, 30000);

  assert.ok(cmp.avalanche.monthsToDebtFree !== null);
  assert.ok(cmp.snowball.monthsToDebtFree !== null);
  assert.ok(cmp.avalanche.totalInterestMinor <= cmp.snowball.totalInterestMinor);
  assert.ok(cmp.interestSavedMinor >= 0);

  const empty = simulateDebtPayoff([], 10000, 'avalanche');
  assert.equal(empty.monthsToDebtFree, 0);
  assert.equal(empty.totalInterestMinor, 0);
});

test('simulateStressTest detects exact depletion month under severe income shock', () => {
  const profile = createSampleFinanceProfile();
  // Liquid cash Rp 40.000.000; monthly expenses Rp 10.000.000; 100% income drop for 12 months
  const severe = simulateStressTest(profile, {
    incomeDropPct: 100,
    shockDurationMonths: 12,
    oneTimeShockMinor: 0,
    expenseCutPct: 0,
    horizonMonths: 24,
  });
  assert.equal(severe.survived, false);
  // Month 4: 40jt - 4*10jt = 0 (depleted at month 5)
  assert.equal(severe.depletionMonth, 5);

  const mild = simulateStressTest(profile, {
    incomeDropPct: 25,
    shockDurationMonths: 6,
    oneTimeShockMinor: 0,
    expenseCutPct: 20,
    horizonMonths: 24,
  });
  assert.equal(mild.survived, true);
  assert.equal(mild.depletionMonth, null);
});

test('computeFeeDragComparison shows positive real fee drag at higher expense ratio', () => {
  const profile = createSampleFinanceProfile();
  const drag = computeFeeDragComparison(profile, 1.0);
  assert.ok(drag.lowFeeTerminalRealMinor > drag.highFeeTerminalRealMinor);
  assert.ok(drag.feeDragRealMinor > 0);
  assert.ok(drag.feeDragPctOfWealth > 0);
});

test('finance backup export/import round-trips cleanly and rejects malformed payloads', () => {
  const profile = createSampleFinanceProfile();
  const json = exportFinanceBackupJson(profile);
  const parsed = parseFinanceBackupJson(json);
  assert.equal(parsed.error, null);
  assert.deepEqual(parsed.profile, profile);

  const badJson = parseFinanceBackupJson('{not valid json');
  assert.equal(badJson.profile, null);
  assert.ok(badJson.error);

  const badSchema = parseFinanceBackupJson(JSON.stringify({ version: 99, currency: 'ZZZ' }));
  assert.equal(badSchema.profile, null);
  assert.ok(badSchema.error);
});

test('deleteFinanceDebt removes the target debt and returns updated profile', async () => {
  const profile = createSampleFinanceProfile();
  const targetId = profile.debts[0].id;
  const { data, error } = await deleteFinanceDebt(profile, targetId);
  assert.equal(error, null);
  assert.equal(data.debts.length, profile.debts.length - 1);
  assert.ok(!data.debts.some((d) => d.id === targetId));
});

test('income cadence modes compute effective monthly income, zero-denominator nulls, and irregular risk metrics', () => {
  const base = createEmptyFinanceProfile();
  base.monthlyFixedExpensesMinor = 6_000_000;
  base.monthlyVariableExpensesMinor = 4_000_000;
  base.liquidCashMinor = 30_000_000;

  // none: Rp 0 income, null savingsRatePct & debtToIncomePct, dailyBurn & netCashOutMonths
  const noneProfile = { ...base, incomeMode: 'none' as const };
  assert.equal(resolveEffectiveMonthlyIncomeMinor(noneProfile), 0);
  const noneMetrics = computeCashFlowMetrics(noneProfile);
  assert.equal(noneMetrics.effectiveMonthlyIncomeMinor, 0);
  assert.equal(noneMetrics.savingsRatePct, null);
  assert.equal(noneMetrics.debtToIncomePct, null);
  assert.equal(noneMetrics.dailyBurnMinor, Math.round(10_000_000 / 30));
  assert.equal(noneMetrics.netCashOutMonths, 3.0);
  assert.equal(noneMetrics.recommendedRunwayMonths, 6);

  // daily: 500k * 22 = 11jt, recommendedRunwayMonths = 9
  const dailyProfile = {
    ...base,
    incomeMode: 'daily' as const,
    dailyIncomeMinor: 500_000,
    workingDaysPerMonth: 22,
  };
  assert.equal(resolveEffectiveMonthlyIncomeMinor(dailyProfile), 11_000_000);
  const dailyMetrics = computeCashFlowMetrics(dailyProfile);
  assert.equal(dailyMetrics.recommendedRunwayMonths, 9);
  assert.equal(dailyMetrics.monthlySurplusMinor, 1_000_000);
  assert.equal(dailyMetrics.floorSurplusMinor, null);

  // weekly: 3jt * 52 / 12 = 13jt
  const weeklyProfile = {
    ...base,
    incomeMode: 'weekly' as const,
    weeklyIncomeMinor: 3_000_000,
  };
  assert.equal(resolveEffectiveMonthlyIncomeMinor(weeklyProfile), 13_000_000);
  assert.equal(computeCashFlowMetrics(weeklyProfile).recommendedRunwayMonths, 6);

  // monthly
  const monthlyProfile = {
    ...base,
    incomeMode: 'monthly' as const,
    monthlyNetIncomeMinor: 15_000_000,
  };
  assert.equal(resolveEffectiveMonthlyIncomeMinor(monthlyProfile), 15_000_000);

  // irregular: floor 7jt, typical 12jt, peak 19jt
  const irregularProfile = {
    ...base,
    incomeMode: 'irregular' as const,
    irregularFloorMinor: 7_000_000,
    irregularTypicalMinor: 12_000_000,
    irregularPeakMinor: 19_000_000,
  };
  assert.equal(resolveEffectiveMonthlyIncomeMinor(irregularProfile), 12_000_000);
  const irregMetrics = computeCashFlowMetrics(irregularProfile);
  assert.equal(irregMetrics.recommendedRunwayMonths, 9);
  assert.equal(irregMetrics.floorSurplusMinor, -3_000_000);
  assert.equal(irregMetrics.incomeSpreadPct, 100);
  assert.equal(isEmptyFinanceProfile({ ...createEmptyFinanceProfile(), incomeMode: 'irregular', irregularTypicalMinor: 5_000_000 }), false);
});

test('normalizeFinanceProfile hydrates legacy v1 profiles without income cadence fields cleanly', () => {
  const legacy = {
    version: 1 as const,
    currency: 'IDR' as const,
    monthlyNetIncomeMinor: 12_000_000,
    monthlyFixedExpensesMinor: 5_000_000,
    monthlyVariableExpensesMinor: 2_000_000,
    liquidCashMinor: 20_000_000,
    investedAssetsMinor: 50_000_000,
    monthlyInvestContributionMinor: 2_000_000,
    expectedAnnualReturnPct: 8,
    annualVolatilityPct: 14,
    annualInflationPct: 3.5,
    annualFeePct: 0.25,
    goalTargetMinor: 500_000_000,
    goalHorizonYears: 10,
    debts: [],
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  };
  const hydrated = normalizeFinanceProfile(legacy);
  assert.equal(hydrated.incomeMode, 'monthly');
  assert.equal(hydrated.workingDaysPerMonth, 22);
  assert.equal(hydrated.dailyIncomeMinor, 0);
  assert.equal(hydrated.weeklyIncomeMinor, 0);
  assert.equal(hydrated.irregularFloorMinor, 0);
  assert.equal(hydrated.irregularTypicalMinor, 0);
  assert.equal(hydrated.irregularPeakMinor, 0);
  assert.equal(resolveEffectiveMonthlyIncomeMinor(hydrated), 12_000_000);
});

test('computeCashFlowMetrics honors explicit runway_months goals over default target', () => {
  const base = createEmptyFinanceProfile();
  const goal12Mo = {
    id: 'g-runway-12',
    name: '12-Month Emergency Fund',
    category: 'emergency' as const,
    priority: 'essential' as const,
    targetKind: 'runway_months' as const,
    targetMinor: 0,
    targetRunwayMonths: 12,
    currentSavedMinor: 0,
    monthlyContributionMinor: 0,
    targetMonths: 0,
  };

  const fixedDefault = computeCashFlowMetrics({ ...base, incomeMode: 'monthly' });
  assert.equal(fixedDefault.recommendedRunwayMonths, 6);
  assert.equal(fixedDefault.runwayTargetSource, 'recommended');

  const fixedWithGoal = computeCashFlowMetrics({
    ...base,
    incomeMode: 'monthly',
    goals: [goal12Mo],
  });
  assert.equal(fixedWithGoal.recommendedRunwayMonths, 12);
  assert.equal(fixedWithGoal.runwayTargetSource, 'goal');

  const irregularWithGoal = computeCashFlowMetrics({
    ...base,
    incomeMode: 'irregular',
    goals: [goal12Mo],
  });
  assert.equal(irregularWithGoal.recommendedRunwayMonths, 12);
  assert.equal(irregularWithGoal.runwayTargetSource, 'goal');
});

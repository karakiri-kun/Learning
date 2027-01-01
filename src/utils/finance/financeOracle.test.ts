import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSampleFinanceProfile,
  formatMinorUnits,
  majorToMinor,
  minorToMajor,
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

test('currency minor-unit conversions and formatting handle 0-decimal IDR with Indonesian compact suffixes', () => {
  assert.equal(majorToMinor(5000000, 'IDR'), 5000000);
  assert.equal(minorToMajor(5000000, 'IDR'), 5000000);

  const idrFormatted = formatMinorUnits(5000000, 'IDR');
  assert.ok(idrFormatted.includes('5.000.000') || idrFormatted.includes('5,000,000'));
  assert.ok(!idrFormatted.includes(',00'));

  assert.equal(formatMinorUnits(12_500_000, 'IDR', { compact: true }), 'Rp 12,5 jt');
  assert.equal(formatMinorUnits(1_200_000_000, 'IDR', { compact: true }), 'Rp 1,2 M');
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

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEmpiricalEstimatesToProfile,
  estimateIrregularIncome,
  estimateVariableExpenses,
} from './financeEmpiricalEstimator.ts';
import type { FinanceTransaction } from './financeLedgerTypes.ts';
import { createEmptyFinanceProfile } from './financeTypes.ts';

function makeTx(overrides: Partial<FinanceTransaction> & { id: string; dateIso: string; amountMinor: number }): FinanceTransaction {
  return {
    timestampMs: Date.parse(`${overrides.dateIso}T12:00:00Z`),
    description: overrides.description ?? 'Test tx',
    category: overrides.category ?? 'food',
    isTransfer: overrides.isTransfer ?? false,
    accountLabel: overrides.accountLabel ?? 'Main',
    ...overrides,
  };
}

test('estimateVariableExpenses returns unobserved when no variable transactions exist', () => {
  const res = estimateVariableExpenses([]);
  assert.equal(res.confidence, 'unobserved');
  assert.equal(res.estimatedMonthlyMinor, 0);
  assert.equal(res.minMonthlyMinor, 0);
  assert.equal(res.maxMonthlyMinor, 0);
  assert.equal(res.entryCount, 0);
  assert.equal(res.monthsObserved, 0);
  assert.equal(res.label, 'Unobserved · 0 entries');
});

test('estimateVariableExpenses excludes transfers, inflows, and fixed categories', () => {
  const txs: FinanceTransaction[] = [
    makeTx({ id: '1', dateIso: '2026-01-05', amountMinor: -500_000, category: 'food', isTransfer: true }),
    makeTx({ id: '2', dateIso: '2026-01-06', amountMinor: 1_000_000, category: 'food' }),
    makeTx({ id: '3', dateIso: '2026-01-07', amountMinor: -4_000_000, category: 'housing' }),
    makeTx({ id: '4', dateIso: '2026-01-08', amountMinor: -600_000, category: 'utilities' }),
  ];
  const res = estimateVariableExpenses(txs);
  assert.equal(res.confidence, 'unobserved');
  assert.equal(res.entryCount, 0);
});

test('estimateVariableExpenses returns low confidence for 1 and 2 distinct months', () => {
  const oneMonth = estimateVariableExpenses([
    makeTx({ id: '1', dateIso: '2026-01-05', amountMinor: -200_000, category: 'food' }),
    makeTx({ id: '2', dateIso: '2026-01-12', amountMinor: -300_000, category: 'transport' }),
  ]);
  assert.equal(oneMonth.confidence, 'low');
  assert.equal(oneMonth.estimatedMonthlyMinor, 500_000);
  assert.equal(oneMonth.minMonthlyMinor, 500_000);
  assert.equal(oneMonth.maxMonthlyMinor, 500_000);
  assert.equal(oneMonth.entryCount, 2);
  assert.equal(oneMonth.monthsObserved, 1);
  assert.equal(oneMonth.spanDays, 8);
  assert.equal(oneMonth.isPartialMonth, true);
  assert.equal(oneMonth.label, 'Partial month · 2 entries (8 days)');

  const twoMonths = estimateVariableExpenses([
    makeTx({ id: '1', dateIso: '2026-01-05', amountMinor: -400_000, category: 'food' }),
    makeTx({ id: '2', dateIso: '2026-02-12', amountMinor: -800_000, category: 'discretionary' }),
  ]);
  assert.equal(twoMonths.confidence, 'low');
  assert.equal(twoMonths.estimatedMonthlyMinor, 600_000);
  assert.equal(twoMonths.minMonthlyMinor, 400_000);
  assert.equal(twoMonths.maxMonthlyMinor, 800_000);
  assert.equal(twoMonths.monthsObserved, 2);
  assert.equal(twoMonths.label, 'Uncertain · 2 entries (2 mo)');
});

test('estimateVariableExpenses returns calibrated confidence for 3+ distinct months', () => {
  const res = estimateVariableExpenses([
    makeTx({ id: '1', dateIso: '2026-01-05', amountMinor: -1_000_000, category: 'food' }),
    makeTx({ id: '2', dateIso: '2026-02-05', amountMinor: -1_500_000, category: 'transport' }),
    makeTx({ id: '3', dateIso: '2026-03-05', amountMinor: -2_000_000, category: 'uncategorized' }),
  ]);
  assert.equal(res.confidence, 'calibrated');
  assert.equal(res.estimatedMonthlyMinor, 1_500_000);
  assert.equal(res.minMonthlyMinor, 1_000_000);
  assert.equal(res.maxMonthlyMinor, 2_000_000);
  assert.equal(res.monthsObserved, 3);
  assert.equal(res.label, 'Observed · 3 months');
});

test('estimateIrregularIncome handles unobserved, low, and calibrated months', () => {
  assert.equal(estimateIrregularIncome([]).confidence, 'unobserved');

  const low = estimateIrregularIncome([
    makeTx({ id: 'i1', dateIso: '2026-01-10', amountMinor: 4_000_000, category: 'income' }),
    makeTx({ id: 'i2', dateIso: '2026-01-20', amountMinor: 2_000_000, category: 'income', isTransfer: true }),
    makeTx({ id: 'i3', dateIso: '2026-02-10', amountMinor: 8_000_000, category: 'income' }),
  ]);
  assert.equal(low.confidence, 'low');
  assert.equal(low.floorMonthlyMinor, 4_000_000);
  assert.equal(low.typicalMonthlyMinor, 6_000_000);
  assert.equal(low.peakMonthlyMinor, 8_000_000);
  assert.equal(low.entryCount, 2);

  const calibrated = estimateIrregularIncome([
    makeTx({ id: 'c1', dateIso: '2026-01-10', amountMinor: 3_000_000, category: 'income' }),
    makeTx({ id: 'c2', dateIso: '2026-02-10', amountMinor: 6_000_000, category: 'income' }),
    makeTx({ id: 'c3', dateIso: '2026-03-10', amountMinor: 12_000_000, category: 'income' }),
  ]);
  assert.equal(calibrated.confidence, 'calibrated');
  assert.equal(calibrated.floorMonthlyMinor, 3_000_000);
  assert.equal(calibrated.typicalMonthlyMinor, 6_000_000);
  assert.equal(calibrated.peakMonthlyMinor, 12_000_000);
  assert.equal(calibrated.label, 'Observed · 3 months');
});

test('applyEmpiricalEstimatesToProfile overrides variable expenses and irregular income bounds', () => {
  const base = {
    ...createEmptyFinanceProfile(),
    incomeMode: 'irregular' as const,
    monthlyVariableExpensesMinor: 9_999_999,
    irregularFloorMinor: 5_000_000,
    irregularTypicalMinor: 10_000_000,
    irregularPeakMinor: 20_000_000,
  };

  const unobserved = applyEmpiricalEstimatesToProfile(base, []);
  assert.equal(unobserved.effectiveProfile.monthlyVariableExpensesMinor, 0);
  assert.equal(unobserved.effectiveProfile.irregularFloorMinor, 0);
  assert.equal(unobserved.effectiveProfile.irregularTypicalMinor, 0);
  assert.equal(unobserved.effectiveProfile.irregularPeakMinor, 0);
  assert.equal(unobserved.hasUncertainty, true);

  const calibrated = applyEmpiricalEstimatesToProfile(base, [
    makeTx({ id: 'v1', dateIso: '2026-01-05', amountMinor: -1_000_000, category: 'food' }),
    makeTx({ id: 'v2', dateIso: '2026-02-05', amountMinor: -1_200_000, category: 'food' }),
    makeTx({ id: 'v3', dateIso: '2026-03-05', amountMinor: -1_400_000, category: 'food' }),
    makeTx({ id: 'i1', dateIso: '2026-01-02', amountMinor: 4_000_000, category: 'income' }),
    makeTx({ id: 'i2', dateIso: '2026-02-02', amountMinor: 7_000_000, category: 'income' }),
    makeTx({ id: 'i3', dateIso: '2026-03-02', amountMinor: 10_000_000, category: 'income' }),
  ]);
  assert.equal(calibrated.effectiveProfile.monthlyVariableExpensesMinor, 1_200_000);
  assert.equal(calibrated.effectiveProfile.irregularFloorMinor, 4_000_000);
  assert.equal(calibrated.effectiveProfile.irregularTypicalMinor, 7_000_000);
  assert.equal(calibrated.effectiveProfile.irregularPeakMinor, 10_000_000);
  assert.equal(calibrated.hasUncertainty, false);
});

test('estimateVariableExpenses includes entertainment and giving categories', () => {
  const res = estimateVariableExpenses([
    makeTx({ id: 'e1', dateIso: '2026-01-10', amountMinor: -186_000, category: 'entertainment', description: 'Netflix' }),
    makeTx({ id: 'g1', dateIso: '2026-01-15', amountMinor: -250_000, category: 'giving', description: 'Zakat' }),
  ]);
  assert.equal(res.confidence, 'low');
  assert.equal(res.entryCount, 2);
  assert.equal(res.estimatedMonthlyMinor, 436_000);
});

test('estimateVariableExpenses handles mixed receipts with and without splits', () => {
  // Mixed without splits -> 100% variable
  const unsplit = estimateVariableExpenses([
    makeTx({ id: 'm1', dateIso: '2026-01-10', amountMinor: -300_000, category: 'mixed', description: 'Supermarket' }),
  ]);
  assert.equal(unsplit.estimatedMonthlyMinor, 300_000);
  assert.equal(unsplit.entryCount, 1);

  // Mixed with partial splits: Food (variable) + Utilities (fixed) + remainder (variable)
  const partial = estimateVariableExpenses([
    makeTx({
      id: 'm2',
      dateIso: '2026-01-11',
      amountMinor: -500_000,
      category: 'mixed',
      description: 'Minimarket + token',
      splits: [
        { id: 's1', label: 'Groceries', category: 'food', amountMinor: 200_000 },
        { id: 's2', label: 'PLN Token', category: 'utilities', amountMinor: 150_000 },
      ],
    }),
  ]);
  // Only food (200k) + remainder (150k) = 350k counts as variable
  assert.equal(partial.estimatedMonthlyMinor, 350_000);
  assert.equal(partial.entryCount, 1);

  // Mixed fully split into fixed only -> excluded from variable burn
  const fixedOnly = estimateVariableExpenses([
    makeTx({
      id: 'm3',
      dateIso: '2026-01-12',
      amountMinor: -250_000,
      category: 'mixed',
      description: 'Utilities & Healthcare',
      splits: [
        { id: 's1', label: 'Water', category: 'utilities', amountMinor: 100_000 },
        { id: 's2', label: 'Medicine', category: 'healthcare', amountMinor: 150_000 },
      ],
    }),
  ]);
  assert.equal(fixedOnly.confidence, 'unobserved');
  assert.equal(fixedOnly.entryCount, 0);
});

test('estimateVariableExpenses includes household_care directly and as a split item', () => {
  const res = estimateVariableExpenses([
    makeTx({ id: 'hc1', dateIso: '2026-01-10', amountMinor: -85_000, category: 'household_care', description: 'Guardian' }),
    makeTx({
      id: 'hc2',
      dateIso: '2026-01-12',
      amountMinor: -200_000,
      category: 'mixed',
      description: 'Supermarket',
      splits: [
        { id: 's1', label: 'Detergent', category: 'household_care', amountMinor: 75_000 },
        { id: 's2', label: 'Utilities', category: 'utilities', amountMinor: 125_000 },
      ],
    }),
  ]);
  assert.equal(res.confidence, 'low');
  assert.equal(res.entryCount, 2);
  assert.equal(res.estimatedMonthlyMinor, 160_000);
});

test('partial-month vs full-month spanDays detection for variable expenses and irregular income', () => {
  const twoDayVar = estimateVariableExpenses([
    makeTx({ id: 'pm1', dateIso: '2027-01-01', amountMinor: -100_000, category: 'food' }),
    makeTx({ id: 'pm2', dateIso: '2027-01-02', amountMinor: -150_000, category: 'transport' }),
  ]);
  assert.equal(twoDayVar.spanDays, 2);
  assert.equal(twoDayVar.isPartialMonth, true);
  assert.ok(twoDayVar.label.includes('Partial month'));
  assert.ok(twoDayVar.label.includes('(2 days)'));
  assert.ok(!twoDayVar.label.includes('(1 mo)'));

  const twoDayInc = estimateIrregularIncome([
    makeTx({ id: 'pi1', dateIso: '2027-01-01', amountMinor: 1_000_000, category: 'income' }),
    makeTx({ id: 'pi2', dateIso: '2027-01-02', amountMinor: 500_000, category: 'income' }),
  ]);
  assert.equal(twoDayInc.spanDays, 2);
  assert.equal(twoDayInc.isPartialMonth, true);
  assert.ok(twoDayInc.label.includes('Partial month'));
  assert.ok(twoDayInc.label.includes('(2 days)'));
  assert.ok(!twoDayInc.label.includes('(1 mo)'));

  const fullMonthVar = estimateVariableExpenses([
    makeTx({ id: 'fm1', dateIso: '2027-01-01', amountMinor: -100_000, category: 'food' }),
    makeTx({ id: 'fm2', dateIso: '2027-01-28', amountMinor: -200_000, category: 'food' }),
  ]);
  assert.equal(fullMonthVar.spanDays, 28);
  assert.equal(fullMonthVar.isPartialMonth, false);
  assert.equal(fullMonthVar.label, 'Uncertain · 2 entries (1 mo)');
});

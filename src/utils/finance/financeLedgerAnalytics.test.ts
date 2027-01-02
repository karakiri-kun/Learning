import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLedgerAnalytics } from './financeLedgerAnalytics.ts';
import {
  autoDetectCsvMapping,
  createSampleBankCsv,
  mapCsvRowsToTransactions,
  parseCsvTable,
} from './financeCsvParser.ts';

test('computeLedgerAnalytics excludes internal transfers from income and expense totals', () => {
  const csv = createSampleBankCsv('IDR');
  const table = parseCsvTable(csv);
  const mapping = autoDetectCsvMapping(table.headers, table.rows);
  const { transactions } = mapCsvRowsToTransactions(table.rows, mapping, 'IDR');

  const analytics = computeLedgerAnalytics(transactions);
  assert.equal(analytics.monthCount, 4);
  assert.equal(analytics.transferCount, 2);
  // Monthly salary is Rp 15.000.000; internal Rp 3.000.000 transfer must NOT inflate income
  assert.equal(analytics.avgMonthlyIncomeMinor, 15_000_000);
  assert.ok(analytics.avgMonthlyFixedMinor > 0);
  assert.ok(analytics.avgMonthlyVariableMinor > 0);
  assert.equal(analytics.continuityReport.isContinuous, true);
});

test('computeLedgerAnalytics detects temporal continuity gaps > 21 days', () => {
  const analytics = computeLedgerAnalytics([
    {
      id: 'tx-1',
      dateIso: '2026-01-05',
      timestampMs: Date.UTC(2026, 0, 5),
      description: 'Payroll',
      amountMinor: 500000,
      category: 'income',
      isTransfer: false,
      accountLabel: 'Checking',
    },
    {
      id: 'tx-2',
      dateIso: '2026-03-05',
      timestampMs: Date.UTC(2026, 2, 5),
      description: 'Payroll',
      amountMinor: 500000,
      category: 'income',
      isTransfer: false,
      accountLabel: 'Checking',
    },
  ]);

  assert.equal(analytics.continuityReport.isContinuous, false);
  assert.equal(analytics.continuityReport.gaps.length, 1);
  assert.ok(analytics.continuityReport.summary?.includes('time gap'));
});

test('computeLedgerAnalytics conserves totals and allocates mixed receipt splits', () => {
  const analytics = computeLedgerAnalytics([
    {
      id: 'mix-1',
      dateIso: '2026-01-10',
      timestampMs: Date.UTC(2026, 0, 10),
      description: 'Big receipt',
      amountMinor: -500_000,
      category: 'mixed',
      isTransfer: false,
      accountLabel: 'BCA',
      splits: [
        { id: 's1', label: 'Groceries', category: 'food', amountMinor: 200_000 },
        { id: 's2', label: 'PLN', category: 'utilities', amountMinor: 100_000 },
      ],
    },
    {
      id: 'mix-2',
      dateIso: '2026-01-15',
      timestampMs: Date.UTC(2026, 0, 15),
      description: 'Full split receipt',
      amountMinor: -300_000,
      category: 'mixed',
      isTransfer: false,
      accountLabel: 'BCA',
      splits: [
        { id: 's3', label: 'Lunch', category: 'food', amountMinor: 100_000 },
        { id: 's4', label: 'Clinic', category: 'healthcare', amountMinor: 200_000 },
      ],
    },
  ]);

  assert.equal(analytics.totalOutflowMinor, 800_000);
  // Fixed: 100k utilities + 200k healthcare = 300k
  assert.equal(analytics.avgMonthlyFixedMinor, 300_000);
  // Variable: 200k food + 100k food + 200k mixed remainder = 500k
  assert.equal(analytics.avgMonthlyVariableMinor, 500_000);

  const byCat = new Map(analytics.categoryBreakdown.map((c) => [c.category, c]));
  assert.equal(byCat.get('food')?.totalMinor, 300_000);
  assert.equal(byCat.get('food')?.count, 2);
  assert.equal(byCat.get('utilities')?.totalMinor, 100_000);
  assert.equal(byCat.get('utilities')?.count, 1);
  assert.equal(byCat.get('healthcare')?.totalMinor, 200_000);
  assert.equal(byCat.get('healthcare')?.count, 1);
  assert.equal(byCat.get('mixed')?.totalMinor, 200_000);
  assert.equal(byCat.get('mixed')?.count, 1);
});

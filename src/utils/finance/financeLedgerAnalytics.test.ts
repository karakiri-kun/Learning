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

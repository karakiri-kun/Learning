import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoDetectCsvMapping,
  categorizeDescription,
  computeTransactionId,
  createSampleBankCsv,
  detectInternalTransfers,
  mapCsvRowsToTransactions,
  parseCsvTable,
  parseFlexibleAmountMinor,
  parseFlexibleDate,
} from './financeCsvParser.ts';

test('parseCsvTable handles RFC-4180 quoted commas, escaped quotes, CRLF, and semicolon delimiters', () => {
  const csv = 'Date,Description,Amount\r\n2026-01-05,"Acme ""Corp"", Inc.",-$12.50\r\n2026-01-06,Coffee,4.25';
  const table = parseCsvTable(csv);
  assert.equal(table.delimiter, ',');
  assert.deepEqual(table.headers, ['Date', 'Description', 'Amount']);
  assert.equal(table.rows.length, 2);
  assert.equal(table.rows[0][1], 'Acme "Corp", Inc.');
  assert.equal(table.rows[0][2], '-$12.50');

  const semiTable = parseCsvTable('Date;Merchant;Total\n2026-01-05;Cafe;-4,50');
  assert.equal(semiTable.delimiter, ';');
  assert.equal(semiTable.rows[0][2], '-4,50');
});

test('parseFlexibleDate parses ISO, MDY, DMY, and DD-Mon-YYYY formats', () => {
  assert.equal(parseFlexibleDate('2026-03-14', 'auto')?.dateIso, '2026-03-14');
  assert.equal(parseFlexibleDate('03/14/2026', 'mdy')?.dateIso, '2026-03-14');
  assert.equal(parseFlexibleDate('14/03/2026', 'dmy')?.dateIso, '2026-03-14');
  assert.equal(parseFlexibleDate('14-Mar-2026', 'auto')?.dateIso, '2026-03-14');
  assert.equal(parseFlexibleDate('not-a-date', 'auto'), null);
});

test('parseFlexibleAmountMinor parses IDR, accounting negative, and plain decimal formats', () => {
  assert.equal(parseFlexibleAmountMinor('Rp 1.250.000', 'IDR'), 1250000);
  assert.equal(parseFlexibleAmountMinor('Rp 250.000', 'IDR'), 250000);
  assert.equal(parseFlexibleAmountMinor('(450.000)', 'IDR'), -450000);
  assert.equal(parseFlexibleAmountMinor('-1.234.567', 'IDR'), -1234567);
  assert.equal(parseFlexibleAmountMinor('', 'IDR'), null);
});

test('computeTransactionId is deterministic for idempotent deduplication', () => {
  const a = computeTransactionId('2026-01-02', -5000, 'Coffee  Shop', 'Checking');
  const b = computeTransactionId('2026-01-02', -5000, 'coffee shop', 'checking');
  const c = computeTransactionId('2026-01-03', -5000, 'Coffee Shop', 'Checking');
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('detectInternalTransfers pairs matching -X/+X entries within windowDays', () => {
  const sample = createSampleBankCsv('IDR');
  const table = parseCsvTable(sample);
  const mapping = autoDetectCsvMapping(table.headers, table.rows);
  const { transactions, skippedRows } = mapCsvRowsToTransactions(table.rows, mapping, 'IDR');
  assert.equal(skippedRows, 0);
  const transfers = transactions.filter((t) => t.isTransfer);
  assert.equal(transfers.length, 2);
  assert.equal(transfers[0].transferPairId, transfers[1].transferPairId);

  const farApart = detectInternalTransfers([
    {
      id: 'tx-a',
      dateIso: '2026-01-01',
      timestampMs: Date.UTC(2026, 0, 1),
      description: 'Move Out',
      amountMinor: -10000,
      category: 'uncategorized',
      isTransfer: false,
      accountLabel: 'A',
    },
    {
      id: 'tx-b',
      dateIso: '2026-01-20',
      timestampMs: Date.UTC(2026, 0, 20),
      description: 'Move In',
      amountMinor: 10000,
      category: 'income',
      isTransfer: false,
      accountLabel: 'B',
    },
  ]);
  assert.equal(farApart.some((t) => t.isTransfer), false);
});

test('categorizeDescription matches entertainment and giving default rules', () => {
  assert.equal(categorizeDescription('NETFLIX SUBSCRIPTION', -186_000), 'entertainment');
  assert.equal(categorizeDescription('Spotify Premium', -54_990), 'entertainment');
  assert.equal(categorizeDescription('CGV Cinema Ticket', -75_000), 'entertainment');
  assert.equal(categorizeDescription('Gramedia Books', -120_000), 'entertainment');
  assert.equal(categorizeDescription('Zakat Fitrah Baznas', -500_000), 'giving');
  assert.equal(categorizeDescription('Donasi Kitabisa', -100_000), 'giving');
  assert.equal(categorizeDescription('Kado ulang tahun', -200_000), 'giving');
  assert.equal(categorizeDescription('Transfer orang tua', -1_000_000), 'transfer');
});

test('categorizeDescription matches household_care default rules', () => {
  assert.equal(categorizeDescription('Guardian Pharmacy', -95_000), 'household_care');
  assert.equal(categorizeDescription('Watsons Indonesia', -120_000), 'household_care');
  assert.equal(categorizeDescription('Rinso Detergen', -45_000), 'household_care');
  assert.equal(categorizeDescription('Barbershop Potong Rambut', -60_000), 'household_care');
  assert.equal(categorizeDescription('Laundry Kiloan', -35_000), 'household_care');
  assert.equal(categorizeDescription('Tissue & Toiletries', -50_000), 'household_care');
});

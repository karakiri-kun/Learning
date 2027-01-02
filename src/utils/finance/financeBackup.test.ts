import test from 'node:test';
import assert from 'node:assert/strict';
import { exportFinanceBackupJson, parseFinanceBackupJson } from './financeBackup.ts';
import { createEmptyFinanceProfile } from './financeTypes.ts';
import type { FinanceTransaction } from './financeLedgerTypes.ts';

test('export/parse backup preserves valid mixed receipt splits and filters invalid entries', () => {
  const profile = createEmptyFinanceProfile();
  const tx: FinanceTransaction = {
    id: 'tx-mixed-1',
    dateIso: '2026-02-01',
    timestampMs: Date.UTC(2026, 1, 1),
    description: 'Hypermart',
    amountMinor: -450_000,
    category: 'mixed',
    isTransfer: false,
    accountLabel: 'Main',
    splits: [
      { id: 'sp-1', label: 'Produce', category: 'food', amountMinor: 200_000 },
      { id: 'sp-2', label: 'Electricity', category: 'utilities', amountMinor: 150_000 },
    ],
  };

  const raw = exportFinanceBackupJson(profile, [tx]);
  const parsedObj = JSON.parse(raw);
  // Inject invalid splits that must be filtered out
  parsedObj.transactions[0].splits.push(
    { id: 'bad-1', label: 'Zero', category: 'food', amountMinor: 0 },
    { id: 'bad-2', label: 'Neg', category: 'food', amountMinor: -5000 },
    { id: 'bad-3', label: 'Transfer', category: 'transfer', amountMinor: 1000 },
    { id: 'bad-4', label: 'Nested mixed', category: 'mixed', amountMinor: 1000 },
    { id: 'bad-5', label: 'Income', category: 'income', amountMinor: 1000 }
  );

  const res = parseFinanceBackupJson(JSON.stringify(parsedObj));
  assert.equal(res.error, null);
  assert.equal(res.transactions.length, 1);
  assert.equal(res.transactions[0].splits?.length, 2);
  assert.deepEqual(res.transactions[0].splits, tx.splits);
});

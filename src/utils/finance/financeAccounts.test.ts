import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyFinanceProfile,
  createSampleFinanceProfile,
  isEmptyFinanceProfile,
  normalizeFinanceProfile,
  syncProfileBalancesFromAccounts,
} from './financeTypes.ts';

test('syncProfileBalancesFromAccounts sums liquid and investment accounts separately', () => {
  const base = createEmptyFinanceProfile();
  const next = syncProfileBalancesFromAccounts({
    ...base,
    accounts: [
      { id: '1', name: 'BCA', type: 'bank', balanceMinor: 25_000_000, isLiquid: true },
      { id: '2', name: 'GoPay', type: 'ewallet', balanceMinor: 3_500_000, isLiquid: true },
      { id: '3', name: 'Tunai', type: 'cash', balanceMinor: 1_500_000, isLiquid: true },
      { id: '4', name: 'Bibit RDPU', type: 'investment', balanceMinor: 80_000_000, isLiquid: false },
    ],
  });

  assert.equal(next.liquidCashMinor, 30_000_000);
  assert.equal(next.investedAssetsMinor, 80_000_000);
});

test('syncProfileBalancesFromAccounts zeroes balances when accounts is empty', () => {
  const base = {
    ...createEmptyFinanceProfile(),
    liquidCashMinor: 12_000_000,
    investedAssetsMinor: 50_000_000,
    accounts: [],
  };
  const next = syncProfileBalancesFromAccounts(base);

  assert.equal(next.liquidCashMinor, 0);
  assert.equal(next.investedAssetsMinor, 0);
});

test('normalizeFinanceProfile migrates legacy balances into starter accounts with zero loss', () => {
  const legacy = {
    version: 1 as const,
    currency: 'IDR' as const,
    liquidCashMinor: 10_000_000,
    investedAssetsMinor: 20_000_000,
  };
  const normalized = normalizeFinanceProfile(legacy);

  assert.deepEqual(normalized.accounts, [
    {
      id: 'acc-migrated-liquid',
      name: 'Main Cash / Bank',
      type: 'bank',
      balanceMinor: 10_000_000,
      isLiquid: true,
    },
    {
      id: 'acc-migrated-invest',
      name: 'Main Investments',
      type: 'investment',
      balanceMinor: 20_000_000,
      isLiquid: false,
    },
  ]);
  assert.equal(normalized.liquidCashMinor, 10_000_000);
  assert.equal(normalized.investedAssetsMinor, 20_000_000);
});

test('normalizeFinanceProfile migrates liquid-only legacy balance into Main Cash / Bank', () => {
  const normalized = normalizeFinanceProfile({
    liquidCashMinor: 252825,
    accounts: [],
  });

  assert.deepEqual(normalized.accounts, [
    {
      id: 'acc-migrated-liquid',
      name: 'Main Cash / Bank',
      type: 'bank',
      balanceMinor: 252825,
      isLiquid: true,
    },
  ]);
  assert.equal(normalized.liquidCashMinor, 252825);
  assert.equal(normalized.investedAssetsMinor, 0);
});

test('sample profile accounts match sample liquid and invested totals', () => {
  const sample = createSampleFinanceProfile();
  const synced = syncProfileBalancesFromAccounts(sample);

  assert.ok(sample.accounts.length >= 4);
  assert.equal(synced.liquidCashMinor, sample.liquidCashMinor);
  assert.equal(synced.investedAssetsMinor, sample.investedAssetsMinor);
});

test('isEmptyFinanceProfile returns false when accounts exist', () => {
  const base = createEmptyFinanceProfile();
  assert.equal(isEmptyFinanceProfile(base), true);
  assert.equal(
    isEmptyFinanceProfile({
      ...base,
      accounts: [{ id: 'a1', name: 'BCA', type: 'bank', balanceMinor: 0, isLiquid: true }],
    }),
    false
  );
});

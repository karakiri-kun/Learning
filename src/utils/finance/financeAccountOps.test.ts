import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyFinanceProfile,
  syncProfileBalancesFromAccounts,
  type FinanceProfile,
} from './financeTypes.ts';
import {
  closeFinanceAccount,
  executeAccountTransfer,
} from './financeAccountOps.ts';
import { computeCashFlowMetrics } from './financeOracle.ts';
import { estimateVariableExpenses } from './financeEmpiricalEstimator.ts';
import { computeLedgerAnalytics } from './financeLedgerAnalytics.ts';

function makeTwoAccountProfile(): FinanceProfile {
  return syncProfileBalancesFromAccounts({
    ...createEmptyFinanceProfile(),
    accounts: [
      { id: 'acc-bca', name: 'BCA', type: 'bank', balanceMinor: 10_000_000, isLiquid: true },
      { id: 'acc-gopay', name: 'GoPay', type: 'ewallet', balanceMinor: 500_000, isLiquid: true },
      { id: 'acc-bibit', name: 'Bibit', type: 'investment', balanceMinor: 5_000_000, isLiquid: false },
    ],
    goals: [
      {
        id: 'goal-1',
        name: 'Emergency Fund',
        category: 'emergency',
        priority: 'essential',
        targetKind: 'fixed_amount',
        targetMinor: 20_000_000,
        currentSavedMinor: 10_000_000,
        monthlyContributionMinor: 1_000_000,
        targetMonths: 12,
        linkedAccountId: 'acc-bca',
      },
      {
        id: 'goal-2',
        name: 'Japan Trip',
        category: 'travel',
        priority: 'normal',
        targetKind: 'fixed_amount',
        targetMinor: 15_000_000,
        currentSavedMinor: 2_000_000,
        monthlyContributionMinor: 500_000,
        targetMonths: 24,
        linkedAccountId: 'acc-gopay',
      },
    ],
  });
}

test('executeAccountTransfer rejects invalid inputs', () => {
  const profile = makeTwoAccountProfile();
  assert.ok(
    executeAccountTransfer(profile, {
      fromAccountId: 'acc-bca',
      toAccountId: 'acc-bca',
      amountMinor: 100_000,
    }).error
  );
  assert.ok(
    executeAccountTransfer(profile, {
      fromAccountId: 'acc-bca',
      toAccountId: 'missing',
      amountMinor: 100_000,
    }).error
  );
  assert.ok(
    executeAccountTransfer(profile, {
      fromAccountId: 'acc-bca',
      toAccountId: 'acc-gopay',
      amountMinor: 0,
    }).error
  );
  assert.ok(
    executeAccountTransfer(profile, {
      fromAccountId: 'acc-bca',
      toAccountId: 'acc-gopay',
      amountMinor: 100_000,
      feeMinor: -100,
    }).error
  );
});

test('executeAccountTransfer preserves net worth when feeMinor === 0 and emits linked transfer pair', () => {
  const profile = makeTwoAccountProfile();
  const beforeNetWorth = computeCashFlowMetrics(profile).netWorthMinor;

  const res = executeAccountTransfer(profile, {
    fromAccountId: 'acc-bca',
    toAccountId: 'acc-gopay',
    amountMinor: 1_000_000,
    feeMinor: 0,
    dateIso: '2026-04-15',
    note: 'Top up',
  });

  assert.equal(res.error, null);
  assert.equal(res.transactions.length, 2);

  const [outTx, inTx] = res.transactions;
  assert.equal(outTx.isTransfer, true);
  assert.equal(inTx.isTransfer, true);
  assert.equal(outTx.category, 'transfer');
  assert.equal(inTx.category, 'transfer');
  assert.equal(outTx.transferPairId, inTx.id);
  assert.equal(inTx.transferPairId, outTx.id);
  assert.equal(outTx.amountMinor, -1_000_000);
  assert.equal(inTx.amountMinor, 1_000_000);
  assert.equal(outTx.description, 'Transfer to GoPay: Top up');
  assert.equal(inTx.description, 'Transfer from BCA: Top up');

  const bca = res.nextProfile.accounts.find((a) => a.id === 'acc-bca');
  const gopay = res.nextProfile.accounts.find((a) => a.id === 'acc-gopay');
  assert.equal(bca?.balanceMinor, 9_000_000);
  assert.equal(gopay?.balanceMinor, 1_500_000);
  assert.equal(computeCashFlowMetrics(res.nextProfile).netWorthMinor, beforeNetWorth);

  // Verify transfer pair does NOT distort empirical variable expenses or ledger analytics
  const varEst = estimateVariableExpenses(res.transactions);
  assert.equal(varEst.estimatedMonthlyMinor, 0);
  assert.equal(varEst.entryCount, 0);
  const analytics = computeLedgerAnalytics(res.transactions);
  assert.equal(analytics.avgMonthlyIncomeMinor, 0);
  assert.equal(analytics.avgMonthlyVariableMinor, 0);
  assert.equal(analytics.avgMonthlyFixedMinor, 0);
});

test('executeAccountTransfer deducts feeMinor from net worth and logs fee as discretionary expense', () => {
  const profile = makeTwoAccountProfile();
  const beforeNetWorth = computeCashFlowMetrics(profile).netWorthMinor;

  const res = executeAccountTransfer(profile, {
    fromAccountId: 'acc-bca',
    toAccountId: 'acc-gopay',
    amountMinor: 1_000_000,
    feeMinor: 2_500,
    dateIso: '2026-04-15',
  });

  assert.equal(res.error, null);
  assert.equal(res.transactions.length, 3);
  const feeTx = res.transactions[2];
  assert.equal(feeTx.isTransfer, false);
  assert.equal(feeTx.category, 'discretionary');
  assert.equal(feeTx.amountMinor, -2_500);
  assert.equal(feeTx.accountLabel, 'BCA');
  assert.equal(feeTx.description, 'Transfer fee (BCA -> GoPay)');

  const bca = res.nextProfile.accounts.find((a) => a.id === 'acc-bca');
  const gopay = res.nextProfile.accounts.find((a) => a.id === 'acc-gopay');
  assert.equal(bca?.balanceMinor, 8_997_500);
  assert.equal(gopay?.balanceMinor, 1_500_000);
  assert.equal(computeCashFlowMetrics(res.nextProfile).netWorthMinor, beforeNetWorth - 2_500);
});

test('closeFinanceAccount with transfer moves full balance, preserves net worth, and re-links goals', () => {
  const profile = makeTwoAccountProfile();
  const beforeNetWorth = computeCashFlowMetrics(profile).netWorthMinor;

  const res = closeFinanceAccount(profile, {
    accountId: 'acc-gopay',
    transferToAccountId: 'acc-bca',
    dateIso: '2026-04-15',
  });

  assert.equal(res.error, null);
  assert.equal(res.affectedGoalsCount, 1);
  assert.equal(res.transactions.length, 2);
  assert.equal(res.transactions[0].description, 'Close GoPay -> BCA');
  assert.equal(res.transactions[1].description, 'From closed GoPay');
  assert.equal(res.nextProfile.accounts.some((a) => a.id === 'acc-gopay'), false);
  assert.equal(res.nextProfile.accounts.find((a) => a.id === 'acc-bca')?.balanceMinor, 10_500_000);
  assert.equal(res.nextProfile.goals.find((g) => g.id === 'goal-2')?.linkedAccountId, 'acc-bca');
  assert.equal(computeCashFlowMetrics(res.nextProfile).netWorthMinor, beforeNetWorth);
});

test('closeFinanceAccount without transfer removes account and cleanly unlinks goals', () => {
  const profile = makeTwoAccountProfile();

  const res = closeFinanceAccount(profile, {
    accountId: 'acc-gopay',
    transferToAccountId: null,
  });

  assert.equal(res.error, null);
  assert.equal(res.affectedGoalsCount, 1);
  assert.equal(res.transactions.length, 0);
  assert.equal(res.nextProfile.accounts.some((a) => a.id === 'acc-gopay'), false);
  assert.equal(res.nextProfile.goals.find((g) => g.id === 'goal-2')?.linkedAccountId, undefined);
  assert.equal(res.nextProfile.liquidCashMinor, 10_000_000);
});

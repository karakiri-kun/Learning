import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFinanceGoal, summarizeFinanceGoals } from './financeGoalOracle.ts';
import type { FinanceAccount, FinanceGoal } from './financeTypes.ts';

const SAMPLE_ACCOUNTS: FinanceAccount[] = [
  { id: 'acc-bca', name: 'BCA Tabungan', type: 'bank', balanceMinor: 30_000_000, isLiquid: true },
  { id: 'acc-bibit', name: 'Bibit RDPU', type: 'investment', balanceMinor: 65_000_000, isLiquid: false },
];

test('evaluateFinanceGoal handles achieved, on_track, behind, and stalled statuses deterministically', () => {
  const achievedGoal: FinanceGoal = {
    id: 'g-achieved',
    name: 'Dana Darurat',
    category: 'emergency',
    priority: 'essential',
    targetMinor: 50_000_000,
    currentSavedMinor: 55_000_000,
    monthlyContributionMinor: 0,
    targetMonths: 12,
  };
  const achievedEval = evaluateFinanceGoal(achievedGoal, []);
  assert.equal(achievedEval.status, 'achieved');
  assert.equal(achievedEval.remainingMinor, 0);
  assert.equal(achievedEval.progressPct, 100);
  assert.equal(achievedEval.requiredMonthlyMinor, 0);
  assert.equal(achievedEval.projectedMonthsAtPace, 0);
  assert.equal(achievedEval.monthlyGapMinor, 0);

  const onTrackGoal: FinanceGoal = {
    id: 'g-ontrack',
    name: 'Liburan Jepang',
    category: 'travel',
    priority: 'normal',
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
  assert.equal(onTrackEval.monthlyGapMinor, 0);

  const behindGoal: FinanceGoal = {
    id: 'g-behind',
    name: 'DP Rumah',
    category: 'home',
    priority: 'high',
    targetMinor: 100_000_000,
    currentSavedMinor: 20_000_000,
    monthlyContributionMinor: 1_000_000,
    targetMonths: 40,
  };
  const behindEval = evaluateFinanceGoal(behindGoal, []);
  assert.equal(behindEval.status, 'behind');
  assert.equal(behindEval.remainingMinor, 80_000_000);
  assert.equal(behindEval.requiredMonthlyMinor, 2_000_000);
  assert.equal(behindEval.projectedMonthsAtPace, 80);
  assert.equal(behindEval.monthlyGapMinor, 1_000_000);

  const stalledGoal: FinanceGoal = {
    id: 'g-stalled',
    name: 'Pendidikan Anak',
    category: 'education',
    priority: 'high',
    targetMinor: 120_000_000,
    currentSavedMinor: 10_000_000,
    monthlyContributionMinor: 0,
    targetMonths: 60,
  };
  const stalledEval = evaluateFinanceGoal(stalledGoal, []);
  assert.equal(stalledEval.status, 'stalled');
  assert.equal(stalledEval.projectedMonthsAtPace, null);
  assert.equal(stalledEval.requiredMonthlyMinor, Math.ceil(110_000_000 / 60));
  assert.equal(stalledEval.monthlyGapMinor, stalledEval.requiredMonthlyMinor);
});

test('evaluateFinanceGoal resolves live balance from linkedAccountId when present', () => {
  const linkedGoal: FinanceGoal = {
    id: 'g-linked',
    name: 'Dana Darurat 6 Bulan',
    category: 'emergency',
    priority: 'essential',
    targetMinor: 60_000_000,
    currentSavedMinor: 5_000_000,
    monthlyContributionMinor: 2_500_000,
    targetMonths: 12,
    linkedAccountId: 'acc-bca',
  };
  const evalResult = evaluateFinanceGoal(linkedGoal, SAMPLE_ACCOUNTS);
  assert.equal(evalResult.effectiveSavedMinor, 30_000_000);
  assert.equal(evalResult.linkedAccountName, 'BCA Tabungan');
  assert.equal(evalResult.progressPct, 50);
  assert.equal(evalResult.status, 'on_track');

  const achievedLinked: FinanceGoal = {
    ...linkedGoal,
    linkedAccountId: 'acc-bibit',
  };
  const achievedResult = evaluateFinanceGoal(achievedLinked, SAMPLE_ACCOUNTS);
  assert.equal(achievedResult.effectiveSavedMinor, 65_000_000);
  assert.equal(achievedResult.status, 'achieved');
  assert.equal(achievedResult.progressPct, 100);
});

test('summarizeFinanceGoals computes totals and overcommittedByMinor accurately', () => {
  const goals: FinanceGoal[] = [
    {
      id: 'g-1',
      name: 'Dana Darurat',
      category: 'emergency',
      priority: 'essential',
      targetMinor: 60_000_000,
      currentSavedMinor: 0,
      monthlyContributionMinor: 3_000_000,
      targetMonths: 12,
      linkedAccountId: 'acc-bca',
    },
    {
      id: 'g-2',
      name: 'DP Rumah',
      category: 'home',
      priority: 'high',
      targetMinor: 200_000_000,
      currentSavedMinor: 20_000_000,
      monthlyContributionMinor: 4_000_000,
      targetMonths: 48,
    },
    {
      id: 'g-3',
      name: 'Laptop Baru',
      category: 'custom',
      priority: 'normal',
      targetMinor: 15_000_000,
      currentSavedMinor: 15_000_000,
      monthlyContributionMinor: 1_000_000,
      targetMonths: 6,
    },
  ];

  const summary = summarizeFinanceGoals(goals, SAMPLE_ACCOUNTS, 5_000_000);
  assert.equal(summary.totalGoals, 3);
  assert.equal(summary.achievedCount, 1);
  assert.equal(summary.totalTargetMinor, 275_000_000);
  assert.equal(summary.totalSavedMinor, 65_000_000);
  // Achieved goal's monthly contribution is excluded from active commitment
  assert.equal(summary.totalCommittedMonthlyMinor, 7_000_000);
  assert.equal(summary.availableSurplusMinor, 5_000_000);
  assert.equal(summary.overcommittedByMinor, 2_000_000);
});

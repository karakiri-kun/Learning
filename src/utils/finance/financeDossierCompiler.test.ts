import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleFinanceProfile } from './financeTypes.ts';
import { runMonteCarloForecast } from './financeMonteCarlo.ts';
import { computeLedgerAnalytics } from './financeLedgerAnalytics.ts';
import {
  buildFinanceCoachPrompt,
  compileDeterministicFinanceDossier,
  validateFinanceCoachOutput,
} from './financeDossierCompiler.ts';
import { clearFinanceDossiers } from './financeDossierStore.ts';

test('compileDeterministicFinanceDossier includes cash flow, debt delta, Monte Carlo, fee drag, and continuity parity', () => {
  const profile = createSampleFinanceProfile();
  const monteCarlo = runMonteCarloForecast(profile, {
    pathsCount: 300,
    seed: 20260401,
    realMode: true,
  });
  const ledgerAnalytics = computeLedgerAnalytics([
    {
      id: 'tx-1',
      dateIso: '2026-01-05',
      timestampMs: Date.parse('2026-01-05T12:00:00Z'),
      description: 'Payroll',
      amountMinor: 520000,
      category: 'income',
      isTransfer: false,
      accountLabel: 'Checking',
    },
    {
      id: 'tx-2',
      dateIso: '2026-01-06',
      timestampMs: Date.parse('2026-01-06T12:00:00Z'),
      description: 'Rent',
      amountMinor: -180000,
      category: 'housing',
      isTransfer: false,
      accountLabel: 'Checking',
    },
  ]);

  const md = compileDeterministicFinanceDossier({
    profile,
    monteCarlo,
    ledgerAnalytics,
  });

  assert.ok(md.includes('Educational Simulation Notice'));
  assert.ok(md.includes('Cash Flow & Emergency Runway'));
  assert.ok(/Normal Runway:\*\* \d+\.\d+ months \(~\d+ days\)/.test(md));
  assert.ok(md.includes('Debt Payoff Oracle'));
  assert.ok(md.includes('Avalanche Interest Saved vs. Snowball'));
  assert.ok(md.includes('Monte Carlo Goal Forecast'));
  assert.ok(md.includes(`${monteCarlo.successProbabilityPct.toFixed(1)}%`));
  assert.ok(md.includes('Fee Drag Analysis'));
  assert.ok(md.includes('Temporal Continuity'));
  assert.ok(md.includes('Imported Transactions:** 2'));
  assert.ok(md.includes('### Financial Goals'));
  assert.ok(md.includes('Dana Darurat 6 Bulan'));
  assert.ok(md.includes('DP Rumah'));
});

test('buildFinanceCoachPrompt enforces strict anti-hallucination and non-advice guardrails', () => {
  const messages = buildFinanceCoachPrompt('# Sample Brief\n- Savings Rate: 38.5%');
  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, 'system');
  assert.equal(messages[1].role, 'user');
  const sysContent = String(messages[0].content);
  assert.ok(sysContent.includes('NEVER invent'));
  assert.ok(sysContent.includes('NEVER recommend specific stocks'));
  assert.ok(sysContent.includes('### Executive Diagnosis'));
  assert.ok(sysContent.includes('### Priority Action Plan'));
  assert.ok(sysContent.includes('### Data & Risk Watchouts'));
  assert.ok(!/Reflection\s+Question/i.test(sysContent.replace('NO reflection questions', '')));
  assert.ok(!/\(a\)[^.\n]{3,60}\(b\)[^.\n]{3,60}\(c\)/i.test(sysContent));

  const valid = validateFinanceCoachOutput(
    '### Executive Diagnosis\n- Runway is 0.3 months (~9 days).\n\n### Priority Action Plan\n1. Prioritize immediate cash survival.\n\n### Data & Risk Watchouts\n- Variable spending is unobserved.'
  );
  assert.equal(valid.ok, true);

  const invalid = validateFinanceCoachOutput('You should buy this stock for guaranteed returns.');
  assert.equal(invalid.ok, false);
  assert.ok(invalid.issues.length > 0);

  const invalidLettered = validateFinanceCoachOutput('### (B) 3 PRIORITIZED SOCRATIC ACTION LEVERS\n- Step 1');
  assert.equal(invalidLettered.ok, false);
  assert.ok(invalidLettered.issues.length > 0);

  const invalidReflection = validateFinanceCoachOutput('### (C) 1 REFLECTION QUESTION\n- What do you think?');
  assert.equal(invalidReflection.ok, false);
  assert.ok(invalidReflection.issues.length > 0);

  assert.deepEqual(clearFinanceDossiers(), []);
});

test('compileDeterministicFinanceDossier reports N/A for zero-income and floor/spread metrics for irregular income', () => {
  const noneProfile = {
    ...createSampleFinanceProfile(),
    incomeMode: 'none' as const,
    monthlyNetIncomeMinor: 0,
    liquidCashMinor: 20_000_000,
  };
  const noneMc = runMonteCarloForecast(noneProfile, {
    pathsCount: 100,
    seed: 1,
    realMode: true,
  });
  const noneMd = compileDeterministicFinanceDossier({
    profile: noneProfile,
    monteCarlo: noneMc,
    ledgerAnalytics: null,
  });
  assert.ok(noneMd.includes('**Income Pattern:** none'));
  assert.ok(noneMd.includes('N/A (No Income)'));
  assert.ok(noneMd.includes('Net Cash-Out Horizon'));

  const irregularProfile = {
    ...createSampleFinanceProfile(),
    incomeMode: 'irregular' as const,
    irregularFloorMinor: 7_000_000,
    irregularTypicalMinor: 12_000_000,
    irregularPeakMinor: 19_000_000,
    goals: [],
  };
  const irregMc = runMonteCarloForecast(irregularProfile, {
    pathsCount: 100,
    seed: 1,
    realMode: true,
  });
  const irregMd = compileDeterministicFinanceDossier({
    profile: irregularProfile,
    monteCarlo: irregMc,
    ledgerAnalytics: null,
  });
  assert.ok(irregMd.includes('**Income Pattern:** irregular'));
  assert.ok(irregMd.includes('**Recommended Runway:** 9 months'));
  assert.ok(irregMd.includes('Slow-Month Floor Surplus/Deficit'));
  assert.ok(irregMd.includes('**Income Spread:** 100%'));
});

test('compileDeterministicFinanceDossier emits partial-month window, avoids unobserved contradiction, and attributes goal funding', () => {
  const profile = {
    ...createSampleFinanceProfile(),
    incomeMode: 'irregular' as const,
    accounts: [
      { id: 'acc-bni', name: 'BNI', type: 'bank' as const, balanceMinor: 3_000_000, isLiquid: true },
      { id: 'acc-gopay', name: 'GoPay', type: 'ewallet' as const, balanceMinor: 500_000, isLiquid: true },
    ],
    goals: [
      {
        id: 'goal-ef',
        name: 'Emergency Fund',
        category: 'emergency' as const,
        priority: 'essential' as const,
        targetKind: 'runway_months' as const,
        targetRunwayMonths: 6,
        targetMinor: 0,
        currentSavedMinor: 0,
        targetMonths: 0,
        monthlyContributionMinor: 500_000,
      },
    ],
  };
  const mc = runMonteCarloForecast(profile, { pathsCount: 100, seed: 1, realMode: true });
  const md = compileDeterministicFinanceDossier({
    profile,
    monteCarlo: mc,
    ledgerAnalytics: null,
    variableEstimate: {
      confidence: 'low',
      estimatedMonthlyMinor: 250_000,
      minMonthlyMinor: 250_000,
      maxMonthlyMinor: 250_000,
      entryCount: 2,
      monthsObserved: 1,
      spanDays: 2,
      isPartialMonth: true,
      label: 'Partial month · 2 entries (2 days)',
    },
    irregularIncomeEstimate: {
      confidence: 'low',
      floorMonthlyMinor: 1_500_000,
      typicalMonthlyMinor: 1_500_000,
      peakMonthlyMinor: 1_500_000,
      entryCount: 2,
      monthsObserved: 1,
      spanDays: 2,
      isPartialMonth: true,
      label: 'Partial month · 2 entries (2 days)',
    },
  });

  assert.ok(md.includes('Partial month (2 days'));
  assert.ok(md.includes('Partial-month irregular income sample (2 entries over 2 days'));
  assert.ok(!md.includes('Irregular income bounds are unobserved'));
  assert.ok(md.includes('Funded by: All Liquid Cash (BNI, GoPay)'));

  const messages = buildFinanceCoachPrompt(md);
  const sysContent = String(messages[0].content);
  assert.ok(sysContent.includes('Partial-Month Honesty'));
  assert.ok(sysContent.includes('Funded by:'));
});

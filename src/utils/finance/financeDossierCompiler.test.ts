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

  const valid = validateFinanceCoachOutput('### Key Observations\n- Applying Avalanche priority saves interest.');
  assert.equal(valid.ok, true);

  const invalid = validateFinanceCoachOutput('You should buy this stock for guaranteed returns.');
  assert.equal(invalid.ok, false);
  assert.ok(invalid.issues.length > 0);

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

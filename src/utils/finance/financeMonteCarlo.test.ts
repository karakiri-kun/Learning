import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleFinanceProfile } from './financeTypes.ts';
import { runMonteCarloForecast } from './financeMonteCarlo.ts';

test('runMonteCarloForecast is deterministic with a fixed seed and returns 5000 paths', () => {
  const profile = createSampleFinanceProfile('USD');
  const r1 = runMonteCarloForecast(profile, { pathsCount: 5000, seed: 42, realMode: true });
  const r2 = runMonteCarloForecast(profile, { pathsCount: 5000, seed: 42, realMode: true });

  assert.equal(r1.pathsCount, 5000);
  assert.deepEqual(r1, r2);
  assert.equal(r1.yearlyPercentiles.length, profile.goalHorizonYears + 1);
  assert.ok(r1.p10TerminalMinor <= r1.medianTerminalMinor);
  assert.ok(r1.medianTerminalMinor <= r1.p90TerminalMinor);
  assert.ok(r1.successProbabilityPct >= 0 && r1.successProbabilityPct <= 100);
});

test('runMonteCarloForecast handles zero horizon and zero goal cleanly without NaN', () => {
  const profile = {
    ...createSampleFinanceProfile('USD'),
    goalHorizonYears: 0,
    goalTargetMinor: 0,
  };
  const r = runMonteCarloForecast(profile);
  assert.equal(r.successProbabilityPct, 100);
  assert.equal(r.shortfallAtP50Minor, 0);
  assert.ok(Number.isFinite(r.medianTerminalMinor));
});

test('real mode returns lower median terminal wealth than nominal mode when inflation > 0', () => {
  const profile = createSampleFinanceProfile('USD');
  const real = runMonteCarloForecast(profile, { pathsCount: 5000, seed: 2026, realMode: true });
  const nominal = runMonteCarloForecast(profile, { pathsCount: 5000, seed: 2026, realMode: false });
  assert.ok(real.medianTerminalMinor < nominal.medianTerminalMinor);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { FINANCE_CONCEPT_DRILLS } from '../../data/finance/financeConceptDrills.ts';
import { createSampleFinanceProfile } from './financeTypes.ts';
import { computeCashFlowMetrics } from './financeOracle.ts';
import { runMonteCarloForecast } from './financeMonteCarlo.ts';
import { recommendFinanceDrills } from './financeDrillRecommender.ts';

test('all 12 curated finance concept drills have valid options, correctOptionId, and oracleProof', () => {
  assert.equal(FINANCE_CONCEPT_DRILLS.length, 12);
  const seenIds = new Set<string>();
  for (const drill of FINANCE_CONCEPT_DRILLS) {
    assert.ok(!seenIds.has(drill.id), `duplicate drill id: ${drill.id}`);
    seenIds.add(drill.id);
    assert.ok(drill.options.length >= 3, `${drill.id} should have at least 3 options`);
    assert.ok(
      drill.options.some((o) => o.id === drill.correctOptionId),
      `${drill.id} correctOptionId must match an option`
    );
    assert.ok(drill.oracleProof.trim().length >= 30, `${drill.id} should include quantitative oracleProof`);
  }
});

test('recommendFinanceDrills prioritizes high-APR debt, short runway, and fee drag accurately', () => {
  const profile = createSampleFinanceProfile('USD');
  profile.annualFeePct = 0.95;
  profile.liquidCashMinor = 300000; // $3,000 against $3,200/mo burn => <1 mo runway
  const metrics = computeCashFlowMetrics(profile);
  const mc = runMonteCarloForecast(profile, { pathsCount: 200, seed: 42, realMode: true });

  const ranked = recommendFinanceDrills(profile, metrics, mc, null, []);
  const top = ranked[0];
  assert.equal(top.drill.category, 'debt_priority');
  assert.ok(top.reason?.includes('21.9% APR'), `expected high-APR reason, got: ${top.reason}`);

  const runwayDrill = ranked.find((r) => r.drill.category === 'emergency_runway');
  assert.ok(runwayDrill?.reason?.includes('emergency runway'));

  const feeDrill = ranked.find((r) => r.drill.category === 'fee_drag');
  assert.ok(feeDrill?.reason?.includes('0.95%'));
});

test('recommendFinanceDrills demotes completed drills below uncompleted drills', () => {
  const profile = createSampleFinanceProfile('USD');
  const metrics = computeCashFlowMetrics(profile);
  const mc = runMonteCarloForecast(profile, { pathsCount: 200, seed: 42, realMode: true });

  const firstId = recommendFinanceDrills(profile, metrics, mc, null, [])[0].drill.id;
  const afterComplete = recommendFinanceDrills(profile, metrics, mc, null, [firstId]);
  const completedItem = afterComplete.find((r) => r.drill.id === firstId);
  assert.equal(completedItem?.completed, true);
  assert.notEqual(afterComplete[0].drill.id, firstId);
});

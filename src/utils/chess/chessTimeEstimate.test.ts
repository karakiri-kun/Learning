import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateBudgetCalibration,
  parseDrillTimeEstimate,
} from './chessTimeEstimate.ts';

test('parseDrillTimeEstimate parses daily minutes', () => {
  const est = parseDrillTimeEstimate('Blunder check: 15 min/day');
  assert.deepEqual(est, {
    sessionMinutes: 15,
    sessionsPerWeek: 7,
    weeklyMinutes: 105,
    cadenceLabel: '15m × 7/wk',
  });
});

test('parseDrillTimeEstimate parses minutes and weekly frequency', () => {
  const est = parseDrillTimeEstimate('Opening review: 30 minutes, 3x per week');
  assert.deepEqual(est, {
    sessionMinutes: 30,
    sessionsPerWeek: 3,
    weeklyMinutes: 90,
    cadenceLabel: '30m × 3/wk',
  });
});

test('parseDrillTimeEstimate parses twice a week phrasing', () => {
  const est = parseDrillTimeEstimate('Endgame study: 30 min twice a week');
  assert.deepEqual(est, {
    sessionMinutes: 30,
    sessionsPerWeek: 2,
    weeklyMinutes: 60,
    cadenceLabel: '30m × 2/wk',
  });
});

test('parseDrillTimeEstimate parses weekly hours', () => {
  const est = parseDrillTimeEstimate('Tactics block: 2h/wk');
  assert.deepEqual(est, {
    sessionMinutes: 60,
    sessionsPerWeek: 2,
    weeklyMinutes: 120,
    cadenceLabel: '60m × 2/wk',
  });
});

test('parseDrillTimeEstimate parses daily puzzles', () => {
  const est = parseDrillTimeEstimate('Warmup: 10 puzzles/day');
  assert.deepEqual(est, {
    sessionMinutes: 15,
    sessionsPerWeek: 7,
    weeklyMinutes: 105,
    cadenceLabel: '15m × 7/wk',
  });
});

test('parseDrillTimeEstimate returns null for unscheduled one-off items', () => {
  assert.equal(parseDrillTimeEstimate('Complete 5 tactical puzzles'), null);
  assert.equal(parseDrillTimeEstimate(''), null);
});

test('parseDrillTimeEstimate parses prefix-cadence forms summing to 320 min', () => {
  const daily = parseDrillTimeEstimate('*Daily · 20 min*');
  const tri = parseDrillTimeEstimate('*3x/wk · 30 min*');
  const bi = parseDrillTimeEstimate('*2x/wk · 45 min*');
  assert.equal(daily?.weeklyMinutes, 140);
  assert.equal(tri?.weeklyMinutes, 90);
  assert.equal(bi?.weeklyMinutes, 90);
  assert.equal((daily?.weeklyMinutes ?? 0) + (tri?.weeklyMinutes ?? 0) + (bi?.weeklyMinutes ?? 0), 320);
});

test('evaluateBudgetCalibration classifies all four statuses', () => {
  assert.equal(
    evaluateBudgetCalibration([{ timeEstimate: null }], 5).status,
    'uncalibrated'
  );
  assert.equal(
    evaluateBudgetCalibration(
      [{ timeEstimate: { sessionMinutes: 15, sessionsPerWeek: 7, weeklyMinutes: 105, cadenceLabel: '15m × 7/wk' } }],
      5
    ).status,
    'calibrated'
  );
  assert.equal(
    evaluateBudgetCalibration(
      [{ timeEstimate: { sessionMinutes: 60, sessionsPerWeek: 7, weeklyMinutes: 420, cadenceLabel: '60m × 7/wk' } }],
      5
    ).status,
    'over-budget'
  );
  assert.equal(
    evaluateBudgetCalibration(
      [{ timeEstimate: { sessionMinutes: 10, sessionsPerWeek: 2, weeklyMinutes: 20, cadenceLabel: '10m × 2/wk' } }],
      5
    ).status,
    'under-calibrated'
  );
});

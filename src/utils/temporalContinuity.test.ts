import assert from 'node:assert/strict';
import test from 'node:test';
import { auditTemporalContinuity } from './temporalContinuity.ts';

const DAY = 86400;
const BASE = 1700000000;

test('continuous series reports zero gaps', () => {
  const report = auditTemporalContinuity([
    { timestampSec: BASE, stratum: 'rapid', metric: 1200, dateLabel: '2023-11-14' },
    { timestampSec: BASE + 2 * DAY, stratum: 'rapid', metric: 1212, dateLabel: '2023-11-16' },
    { timestampSec: BASE + 5 * DAY, stratum: 'rapid', metric: 1204, dateLabel: '2023-11-19' },
  ]);
  assert.equal(report.totalObservations, 3);
  assert.equal(report.isContinuous, true);
  assert.equal(report.gaps.length, 0);
  assert.equal(report.summary, null);
});

test('detects impossible single-step metric discontinuity within same stratum', () => {
  const report = auditTemporalContinuity(
    [
      { timestampSec: BASE, stratum: 'blitz', metric: 1100, dateLabel: '2023-11-14' },
      { timestampSec: BASE + 3 * DAY, stratum: 'blitz', metric: 1185, dateLabel: '2023-11-17' },
    ],
    { maxSingleStepDelta: 45, maxGapDays: 21, metricUnit: 'Elo' }
  );
  assert.equal(report.isContinuous, false);
  assert.equal(report.gaps.length, 1);
  assert.equal(report.gaps[0].kind, 'metric-discontinuity');
  assert.equal(report.gaps[0].metricDelta, 85);
  assert.equal(report.gaps[0].stratum, 'blitz');
  assert.match(report.summary ?? '', /\+85 Elo jump in blitz/);
});

test('detects unrecorded calendar time-span gap', () => {
  const report = auditTemporalContinuity([
    { timestampSec: BASE, stratum: 'rapid', metric: 1200, dateLabel: '2023-11-14' },
    { timestampSec: BASE + 40 * DAY, stratum: 'rapid', metric: 1210, dateLabel: '2023-12-24' },
  ]);
  assert.equal(report.isContinuous, false);
  assert.equal(report.gaps.length, 1);
  assert.equal(report.gaps[0].kind, 'time-span');
  assert.equal(report.gaps[0].spanDays, 40);
  assert.match(report.summary ?? '', /40 days between 2023-11-14 and 2023-12-24 in rapid/);
});

test('isolates strata so differences across strata do not trigger false gaps', () => {
  const report = auditTemporalContinuity([
    { timestampSec: BASE, stratum: 'rapid', metric: 1500, dateLabel: '2023-11-14' },
    { timestampSec: BASE + 1 * DAY, stratum: 'blitz', metric: 900, dateLabel: '2023-11-15' },
    { timestampSec: BASE + 60 * DAY, stratum: 'bullet', metric: 1000, dateLabel: '2024-01-13' },
  ]);
  assert.equal(report.isContinuous, true);
  assert.equal(report.gaps.length, 0);
  assert.equal(report.summary, null);
});

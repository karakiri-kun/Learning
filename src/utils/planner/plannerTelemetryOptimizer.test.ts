import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlannerTelemetryOptimizerCard } from '../../components/planner/PlannerTelemetryOptimizerCard.tsx';
import type { FsrsDeck } from '../../types/fsrs.ts';
import type { ScheduledStudyBlock } from '../../types/workbench.ts';
import type { MockExamRunRecord } from '../diagnostics/mockExamHistory.ts';
import { MS_PER_DAY } from '../fsrs/fsrsEngine.ts';
import { buildDefaultStudyPlanConfig, diffDaysBetweenKeys } from './plannerDateAndDefaults.ts';
import { buildTelemetryOptimizationPlan } from './plannerTelemetryOptimizer.ts';

const TODAY_KEY = '2026-12-26';
const NOW_MS = Date.parse('2026-12-26T12:00:00Z');

function makeBlock(overrides: Partial<ScheduledStudyBlock>): ScheduledStudyBlock {
  return {
    id: 'blk-1', courseId: 'rust', date: TODAY_KEY, startTime: '19:00', durationMinutes: 25,
    kind: 'lesson-tasks', lessonId: 1, title: 'Lesson 1 Tasks', subtitle: '3 tasks', status: 'scheduled',
    ...overrides,
  };
}

function makeOverdueDeck(courseId: string, count: number): FsrsDeck {
  const deck: FsrsDeck = {};
  for (let i = 1; i <= count; i++) {
    deck[`${courseId}:item-${i}`] = {
      s: 1.5, d: 6.5, last: NOW_MS - 5 * MS_PER_DAY, due: NOW_MS - 2 * MS_PER_DAY, r: 2, l: 1, st: 2,
    };
  }
  return deck;
}

test('inserts targeted 20-25m FSRS recovery blocks for overdue spike (>= 3 cards) and caps at 2', () => {
  const plan = buildTelemetryOptimizationPlan({
    blocks: [],
    todayKey: TODAY_KEY,
    dailyMinutes: 60,
    fsrsDeck: {
      ...makeOverdueDeck('probability', 5),
      ...makeOverdueDeck('signals-systems', 3),
      ...makeOverdueDeck('linear-algebra', 4),
    },
    mockExamHistory: [],
    nowMs: NOW_MS,
  });

  assert.equal(plan.hasChanges, true);
  const insertions = plan.proposals.filter((p) => p.kind === 'insert-recovery');
  assert.equal(insertions.length, 2, 'Should cap recovery insertions at 2 blocks');
  for (const prop of insertions) {
    assert.ok(prop.durationMinutes >= 20 && prop.durationMinutes <= 25);
    assert.equal(prop.fromDate, null);
    assert.ok(prop.toDate === TODAY_KEY || prop.toDate === '2026-12-27');
  }
  assert.equal(plan.updatedBlocks.length, 2);
});

test('promotes existing future block in weak course when recent Timed Exam score < 75%', () => {
  const futureWeakBlock = makeBlock({
    id: 'blk-prob-m3', courseId: 'probability', moduleId: 'prob-m3',
    date: '2026-12-30', durationMinutes: 25, title: 'Module 3: Joint Distributions',
  });
  const futureOtherBlock = makeBlock({
    id: 'blk-prob-m2', courseId: 'probability', moduleId: 'prob-m2',
    date: '2026-12-29', durationMinutes: 25, title: 'Module 2: Random Variables',
  });
  const mockExamHistory: MockExamRunRecord[] = [{
    id: 'mock-prob-1', courseId: 'probability', finishedAt: NOW_MS - 3600_000,
    examSize: 10, passed: 6, total: 10, scorePct: 60,
    weakModuleIds: ['prob-m3'], missedItemIds: ['prob-m3-p1'], skippedItemIds: [],
  }];

  const plan = buildTelemetryOptimizationPlan({
    blocks: [futureOtherBlock, futureWeakBlock],
    todayKey: TODAY_KEY,
    dailyMinutes: 60,
    fsrsDeck: {},
    mockExamHistory,
    nowMs: NOW_MS,
  });

  assert.equal(plan.hasChanges, true);
  const promo = plan.proposals.find((p) => p.kind === 'promote');
  assert.ok(promo, 'Expected a promote proposal for weak exam course');
  assert.equal(promo.blockId, 'blk-prob-m3', 'Should prioritize block matching weakModuleIds');
  assert.equal(promo.fromDate, '2026-12-30');
  assert.equal(promo.toDate, TODAY_KEY);
  assert.equal(plan.updatedBlocks.find((b) => b.id === 'blk-prob-m3')?.date, TODAY_KEY);
});

test('defers mastered blocks by 3-5 days to respect learner daily minute budget', () => {
  const masteredBlock = makeBlock({
    id: 'blk-rust-mastered', courseId: 'rust', date: TODAY_KEY,
    durationMinutes: 30, title: 'Rust Spaced Review', kind: 'spaced-review',
  });
  const existingTodayBlock = makeBlock({
    id: 'blk-linalg-today', courseId: 'linear-algebra', date: TODAY_KEY,
    durationMinutes: 25, title: 'Linear Algebra M1',
  });

  const plan = buildTelemetryOptimizationPlan({
    blocks: [masteredBlock, existingTodayBlock],
    todayKey: TODAY_KEY,
    dailyMinutes: 50,
    fsrsDeck: {
      'rust:kc-l1-1': { s: 45, d: 3.0, last: NOW_MS - MS_PER_DAY, due: NOW_MS + 40 * MS_PER_DAY, r: 5, l: 0, st: 2 },
      ...makeOverdueDeck('probability', 5),
    },
    mockExamHistory: [],
    nowMs: NOW_MS,
  });

  assert.equal(plan.hasChanges, true);
  const deferred = plan.proposals.find((p) => p.kind === 'defer-mastered');
  assert.ok(deferred, 'Expected mastered block to be deferred to respect 50m daily budget');
  assert.equal(deferred.blockId, 'blk-rust-mastered');
  const deltaDays = diffDaysBetweenKeys(TODAY_KEY, deferred.toDate);
  assert.ok(deltaDays >= 3 && deltaDays <= 5, `Expected 3-5 day deferral, got +${deltaDays}d`);
  const todayMins = plan.updatedBlocks
    .filter((b) => b.date === TODAY_KEY && b.status !== 'completed')
    .reduce((sum, b) => sum + b.durationMinutes, 0);
  assert.ok(todayMins <= 50, `Today minutes (${todayMins}) should stay within 50m budget`);
});

test('returns clean no-op when learner has zero telemetry issues', () => {
  const blocks = [makeBlock({ id: 'blk-ok', date: TODAY_KEY })];
  const plan = buildTelemetryOptimizationPlan({
    blocks,
    todayKey: TODAY_KEY,
    dailyMinutes: 60,
    fsrsDeck: {
      'rust:kc-l1-1': { s: 20, d: 4.0, last: NOW_MS - MS_PER_DAY, due: NOW_MS + 19 * MS_PER_DAY, r: 4, l: 0, st: 2 },
    },
    mockExamHistory: [{
      id: 'mock-rust-pass', courseId: 'rust', finishedAt: NOW_MS - 3600_000,
      examSize: 10, passed: 9, total: 10, scorePct: 90,
      weakModuleIds: [], missedItemIds: [], skippedItemIds: [],
    }],
    nowMs: NOW_MS,
  });

  assert.equal(plan.hasChanges, false);
  assert.equal(plan.proposals.length, 0);
  assert.deepEqual(plan.updatedBlocks, blocks);
});

test('SSR smoke render of PlannerTelemetryOptimizerCard outputs Optimize from Telemetry button', () => {
  const html = renderToStaticMarkup(
    React.createElement(PlannerTelemetryOptimizerCard, {
      blocks: [makeBlock({ id: 'blk-ssr' })],
      config: buildDefaultStudyPlanConfig(TODAY_KEY),
      todayKey: TODAY_KEY,
      onApplyBlocks: () => {},
    })
  );

  assert.ok(html.includes('Optimize from Telemetry'));
  assert.ok(html.includes('planner-telemetry-optimizer'));
});

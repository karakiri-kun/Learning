import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { buildMasteryObservatorySnapshot } from './masteryAnalyticsEngine.ts';
import { MasteryObservatoryModal } from '../../components/diagnostics/MasteryObservatoryModal.tsx';
import { noop, renderHtml } from '../../testUtils/ssrRender.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import type { MockExamRunRecord } from './mockExamHistory.ts';
import type { ScheduledStudyBlock, StudySessionLog } from '../../types/planner.ts';

const ts = (y: number, m: number, d: number, h: number, min = 0) =>
  new Date(y, m, d, h, min, 0, 0).getTime();

const EMPTY_INPUT = {
  fsrsDeck: {} as FsrsDeck,
  mockExamHistory: [] as MockExamRunRecord[],
  focusDriftLog: [],
  recentAttempts: [],
  plannerBlocks: [] as ScheduledStudyBlock[],
  plannerSessionLogs: [] as StudySessionLog[],
  completedLessons: [] as number[],
  mathProgressByCourse: {},
};

test('cold-start empty data produces safe zeroed 30d heatmap, buckets & 8 courses', () => {
  const snap = buildMasteryObservatorySnapshot({ ...EMPTY_INPUT, nowMs: ts(2026, 4, 15, 14) });
  assert.equal(snap.activityHeatmap30d.length, 30);
  assert.ok(snap.activityHeatmap30d.every((d) => d.count === 0 && d.intensity === 0));
  assert.equal(snap.totalActiveDays30d, 0);
  assert.equal(snap.currentStreakDays, 0);
  assert.equal(snap.overallReadinessPct, 0);
  assert.equal(snap.circadianBuckets.length, 4);
  assert.ok(snap.circadianBuckets.every((b) => b.attempts === 0 && b.avgScorePct === null && !b.isPeak));
  assert.equal(snap.courseReadiness.length, 8);
  assert.ok(snap.courseReadiness.every((c) => c.readinessPct === 0 && c.status === 'not-started' && c.estimatedDaysToTarget === null));
  assert.equal(snap.focusDriftSummary.totalInterruptions30d, 0);
  assert.equal(snap.focusDriftSummary.avgSessionAccuracyPct, null);
});

test('30-day heatmap aggregates FSRS + planner blocks/logs and scales intensity 0..4', () => {
  const nowMs = ts(2026, 4, 20, 18);
  const d0 = ts(2026, 4, 20, 10);
  const d1 = ts(2026, 4, 19, 15);
  const d5 = ts(2026, 4, 15, 9);
  const fsrsDeck: FsrsDeck = {
    'rust:l1': { s: 12, d: 4, due: nowMs + 86_400_000, last: d0, r: 3, l: 0, st: 2 },
    'rust:l2': { s: 10, d: 5, due: nowMs + 86_400_000, last: d0, r: 2, l: 0, st: 2 },
    'probability:prob-m1-p1': { s: 8, d: 5, due: nowMs + 86_400_000, last: d0, r: 2, l: 0, st: 2 },
    'probability:prob-m1-p2': { s: 6, d: 5, due: nowMs + 86_400_000, last: d0, r: 2, l: 0, st: 2 },
    'ieee754:ieee-m1-p1': { s: 9, d: 4, due: nowMs + 86_400_000, last: d1, r: 2, l: 0, st: 2 },
    'ieee754:ieee-m1-p2': { s: 9, d: 4, due: nowMs + 86_400_000, last: d5, r: 2, l: 0, st: 2 },
  };
  const blocks: ScheduledStudyBlock[] = [{
    id: 'b1', courseId: 'rust', date: '2026-05-20', startTime: '09:00', durationMinutes: 30,
    kind: 'lesson-tasks', lessonId: 1, title: 'Rust Block', subtitle: '', status: 'completed', completedAt: d0,
  }];
  const logs: StudySessionLog[] = [{
    id: 's1', blockId: 'b1', courseId: 'rust', lessonId: 1, kind: 'lesson-tasks',
    title: 'Focus', startedAt: d0 - 1800_000, endedAt: d0, focusedSeconds: 1800, completed: true,
  }];

  const snap = buildMasteryObservatorySnapshot({
    ...EMPTY_INPUT, nowMs, fsrsDeck, plannerBlocks: blocks, plannerSessionLogs: logs, completedLessons: [1, 2],
  });
  assert.equal(snap.activityHeatmap30d[29].count, 6);
  assert.equal(snap.activityHeatmap30d[29].intensity, 4);
  assert.equal(snap.activityHeatmap30d[28].count, 1);
  assert.equal(snap.activityHeatmap30d[28].intensity, 1);
  assert.equal(snap.activityHeatmap30d[24].count, 1);
  assert.equal(snap.totalActiveDays30d, 3);
  assert.equal(snap.currentStreakDays, 2);
  assert.equal(snap.focusedMinutes30d, 30);
  assert.equal(snap.completedBlocks30d, 1);
});

test('circadianBuckets detects peak window and focusDriftSummary correlates drift vs accuracy', () => {
  const nowMs = ts(2026, 4, 20, 22);
  const mockExamHistory: MockExamRunRecord[] = [
    { id: 'm1', courseId: 'probability', finishedAt: ts(2026, 4, 18, 8, 30), examSize: 6, passed: 5, total: 6, scorePct: 92, weakModuleIds: [], missedItemIds: [], skippedItemIds: [] },
    { id: 'm2', courseId: 'probability', finishedAt: ts(2026, 4, 19, 9, 15), examSize: 6, passed: 6, total: 6, scorePct: 96, weakModuleIds: [], missedItemIds: [], skippedItemIds: [] },
    { id: 'm3', courseId: 'probability', finishedAt: ts(2026, 4, 19, 14, 0), examSize: 6, passed: 4, total: 6, scorePct: 70, weakModuleIds: ['prob-m2'], missedItemIds: [], skippedItemIds: [] },
    { id: 'm4', courseId: 'probability', finishedAt: ts(2026, 4, 20, 20, 30), examSize: 6, passed: 5, total: 6, scorePct: 80, weakModuleIds: [], missedItemIds: [], skippedItemIds: [] },
    { id: 'm5', courseId: 'probability', finishedAt: ts(2026, 4, 20, 1, 15), examSize: 6, passed: 3, total: 6, scorePct: 50, weakModuleIds: ['prob-m3'], missedItemIds: [], skippedItemIds: [] },
  ];
  const snap = buildMasteryObservatorySnapshot({
    ...EMPTY_INPUT,
    nowMs,
    mockExamHistory,
    focusDriftLog: [
      { at: ts(2026, 4, 20, 1, 10), awaySeconds: 180, reason: 'got-distracted' },
      { at: ts(2026, 4, 20, 20, 15), awaySeconds: 120, reason: 'looking-up-notes' },
    ],
  });

  assert.equal(snap.circadianBuckets[0].label, 'Morning 6–12');
  assert.equal(snap.circadianBuckets[0].attempts, 2);
  assert.equal(snap.circadianBuckets[0].avgScorePct, 94);
  assert.equal(snap.circadianBuckets[0].isPeak, true);
  assert.equal(snap.circadianBuckets[1].avgScorePct, 70);
  assert.equal(snap.circadianBuckets[2].avgScorePct, 80);
  assert.equal(snap.circadianBuckets[3].avgScorePct, 50);
  assert.equal(snap.focusDriftSummary.totalInterruptions30d, 2);
  assert.equal(snap.focusDriftSummary.totalAwayMinutes30d, 5);
  assert.equal(snap.focusDriftSummary.lowDriftAccuracyPct, 86);
  assert.equal(snap.focusDriftSummary.highDriftAccuracyPct, 65);
  assert.ok(snap.focusDriftSummary.insight.includes('+21% lift'));
});

test('courseReadiness blends completion, FSRS retrievability & exam trend with target forecast', () => {
  const nowMs = ts(2026, 4, 20, 12);
  const snap = buildMasteryObservatorySnapshot({
    ...EMPTY_INPUT,
    nowMs,
    fsrsDeck: {
      'rust:l1': { s: 30, d: 3, due: nowMs + 10 * 86_400_000, last: nowMs - 86_400_000, r: 4, l: 0, st: 2 },
      'rust:l2': { s: 25, d: 3, due: nowMs + 10 * 86_400_000, last: nowMs - 86_400_000, r: 4, l: 0, st: 2 },
    },
    mockExamHistory: [
      { id: 'r1', courseId: 'rust', finishedAt: nowMs - 3 * 86_400_000, examSize: 6, passed: 5, total: 6, scorePct: 80, weakModuleIds: [], missedItemIds: [], skippedItemIds: [] },
      { id: 'r2', courseId: 'rust', finishedAt: nowMs - 86_400_000, examSize: 6, passed: 6, total: 6, scorePct: 95, weakModuleIds: [], missedItemIds: [], skippedItemIds: [] },
    ],
    completedLessons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  });
  const rust = snap.courseReadiness.find((c) => c.courseId === 'rust');
  assert.ok(rust);
  assert.equal(rust.completionPct, 93);
  assert.ok(rust.fsrsMeanRetrievabilityPct !== null && rust.fsrsMeanRetrievabilityPct >= 95);
  assert.equal(rust.recentExamScorePct, 88);
  assert.equal(rust.examTrendDeltaPct, 15);
  assert.ok(rust.readinessPct >= 85);
  assert.equal(rust.estimatedDaysToTarget, 0);
  assert.equal(rust.status, 'ready');
});

test('MasteryObservatoryModal SSR smoke render works when closed and open', () => {
  assert.equal(renderHtml(createElement(MasteryObservatoryModal, { isOpen: false, onClose: noop })), '');
  const snapshot = buildMasteryObservatorySnapshot({ ...EMPTY_INPUT, nowMs: ts(2026, 4, 20, 12), completedLessons: [1, 2] });
  const openHtml = renderHtml(createElement(MasteryObservatoryModal, { isOpen: true, onClose: noop, snapshotOverride: snapshot }));
  assert.ok(openHtml.includes('data-testid="mastery-observatory-modal"'));
  assert.ok(openHtml.includes('data-testid="observatory-heatmap-svg"'));
  assert.ok(openHtml.includes('data-testid="observatory-circadian-svg"'));
  assert.ok(openHtml.includes('data-testid="observatory-focus-drift-strip"'));
  assert.ok(openHtml.includes('Longitudinal Mastery &amp; Peak-Performance Observatory'));
  assert.ok(openHtml.includes('data-testid="observatory-course-rust"'));
  assert.ok(openHtml.includes('data-testid="observatory-course-german-reading"'));
});

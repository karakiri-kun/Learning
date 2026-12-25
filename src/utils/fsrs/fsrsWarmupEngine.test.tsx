import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import type { CourseId } from '../../types/course.ts';
import type { FsrsDeck, FsrsReviewQueueItem } from '../../types/fsrs.ts';
import { noop, renderHtml, stripHtmlTags } from '../../testUtils/ssrRender.ts';
import { MS_PER_DAY } from './fsrsEngine.ts';
import {
  buildInterleavedWarmupQueue,
  buildSevenDayRetentionForecast,
  computeDailyWarmupEstimateMinutes,
} from './fsrsWarmupEngine.ts';
import { DailyWarmupModal } from '../../components/retention/DailyWarmupModal.tsx';

function makeQueueItem(
  courseId: CourseId,
  itemId: string,
  retrievability: number,
  isDue = true,
  nowMs = 1_750_000_000_000
): FsrsReviewQueueItem {
  return {
    cardKey: `${courseId}:${itemId}`,
    courseId,
    itemId,
    title: `${courseId.toUpperCase()} ${itemId}`,
    subtitle: `${courseId} concept`,
    card: {
      s: 2,
      d: 5,
      due: isDue ? nowMs - 3_600_000 : nowMs + 2 * MS_PER_DAY,
      last: nowMs - 3 * MS_PER_DAY,
      r: 2,
      l: 0,
      st: 2,
    },
    retrievability,
    retrievabilityPct: Math.round(retrievability * 100),
    isDue,
    overdueDays: isDue ? 1 : 0,
    statusLabel: isDue ? 'Overdue 1d' : 'Solid · 2d',
  };
}

test('buildInterleavedWarmupQueue round-robins across distinct courses by urgency before repeating', () => {
  const queue: FsrsReviewQueueItem[] = [
    makeQueueItem('rust', 'kc-l1-1', 0.52),
    makeQueueItem('rust', 'kc-l1-2', 0.58),
    makeQueueItem('rust', 'kc-l1-3', 0.65),
    makeQueueItem('probability', 'prob-m1-p1', 0.61),
    makeQueueItem('probability', 'prob-m1-p2', 0.72),
    makeQueueItem('probability', 'prob-m1-p3', 0.8),
    makeQueueItem('german-reading', 'de-m1-p1', 0.69),
    makeQueueItem('german-reading', 'de-m1-p2', 0.77),
  ];

  const picked = buildInterleavedWarmupQueue(queue, 5);
  assert.equal(picked.length, 5);

  // First 3 cards must be the most urgent card from each distinct course
  assert.deepEqual(
    picked.slice(0, 3).map((item) => item.cardKey),
    ['rust:kc-l1-1', 'probability:prob-m1-p1', 'german-reading:de-m1-p1']
  );

  // Next 2 cards cycle back through the most urgent courses
  assert.deepEqual(
    picked.slice(3, 5).map((item) => item.cardKey),
    ['rust:kc-l1-2', 'probability:prob-m1-p2']
  );

  assert.deepEqual(buildInterleavedWarmupQueue([], 5), []);
  assert.equal(computeDailyWarmupEstimateMinutes(0), 1);
  assert.equal(computeDailyWarmupEstimateMinutes(3), 3);
  assert.equal(computeDailyWarmupEstimateMinutes(9), 5);
});

test('buildSevenDayRetentionForecast decays monotonically, handles empty decks, and excludes suspended cards', () => {
  const now = 1_750_000_000_000;

  // Empty deck stays at 100% retention and 0 due across all 8 points (0..7)
  const emptyForecast = buildSevenDayRetentionForecast({}, now);
  assert.equal(emptyForecast.length, 8);
  assert.equal(emptyForecast[0].label, 'Today');
  assert.equal(emptyForecast[7].label, '+7d');
  for (const pt of emptyForecast) {
    assert.equal(pt.avgRetentionPct, 100);
    assert.equal(pt.dueCount, 0);
  }

  // Active deck with one suspended card (st: 4) that must be ignored
  const deck: FsrsDeck = {
    'rust:kc-l1-1': { s: 2, d: 5, due: now + MS_PER_DAY, last: now, r: 2, l: 0, st: 2 },
    'probability:prob-m1-p1': { s: 4, d: 5, due: now + 3 * MS_PER_DAY, last: now, r: 3, l: 0, st: 2 },
    'german-reading:de-m1-p1': {
      s: 0.2,
      d: 9,
      due: now - 10 * MS_PER_DAY,
      last: now - 20 * MS_PER_DAY,
      r: 1,
      l: 2,
      st: 4, // suspended
    },
  };

  const forecast = buildSevenDayRetentionForecast(deck, now);
  assert.equal(forecast.length, 8);
  // Day 0: both active cards were reviewed at `now`, so R = 100% and dueCount = 0 (suspended card ignored!)
  assert.equal(forecast[0].avgRetentionPct, 100);
  assert.equal(forecast[0].dueCount, 0);

  // Monotonic non-increasing retention and non-decreasing dueCount
  for (let i = 1; i < forecast.length; i += 1) {
    assert.ok(
      forecast[i].avgRetentionPct <= forecast[i - 1].avgRetentionPct,
      `Expected day ${i} (${forecast[i].avgRetentionPct}%) <= day ${i - 1} (${forecast[i - 1].avgRetentionPct}%)`
    );
    assert.ok(forecast[i].dueCount >= forecast[i - 1].dueCount);
  }
  assert.ok(forecast[0].avgRetentionPct > forecast[7].avgRetentionPct);
  assert.equal(forecast[7].dueCount, 2);

  // Course filter excludes non-visible courses
  const rustOnly = buildSevenDayRetentionForecast(deck, now, new Set<CourseId>(['rust']));
  assert.equal(rustOnly[7].dueCount, 1);
});

test('DailyWarmupModal SSR-renders progress counter, self-rating controls, and 7-day forecast', () => {
  const now = 1_750_000_000_000;
  const queue = [
    makeQueueItem('rust', 'kc-l1-1', 0.64, true, now),
    makeQueueItem('probability', 'prob-m1-p1', 0.71, true, now),
  ];
  const deck: FsrsDeck = {
    'rust:kc-l1-1': queue[0].card,
    'probability:prob-m1-p1': queue[1].card,
  };

  const html = renderHtml(
    React.createElement(DailyWarmupModal, {
      isOpen: true,
      deck,
      queue,
      nowMs: now,
      onRateCard: noop,
      onLaunchReviewItem: noop,
      onClose: noop,
    })
  );
  const text = stripHtmlTags(html);

  assert.match(html, /data-testid="daily-warmup-modal"/);
  assert.match(html, /data-testid="daily-warmup-progress"/);
  assert.match(html, /data-testid="fsrs-forgetting-curve-forecast"/);
  assert.match(html, /data-testid="daily-warmup-open-course-btn"/);
  assert.match(text, /Card 1 of 2/);
  assert.match(text, /Again/);
  assert.match(text, /Hard/);
  assert.match(text, /Good/);
  assert.match(text, /Easy/);
  assert.match(text, /7-Day Memory Forecast/);
  assert.match(text, /Open in Course/);
});

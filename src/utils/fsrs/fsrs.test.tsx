import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  computeExamAwareRetention,
  computeIntervalDays,
  computeRetrievability,
  formatFsrsStatusLabel,
  MS_PER_DAY,
  scheduleFsrsCard,
} from './fsrsEngine.ts';
import {
  backfillFsrsDeckFromProgress,
  deriveCodeFsrsRating,
  deriveMathFsrsRating,
} from './fsrsGradeMapper.ts';
import { mergeFsrsDecks, sanitizeFsrsDeck } from './fsrsStorage.ts';
import { buildFsrsDeckSummary } from './fsrsQueueBuilder.ts';
import { ReviewNudgeStrip } from '../../components/retention/ReviewNudgeStrip.tsx';

test('FSRS-6 core math satisfies R(S,S)=0.9, expands on Good/Easy, contracts on Again, and handles same-day reviews', () => {
  // Fundamental FSRS identity: after S days, retrievability equals 0.90
  const rAtStability = computeRetrievability(10, 10);
  assert.ok(Math.abs(rAtStability - 0.9) < 1e-6, `Expected R(10,10)=0.9, got ${rAtStability}`);
  assert.ok(Math.abs(computeIntervalDays(10, 0.9) - 10) < 1e-4);

  // Exam-date retention tightening
  assert.equal(computeExamAwareRetention(null), 0.9);
  assert.equal(computeExamAwareRetention(0), 0.96);
  const r1 = computeExamAwareRetention(1);
  const r5 = computeExamAwareRetention(5);
  const r10 = computeExamAwareRetention(10);
  const r30 = computeExamAwareRetention(30);
  assert.ok(r1 > r5 && r5 > r10 && r10 > r30 && r30 === 0.9, `Expected smooth monotonic decay: ${r1} > ${r5} > ${r10} > ${r30}`);

  const t0 = 1_700_000_000_000;
  const firstGood = scheduleFsrsCard(undefined, 3, t0, 0.9);
  assert.equal(firstGood.r, 1);
  assert.equal(firstGood.l, 0);
  assert.ok(firstGood.s > 2 && firstGood.due > t0);

  // Same-day review (2 hours later) stays stable and monotonically non-decreasing for Good
  const sameDayGood = scheduleFsrsCard(firstGood, 3, t0 + 2 * 3_600_000, 0.9);
  assert.equal(sameDayGood.r, 2);
  assert.ok(sameDayGood.s >= firstGood.s);

  // Multi-day review (3 days later) expands stability strongly on Good
  const longTermGood = scheduleFsrsCard(firstGood, 3, t0 + 3 * MS_PER_DAY, 0.9);
  assert.ok(longTermGood.s > firstGood.s * 1.5);

  // Lapse (Again) drops stability and increments lapses
  const lapsed = scheduleFsrsCard(longTermGood, 1, t0 + 10 * MS_PER_DAY, 0.9);
  assert.equal(lapsed.l, 1);
  assert.equal(lapsed.st, 3);
  assert.ok(lapsed.s < longTermGood.s);
  assert.equal(formatFsrsStatusLabel(lapsed, lapsed.due + 1000), 'Due now');
});

test('Implicit grade mapper and staggered cold-start backfill preserve calm initial ramp', () => {
  assert.equal(deriveMathFsrsRating({ passed: false }), 1);
  assert.equal(deriveMathFsrsRating({ passed: true, tier: 'assisted' }), 2);
  assert.equal(deriveMathFsrsRating({ passed: true, tier: 'verified', confidence: 'guessed' }), 2);
  assert.equal(deriveMathFsrsRating({ passed: true, tier: 'verified', confidence: 'shaky' }), 3);
  assert.equal(
    deriveMathFsrsRating({ passed: true, tier: 'verified', confidence: 'solid', attempts: 1 }),
    4
  );
  assert.equal(deriveCodeFsrsRating({ passed: false }), 1);
  assert.equal(deriveCodeFsrsRating({ passed: true, hintsUsed: 1 }), 2);
  assert.equal(deriveCodeFsrsRating({ passed: true, attempts: 1 }), 4);

  const now = 1_750_000_000_000;
  const seeded = backfillFsrsDeckFromProgress(
    {},
    {
      probability: {
        activeModuleId: 'prob-m1',
        completedProblemIds: ['prob-m1-p1', 'prob-m1-p2'],
        passedTrapIds: [],
        attemptsByItemId: {},
        masteryTierByItemId: { 'prob-m1-p1': 'assisted', 'prob-m1-p2': 'verified' },
        confidenceByItemId: { 'prob-m1-p2': 'solid' },
      },
    },
    now
  );
  assert.ok(seeded['probability:prob-m1-p1']);
  assert.ok(seeded['probability:prob-m1-p2']);
  assert.ok(seeded['probability:prob-m1-p1'].s < seeded['probability:prob-m1-p2'].s);
  assert.ok(seeded['probability:prob-m1-p1'].due < seeded['probability:prob-m1-p2'].due);
});

test('fsrsStorage sanitizes invalid cards, merges deterministically by latest timestamp, and ReviewNudgeStrip SSR-renders', () => {
  const clean = sanitizeFsrsDeck({
    'probability:p1': { s: 4.5, d: 5.1, due: 2000, last: 1000, r: 2, l: 0, st: 2 },
    badkey: { s: 1, d: 5, due: 1000, last: 500, r: 1, l: 0, st: 2 },
    'rust:broken': { s: -1, d: 99 },
  });
  assert.deepEqual(Object.keys(clean), ['probability:p1']);

  const merged = mergeFsrsDecks(
    { 'probability:p1': { s: 5, d: 5, due: 3000, last: 2000, r: 3, l: 0, st: 2 } },
    {
      'probability:p1': { s: 2, d: 6, due: 1500, last: 1000, r: 1, l: 0, st: 2 },
      'rust:kc-l1-1': { s: 3, d: 5, due: 1000, last: 500, r: 2, l: 0, st: 2 },
    }
  );
  assert.equal(merged['probability:p1'].r, 3);
  assert.ok(merged['rust:kc-l1-1']);

  const now = 1_750_000_000_000;
  const summary = buildFsrsDeckSummary(
    {
      'probability:prob-m1-p1': {
        s: 1.2,
        d: 6.4,
        due: now - 3_600_000,
        last: now - 2 * MS_PER_DAY,
        r: 2,
        l: 1,
        st: 3,
      },
      'rust:kc-l3-2': {
        s: 12,
        d: 4.2,
        due: now + 6 * MS_PER_DAY,
        last: now - MS_PER_DAY,
        r: 4,
        l: 0,
        st: 2,
      },
    },
    now
  );
  assert.equal(summary.totalTracked, 2);
  assert.equal(summary.totalDue, 1);
  assert.equal(summary.queue[0].cardKey, 'probability:prob-m1-p1');

  const html = renderToStaticMarkup(
    React.createElement(ReviewNudgeStrip, {
      summary,
      onLaunchReviewItem: () => {},
      onOpenDrawer: () => {},
    })
  );
  assert.match(html, /data-testid="fsrs-retention-queue-card"/);
  assert.match(html, /1 review due/);
  assert.match(html, /View queue/);
  assert.match(html, /Review Now/);
  assert.doesNotMatch(html, /FSRS-6/);

  const caughtUpHtml = renderToStaticMarkup(
    React.createElement(ReviewNudgeStrip, {
      summary: { ...summary, totalDue: 0 },
      onLaunchReviewItem: () => {},
      onOpenDrawer: () => {},
    })
  );
  assert.equal(caughtUpHtml, '');
});

test('Phase 2: FSRS planner bridge boosts target retention near exam date and Cram Intraday Recall picks lowest R(t)', async () => {
  const { buildFsrsPlannerReviewBlocks } = await import('./fsrsPlannerBridge.ts');
  const { pickIntradayRecallItem } = await import('../math/probabilityCramEngine.ts');
  const { PROBABILITY_CRAM_STAGES } = await import('../../data/courses/probability/cramData.ts');

  const now = Date.parse('2026-12-10T12:00:00Z');
  const deck = {
    'probability:prob-m1-p1': {
      s: 4.0,
      d: 5.5,
      last: now - 2 * MS_PER_DAY,
      due: now + 2 * MS_PER_DAY,
      r: 2,
      l: 0,
      st: 2 as const,
    },
    'probability:prob-m2-p1': {
      s: 1.5,
      d: 6.8,
      last: now - 1 * MS_PER_DAY,
      due: now + 0.5 * MS_PER_DAY,
      r: 1,
      l: 0,
      st: 2 as const,
    },
  };

  // Without approaching exam date: standard 90% target retention
  const normalBlocks = buildFsrsPlannerReviewBlocks({
    courseId: 'probability',
    deck,
    todayKey: '2026-12-10',
    nowMs: now,
  });
  assert.ok(normalBlocks.length >= 1);
  assert.equal(normalBlocks[0].targetRetentionPct, 90);

  // With exam in 4 days: exam-aware retention boosts to 94% and pulls due dates earlier
  const examBlocks = buildFsrsPlannerReviewBlocks({
    courseId: 'probability',
    deck,
    todayKey: '2026-12-10',
    targetFinishDate: '2026-12-14',
    nowMs: now,
  });
  assert.ok(examBlocks.length >= 1);
  assert.equal(examBlocks[0].targetRetentionPct, 94);
  assert.equal(examBlocks[0].offsetDays, 0);
  assert.match(examBlocks[0].subtitle, /exam boost R=94%/);

  // Cram Intraday Recall picks the earlier anchor with lowest live same-day R(t)
  const stage1Anchor = PROBABILITY_CRAM_STAGES[0].anchors.find((a) => a.kind === 'problem')!;
  const stage2Anchor = PROBABILITY_CRAM_STAGES[1].anchors.find((a) => a.kind === 'problem')!;
  const recallDeck = {
    [`probability:${stage1Anchor.itemId}`]: {
      s: 12.0,
      d: 4.0,
      last: now - 3_600_000,
      due: now + 11 * MS_PER_DAY,
      r: 3,
      l: 0,
      st: 2 as const,
    },
    [`probability:${stage2Anchor.itemId}`]: {
      s: 0.1,
      d: 7.5,
      last: now - 4 * 3_600_000,
      due: now + 2 * 3_600_000,
      r: 1,
      l: 0,
      st: 2 as const,
    },
  };
  const picked = pickIntradayRecallItem(
    3,
    {
      activeModuleId: 'prob-m5',
      completedProblemIds: [stage1Anchor.itemId, stage2Anchor.itemId],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
    PROBABILITY_CRAM_STAGES,
    { courseId: 'probability', fsrsDeck: recallDeck, nowMs: now }
  );
  assert.ok(picked);
  assert.equal(picked.itemId, stage2Anchor.itemId);
  assert.equal(picked.reason, 'fsrs-fading');
  assert.equal(typeof picked.retrievabilityPct, 'number');
});

test('Phase 3: Calibration Matrix flags Illusion of Competence and Personalized Crib Sheet filters R<0.85 or D>7', async () => {
  const { computeCalibrationMatrix } = await import('./fsrsCalibrationMatrix.ts');
  const { buildPersonalizedCribSheet, buildPrintableCribSheetHtml } = await import('./fsrsCribSheet.ts');
  const { CalibrationCribModal } = await import('../../components/retention/CalibrationCribModal.tsx');
  const { PROBABILITY_MODULES } = await import('../../data/courses/probability/index.ts');

  const m1p1 = PROBABILITY_MODULES[0].problems[0].id;
  const m1p2 = PROBABILITY_MODULES[0].problems[1].id;
  const m2p1 = PROBABILITY_MODULES[1].problems[0].id;
  const now = Date.parse('2026-12-10T12:00:00Z');

  const deck = {
    // Rated Solid, yet lapsed 2x and D=7.8 -> Illusion of Competence + included in crib sheet
    [`probability:${m1p1}`]: {
      s: 1.0,
      d: 7.8,
      last: now - 3 * MS_PER_DAY,
      due: now - 2 * MS_PER_DAY,
      r: 3,
      l: 2,
      st: 3 as const,
    },
    // Rated Solid, 0 lapses, strong R -> Calibrated Solid + excluded from crib sheet
    [`probability:${m1p2}`]: {
      s: 20.0,
      d: 3.5,
      last: now - 1 * MS_PER_DAY,
      due: now + 19 * MS_PER_DAY,
      r: 4,
      l: 0,
      st: 2 as const,
    },
    // Rated Shaky, yet verified on 1st try with strong R -> Underconfident
    [`probability:${m2p1}`]: {
      s: 15.0,
      d: 4.5,
      last: now - 1 * MS_PER_DAY,
      due: now + 14 * MS_PER_DAY,
      r: 2,
      l: 0,
      st: 2 as const,
    },
  };

  const probProgress = {
    activeModuleId: 'prob-m1',
    completedProblemIds: [m1p1, m1p2, m2p1],
    passedTrapIds: [],
    attemptsByItemId: { [m1p1]: 2, [m1p2]: 1, [m2p1]: 1 },
    masteryTierByItemId: { [m1p1]: 'verified' as const, [m1p2]: 'verified' as const, [m2p1]: 'verified' as const },
    confidenceByItemId: { [m1p1]: 'solid' as const, [m1p2]: 'solid' as const, [m2p1]: 'shaky' as const },
  };

  const matrix = computeCalibrationMatrix({ deck, probabilityProgress: probProgress, nowMs: now });
  assert.equal(matrix.totalRated, 3);
  assert.equal(matrix.counts.illusion, 1);
  assert.equal(matrix.counts['calibrated-solid'], 1);
  assert.equal(matrix.counts.underconfident, 1);
  assert.equal(matrix.illusionItems[0].itemId, m1p1);

  const sheet = buildPersonalizedCribSheet({ deck, probabilityProgress: probProgress, nowMs: now });
  assert.ok(sheet.sections.length >= 1);
  assert.ok(sheet.sections.some((s) => s.weakItems.some((w) => w.itemId === m1p1)));
  assert.ok(!sheet.sections.some((s) => s.weakItems.some((w) => w.itemId === m1p2)));

  const printHtml = buildPrintableCribSheetHtml(sheet);
  assert.match(printHtml, /Personalized Exam Crib Sheet/);
  assert.match(printHtml, /Key Formulas/);

  const modalHtml = renderToStaticMarkup(
    React.createElement(CalibrationCribModal, {
      isOpen: true,
      initialTab: 'calibration',
      deck,
      probabilityProgress: probProgress,
      onClose: () => {},
      onLaunchReviewItem: () => {},
    })
  );
  assert.match(modalHtml, /Illusion of Competence/);
  assert.match(modalHtml, /Personalized Crib Sheet/);
});

test('Phase 4: Planner velocity scaling, adaptive BKT pGuess, diagnostic test-out bypass & visualizer param sync', async () => {
  const { generateAdaptiveStudyPlan } = await import('../planner/plannerScheduleGenerator.ts');
  const { buildDefaultStudyPlanConfig } = await import('../planner/plannerDateAndDefaults.ts');
  const { DEFAULT_LESSONS } = await import('../../data/curriculum.ts');
  const { computeNextBktMastery } = await import('../math/cramBktMastery.ts');
  const { resolveSequentialTopicLocks } = await import('../ui/adaptiveShellState.ts');
  const {
    extractBinomialPoissonParams,
    extractIeee754TargetBits,
    extractPoleParam,
    extractRegularizationLambda,
  } = await import('../visualizers/problemParamSync.ts');

  // 1. Velocity scaling shrinks block durations for fast learners (1.4x) vs baseline (1.0x)
  const cfg = buildDefaultStudyPlanConfig();
  const baseArgs = {
    config: cfg,
    lessons: DEFAULT_LESSONS.slice(0, 2),
    completedLessons: [] as number[],
    completedTaskIds: [] as string[],
    staleTaskIds: [] as string[],
    masteryStats: {
      totalAnswered: 0,
      totalCorrect: 0,
      missedQuestionIds: [],
      bySkill: {},
      bestSprintPct: null,
      sprintsCompleted: 0,
    },
    todayKey: '2026-12-13',
  };
  const baseline = generateAdaptiveStudyPlan({ ...baseArgs, velocityMultiplier: 1.0 });
  const fast = generateAdaptiveStudyPlan({ ...baseArgs, velocityMultiplier: 1.4 });
  const baseMins = baseline.blocks.reduce((s, b) => s + b.durationMinutes, 0);
  const fastMins = fast.blocks.reduce((s, b) => s + b.durationMinutes, 0);
  assert.ok(fastMins < baseMins, `Expected 1.4x velocity to reduce total planned minutes (${fastMins} < ${baseMins})`);

  // 2. Adaptive BKT pGuess = 1 / numChoices: 4-choice pass yields higher mastery gain than 2-choice pass
  const pAfter2Choice = computeNextBktMastery(0.4, true, false, undefined, 2);
  const pAfter4Choice = computeNextBktMastery(0.4, true, false, undefined, 4);
  assert.ok(pAfter4Choice > pAfter2Choice, `Expected 4-choice pass (${pAfter4Choice}) > 2-choice pass (${pAfter2Choice})`);

  // 3. Diagnostic test-out bypass unlocks tested-out topic and its successor
  const locks = resolveSequentialTopicLocks(
    [
      { id: 'm1', number: 1, done: 0, total: 5, isComplete: false },
      { id: 'm2', number: 2, done: 0, total: 5, isComplete: false },
      { id: 'm3', number: 3, done: 0, total: 5, isComplete: false },
    ],
    { testedOutModuleIds: new Set(['m1']) }
  );
  assert.equal(locks.get('m2')?.isUnlocked, true);
  assert.equal(locks.get('m3')?.isUnlocked, false);

  // 4. Visualizer parameter sync extractors
  assert.deepEqual(extractBinomialPoissonParams('Given n = 40 and p = 0.05'), { n: 40, lambda: 2 });
  assert.equal(extractRegularizationLambda('Use ridge penalty λ = 5.0'), 5);
  assert.deepEqual(extractPoleParam('Closed-loop pole p_cl = 0.65', 'z'), { radius: 0.65 });
  assert.deepEqual(extractPoleParam('System has a pole at s = -1.5', 's'), { sigma0: -1.5 });
  assert.equal(extractIeee754TargetBits('Decode 0x40C00000 in binary32')?.hexBits, 0x40c00000n);
});

test('Review Queue Management: suspend, 7d snooze, per-course pause/restore, LWW sync propagation, and SSR controls', async () => {
  const {
    suspendFsrsCard,
    snoozeFsrsCard,
    suspendCourseFsrsCards,
    restoreCourseFsrsCards,
    restoreAllSuspendedFsrsCards,
  } = await import('./fsrsRuntime.ts');
  const { FSRS_DECK_STORAGE_KEY } = await import('./fsrsStorage.ts');
  const { ReviewNudgeStrip } = await import(
    '../../components/retention/ReviewNudgeStrip.tsx'
  );
  const { ReviewQueueDrawer } = await import(
    '../../components/retention/ReviewQueueDrawer.tsx'
  );

  const now = 1_750_000_000_000;
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: mockLocalStorage,
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  try {
    const initialDeck = {
      'probability:prob-m1-p1': {
        s: 2,
        d: 5,
        due: now - MS_PER_DAY,
        last: now - 3 * MS_PER_DAY,
        r: 2,
        l: 0,
        st: 2 as const,
      },
      'probability:prob-m1-p2': {
        s: 3,
        d: 4.5,
        due: now - 3_600_000,
        last: now - 2 * MS_PER_DAY,
        r: 3,
        l: 0,
        st: 2 as const,
      },
      'rust:kc-l1-1': {
        s: 4,
        d: 5,
        due: now - 7_200_000,
        last: now - 2 * MS_PER_DAY,
        r: 2,
        l: 0,
        st: 2 as const,
      },
    };
    mockLocalStorage.setItem(FSRS_DECK_STORAGE_KEY, JSON.stringify(initialDeck));

    // 1. suspendFsrsCard sets st: 4, excludes from totalDue/queue, increments suspendedCount
    const afterSuspend = suspendFsrsCard('probability:prob-m1-p1', now);
    assert.equal(afterSuspend['probability:prob-m1-p1'].st, 4);
    assert.ok(afterSuspend['probability:prob-m1-p1'].last >= now);

    const summaryAfterSuspend = buildFsrsDeckSummary(afterSuspend, now);
    assert.equal(summaryAfterSuspend.totalTracked, 2);
    assert.equal(summaryAfterSuspend.totalDue, 2);
    assert.equal(summaryAfterSuspend.suspendedCount, 1);
    assert.equal(summaryAfterSuspend.suspendedByCourse?.probability, 1);
    assert.ok(!summaryAfterSuspend.queue.some((q) => q.cardKey === 'probability:prob-m1-p1'));

    // 2. mergeFsrsDecks propagates st: 4 over an older active cloud card (resurrection-proof)
    const merged = mergeFsrsDecks(afterSuspend, {
      'probability:prob-m1-p1': {
        ...initialDeck['probability:prob-m1-p1'],
        st: 2,
      },
    });
    assert.equal(merged['probability:prob-m1-p1'].st, 4);

    // 3. snoozeFsrsCard pushes due 7 days into the future
    const afterSnooze = snoozeFsrsCard('probability:prob-m1-p2', 7, now);
    assert.equal(afterSnooze['probability:prob-m1-p2'].due, now + 7 * MS_PER_DAY);
    const summaryAfterSnooze = buildFsrsDeckSummary(afterSnooze, now);
    const snoozedItem = summaryAfterSnooze.queue.find((q) => q.cardKey === 'probability:prob-m1-p2');
    assert.ok(snoozedItem);
    assert.equal(snoozedItem.isDue, false);

    // 4. suspendCourseFsrsCards pauses only that course; restoreCourseFsrsCards restores it
    const afterPauseCourse = suspendCourseFsrsCards('probability', now + 1000);
    assert.equal(afterPauseCourse['probability:prob-m1-p1'].st, 4);
    assert.equal(afterPauseCourse['probability:prob-m1-p2'].st, 4);
    assert.equal(afterPauseCourse['rust:kc-l1-1'].st, 2);

    const afterRestoreCourse = restoreCourseFsrsCards('probability', now + 2000);
    assert.equal(afterRestoreCourse['probability:prob-m1-p1'].st, 2);
    assert.equal(afterRestoreCourse['probability:prob-m1-p2'].st, 2);
    assert.equal(afterRestoreCourse['rust:kc-l1-1'].st, 2);

    // restoreAllSuspendedFsrsCards restores across courses
    const bothPaused = suspendCourseFsrsCards('rust', now + 3000);
    assert.equal(bothPaused['rust:kc-l1-1'].st, 4);
    const restoredAll = restoreAllSuspendedFsrsCards(now + 4000);
    assert.equal(restoredAll['rust:kc-l1-1'].st, 2);

    // 5. SSR render includes all 5 data-testid controls
    const stripHtml = renderToStaticMarkup(
      React.createElement(ReviewNudgeStrip, {
        summary: summaryAfterSuspend,
        onLaunchReviewItem: () => {},
        onOpenDrawer: () => {},
        onDismissTopItem: () => {},
      })
    );
    assert.match(stripHtml, /data-testid="fsrs-dismiss-top-btn"/);

    const drawerHtml = renderToStaticMarkup(
      React.createElement(ReviewQueueDrawer, {
        isOpen: true,
        summary: summaryAfterSuspend,
        onClose: () => {},
        onLaunchReviewItem: () => {},
        onOpenSurgicalDrill: () => {},
        onOpenCalibrationCrib: () => {},
        onDismissItem: () => {},
        onSnoozeItem: () => {},
        onPauseCourse: () => {},
        onRestoreCourse: () => {},
        onRestoreAllPaused: () => {},
      })
    );
    assert.match(drawerHtml, /data-testid="fsrs-snooze-item-btn"/);
    assert.match(drawerHtml, /data-testid="fsrs-dismiss-item-btn"/);
    assert.match(drawerHtml, /data-testid="fsrs-pause-course-btn"/);
    assert.match(drawerHtml, /data-testid="fsrs-restore-paused-btn"/);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

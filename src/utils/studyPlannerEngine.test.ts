import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import { DEFAULT_MASTERY_STATS, evaluateCurriculumGates } from './masteryEngine.ts';
import {
  buildDefaultPlannerState,
  buildDefaultStudyPlanConfig,
  buildMaxVelocityNotificationPrefs,
  buildMaxVelocityStudyPlanConfig,
  computePlannerMetrics,
  evaluateStrictLockInNavigation,
  exportStudyPlanToIcs,
  exportStudyPlanToJson,
  exportStudyPlanToMarkdown,
  generateAdaptiveStudyPlan,
  rebalanceOverdueBlocks,
  reconcileBlocksWithCurriculumProgress,
} from './studyPlannerEngine.ts';
import {
  buildGoogleCalendarEventPayload,
  buildGoogleCalendarSyncPreview,
  executeCalendarFetchWithRetry,
  GoogleCalendarAuthExpiredError,
  hasGoogleCalendarEventChanged,
  listAllWorkbenchCalendarEvents,
  planGoogleCalendarSyncDiff,
  RBW_CALENDAR_SOURCE_TAG,
  verifyGoogleCalendarTokenPreflight,
} from './googleCalendarSync.ts';
import {
  evaluateScheduledNudges,
  isWithinQuietHours,
  shouldDeliverNotificationChannels,
} from './notificationEngine.ts';
import type { MasteryStats } from '../types/workbench.ts';

test('generateAdaptiveStudyPlan builds shortest-path schedule with spaced reviews and target-date auto-pacing', () => {
  const todayKey = '2026-12-01';
  const weakStats: MasteryStats = {
    ...DEFAULT_MASTERY_STATS,
    totalAnswered: 10,
    totalCorrect: 6,
    missedQuestionIds: ['p-bool-1'],
    bySkill: {
      'mutability-shadowing': {
        answered: 5,
        correct: 3,
        drillsPassed: 0,
        distinctPassedIds: [],
        recentSamples: [],
      },
      'numeric-overflow-casts': {
        answered: 5,
        correct: 3,
        drillsPassed: 0,
        distinctPassedIds: [],
        recentSamples: [],
      },
    },
  };

  // 1. Daily budget mode (60 min/day across Mon-Sat)
  const dailyConfig = {
    ...buildDefaultStudyPlanConfig(todayKey),
    goalMode: 'daily-budget' as const,
    dailyMinutes: 60,
    studyDays: [1, 2, 3, 4, 5, 6],
    includeSpacedReviews: true,
  };
  const dailyPlan = generateAdaptiveStudyPlan({
    config: dailyConfig,
    lessons: DEFAULT_LESSONS,
    completedLessons: [1],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1'],
    staleTaskIds: [],
    masteryStats: weakStats,
    todayKey,
  });

  assert.equal(dailyPlan.effectiveDailyMinutes, 60);
  // Lesson 1 is already completed so no Lesson 1 tasks or gate should be scheduled
  assert.equal(
    dailyPlan.blocks.some((b) => b.lessonId === 1 && b.kind !== 'spaced-review'),
    false
  );
  // Lesson 2 should still schedule remaining tasks (l2-t2, l2-t3) and its mastery gate
  const l2TaskBlock = dailyPlan.blocks.find((b) => b.lessonId === 2 && b.kind === 'lesson-tasks');
  assert.ok(l2TaskBlock);
  assert.deepEqual(l2TaskBlock.taskIds, ['l2-t2', 'l2-t3']);
  // Spaced-repetition blocks injected for weak skills (1d and 3d offsets)
  const reviewBlocks = dailyPlan.blocks.filter((b) => b.kind === 'spaced-review');
  assert.equal(reviewBlocks.length, 2);
  assert.equal(reviewBlocks[0].reviewIntervalDays, 1);
  assert.equal(reviewBlocks[1].reviewIntervalDays, 3);
  // Never schedules on Sunday (day 0)
  for (const blk of dailyPlan.blocks) {
    const dayOfWeek = new Date(`${blk.date}T12:00:00`).getDay();
    assert.notEqual(dayOfWeek, 0, `Block ${blk.id} must not land on excluded Sunday`);
  }

  // 2. Target finish date mode computes required daily budget automatically
  const targetConfig = {
    ...dailyConfig,
    goalMode: 'target-date' as const,
    targetFinishDate: '2026-12-08',
    dailyMinutes: 30,
  };
  const targetPlan = generateAdaptiveStudyPlan({
    config: targetConfig,
    lessons: DEFAULT_LESSONS,
    completedLessons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
  });
  assert.ok(
    targetPlan.effectiveDailyMinutes >= 30,
    `Expected target-date mode to compute effective daily budget, got ${targetPlan.effectiveDailyMinutes}`
  );
});

test('rebalanceOverdueBlocks moves past missed blocks cleanly forward and updates metrics', () => {
  const todayKey = '2026-12-05';
  const config = {
    ...buildDefaultStudyPlanConfig(todayKey),
    dailyMinutes: 60,
    studyDays: [1, 2, 3, 4, 5, 6],
  };

  const blocks = [
    {
      id: 'blk-1',
      date: '2026-12-02',
      startTime: '19:00',
      durationMinutes: 25,
      kind: 'lesson-tasks' as const,
      lessonId: 1,
      title: 'Lesson 1: Bindings',
      subtitle: '3 rustc tasks',
      status: 'completed' as const,
      completedAt: new Date('2026-12-02T19:30:00').getTime(),
      actualMinutes: 20,
    },
    {
      id: 'blk-2',
      date: '2026-12-03',
      startTime: '19:00',
      durationMinutes: 25,
      kind: 'mastery-gate' as const,
      lessonId: 1,
      title: 'Lesson 1 Mastery Gate',
      subtitle: 'Predict + drill',
      status: 'scheduled' as const,
    },
    {
      id: 'blk-3',
      date: '2026-12-04',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'lesson-tasks' as const,
      lessonId: 2,
      title: 'Lesson 2: Numeric Types',
      subtitle: '3 rustc tasks',
      status: 'scheduled' as const,
    },
  ];

  const beforeMetrics = computePlannerMetrics({ blocks, sessionLogs: [], todayKey });
  assert.equal(beforeMetrics.overdueBlocksCount, 2);
  assert.equal(beforeMetrics.completedBlocksCount, 1);
  assert.equal(beforeMetrics.velocityMultiplier, 1.25);

  const rebalanced = rebalanceOverdueBlocks({ blocks, config, todayKey });
  assert.equal(rebalanced.movedCount, 2);
  const afterMetrics = computePlannerMetrics({
    blocks: rebalanced.blocks,
    sessionLogs: [],
    todayKey,
  });
  assert.equal(afterMetrics.overdueBlocksCount, 0);
  // Completed block stays on its original historical date
  const completedBlk = rebalanced.blocks.find((b) => b.id === 'blk-1');
  assert.equal(completedBlk?.date, '2026-12-02');
  // Rebalanced blocks start on or after todayKey
  for (const blk of rebalanced.blocks.filter((b) => b.status !== 'completed')) {
    assert.ok(blk.date >= todayKey, `Expected ${blk.id} date ${blk.date} >= ${todayKey}`);
  }
});

test('evaluateStrictLockInNavigation enforces lesson and tab boundaries only in strict active focus mode', () => {
  const activeTimer = {
    phase: 'focus' as const,
    activeBlockId: 'blk-1',
    activeLessonId: 2,
    activeBlockTitle: 'Lesson 2: Numeric Types',
    activeBlockKind: 'lesson-tasks' as const,
    plannedSeconds: 1500,
    remainingSeconds: 1200,
    elapsedSeconds: 300,
    isRunning: true,
    startedAtMs: Date.now() - 300_000,
    lastTickMs: Date.now(),
    halfwayNudged: false,
    finalStretchNudged: false,
    idleNudged: false,
    dailyCheckInDate: '2026-12-01',
  };

  // Guided and Firm modes never hard-block navigation
  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'firm',
      timer: activeTimer,
      action: { type: 'select-lesson', targetLessonId: 3 },
    }),
    null
  );

  // Strict mode blocks switching to off-plan lesson
  const lessonBlock = evaluateStrictLockInNavigation({
    enforcementMode: 'strict',
    timer: activeTimer,
    action: { type: 'select-lesson', targetLessonId: 3 },
  });
  assert.ok(lessonBlock);
  assert.equal(lessonBlock.activeLessonId, 2);

  // Strict mode allows staying on the planned lesson and using Lesson, Mastery, or Plan tabs
  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'strict',
      timer: activeTimer,
      action: { type: 'select-lesson', targetLessonId: 2 },
    }),
    null
  );
  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'strict',
      timer: activeTimer,
      action: { type: 'switch-tab', targetTab: 'mastery' },
    }),
    null
  );

  // Strict mode blocks detours to Courses catalog or Quirks chat while timer runs
  const quirkBlock = evaluateStrictLockInNavigation({
    enforcementMode: 'strict',
    timer: activeTimer,
    action: { type: 'switch-tab', targetTab: 'quirk' },
  });
  assert.ok(quirkBlock);
  assert.match(quirkBlock.reason, /Strict Lock-In/);

  // Strict mode blocks switching courses or modules while focus timer runs
  const courseBlock = evaluateStrictLockInNavigation({
    enforcementMode: 'strict',
    timer: activeTimer,
    action: {
      type: 'switch-course',
      activeCourseId: 'probability',
      targetCourseId: 'signals-systems',
      targetLabel: 'Signals & Systems',
    },
  });
  assert.ok(courseBlock);
  assert.equal(courseBlock.attemptedTarget, 'Signals & Systems');
  assert.match(courseBlock.reason, /switching courses/i);

  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'strict',
      timer: activeTimer,
      action: {
        type: 'switch-course',
        activeCourseId: 'probability',
        targetCourseId: 'probability',
      },
    }),
    null
  );

  const moduleBlock = evaluateStrictLockInNavigation({
    enforcementMode: 'strict',
    timer: activeTimer,
    action: {
      type: 'select-module',
      activeModuleId: 'sns-m7',
      targetModuleId: 'sns-m11',
      targetLabel: 'Module 11',
    },
  });
  assert.ok(moduleBlock);
  assert.equal(moduleBlock.attemptedTarget, 'Module 11');
  assert.match(moduleBlock.reason, /switching modules/i);

  assert.equal(
    evaluateStrictLockInNavigation({
      enforcementMode: 'strict',
      timer: activeTimer,
      action: {
        type: 'select-module',
        activeModuleId: 'sns-m7',
        targetModuleId: 'sns-m7',
      },
    }),
    null
  );
});

test('exportStudyPlanToIcs produces valid RFC 5545 VCALENDAR with VALARM reminders for pending blocks', () => {
  const ics = exportStudyPlanToIcs(
    [
      {
        id: 'blk-done',
        date: '2026-12-01',
        startTime: '18:00',
        durationMinutes: 25,
        kind: 'lesson-tasks',
        lessonId: 1,
        title: 'Already Done',
        subtitle: 'Completed',
        status: 'completed',
      },
      {
        id: 'blk-next',
        date: '2026-12-02',
        startTime: '19:30',
        durationMinutes: 30,
        kind: 'mastery-gate',
        lessonId: 2,
        title: 'Lesson 2 Mastery Gate',
        subtitle: 'Predict + drill',
        status: 'scheduled',
      },
    ],
    new Date('2026-12-01T10:00:00Z')
  );

  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.equal(ics.includes('blk-done'), false, 'Completed blocks should not be exported as pending events');
  assert.ok(ics.includes('UID:blk-next@rust-beginner-workbench.local'));
  assert.ok(ics.includes('DTSTART:20261202T193000'));
  assert.ok(ics.includes('DTEND:20261202T200000'));
  assert.ok(ics.includes('BEGIN:VALARM'));
  assert.ok(ics.includes('TRIGGER:-PT10M'));
});

test('notificationEngine handles overnight quiet hours, mute gating, and deduplicated scheduled nudges', () => {
  const state = buildDefaultPlannerState('2026-12-01');
  state.isConfigured = true;
  state.config.preferredStartTime = '18:00';
  state.notificationPrefs = {
    ...state.notificationPrefs,
    quietHoursEnabled: true,
    quietHoursStart: '22:30',
    quietHoursEnd: '07:30',
    browserNotifications: true,
  };

  // Overnight quiet hours check
  assert.equal(isWithinQuietHours(state.notificationPrefs, new Date('2026-12-01T23:15:00')), true);
  assert.equal(isWithinQuietHours(state.notificationPrefs, new Date('2026-12-02T06:45:00')), true);
  assert.equal(isWithinQuietHours(state.notificationPrefs, new Date('2026-12-02T14:00:00')), false);

  const quietChannels = shouldDeliverNotificationChannels({
    prefs: state.notificationPrefs,
    severity: 'warning',
    now: new Date('2026-12-01T23:15:00'),
  });
  assert.equal(quietChannels.toast, true);
  assert.equal(quietChannels.sound, false);
  assert.equal(quietChannels.browser, false);

  // Scheduled nudges fire for overdue + open focus window and respect dedupe keys
  state.blocks = [
    {
      id: 'blk-old',
      date: '2026-11-30',
      startTime: '18:00',
      durationMinutes: 25,
      kind: 'lesson-tasks',
      lessonId: 1,
      title: 'Lesson 1: Bindings',
      subtitle: '3 rustc tasks',
      status: 'scheduled',
    },
    {
      id: 'blk-today',
      date: '2026-12-01',
      startTime: '18:00',
      durationMinutes: 25,
      kind: 'mastery-gate',
      lessonId: 1,
      title: 'Lesson 1 Mastery Gate',
      subtitle: 'Predict + drill',
      status: 'scheduled',
    },
  ];
  const metrics = computePlannerMetrics({
    blocks: state.blocks,
    sessionLogs: [],
    todayKey: '2026-12-01',
  });
  const firstPass = evaluateScheduledNudges({
    state,
    metrics,
    now: new Date('2026-12-01T19:00:00'),
  });
  assert.equal(firstPass.length, 2);
  assert.ok(firstPass.some((n) => n.action?.kind === 'rebalance-overdue'));
  assert.ok(firstPass.some((n) => n.action?.kind === 'start-next-block'));

  // Course-aware focus window notification title for math courses
  const probState = {
    ...state,
    emittedDedupeKeys: {},
    blocks: [
      {
        ...state.blocks[1],
        courseId: 'probability' as const,
        title: 'Probability M1 Practice',
      },
    ],
  };
  const probMetrics = computePlannerMetrics({
    blocks: probState.blocks,
    sessionLogs: [],
    todayKey: '2026-12-01',
  });
  const probNudges = evaluateScheduledNudges({
    state: probState,
    metrics: probMetrics,
    now: new Date('2026-12-01T19:00:00'),
  });
  assert.ok(
    probNudges.some((n) => n.title === 'Scheduled Probability focus window is open'),
    'Expected course-aware focus window notification title for Probability'
  );

  // Marking emitted keys suppresses duplicate notifications
  for (const n of firstPass) {
    if (n.dedupeKey) state.emittedDedupeKeys[n.dedupeKey] = Date.now();
  }
  const secondPass = evaluateScheduledNudges({
    state,
    metrics,
    now: new Date('2026-12-01T19:05:00'),
  });
  assert.equal(secondPass.length, 0);
});

test('buildMaxVelocityStudyPlanConfig and open-format Markdown/JSON exporters produce complete zero-config schedules', () => {
  const todayKey = '2026-12-01';
  const cfg = buildMaxVelocityStudyPlanConfig(todayKey);
  const prefs = buildMaxVelocityNotificationPrefs();

  assert.equal(cfg.dailyMinutes, 120);
  assert.equal(cfg.enforcementMode, 'strict');
  assert.deepEqual(cfg.studyDays, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(cfg.includeSpacedReviews, true);
  assert.equal(prefs.quietHoursEnabled, true);
  assert.equal(prefs.inAppToasts, true);

  const plan = generateAdaptiveStudyPlan({
    config: cfg,
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
  });
  const metrics = computePlannerMetrics({
    blocks: plan.blocks,
    sessionLogs: [],
    todayKey,
  });

  const md = exportStudyPlanToMarkdown(plan.blocks, cfg, metrics);
  assert.ok(md.includes('# Rust Mastery Study Plan'));
  assert.ok(md.includes('120 min/day'));
  assert.ok(md.includes('Strict Lock-In'));
  assert.ok(md.includes('- [ ] **'));

  const json = exportStudyPlanToJson(plan.blocks, cfg, metrics);
  const parsed = JSON.parse(json) as { schemaVersion: number; source: string; blocks: unknown[] };
  assert.equal(parsed.schemaVersion, 1);
  assert.equal(parsed.source, 'rust-beginner-workbench');
  assert.equal(parsed.blocks.length, plan.blocks.length);
});

test('googleCalendarSync builds RFC 3339 payloads with reminders and performs idempotent diffs without touching non-workbench events', () => {
  const blocks = [
    {
      id: 'blk-done',
      date: '2026-12-01',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'lesson-tasks' as const,
      lessonId: 1,
      title: 'Lesson 1 Tasks',
      subtitle: '3 rustc tasks',
      status: 'completed' as const,
    },
    {
      id: 'blk-update',
      date: '2026-12-02',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'mastery-gate' as const,
      lessonId: 1,
      title: 'Lesson 1 Mastery Gate',
      subtitle: 'Predict + drill',
      status: 'scheduled' as const,
    },
    {
      id: 'blk-new',
      date: '2026-12-03',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'lesson-tasks' as const,
      lessonId: 2,
      title: 'Lesson 2 Tasks',
      subtitle: '3 rustc tasks',
      status: 'scheduled' as const,
    },
  ];

  const payload = buildGoogleCalendarEventPayload(blocks[1], 'America/Los_Angeles');
  assert.equal(payload.summary, '[Rust Mastery] Lesson 1 Mastery Gate');
  assert.equal(payload.start.timeZone, 'America/Los_Angeles');
  assert.match(payload.start.dateTime, /^2026-12-02T19:00:00[+-]\d{2}:\d{2}$/);
  assert.match(payload.end.dateTime, /^2026-12-02T19:30:00[+-]\d{2}:\d{2}$/);
  assert.deepEqual(payload.reminders.overrides, [
    { method: 'popup', minutes: 10 },
    { method: 'popup', minutes: 1 },
  ]);
  assert.equal(payload.extendedProperties.private.rbwSource, RBW_CALENDAR_SOURCE_TAG);

  const existingEvents = [
    {
      id: 'gcal-personal',
      summary: 'Dentist Appointment',
    },
    {
      id: 'gcal-stale-done',
      summary: '[Rust Mastery] Lesson 1 Tasks',
      extendedProperties: {
        private: { rbwSource: RBW_CALENDAR_SOURCE_TAG, rbwBlockId: 'blk-done' },
      },
    },
    {
      id: 'gcal-existing-update',
      summary: '[Rust Mastery] Lesson 1 Mastery Gate',
      extendedProperties: {
        private: { rbwSource: RBW_CALENDAR_SOURCE_TAG, rbwBlockId: 'blk-update' },
      },
    },
  ];

  const diff = planGoogleCalendarSyncDiff({
    blocks,
    existingEvents,
    timeZone: 'America/Los_Angeles',
  });
  assert.equal(diff.toCreate.length, 1);
  assert.equal(diff.toCreate[0].block.id, 'blk-new');
  assert.equal(diff.toUpdate.length, 1);
  assert.equal(diff.toUpdate[0].eventId, 'gcal-existing-update');
  assert.equal(diff.toDelete.length, 1);
  assert.equal(diff.toDelete[0].id, 'gcal-stale-done');
  assert.equal(
    diff.toDelete.some((e) => e.id === 'gcal-personal'),
    false,
    'Non-workbench calendar events must never be deleted'
  );

  const preview = buildGoogleCalendarSyncPreview(blocks);
  assert.equal(preview.pendingCount, 2);
  assert.equal(preview.firstDate, '2026-12-02');
  assert.equal(preview.lastDate, '2026-12-03');
  assert.equal(preview.totalMinutes, 60);

  // Unchanged event (even with UTC Z equivalent timestamp) must land in `unchanged` with 0 updates
  const exactExisting = {
    id: 'gcal-unchanged',
    summary: payload.summary,
    description: payload.description,
    start: { dateTime: new Date(payload.start.dateTime).toISOString() },
    end: { dateTime: new Date(payload.end.dateTime).toISOString() },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 1 },
        { method: 'popup', minutes: 10 },
      ],
    },
    extendedProperties: {
      private: { rbwSource: RBW_CALENDAR_SOURCE_TAG, rbwBlockId: 'blk-update' },
    },
  };
  assert.equal(hasGoogleCalendarEventChanged(exactExisting, payload), false);

  const noopDiff = planGoogleCalendarSyncDiff({
    blocks: [blocks[1]],
    existingEvents: [exactExisting],
    timeZone: 'America/Los_Angeles',
  });
  assert.equal(noopDiff.toCreate.length, 0);
  assert.equal(noopDiff.toUpdate.length, 0);
  assert.equal(noopDiff.toDelete.length, 0);
  assert.equal(noopDiff.unchanged.length, 1);
  assert.equal(noopDiff.unchanged[0].eventId, 'gcal-unchanged');
});

test('listAllWorkbenchCalendarEvents follows nextPageToken pagination, pre-flight detects 401 expiry, and retry helper recovers from 429/503', async () => {
  // 1. Multi-page listing follows nextPageToken cleanly
  const requestedUrls: string[] = [];
  const paginatedFetch = (async (input: string | URL) => {
    const url = String(input);
    requestedUrls.push(url);
    if (!url.includes('pageToken=')) {
      return new Response(
        JSON.stringify({
          items: [{ id: 'ev-1' }, { id: 'ev-2' }],
          nextPageToken: 'page-2-token',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({
        items: [{ id: 'ev-3' }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const events = await listAllWorkbenchCalendarEvents({
    fetchFn: paginatedFetch,
    accessToken: 'tok-ok',
    baseUrl: 'https://www.googleapis.com/calendar/v3/calendars/primary/events',
  });
  assert.deepEqual(
    events.map((e) => e.id),
    ['ev-1', 'ev-2', 'ev-3']
  );
  assert.equal(requestedUrls.length, 2);
  assert.ok(requestedUrls[1].includes('pageToken=page-2-token'));

  // 2. Pre-flight check throws GoogleCalendarAuthExpiredError and clears token on 401
  let cleared = false;
  const expiredFetch = (async () => new Response('Unauthorized', { status: 401 })) as unknown as typeof fetch;
  await assert.rejects(
    () =>
      verifyGoogleCalendarTokenPreflight({
        fetchFn: expiredFetch,
        accessToken: 'tok-expired',
        baseUrl: 'https://www.googleapis.com/calendar/v3/calendars/primary/events',
        retryOptions: {
          onAuthExpired: () => {
            cleared = true;
          },
        },
      }),
    GoogleCalendarAuthExpiredError
  );
  assert.equal(cleared, true);

  // 3. Transient 429 / 503 responses retry with backoff and succeed
  let attempts = 0;
  const sleeps: number[] = [];
  const flakyFetch = (async () => {
    attempts += 1;
    if (attempts === 1) return new Response('Rate limited', { status: 429, headers: { 'Retry-After': '1' } });
    if (attempts === 2) return new Response('Unavailable', { status: 503 });
    return new Response(JSON.stringify({ id: 'created-ok' }), { status: 200 });
  }) as unknown as typeof fetch;

  const res = await executeCalendarFetchWithRetry(
    flakyFetch,
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    { method: 'POST' },
    {
      maxRetries: 3,
      baseDelayMs: 50,
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
    }
  );
  assert.equal(res.status, 200);
  assert.equal(attempts, 3);
  assert.deepEqual(sleeps, [1000, 100]);
});

test('reconcileBlocksWithCurriculumProgress retracts premature mastery-gate completion and auto-completes verified blocks with live subtitles', () => {
  const gateSnapshot = evaluateCurriculumGates({
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      taskMastery: {
        'l1-t1': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 2 },
        'l1-t2': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 2 },
        'l1-t3': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 2 },
      },
    },
  });

  // Case: Lesson 1 guided tasks are all verified, but Lesson 1 Mastery Gate was prematurely marked 'completed'
  const blocks = [
    {
      id: 'blk-l1-tasks',
      date: '2026-12-05',
      startTime: '18:30',
      durationMinutes: 36,
      kind: 'lesson-tasks' as const,
      lessonId: 1,
      title: 'Lesson 1: bool',
      subtitle: '3 rustc tasks',
      taskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
      status: 'scheduled' as const,
    },
    {
      id: 'blk-l1-gate',
      date: '2026-12-05',
      startTime: '19:00',
      durationMinutes: 18,
      kind: 'mastery-gate' as const,
      lessonId: 1,
      title: 'Lesson 1 Mastery Gate',
      subtitle: 'Predict proof + coding drill to unlock Lesson 2',
      status: 'completed' as const,
      completedAt: 123456,
    },
  ];

  const reconciled = reconcileBlocksWithCurriculumProgress(blocks, {
    lessons: DEFAULT_LESSONS,
    completedLessons: gateSnapshot.verifiedCompletedLessons,
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    staleTaskIds: [],
    gateSnapshot,
  });

  assert.equal(reconciled.changed, true);
  // Guided tasks block auto-completes because l1-t1..t3 are compiler-verified
  assert.equal(reconciled.blocks[0].status, 'completed');
  // Mastery Gate block retracts false 'completed' back to 'scheduled' and shows live Predict/Drill progress
  assert.equal(reconciled.blocks[1].status, 'scheduled');
  assert.equal(reconciled.blocks[1].completedAt, undefined);
  assert.match(reconciled.blocks[1].subtitle, /Steps: 3\/3 ✓ · Predict: 0\/2 · Drill: 0\/1/);
});

test('generateAdaptiveStudyPlan and rebalanceOverdueBlocks prevent wall-clock collisions across courses and completed blocks', () => {
  const todayKey = '2026-12-08';
  const config = {
    ...buildDefaultStudyPlanConfig(todayKey),
    dailyMinutes: 60,
    preferredStartTime: '19:00',
    breakMinutes: 5,
    studyDays: [0, 1, 2, 3, 4, 5, 6],
    includeSpacedReviews: false,
  };

  // Existing Rust blocks on today and tomorrow starting at 19:00
  const existingRustBlocks = [
    {
      id: 'blk-rust-d1',
      courseId: 'rust' as const,
      date: '2026-12-08',
      startTime: '19:00',
      durationMinutes: 25,
      kind: 'lesson-tasks' as const,
      lessonId: 1,
      title: 'Lesson 1',
      subtitle: 'Rust tasks',
      status: 'scheduled' as const,
    },
    {
      id: 'blk-rust-d2',
      courseId: 'rust' as const,
      date: '2026-12-09',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'lesson-tasks' as const,
      lessonId: 2,
      title: 'Lesson 2',
      subtitle: 'Rust tasks',
      status: 'scheduled' as const,
    },
  ];

  const probPlan = generateAdaptiveStudyPlan({
    config,
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
    existingCompletedBlocks: existingRustBlocks,
    courseId: 'probability',
    customUnits: [
      {
        courseId: 'probability',
        moduleId: 'prob-m1',
        kind: 'lesson-tasks',
        lessonId: 1,
        title: 'Module 1 Problems',
        subtitle: '4 problems',
        durationMinutes: 45,
      },
      {
        courseId: 'probability',
        moduleId: 'prob-m1',
        kind: 'mastery-gate',
        lessonId: 1,
        title: 'Module 1 Traps',
        subtitle: '3 traps',
        durationMinutes: 25,
      },
    ],
  });

  const probDay1 = probPlan.blocks.find((b) => b.courseId === 'probability' && b.date === '2026-12-08');
  const probDay2 = probPlan.blocks.find((b) => b.courseId === 'probability' && b.date === '2026-12-09');
  assert.ok(probDay1);
  assert.ok(probDay2);
  // Day 1 Rust block is 19:00..19:25 + 5m break -> Probability starts at 19:30
  assert.equal(probDay1.startTime, '19:30');
  // Day 2 Rust block is 19:00..19:30 + 5m break -> Probability starts at 19:35
  assert.equal(probDay2.startTime, '19:35');

  // Rebalancing overdue blocks when today already has a completed block at 19:00 (25m)
  const rebalanced = rebalanceOverdueBlocks({
    config,
    todayKey,
    blocks: [
      {
        id: 'blk-done-today',
        courseId: 'probability',
        date: todayKey,
        startTime: '19:00',
        durationMinutes: 25,
        kind: 'lesson-tasks',
        lessonId: 1,
        title: 'Done Today',
        subtitle: 'Verified',
        status: 'completed',
      },
      {
        id: 'blk-overdue',
        courseId: 'probability',
        date: '2026-12-06',
        startTime: '19:00',
        durationMinutes: 20,
        kind: 'mastery-gate',
        lessonId: 1,
        title: 'Overdue Trap Check',
        subtitle: '3 traps',
        status: 'scheduled',
      },
    ],
  });
  const moved = rebalanced.blocks.find((b) => b.id === 'blk-overdue');
  assert.ok(moved);
  assert.equal(moved.date, todayKey);
  assert.equal(moved.startTime, '19:30');
});

test('planner exporters and Google Calendar sync apply course-aware branding for Probability and multi-course schedules', () => {
  const todayKey = '2026-12-08';
  const cfg = buildDefaultStudyPlanConfig(todayKey);
  const probBlock = {
    id: 'blk-prob-1',
    courseId: 'probability' as const,
    moduleId: 'prob-m1',
    date: todayKey,
    startTime: '19:00',
    durationMinutes: 30,
    kind: 'lesson-tasks' as const,
    lessonId: 1,
    title: 'Module 1: Foundations & Bayes',
    subtitle: '4 guided problems',
    status: 'scheduled' as const,
  };
  const rustBlock = {
    id: 'blk-rust-1',
    courseId: 'rust' as const,
    date: todayKey,
    startTime: '19:35',
    durationMinutes: 25,
    kind: 'mastery-gate' as const,
    lessonId: 1,
    title: 'Lesson 1 Mastery Gate',
    subtitle: 'Predict + drill',
    status: 'scheduled' as const,
  };

  const probIcs = exportStudyPlanToIcs([probBlock], new Date('2026-12-08T10:00:00Z'));
  assert.ok(probIcs.includes('X-WR-CALNAME:Probability & Stochastics Study Plan'));
  assert.ok(probIcs.includes('SUMMARY:[Probability] Module 1: Foundations & Bayes'));
  assert.equal(probIcs.includes('[Rust Mastery]'), false);

  const probMetrics = computePlannerMetrics({ blocks: [probBlock], sessionLogs: [], todayKey });
  const probMd = exportStudyPlanToMarkdown([probBlock], cfg, probMetrics);
  assert.ok(probMd.includes('# Probability & Stochastics Study Plan'));

  const mixedMetrics = computePlannerMetrics({
    blocks: [probBlock, rustBlock],
    sessionLogs: [],
    todayKey,
  });
  const mixedMd = exportStudyPlanToMarkdown([probBlock, rustBlock], cfg, mixedMetrics);
  assert.ok(mixedMd.includes('# Mastery Workbench Study Plan'));

  const gcalPayload = buildGoogleCalendarEventPayload(probBlock, 'America/Los_Angeles');
  assert.equal(gcalPayload.summary, '[Probability] Module 1: Foundations & Bayes');
  assert.ok(gcalPayload.description.includes('Guided Problem Lab · Module 1'));
  assert.equal(gcalPayload.description.includes('rustc'), false);
});





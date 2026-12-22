import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { SIGNALS_CRAM_PACK, PROBABILITY_CRAM_PACK } from '../../data/courses/mathCramPacks.ts';
import { buildProbabilityMockExam } from './probabilityCramEngine.ts';
import { loadPersistedMockSession, savePersistedMockSession } from './probabilityMockStorage.ts';
import { formatAwayDuration } from '../../hooks/useSessionFocusGuard.ts';
import { computeStagePacing, getAllocatedMinutesForStage } from '../../hooks/math/useProbabilityCramSchedule.ts';
import { ProbabilityCramKickoffCard } from '../../components/math/ProbabilityCramKickoffCard.tsx';
import { ProbabilityBreakInterstitial } from '../../components/math/ProbabilityBreakInterstitial.tsx';
import { ProbabilityStagePulseCard } from '../../components/math/ProbabilityStagePulseCard.tsx';
import { MathCoachNudge } from '../../components/math/MathCoachNudge.tsx';
import { DWELL_FREEZE_MS } from '../../hooks/math/useMathStruggleDetector.ts';
import { ActiveScheduleStrip } from '../../components/planner/ActiveScheduleStrip.tsx';
import { LocalAiSettingsTab } from '../../components/rules/LocalAiSettingsTab.tsx';
import { createMemoryStorage } from '../../testUtils/mockStorage.ts';
import { renderHtml } from '../../testUtils/ssrRender.ts';

test('probabilityMockStorage isolates courses, clamps currentIndex, removes setup sessions, and survives corrupt JSON', () => {
  const store = createMemoryStorage();
  const probItems = buildProbabilityMockExam({ size: 6, seed: 11, modules: PROBABILITY_CRAM_PACK.modules });
  const snsItems = buildProbabilityMockExam({ size: 6, seed: 11, modules: SIGNALS_CRAM_PACK.modules });

  savePersistedMockSession(
    { phase: 'active', examSize: 6, items: probItems, currentIndex: 99, remainingSeconds: 600, passedByItemId: {}, answeredIds: {} },
    'rbw_prob_cram_mock_session_v1',
    store
  );
  savePersistedMockSession(
    { phase: 'summary', examSize: 6, items: snsItems, currentIndex: 2, remainingSeconds: 0, passedByItemId: {}, answeredIds: {} },
    'rbw_sns_cram_mock_session_v1',
    store
  );

  const loadedProb = loadPersistedMockSession('rbw_prob_cram_mock_session_v1', PROBABILITY_CRAM_PACK.modules, store);
  const loadedSns = loadPersistedMockSession('rbw_sns_cram_mock_session_v1', SIGNALS_CRAM_PACK.modules, store);

  assert.equal(loadedProb?.currentIndex, 5); // clamped to items.length - 1
  assert.ok(loadedProb?.items.every((it) => it.moduleId.startsWith('prob-m')));
  assert.equal(loadedSns?.phase, 'summary');
  assert.ok(loadedSns?.items.every((it) => it.moduleId.startsWith('sns-m')));

  // Saving setup clears storage key
  savePersistedMockSession(
    { phase: 'setup', examSize: 6, items: [], currentIndex: 0, remainingSeconds: 900, passedByItemId: {}, answeredIds: {} },
    'rbw_prob_cram_mock_session_v1',
    store
  );
  assert.equal(loadPersistedMockSession('rbw_prob_cram_mock_session_v1', PROBABILITY_CRAM_PACK.modules, store), null);

  // Corrupt JSON returns null cleanly
  store.setItem('rbw_sns_cram_mock_session_v1', '{not-valid-json');
  assert.equal(loadPersistedMockSession('rbw_sns_cram_mock_session_v1', SIGNALS_CRAM_PACK.modules, store), null);
});

test('useSessionFocusGuard formatAwayDuration and useProbabilityCramSchedule pacing transitions are exact', () => {
  assert.equal(formatAwayDuration(45), '45s');
  assert.equal(formatAwayDuration(180), '3m');
  assert.equal(formatAwayDuration(3600), '1h');
  assert.equal(formatAwayDuration(4500), '1h 15m');

  assert.equal(getAllocatedMinutesForStage(1, 'full'), 90);
  assert.equal(getAllocatedMinutesForStage(5, 'full'), 120);
  assert.equal(getAllocatedMinutesForStage(1, 'compressed'), 60);
  assert.equal(getAllocatedMinutesForStage(1, 'emergency'), 40);

  const onPace = computeStagePacing(1, 20 * 60_000, 'full');
  assert.equal(onPace.status, 'on-pace');
  assert.equal(onPace.label, 'Stage 1 · 20m / 90m · On Pace');

  const tight = computeStagePacing(1, 80 * 60_000, 'full');
  assert.equal(tight.status, 'tight');

  const behind = computeStagePacing(1, 110 * 60_000, 'full');
  assert.equal(behind.status, 'behind');
  assert.equal(behind.overrunMinutes, 20);
  assert.match(behind.label, /20m behind/);
});

test('Math Cram, Coach Nudge, Planner Strip, and Local AI UI components SSR-render cleanly', () => {
  const kickoffHtml = renderHtml(
    React.createElement(ProbabilityCramKickoffCard, { onConfirm: () => {} })
  );
  assert.match(kickoffHtml, /Full Day \(9h\)/);
  assert.match(kickoffHtml, /Compressed \(6h\)/);
  assert.match(kickoffHtml, /Emergency \(4h\)/);

  const breakHtml = renderHtml(
    React.createElement(ProbabilityBreakInterstitial, {
      afterStageNumber: 2,
      takeaways: SIGNALS_CRAM_PACK.breakTakeaways,
      onFinishBreak: () => {},
    })
  );
  assert.match(breakHtml, /15:00/);
  assert.match(breakHtml, /Continue early/);

  const pulseHtml = renderHtml(
    React.createElement(ProbabilityStagePulseCard, {
      stageNumber: 1,
      stageTitle: 'Ops & LTI',
      feynmanPrompt: SIGNALS_CRAM_PACK.feynmanPrompts[1],
      onRecordPulse: () => {},
      onAskCoach: () => {},
    })
  );
  assert.match(pulseHtml, /Too fast/);
  assert.match(pulseHtml, /Still fuzzy/);

  const nudgeHtml = renderHtml(
    React.createElement(MathCoachNudge, {
      reason: 'consecutive-wrong',
      problemTitle: 'Bayes Update',
      diagnosticDetail: 'Complement trap',
      onOpenCoach: () => {},
      onDefer: () => {},
    })
  );
  assert.match(nudgeHtml, /data-testid="math-coach-nudge"/);
  assert.match(nudgeHtml, /data-testid="math-coach-nudge-open-btn"/);
  assert.match(nudgeHtml, /data-testid="math-coach-nudge-defer-btn"/);
  assert.match(nudgeHtml, /self-end/);
  assert.match(nudgeHtml, /Ask AI Guide/);
  assert.match(nudgeHtml, /Dismiss hint/);
  assert.ok(DWELL_FREEZE_MS >= 300_000, `Expected DWELL_FREEZE_MS >= 300000, got ${DWELL_FREEZE_MS}`);

  const stripHtml = renderHtml(
    React.createElement(ActiveScheduleStrip, {
      totalBlocks: 26,
      courseBlocks: 0,
      scope: 'all',
      activeSubTab: 'today',
      onViewAllBlocks: () => {},
      onConfigure: () => {},
      onDeleteSchedule: () => {},
    })
  );
  assert.match(stripHtml, /26/);
  assert.match(stripHtml, /Delete Schedule/);

  const localAiHtml = renderHtml(React.createElement(LocalAiSettingsTab));
  assert.match(localAiHtml, /Test Local Connection/);
  assert.match(localAiHtml, /OLLAMA_ORIGINS/);
  assert.match(localAiHtml, /data-testid="local-ai-mode-local"/);
  assert.match(localAiHtml, /data-testid="local-ai-mode-offline"/);
  assert.doesNotMatch(localAiHtml, /data-testid="local-ai-mode-auto"/);
  assert.doesNotMatch(localAiHtml, /data-testid="local-ai-mode-server"/);
  assert.doesNotMatch(localAiHtml, /Server \/ Cloud/);
});

test('Phase 2 Cram fixes: fastTrack advances stages, assisted deadlock surfaces solo retry, FSRS threshold < 0.90, and Signals pack parity', async () => {
  const { computeProbabilityCramReadiness, pickIntradayRecallItem } = await import('./probabilityCramEngine.ts');
  const { findNextProbabilityCramItem } = await import('../../components/math/mathWorkspaceDirectives.ts');
  const { PROBABILITY_CRAM_PACK, SIGNALS_CRAM_PACK } = await import('../../data/courses/mathCramPacks.ts');

  const stage1Anchors = PROBABILITY_CRAM_PACK.stages[0].anchors.map((a) => a.itemId);

  // 1) Assisted-item deadlock fix: all Stage 1 anchors solved as 'assisted' -> surfaces Solo Retry in Stage 1
  const assistedReadiness = computeProbabilityCramReadiness({
    activeModuleId: 'prob-m1',
    completedProblemIds: stage1Anchors,
    passedTrapIds: [],
    attemptsByItemId: {},
    masteryTierByItemId: Object.fromEntries(stage1Anchors.map((id) => [id, 'assisted' as const])),
  });
  assert.equal(assistedReadiness.nextTarget?.stageNumber, 1);
  assert.match(assistedReadiness.nextTarget?.label ?? '', /Solo Retry/);

  // 2) fastTrackEnabled skips Stage 1 traps and advances directly to Stage 2
  const fastTrackReadiness = computeProbabilityCramReadiness(
    {
      activeModuleId: 'prob-m1',
      completedProblemIds: stage1Anchors,
      passedTrapIds: [],
      attemptsByItemId: {},
      masteryTierByItemId: Object.fromEntries(stage1Anchors.map((id) => [id, 'verified' as const])),
    },
    PROBABILITY_CRAM_PACK.stages,
    PROBABILITY_CRAM_PACK.modules,
    { fastTrackEnabled: true }
  );
  assert.equal(fastTrackReadiness.stages[0].completedPct, 100);
  assert.equal(fastTrackReadiness.nextTarget?.stageNumber, 2);

  // 3) pickIntradayRecallItem: fresh FSRS card (R ~ 1.0) does NOT shadow 'assisted' anchor
  const nowMs = Date.now();
  const recallAssisted = pickIntradayRecallItem(
    3,
    {
      activeModuleId: 'prob-m1',
      completedProblemIds: stage1Anchors,
      passedTrapIds: [],
      attemptsByItemId: {},
      masteryTierByItemId: { [stage1Anchors[0]]: 'verified', [stage1Anchors[1]]: 'assisted' },
    },
    PROBABILITY_CRAM_PACK.stages,
    {
      courseId: 'probability',
      nowMs,
      fsrsDeck: {
        [`probability:${stage1Anchors[0]}`]: { s: 10, d: 5, due: nowMs + 86_400_000, last: nowMs - 60_000, r: 1, l: 0, st: 2 },
      },
    }
  );
  assert.equal(recallAssisted?.reason, 'assisted');
  assert.equal(recallAssisted?.itemId, stage1Anchors[1]);

  // 4) Signals & Systems Cram next item follows SIGNALS_CRAM_PACK order
  const firstSig = SIGNALS_CRAM_PACK.stages[0].anchors[0].itemId;
  const secondSig = SIGNALS_CRAM_PACK.stages[0].anchors[1].itemId;
  const nextSig = findNextProbabilityCramItem(
    { activeModuleId: 'sns-m1', completedProblemIds: [], passedTrapIds: [], attemptsByItemId: {} },
    firstSig,
    SIGNALS_CRAM_PACK
  );
  assert.equal(nextSig?.itemId, secondSig);
});

test('Phase 3 Diagnostic Baseline auto-skips verified stages, classifies placements, reallocates budgets to targetFinishMs, and SSR-renders CramDiagnosticPretest', async () => {
  const {
    buildCramDiagnosticProbes,
    classifyStagePlacements,
    computeDynamicStageBudgets,
  } = await import('./cramDiagnosticEngine.ts');
  const { CramDiagnosticPretest } = await import('../../components/math/CramDiagnosticPretest.tsx');
  const { PROBABILITY_CRAM_PACK } = await import('../../data/courses/mathCramPacks.ts');
  const { PACE_MODE_META } = await import('../../hooks/math/useProbabilityCramSchedule.ts');

  const stage1Anchors = PROBABILITY_CRAM_PACK.stages[0].anchors.map((a) => a.itemId);
  const progress = {
    activeModuleId: 'prob-m1',
    completedProblemIds: stage1Anchors,
    passedTrapIds: [],
    attemptsByItemId: {},
    masteryTierByItemId: Object.fromEntries(stage1Anchors.map((id) => [id, 'verified' as const])),
  };

  const probes = buildCramDiagnosticProbes(PROBABILITY_CRAM_PACK, progress);
  assert.equal(probes.length, 4);
  assert.equal(probes[0].autoVerified, true); // Stage 1 already verified in Lab
  assert.equal(probes[1].autoVerified, false);

  const placements = classifyStagePlacements({ 2: true, 3: false, 4: false }, probes, progress, PROBABILITY_CRAM_PACK);
  assert.equal(placements[1], 'test-out');
  assert.equal(placements[2], 'drill-only');
  assert.equal(placements[3], 'full-guided');
  assert.equal(placements[4], 'full-guided');

  const nowMs = Date.now();
  const budgets = computeDynamicStageBudgets({
    baseStageMinutes: PACE_MODE_META.full.stageMinutes,
    sessionStartMs: nowMs,
    targetFinishMs: nowMs + 5 * 3_600_000, // 5h exam clock
    stagePlacements: placements,
  });
  // Weak Full-Guided stages receive significantly more time than Test-Out Stage 1
  assert.ok(budgets[3] > budgets[1] * 2);
  assert.ok(budgets[4] > budgets[2]);

  const html = renderHtml(
    React.createElement(CramDiagnosticPretest, {
      pack: PROBABILITY_CRAM_PACK,
      progress,
      paceMode: 'compressed',
      targetFinishMs: null,
      onComplete: () => {},
      onBack: () => {},
    })
  );
  assert.match(html, /Diagnostic Probe 1 \/ 3/);
  assert.match(html, /1 stage\(s\) auto-verified/);
});

test('Phase 4: weakness-weighted Mock Exam prioritizes weak items, mock misses feed back into Cram Spine, and EN/ID offline Feynman works', async () => {
  const { buildProbabilityMockExam, computeProbabilityCramReadiness } = await import('./probabilityCramEngine.ts');
  const { gradeFeynmanOffline } = await import('./socraticStepChecker.ts');
  const { PROBABILITY_CRAM_PACK } = await import('../../data/courses/mathCramPacks.ts');

  // 1) Mock misses feed back into Cram Spine readiness as Mock Miss Retry
  const stage1Anchors = PROBABILITY_CRAM_PACK.stages[0].anchors.map((a) => a.itemId);
  const missedAnchor = stage1Anchors[0];
  const readiness = computeProbabilityCramReadiness(
    {
      activeModuleId: 'prob-m1',
      completedProblemIds: stage1Anchors,
      passedTrapIds: [],
      attemptsByItemId: {},
      masteryTierByItemId: Object.fromEntries(stage1Anchors.map((id) => [id, 'verified' as const])),
    },
    PROBABILITY_CRAM_PACK.stages,
    PROBABILITY_CRAM_PACK.modules,
    { courseId: 'probability', mockMissedIds: new Set([missedAnchor]) }
  );
  assert.equal(readiness.nextTarget?.itemId, missedAnchor);
  assert.match(readiness.nextTarget?.label ?? '', /Mock Miss Retry/);

  // 2) Weakness-weighted buildProbabilityMockExam picks a recently missed weak problem in M1
  const m1 = PROBABILITY_CRAM_PACK.modules[0];
  const targetProb = m1.problems[m1.problems.length - 1];
  const mockItems = buildProbabilityMockExam({
    size: 10,
    seed: 1,
    courseId: 'probability',
    modules: [m1],
    progress: {
      activeModuleId: m1.id,
      completedProblemIds: m1.problems.map((p) => p.id),
      passedTrapIds: m1.traps.map((t) => t.id),
      attemptsByItemId: {},
      masteryTierByItemId: { [targetProb.id]: 'assisted' },
      confidenceByItemId: { [targetProb.id]: 'solid' },
    },
    fsrsDeck: {},
    mockHistory: [
      {
        id: 'run-1',
        courseId: 'probability',
        finishedAt: Date.now(),
        examSize: 6,
        passed: 3,
        total: 6,
        scorePct: 50,
        missedItemIds: [targetProb.id],
        skippedItemIds: [],
        weakModuleIds: [m1.id],
      },
    ],
  });
  assert.equal(mockItems[0]?.id, targetProb.id);

  // 3) Bilingual Bahasa Indonesia offline Feynman grading passes
  const idGrade = gradeFeynmanOffline(
    'Poisson menghitung kejadian diskrit dalam selang tertentu sedangkan Eksponensial mengukur waktu tunggu kontinu.',
    ['time', 'wait', 'count', 'event', 'continuous', 'discrete'],
    'Poisson counts discrete events; Exponential measures continuous waiting time.'
  );
  assert.equal(idGrade.strong, true);
  assert.equal(idGrade.source, 'instant-check');
});

test('Cram Phase 1 Lifecycle & Clock Safety: reconcileStaleClockOnLoad prevents +3h sleep jumps, hydrates finish time, and renders Pause/Reset/Idle UI', async () => {
  const {
    reconcileStaleClockOnLoad,
    formatTimeInputValue,
  } = await import('../../hooks/math/useProbabilityCramSchedule.ts');
  const { ProbabilityCramHeader } = await import('../../components/math/ProbabilityCramHeader.tsx');
  const { ProbabilityCramKickoffCard } = await import('../../components/math/ProbabilityCramKickoffCard.tsx');
  const { computeProbabilityCramReadiness } = await import('./probabilityCramEngine.ts');

  const t0 = 1_700_000_000_000;
  // User studied 10m (heartbeat at t0 + 10m), then closed laptop for 3 hours
  const stale = reconcileStaleClockOnLoad(
    {
      cramSessionStartMs: t0,
      targetFinishMs: t0 + 6 * 3_600_000,
      paceMode: 'compressed',
      fastTrackEnabled: false,
      activeStageNumber: 1,
      activeStageStartedAtMs: t0,
      lastHeartbeatMs: t0 + 10 * 60_000,
      autoPausedReason: null,
      stageElapsedMs: {},
      completedBreaksAfterStage: [],
    },
    t0 + 190 * 60_000 // +3h10m later
  );
  assert.equal(stale.activeStageStartedAtMs, null);
  assert.equal(stale.autoPausedReason, 'away');
  assert.equal(stale.stageElapsedMs[1], 10 * 60_000); // banked 10m, NOT 190m!

  const sampleDate = new Date(2026, 5, 10, 21, 5, 0, 0).getTime();
  assert.equal(formatTimeInputValue(sampleDate), '21:05');
  assert.equal(formatTimeInputValue(null), '');

  const readiness = computeProbabilityCramReadiness({
    activeModuleId: 'prob-m1',
    completedProblemIds: [],
    passedTrapIds: [],
    attemptsByItemId: {},
  });
  const headerHtml = renderHtml(
    React.createElement(ProbabilityCramHeader, {
      subView: 'spine',
      readiness,
      currentStageNumber: 1,
      completedGuidedStageSet: new Set<string>(),
      hasConfiguredDay: true,
      paceMode: 'compressed',
      targetFinishMs: sampleDate,
      fastTrackEnabled: true,
      isClockRunning: false,
      autoPausedReason: 'idle',
      pacing: { overrunMinutes: 0, status: 'on-pace', label: 'Stage 1 · 10m / 60m · On Pace' },
      onBackToPlan: () => {},
      onToggleKickoffEditor: () => {},
      onEnableFastTrack: () => {},
      onToggleFastTrack: () => {},
      onPauseClock: () => {},
      onResumeClock: () => {},
    })
  );
  assert.match(headerHtml, /cram-clock-pause-resume-btn/);
  assert.match(headerHtml, /cram-disable-fast-track-btn/);
  assert.match(headerHtml, /cram-idle-resume-banner/);

  const kickoffHtml = renderHtml(
    React.createElement(ProbabilityCramKickoffCard, {
      initialPaceMode: 'compressed',
      initialTargetFinishMs: sampleDate,
      onConfirm: () => {},
      onResetPlan: () => {},
    })
  );
  assert.match(kickoffHtml, /cram-kickoff-reset-btn/);
  assert.match(kickoffHtml, /value="21:05"/);
});

test('Cram Phase 2 Centralized Registry: storage keys match pack prefixes, Signals mock copy matches stage names, and hasMathCramPack guards cleanly', async () => {
  const {
    MATH_CRAM_PACK_LIST,
    SIGNALS_CRAM_PACK,
    getCramScheduleStorageKey,
    hasMathCramPack,
  } = await import('../../data/courses/mathCramPacks.ts');

  assert.equal(getCramScheduleStorageKey('probability'), 'rbw_prob_cram_schedule_v1');
  assert.equal(getCramScheduleStorageKey('signals-systems'), 'rbw_sns_cram_schedule_v1');
  assert.equal(hasMathCramPack('probability'), true);
  assert.equal(hasMathCramPack('signals-systems'), true);
  assert.equal(hasMathCramPack('rust'), false);

  for (const pack of MATH_CRAM_PACK_LIST) {
    assert.equal(getCramScheduleStorageKey(pack.courseId), `${pack.storagePrefix}_cram_schedule_v1`);
    assert.ok(pack.shortLabel.length > 0);
    assert.ok(pack.accentColor.startsWith('#'));
    assert.ok(pack.fastTrackBannerCopy.length > 10);
    assert.ok(pack.mockSetupCopy.fullSimTitle.length > 5);
  }
  assert.match(SIGNALS_CRAM_PACK.mockSetupCopy.quickBlitzStages, /Poles & Z/);
  assert.match(SIGNALS_CRAM_PACK.mockSetupCopy.quickBlitzStages, /Fourier & FFT/);
});

test('Cram Phase 3 Time Banking, Dynamic Negotiation Bar, and Rushing Guardrail SSR', async () => {
  const { computeDynamicStageBudgets, computeTimeBankSummary } = await import('./cramDiagnosticEngine.ts');
  const { PACE_MODE_META } = await import('../../hooks/math/useProbabilityCramSchedule.ts');
  const { ProbabilityCramHeader } = await import('../../components/math/ProbabilityCramHeader.tsx');
  const { ProbabilityStagePulseCard } = await import('../../components/math/ProbabilityStagePulseCard.tsx');
  const { computeProbabilityCramReadiness } = await import('./probabilityCramEngine.ts');

  // Finishing Stage 1 (90m) in 30m banks +60m and redistributes it into Stages 2-5
  const bank = computeTimeBankSummary({
    baseStageMinutes: PACE_MODE_META.full.stageMinutes,
    stageCompletedPctByNum: { 1: 100 },
    stageElapsedMs: { 1: 30 * 60_000 },
  });
  assert.equal(bank.bankedMinutes, 60);

  const budgets = computeDynamicStageBudgets({
    baseStageMinutes: PACE_MODE_META.full.stageMinutes,
    stageCompletedPctByNum: { 1: 100 },
    stageElapsedMs: { 1: 30 * 60_000 },
  });
  assert.equal(budgets[1], 30);
  assert.ok(budgets[2] > 90, 'Unused Stage 1 minutes should expand Stage 2 budget');

  // Live wall-clock compression: when nowMs advances toward targetFinishMs, remaining stages compress
  const startMs = Date.parse('2026-12-13T08:00:00Z');
  const finishMs = startMs + 6 * 3_600_000;
  const earlyBudgets = computeDynamicStageBudgets({
    baseStageMinutes: PACE_MODE_META.full.stageMinutes,
    sessionStartMs: startMs,
    targetFinishMs: finishMs,
    nowMs: startMs + 60 * 60_000,
    stageCompletedPctByNum: { 1: 100 },
    stageElapsedMs: { 1: 60 * 60_000 },
  });
  const lateBudgets = computeDynamicStageBudgets({
    baseStageMinutes: PACE_MODE_META.full.stageMinutes,
    sessionStartMs: startMs,
    targetFinishMs: finishMs,
    nowMs: startMs + 4 * 3_600_000,
    stageCompletedPctByNum: { 1: 100 },
    stageElapsedMs: { 1: 60 * 60_000 },
  });
  assert.ok(
    lateBudgets[2] < earlyBudgets[2],
    `Expected live wall-clock compression to shrink remaining Stage 2 budget (${lateBudgets[2]} < ${earlyBudgets[2]})`
  );

  const readiness = computeProbabilityCramReadiness({
    activeModuleId: 'prob-m1',
    completedProblemIds: [],
    passedTrapIds: [],
    attemptsByItemId: {},
  });
  const headerHtml = renderHtml(
    React.createElement(ProbabilityCramHeader, {
      subView: 'spine',
      readiness,
      currentStageNumber: 2,
      completedGuidedStageSet: new Set<string>(),
      hasConfiguredDay: true,
      paceMode: 'full',
      targetFinishMs: null,
      fastTrackEnabled: false,
      bankedMinutes: 35,
      pacing: { overrunMinutes: 20, status: 'behind', label: 'Stage 2 · 110m / 90m · 20m behind' },
      onBackToPlan: () => {},
      onToggleKickoffEditor: () => {},
      onEnableFastTrack: () => {},
      onToggleFastTrack: () => {},
      onExtendFinish: () => {},
      onRebalanceRemaining: () => {},
    })
  );
  assert.match(headerHtml, /cram-time-bank-pill/);
  assert.match(headerHtml, /Ahead \+35m/);
  assert.match(headerHtml, /cram-negotiate-extend-btn/);
  assert.match(headerHtml, /cram-negotiate-rebalance-btn/);

  const rushedHtml = renderHtml(
    React.createElement(ProbabilityStagePulseCard, {
      stageNumber: 1,
      stageTitle: 'Foundations',
      isRushedStage: true,
      onRecordPulse: () => {},
      onAskCoach: () => {},
    })
  );
  assert.match(rushedHtml, /stage-pulse-rushing-guardrail/);
  assert.match(rushedHtml, /Run 2-Item Cold Check/);
});

test('Cram Phase 4 Flexible Break Manager: Flow Mode, Ad-Hoc Break button, and Break Overrun re-budgeting SSR', async () => {
  const { ProbabilityCramHeader } = await import('../../components/math/ProbabilityCramHeader.tsx');
  const { ProbabilityBreakInterstitial } = await import('../../components/math/ProbabilityBreakInterstitial.tsx');
  const { computeProbabilityCramReadiness } = await import('./probabilityCramEngine.ts');

  const readiness = computeProbabilityCramReadiness({
    activeModuleId: 'prob-m1',
    completedProblemIds: [],
    passedTrapIds: [],
    attemptsByItemId: {},
  });

  const headerHtml = renderHtml(
    React.createElement(ProbabilityCramHeader, {
      subView: 'spine',
      readiness,
      currentStageNumber: 2,
      completedGuidedStageSet: new Set<string>(),
      hasConfiguredDay: true,
      paceMode: 'full',
      targetFinishMs: null,
      fastTrackEnabled: false,
      flowModeEnabled: true,
      pacing: { overrunMinutes: 0, status: 'on-pace', label: 'Stage 2 · 10m / 90m · On Pace' },
      onBackToPlan: () => {},
      onToggleKickoffEditor: () => {},
      onEnableFastTrack: () => {},
      onToggleFlowMode: () => {},
      onStartAdHocBreak: () => {},
    })
  );
  assert.match(headerHtml, /cram-adhoc-break-btn/);
  assert.match(headerHtml, /cram-flow-mode-btn/);
  assert.match(headerHtml, /Flow: No Breaks/);

  // Break overrun renders live +Xm overrun clock and Extend / Compress buttons
  const overrunHtml = renderHtml(
    React.createElement(ProbabilityBreakInterstitial, {
      afterStageNumber: 2,
      durationMinutes: 10,
      isAdHoc: true,
      initialOverrunSeconds: 425, // +7m 5s over break
      onFinishBreak: () => {},
    })
  );
  assert.match(overrunHtml, /cram-break-overrun-clock/);
  assert.match(overrunHtml, /\+07:05/);
  assert.match(overrunHtml, /cram-break-extend-btn/);
  assert.match(overrunHtml, /Extend finish by \+7m/);
  assert.match(overrunHtml, /cram-break-compress-btn/);
});

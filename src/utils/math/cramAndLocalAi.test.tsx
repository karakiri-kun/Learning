import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SIGNALS_CRAM_PACK, PROBABILITY_CRAM_PACK } from '../../data/courses/mathCramPacks.ts';
import { buildProbabilityMockExam } from './probabilityCramEngine.ts';
import {
  loadPersistedMockSession,
  savePersistedMockSession,
} from './probabilityMockStorage.ts';
import {
  loadLocalAiConfig,
  requestLocalLlmJson,
  saveLocalAiConfig,
  streamLocalLlmChat,
  stripThinkingTags,
  testLocalLlmConnection,
} from '../ai/localLlmClient.ts';
import { formatAwayDuration } from '../../hooks/useSessionFocusGuard.ts';
import {
  computeStagePacing,
  getAllocatedMinutesForStage,
} from '../../hooks/math/useProbabilityCramSchedule.ts';
import { ProbabilityCramKickoffCard } from '../../components/math/ProbabilityCramKickoffCard.tsx';
import { ProbabilityBreakInterstitial } from '../../components/math/ProbabilityBreakInterstitial.tsx';
import { ProbabilityStagePulseCard } from '../../components/math/ProbabilityStagePulseCard.tsx';
import { MathCoachNudge } from '../../components/math/MathCoachNudge.tsx';
import { DWELL_FREEZE_MS } from '../../hooks/math/useMathStruggleDetector.ts';
import { ActiveScheduleStrip } from '../../components/planner/ActiveScheduleStrip.tsx';
import { LocalAiSettingsTab } from '../../components/rules/LocalAiSettingsTab.tsx';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => { map.clear(); },
  };
}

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

test('localLlmClient parses SSE streams, strips <think> tags, tests connection, and parses structured JSON', async () => {
  assert.equal(stripThinkingTags('<think>step 1</think>Answer is 0.25'), 'Answer is 0.25');
  assert.equal(stripThinkingTags('Start <think>partial...'), 'Start ');

  // Mock global window + fetch for Node test runtime
  const origWindow = (globalThis as { window?: unknown }).window;
  const origFetch = globalThis.fetch;
  const memStorage = createMemoryStorage();
  (globalThis as { window?: unknown }).window = {
    localStorage: memStorage,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  };

  try {
    const saved = saveLocalAiConfig({
      mode: 'local',
      baseUrl: 'http://localhost:11434/v1///',
      model: 'phi4',
    });
    assert.equal(saved.baseUrl, 'http://localhost:11434/v1');
    assert.deepEqual(loadLocalAiConfig(), saved);

    // Legacy 'auto' and 'server' modes migrate cleanly to 'local'
    memStorage.setItem('rbw.aiProviderConfig.v1', JSON.stringify({ mode: 'auto', baseUrl: 'http://localhost:11434/v1', model: 'phi4' }));
    assert.equal(loadLocalAiConfig().mode, 'local');
    memStorage.setItem('rbw.aiProviderConfig.v1', JSON.stringify({ mode: 'server', baseUrl: 'http://localhost:11434/v1', model: 'phi4' }));
    assert.equal(loadLocalAiConfig().mode, 'local');
    memStorage.setItem('rbw.aiProviderConfig.v1', JSON.stringify({ mode: 'offline', baseUrl: 'http://localhost:11434/v1', model: 'phi4' }));
    assert.equal(loadLocalAiConfig().mode, 'offline');
    saveLocalAiConfig(saved);

    // 1. Test /models connection probe
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ data: [{ id: 'phi4' }, { id: 'qwen2.5-math:7b' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const probe = await testLocalLlmConnection('http://localhost:11434/v1');
    assert.equal(probe.ok, true);
    assert.deepEqual(probe.models, ['phi4', 'qwen2.5-math:7b']);

    // 2. Test SSE streaming with split chunks + <think> tags
    const encoder = new TextEncoder();
    const sseChunks = [
      'data: {"choices":[{"delta":{"content":"<think>hidden</think>"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"Use Bayes "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"theorem."}}]}\n\ndata: [DONE]\n\n',
    ];
    globalThis.fetch = (async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const c of sseChunks) controller.enqueue(encoder.encode(c));
            controller.close();
          },
        }),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
      )) as typeof fetch;

    const partials: string[] = [];
    const streamed = await streamLocalLlmChat({
      config: saved,
      messages: [{ role: 'user', content: 'Hi' }],
      onToken: (t) => partials.push(t),
    });
    assert.equal(streamed.ok, true);
    if (streamed.ok) {
      assert.equal(streamed.text, 'Use Bayes theorem.');
    }
    assert.ok(partials.some((p) => p.includes('Use Bayes')));

    // 3. Test structured JSON extraction
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '<think>grading</think>{"verdict":"proven","critique":"Exact rule."}' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const jsonRes = await requestLocalLlmJson<{ verdict: string; critique: string }>({
      config: saved,
      messages: [{ role: 'user', content: 'Grade me' }],
    });
    assert.equal(jsonRes.ok, true);
    if (jsonRes.ok) {
      assert.equal(jsonRes.data.verdict, 'proven');
      assert.equal(jsonRes.data.critique, 'Exact rule.');
    }
  } finally {
    globalThis.fetch = origFetch;
    if (origWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = origWindow;
  }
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
  const kickoffHtml = renderToStaticMarkup(
    React.createElement(ProbabilityCramKickoffCard, { onConfirm: () => {} })
  );
  assert.match(kickoffHtml, /Full Day \(9h\)/);
  assert.match(kickoffHtml, /Compressed \(6h\)/);
  assert.match(kickoffHtml, /Emergency \(4h\)/);

  const breakHtml = renderToStaticMarkup(
    React.createElement(ProbabilityBreakInterstitial, {
      afterStageNumber: 2,
      takeaways: SIGNALS_CRAM_PACK.breakTakeaways,
      onFinishBreak: () => {},
    })
  );
  assert.match(breakHtml, /15:00/);
  assert.match(breakHtml, /Continue early/);

  const pulseHtml = renderToStaticMarkup(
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

  const nudgeHtml = renderToStaticMarkup(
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

  const stripHtml = renderToStaticMarkup(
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

  const localAiHtml = renderToStaticMarkup(React.createElement(LocalAiSettingsTab));
  assert.match(localAiHtml, /Test Local Connection/);
  assert.match(localAiHtml, /OLLAMA_ORIGINS/);
  assert.match(localAiHtml, /data-testid="local-ai-mode-local"/);
  assert.match(localAiHtml, /data-testid="local-ai-mode-offline"/);
  assert.doesNotMatch(localAiHtml, /data-testid="local-ai-mode-auto"/);
  assert.doesNotMatch(localAiHtml, /data-testid="local-ai-mode-server"/);
  assert.doesNotMatch(localAiHtml, /Server \/ Cloud/);
});

test('mathProgressMerge preserves masteryTier, confidence, and cram milestones across sync and backup', async () => {
  const { mergeMathCourseProgress, sanitizeMathProgressBundle } = await import('./mathProgressMerge.ts');

  const sanitized = sanitizeMathProgressBundle({
    probability: {
      activeModuleId: 'prob-m2',
      completedProblemIds: ['p1', 'p2'],
      passedTrapIds: ['t1'],
      attemptsByItemId: { p1: 2 },
      masteryTierByItemId: { p1: 'verified', p2: 'assisted', bad: 'hacked' },
      confidenceByItemId: { p1: 'solid', p2: 'guessed', bad: 'nope' },
      completedGuidedStageIds: ['stage-1'],
      clearedRecallStageIds: ['stage-3'],
      pulsedStageIds: ['stage-1'],
    },
  });
  assert.deepEqual(sanitized?.probability?.masteryTierByItemId, { p1: 'verified', p2: 'assisted' });
  assert.deepEqual(sanitized?.probability?.confidenceByItemId, { p1: 'solid', p2: 'guessed' });
  assert.deepEqual(sanitized?.probability?.completedGuidedStageIds, ['stage-1']);
  assert.deepEqual(sanitized?.probability?.clearedRecallStageIds, ['stage-3']);
  assert.deepEqual(sanitized?.probability?.pulsedStageIds, ['stage-1']);

  const merged = mergeMathCourseProgress(
    {
      activeModuleId: 'prob-m2',
      completedProblemIds: ['p1', 'p2'],
      passedTrapIds: ['t1'],
      attemptsByItemId: { p1: 3 },
      masteryTierByItemId: { p1: 'verified', p2: 'assisted' },
      confidenceByItemId: { p1: 'solid' },
      completedGuidedStageIds: ['stage-1'],
      clearedRecallStageIds: [],
      pulsedStageIds: ['stage-1'],
    },
    {
      activeModuleId: 'prob-m3',
      completedProblemIds: ['p1', 'p3'],
      passedTrapIds: ['t2'],
      attemptsByItemId: { p1: 1, p3: 2 },
      masteryTierByItemId: { p1: 'assisted', p2: 'verified', p3: 'assisted' },
      confidenceByItemId: { p1: 'shaky', p3: 'guessed' },
      completedGuidedStageIds: ['stage-2'],
      clearedRecallStageIds: ['stage-3'],
      pulsedStageIds: ['stage-2'],
    }
  );
  // Verified wins over assisted in both directions
  assert.deepEqual(merged?.masteryTierByItemId, { p1: 'verified', p2: 'verified', p3: 'assisted' });
  // Local self-rating overrides overlap while preserving cloud-only ratings
  assert.deepEqual(merged?.confidenceByItemId, { p1: 'solid', p3: 'guessed' });
  assert.deepEqual(merged?.completedGuidedStageIds, ['stage-1', 'stage-2']);
  assert.deepEqual(merged?.clearedRecallStageIds, ['stage-3']);
  assert.deepEqual(merged?.pulsedStageIds, ['stage-1', 'stage-2']);
});

test('socraticStepChecker scrubs final answer spoilers, evaluates steps offline, and SSR-renders MathSocraticStepCheck', async () => {
  const { evaluateMathStepOffline, scrubAnswerSpoiler } = await import('./socraticStepChecker.ts');
  const { MathSocraticStepCheck } = await import('../../components/math/MathSocraticStepCheck.tsx');
  const { PROBABILITY_MODULES } = await import('../../data/courses/probability/index.ts');

  const mod = PROBABILITY_MODULES[0];
  const prob = mod.problems[1]; // numeric probability/percent problem
  const scrubbed = scrubAnswerSpoiler(
    `Good setup! Next divide by P(+) to get 16.67% or 16.67.`,
    { kind: 'numeric', expected: 16.67, tolerance: 0.05, canonicalDisplay: '16.67%', scale: 'percent' }
  );
  assert.ok(!scrubbed.includes('16.67'));
  assert.match(scrubbed, /\[final value\]/);

  // Out-of-bounds probability intermediate expression triggers misconception
  const probScaleProblem = {
    ...prob,
    answerSpec: { kind: 'numeric' as const, expected: 0.25, tolerance: 0.01, canonicalDisplay: '0.25', scale: 'probability' as const },
  };
  const oob = evaluateMathStepOffline('1.45', mod, probScaleProblem);
  assert.equal(oob.verdict, 'misconception');
  assert.equal(oob.source, 'offline-heuristic');

  const validExpr = evaluateMathStepOffline('0.01 * 0.99', mod, probScaleProblem);
  assert.equal(validExpr.verdict, 'on-track');

  const html = renderToStaticMarkup(
    React.createElement(MathSocraticStepCheck, { module: mod, problem: prob, isOpen: true })
  );
  assert.match(html, /Socratic Step Check/);
  assert.match(html, /Preserves Verified Mastery/);
});

test('gradeFeynmanOffline and gradeFeynmanExplanation grade intuition offline and ProbabilityStagePulseCard degrades voice cleanly in SSR', async () => {
  const { gradeFeynmanOffline, gradeFeynmanExplanation } = await import('./socraticStepChecker.ts');
  const { ProbabilityStagePulseCard } = await import('../../components/math/ProbabilityStagePulseCard.tsx');

  const strong = gradeFeynmanOffline(
    'Poisson counts discrete events in an interval while Exponential measures continuous waiting time.',
    ['time', 'wait', 'count', 'event', 'continuous', 'discrete'],
    'Poisson counts discrete events; Exponential measures continuous waiting time.'
  );
  assert.equal(strong.strong, true);
  assert.equal(strong.source, 'instant-check');

  const weak = gradeFeynmanOffline(
    'They both use lambda.',
    ['time', 'wait', 'count', 'event'],
    'Poisson counts discrete events; Exponential measures continuous waiting time.'
  );
  assert.equal(weak.strong, false);

  // Offline / no-local-AI fallback resolves cleanly without throwing
  const asyncRes = await gradeFeynmanExplanation({
    answer: 'Bayes reverses the conditional probability using prior and posterior.',
    question: 'Bayes vs Total Probability?',
    modelAnswer: 'Total Probability sums forward; Bayes flips conditioning.',
    keywords: ['reverse', 'conditional', 'prior', 'posterior'],
    stageTitle: 'Probability Foundations',
  });
  assert.equal(asyncRes.strong, true);
  assert.equal(asyncRes.source, 'instant-check');

  // SSR has no window.SpeechRecognition: mic button must stay hidden without crashing
  const pulseHtml = renderToStaticMarkup(
    React.createElement(ProbabilityStagePulseCard, {
      stageNumber: 1,
      stageTitle: 'Probability Foundations',
      onRecordPulse: () => {},
      onAskCoach: () => {},
    })
  );
  assert.match(pulseHtml, /Type or speak your 1-sentence intuition/);
  assert.ok(!pulseHtml.includes('feynman-voice-mic-btn'));
});

test('audioChime global mute store, playTactileCue SSR safety, and AudioMuteToggleButton SSR render', async () => {
  const {
    isAudioMuted,
    setAudioMuted,
    toggleAudioMuted,
    playTactileCue,
    playNotificationChime,
  } = await import('../audioChime.ts');
  const { AudioMuteToggleButton } = await import('../../components/navigation/AudioMuteToggleButton.tsx');

  // SSR / Node environment: mute defaults false, calls never throw
  assert.equal(isAudioMuted(), false);
  setAudioMuted(true);
  assert.equal(isAudioMuted(), false); // no window in Node -> always false in SSR
  toggleAudioMuted();
  playTactileCue('pass');
  playTactileCue('timer-bell');
  playTactileCue('stage-unlock');
  playTactileCue('confidence');
  playNotificationChime('complete');

  const railHtml = renderToStaticMarkup(
    React.createElement(AudioMuteToggleButton, { variant: 'rail', collapsed: false })
  );
  assert.match(railHtml, /nav-rail-audio-mute-toggle/);
  assert.match(railHtml, /Sound On/);

  const topbarHtml = renderToStaticMarkup(
    React.createElement(AudioMuteToggleButton, { variant: 'topbar' })
  );
  assert.match(topbarHtml, /topbar-audio-mute-toggle/);
});

test('resolveSprintKeyAction handles pre-solve choices, post-solve 1/2/3 confidence, N/Enter advance, and kbd hints SSR', async () => {
  const { resolveSprintKeyAction } = await import('../../hooks/math/useMathLabKeyboardFlow.ts');
  const { MathMasteryConfidenceBar } = await import('../../components/math/MathMasteryConfidenceBar.tsx');
  const { MathTrapCheckPanel } = await import('../../components/math/MathTrapCheckPanel.tsx');
  const { PROBABILITY_MODULES } = await import('../../data/courses/probability/index.ts');

  // Pre-solve: 1-4 picks choice, Enter submits selected choice
  assert.deepEqual(
    resolveSprintKeyAction('2', {
      isSolved: false,
      canRateConfidence: true,
      canAdvance: true,
      choiceIds: ['a', 'b', 'c'],
      canSubmitChoice: false,
    }),
    { type: 'select-choice', choiceId: 'b' }
  );
  assert.deepEqual(
    resolveSprintKeyAction('Enter', {
      isSolved: false,
      canRateConfidence: true,
      canAdvance: true,
      choiceIds: ['a', 'b', 'c'],
      canSubmitChoice: true,
    }),
    { type: 'submit' }
  );
  // Pre-solve: N does not advance
  assert.equal(
    resolveSprintKeyAction('n', {
      isSolved: false,
      canRateConfidence: true,
      canAdvance: true,
      choiceIds: ['a', 'b'],
      canSubmitChoice: true,
    }),
    null
  );

  // Post-solve: 1/2/3 rates Guessed/Shaky/Solid, N and Enter advance
  const solvedState = {
    isSolved: true,
    canRateConfidence: true,
    canAdvance: true,
    choiceIds: ['a', 'b', 'c'],
    canSubmitChoice: true,
    canEscape: true,
  };
  assert.deepEqual(resolveSprintKeyAction('1', solvedState), { type: 'rate-confidence', rating: 'guessed' });
  assert.deepEqual(resolveSprintKeyAction('2', solvedState), { type: 'rate-confidence', rating: 'shaky' });
  assert.deepEqual(resolveSprintKeyAction('3', solvedState), { type: 'rate-confidence', rating: 'solid' });
  assert.deepEqual(resolveSprintKeyAction('n', solvedState), { type: 'next' });
  assert.deepEqual(resolveSprintKeyAction('Enter', solvedState), { type: 'next' });
  assert.deepEqual(resolveSprintKeyAction('Escape', solvedState), { type: 'escape' });

  // SSR kbd hints render cleanly in ConfidenceBar & TrapCheckPanel
  const confHtml = renderToStaticMarkup(
    React.createElement(MathMasteryConfidenceBar, {
      itemId: 'p1',
      tier: 'verified',
      onSoloRetry: () => {},
      onSetConfidence: () => {},
    })
  );
  assert.match(confHtml, /<kbd[^>]*>1<\/kbd>/);
  assert.match(confHtml, /<kbd[^>]*>3<\/kbd>/);

  const trapHtml = renderToStaticMarkup(
    React.createElement(MathTrapCheckPanel, {
      trap: PROBABILITY_MODULES[0].traps[0],
      selectedChoiceId: PROBABILITY_MODULES[0].traps[0].correctChoiceId,
      trapChecked: true,
      hasNextItem: true,
      onSelectChoice: () => {},
      onCheckTrap: () => {},
      onNextItem: () => {},
    })
  );
  assert.match(trapHtml, /<kbd[^>]*>N<\/kbd>/);
});

test('buildMathMentorContext packs active problem/errors/calibration cleanly, containsLatexMath detects formulas, and localLlmClient times out cleanly', async () => {
  const { buildMathMentorContext } = await import('./mathMentorContext.ts');
  const { containsLatexMath } = await import('../../components/guide/GuideChatMessageText.tsx');
  const { requestLocalLlmJson } = await import('../ai/localLlmClient.ts');
  const { getMathCourseSpec } = await import('../../data/courses/mathCourses.ts');

  const spec = getMathCourseSpec('probability');
  const mod = spec.modules[0];
  const prob = mod.problems[0];
  const ctx = buildMathMentorContext({
    courseId: 'probability',
    courseSpec: spec,
    activeModule: mod,
    activeItem: { kind: 'problem', problem: prob },
    progress: {
      activeModuleId: mod.id,
      completedProblemIds: [],
      passedTrapIds: [],
      attemptsByItemId: {},
      confidenceByItemId: { [prob.id]: 'solid', 'other-item': 'shaky' },
    },
    recentAttempts: [
      {
        courseId: 'probability',
        problemId: prob.id,
        passed: false,
        errorCode: 'complement-trap',
      },
    ],
    isCramMode: true,
  });

  assert.match(ctx, /Probability & Stochastics/);
  assert.match(ctx, /Active Problem/);
  assert.match(ctx, /DO NOT spoil final numeric value/);
  assert.match(ctx, /TopErrors: complement-trap×1/);
  assert.match(ctx, /overconfident-misses=1/);
  assert.ok(!ctx.includes('['), 'context must not contain [ or ] so chat bubble strips prefix cleanly');
  assert.ok(!ctx.includes(']'));

  assert.equal(containsLatexMath('Use $P(A \\mid B) = \\frac{P(B\\mid A)P(A)}{P(B)}$ here.'), true);
  assert.equal(containsLatexMath('Plain text with $50 price only'), false);

  // Timeout check: mock fetch that hangs until aborted
  const origFetch = globalThis.fetch;
  globalThis.fetch = ((_url: unknown, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        reject(err);
      });
    })) as typeof fetch;
  try {
    const res = await requestLocalLlmJson({
      config: { mode: 'local', baseUrl: 'http://127.0.0.1:11434/v1', model: 'test' },
      messages: [{ role: 'user', content: 'hi' }],
      timeoutMs: 30,
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.match(res.error, /timed out/i);
  } finally {
    globalThis.fetch = origFetch;
  }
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

  const html = renderToStaticMarkup(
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

test('Math Scratch Engine Phase 1: multi-line variables, ans, $1 refs, CDFs, complex phasors, and SSR render', async () => {
  const { evaluateScratchSheet } = await import('./scratch/scratchCalcEngine.ts');
  const { makeScratchKey, loadScratchDoc } = await import('./scratch/scratchStorage.ts');
  const { MathScratchEngine } = await import('../../components/math/scratch/MathScratchEngine.tsx');

  const probLines = evaluateScratchSheet(
    [
      '# Binomial + Poisson CDF check',
      'p = 0.25',
      'q = 1 - p',
      'binom_cdf(2, 5, p)',
      '1 - ans',
      '$2 + $3',
      'poisson_cdf(0, 2)',
      'geom_cdf(2, 0.5)',
    ].join('\n'),
    { isProbability: true }
  );
  assert.equal(probLines[0].status, 'comment');
  assert.equal(probLines[1].displayValue, '0.25');
  assert.equal(probLines[2].displayValue, '0.75');
  assert.equal(probLines[3].status, 'ok');
  assert.ok(Math.abs(Number(probLines[3].pasteValue) - 0.896484375) < 1e-4);
  assert.ok(Math.abs(Number(probLines[4].pasteValue) - (1 - 0.896484375)) < 1e-4);
  assert.equal(probLines[5].displayValue, '1');
  assert.ok(Math.abs(Number(probLines[6].pasteValue) - Math.exp(-2)) < 1e-4);
  assert.equal(probLines[7].displayValue, '0.75');

  const sigLines = evaluateScratchSheet('z1 = 3 + 4j\nz1 * 2', { isProbability: false });
  assert.equal(sigLines[0].status, 'ok');
  assert.equal(sigLines[1].status, 'ok');
  assert.match(sigLines[1].displayValue ?? '', /6\s*\+\s*8j/);

  const ieeeLines = evaluateScratchSheet('bias(8) - 2', { courseId: 'ieee754' });
  assert.equal(ieeeLines[0].status, 'ok');
  assert.equal(ieeeLines[0].displayValue, '125');
  assert.equal(ieeeLines[0].secondaryDisplay, '0x7D · 0b1111101');

  assert.equal(makeScratchKey('probability', 'prob-m1-p1'), 'probability:prob-m1-p1');
  assert.equal(makeScratchKey('probability', null), 'probability:__global__');
  assert.equal(loadScratchDoc('probability', 'prob-m1-p1').calcText, '');

  const html = renderToStaticMarkup(
    React.createElement(MathScratchEngine, {
      courseId: 'probability',
      activeItemId: 'prob-m1-p1',
      onUseResult: () => {},
    })
  );
  assert.match(html, /math-scratchpad/);
  assert.match(html, /math-scratchpad-input/);
  assert.match(html, /scratch-scope-problem/);
  assert.match(html, /scratch-calc-keypad/);
  assert.match(html, /Use in Answer/);

  const ieeeHtml = renderToStaticMarkup(
    React.createElement(MathScratchEngine, {
      courseId: 'ieee754',
      activeItemId: 'ieee-m1-p1',
      onUseResult: () => {},
    })
  );
  assert.match(ieeeHtml, /\+ Bias B/);
  assert.doesNotMatch(ieeeHtml, /Phasor Sum/);
});

test('Math Scratch Engine Phase 2: ScratchLatexNotepad normalizes bare LaTeX, renders live KaTeX preview, and respects noHintsMode', async () => {
  const { normalizeScratchLatexLine, ScratchLatexNotepad } = await import(
    '../../components/math/scratch/ScratchLatexNotepad.tsx'
  );

  assert.equal(normalizeScratchLatexLine('\\frac{1}{2}'), '$\\frac{1}{2}$');
  assert.equal(normalizeScratchLatexLine('Already $x^2$ wrapped'), 'Already $x^2$ wrapped');
  assert.equal(normalizeScratchLatexLine('Plain note'), 'Plain note');

  const html = renderToStaticMarkup(
    React.createElement(ScratchLatexNotepad, {
      courseId: 'probability',
      notesText: 'Step 1: $\\frac{P(B\\mid A)P(A)}{P(B)}$\n\\int_0^1 2x dx = 1',
      noHintsMode: false,
      onChangeNotes: () => {},
    })
  );
  assert.match(html, /scratch-latex-notepad/);
  assert.match(html, /scratch-check-step-0/);
  assert.match(html, /Check Step/);

  const examHtml = renderToStaticMarkup(
    React.createElement(ScratchLatexNotepad, {
      courseId: 'probability',
      notesText: '\\frac{1}{2}',
      noHintsMode: true,
      onChangeNotes: () => {},
    })
  );
  assert.ok(!examHtml.includes('scratch-check-step-0'), 'Check Step must be hidden during noHintsMode');
});

test('Math Scratch Engine Phase 3: Joint PMF moments/independence, Matrix power/det/inv, Markov stationary vector, and ScratchTablesLab SSR', async () => {
  const {
    analyzeJointPmfTable,
    matrixDeterminant,
    matrixInverse,
    matrixPower,
    solveMarkovStationary,
  } = await import('./scratch/scratchTablesEngine.ts');
  const { ScratchTablesLab } = await import('../../components/math/scratch/ScratchTablesLab.tsx');

  // Joint PMF: independent Bernoulli(0.5) x Bernoulli(0.5)
  const indep = analyzeJointPmfTable([0, 1], [0, 1], [
    [0.25, 0.25],
    [0.25, 0.25],
  ]);
  assert.equal(indep.isNormalized, true);
  assert.equal(indep.isIndependent, true);
  assert.ok(Math.abs(indep.meanX - 0.5) < 1e-6);
  assert.ok(Math.abs(indep.varX - 0.25) < 1e-6);
  assert.ok(Math.abs(indep.covXY) < 1e-6);

  // Matrix & Markov: P = [[0.7, 0.3], [0.4, 0.6]] -> det = 0.3, pi = [4/7, 3/7]
  const P = [
    [0.7, 0.3],
    [0.4, 0.6],
  ];
  assert.ok(Math.abs(matrixDeterminant(P) - 0.3) < 1e-9);
  const P2 = matrixPower(P, 2);
  assert.ok(Math.abs(P2[0][0] - 0.61) < 1e-9);
  const inv = matrixInverse(P);
  assert.ok(inv !== null && Math.abs(inv[0][0] - 2) < 1e-9);
  const st = solveMarkovStationary(P);
  assert.equal(st.ok, true);
  if (st.ok) {
    assert.ok(Math.abs(st.pi[0] - 4 / 7) < 1e-6);
    assert.ok(Math.abs(st.pi[1] - 3 / 7) < 1e-6);
  }

  const html = renderToStaticMarkup(React.createElement(ScratchTablesLab, { onUseResult: () => {} }));
  assert.match(html, /scratch-tables-lab/);
  assert.match(html, /Valid Joint PMF/);
  assert.match(html, /Cov\(X,Y\)/);
});

test('Math Scratch Engine Phase 4: Bayes Tree math, SVG diagram SSR, and Freehand Sketch canvas SSR', async () => {
  const { evaluateBayesTree } = await import('./scratch/bayesTreeMath.ts');
  const { ScratchDiagramsLab } = await import('../../components/math/scratch/ScratchDiagramsLab.tsx');
  const { ScratchFreehandCanvas } = await import('../../components/math/scratch/ScratchFreehandCanvas.tsx');

  const res = evaluateBayesTree([
    { label: 'D', priorStr: '0.01', likelihoodStr: '0.95' },
    { label: 'Dc', priorStr: '0.99', likelihoodStr: '0.05' },
  ]);
  assert.equal(res.priorsNormalized, true);
  assert.ok(Math.abs(res.totalProbB - 0.059) < 1e-6);
  assert.ok(res.branches[0].posteriorGivenB !== null);
  assert.ok(Math.abs(res.branches[0].posteriorGivenB! - 0.0095 / 0.059) < 1e-6);

  const diagHtml = renderToStaticMarkup(React.createElement(ScratchDiagramsLab, { onUseResult: () => {} }));
  assert.match(diagHtml, /scratch-diagrams-lab/);
  assert.match(diagHtml, /Bayes Tree/);
  assert.match(diagHtml, /P\(D\|B\)/);

  const canvasHtml = renderToStaticMarkup(React.createElement(ScratchFreehandCanvas));
  assert.match(canvasHtml, /scratch-freehand-canvas/);
  assert.match(canvasHtml, /<canvas/);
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
  const headerHtml = renderToStaticMarkup(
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

  const kickoffHtml = renderToStaticMarkup(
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
  const headerHtml = renderToStaticMarkup(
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

  const rushedHtml = renderToStaticMarkup(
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

  const headerHtml = renderToStaticMarkup(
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
  const overrunHtml = renderToStaticMarkup(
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

test('Signals Phase 1: db/mag/phase_deg/db2mag/alias/twiddle evaluators, unit-suffix verifier & no σ² bleed-over, DFT/Conv/ROC engine & SSR', async () => {
  const { evaluateScratchSheet } = await import('./scratch/scratchCalcEngine.ts');
  const { verifyMathProblemAnswer, stripTrailingUnitSuffix } = await import('./mathAnswerVerifier.ts');
  const {
    computeDft,
    computeLinearConvolution,
    computeCircularConvolution,
    analyzeRocPlane,
  } = await import('./scratch/signalsScratchEngine.ts');
  const { ScratchTablesLab } = await import('../../components/math/scratch/ScratchTablesLab.tsx');
  const { ScratchDiagramsLab } = await import('../../components/math/scratch/ScratchDiagramsLab.tsx');

  // 1) Signals Scratch Calc functions on complex variables and real inputs
  const calcLines = evaluateScratchSheet(
    [
      'H = 1 / (1 + 1j)',
      'db(H)',
      'mag(H)',
      'phase_deg(H)',
      'db2mag(-6.0206)',
      'alias(700, 1000)',
      'twiddle(4, 1)',
    ].join('\n'),
    { isProbability: false }
  );
  assert.equal(calcLines[0].status, 'ok');
  assert.ok(Math.abs(Number(calcLines[1].pasteValue) - (-3.0103)) < 1e-3);
  assert.equal(calcLines[1].secondaryDisplay, undefined); // scalar dB has no noisy polar angle
  assert.ok(Math.abs(Number(calcLines[2].pasteValue) - Math.SQRT1_2) < 1e-4);
  assert.ok(Math.abs(Number(calcLines[3].pasteValue) - (-45)) < 1e-4);
  assert.ok(Math.abs(Number(calcLines[4].pasteValue) - 0.5) < 1e-3);
  assert.equal(calcLines[5].displayValue, '300');
  assert.equal(calcLines[6].displayValue, '-j');

  // 2) Unit suffix stripping & no false σ² Probability bleed-over on Signals problems
  assert.equal(stripTrailingUnitSuffix('-3.01 dB').cleaned, '-3.01');
  assert.equal(stripTrailingUnitSuffix('45°').cleaned, '45');
  assert.equal(stripTrailingUnitSuffix('2.5 kHz').cleaned, '2.5');
  assert.equal(stripTrailingUnitSuffix('1.5 rad/s').cleaned, '1.5');

  const { SIGNALS_CRAM_PACK } = await import('../../data/courses/mathCramPacks.ts');
  const realSnsProblem = SIGNALS_CRAM_PACK.modules
    .flatMap((m) => m.problems)
    .find((p) => p.id === 'sns-m9-p3') ?? SIGNALS_CRAM_PACK.modules[0].problems[0];
  const snsProblem = {
    ...realSnsProblem,
    id: 'sns-m9-p3',
    answerSpec: {
      kind: 'numeric' as const,
      expected: Math.SQRT1_2,
      tolerance: 0.01,
      canonicalDisplay: '0.7071',
      scale: 'plain' as const,
    },
  };
  const passWithUnit = verifyMathProblemAnswer(
    {
      ...snsProblem,
      answerSpec: { ...snsProblem.answerSpec, expected: -3.01, canonicalDisplay: '-3.01 dB' },
    },
    '-3.01 dB'
  );
  assert.equal(passWithUnit.passed, true);

  const sqMiss = verifyMathProblemAnswer(snsProblem, '0.5');
  assert.equal(sqMiss.passed, false);
  assert.ok(!/variance|σ²/i.test(sqMiss.feedback), 'Signals problem must never show Probability variance bleed-over');
  assert.match(sqMiss.feedback, /\|H\|²|squared magnitude/i);

  // 3) DFT Parseval + Linear vs Circular Conv + ROC stability checker
  const dft = computeDft([1, 2, 3, 4]);
  assert.ok(Math.abs(dft.bins[0].re - 10) < 1e-9);
  assert.ok(Math.abs(dft.bins[1].re - (-2)) < 1e-9);
  assert.ok(Math.abs(dft.bins[1].im - 2) < 1e-9);
  assert.ok(Math.abs(dft.timeEnergy - dft.freqEnergyNormalized) < 1e-9);

  assert.deepEqual(computeLinearConvolution([1, 2, 1], [1, -1, 2]), [1, 1, 1, 3, 2]);
  assert.deepEqual(computeCircularConvolution([1, 2, 1], [1, -1, 2], 4), [3, 1, 1, 3]);
  assert.deepEqual(computeCircularConvolution([1, 2, 1], [1, -1, 2], 5), [1, 1, 1, 3, 2]);

  const zStripStable = analyzeRocPlane({ plane: 'z', rocMode: 'strip', pole1: 0.5, pole2: 2 });
  assert.equal(zStripStable.valid, true);
  assert.equal(zStripStable.isStable, true);
  assert.equal(zStripStable.isCausal, false);
  assert.match(zStripStable.rocText, /0\.5 < \|z\| < 2/);

  const sCausalUnstable = analyzeRocPlane({ plane: 's', rocMode: 'causal', pole1: -1, pole2: 0.5 });
  assert.equal(sCausalUnstable.isStable, false);
  assert.equal(sCausalUnstable.isCausal, true);

  // 4) Signals ScratchTablesLab & ScratchDiagramsLab courseId routing SSR
  const sigTablesHtml = renderToStaticMarkup(
    React.createElement(ScratchTablesLab, { courseId: 'signals-systems', onUseResult: () => {} })
  );
  assert.match(sigTablesHtml, /signals-tables-lab/);
  assert.match(sigTablesHtml, /N-pt DFT/);
  assert.ok(!sigTablesHtml.includes('Joint PMF'));

  const sigDiagHtml = renderToStaticMarkup(
    React.createElement(ScratchDiagramsLab, { courseId: 'signals-systems', onUseResult: () => {} })
  );
  assert.match(sigDiagHtml, /signals-roc-lab/);
  assert.match(sigDiagHtml, /s\/z ROC Plane/);
  assert.ok(!sigDiagHtml.includes('Bayes Tree'));
});

test('Signals Phase 2: 18-item Blitz, Stage 5 trap labels, FFT/sinc consistency, commonMistakes, and Cram visualizer tabs', async () => {
  const { SIGNALS_CRAM_STAGES } = await import('../../data/courses/signals/cramData.ts');
  const { SIGNALS_BLITZ_ITEMS, SIGNALS_GUIDED_STAGE_LESSONS } = await import(
    '../../data/courses/signals/cramLessonsData.ts'
  );
  const { ALL_SIGNALS_PROBLEMS } = await import('../../data/courses/signals/index.ts');
  const { verifyMathProblemAnswer } = await import('./mathAnswerVerifier.ts');
  const { ProbabilityGuidedStageLesson } = await import('../../components/math/ProbabilityGuidedStageLesson.tsx');

  // 1) 18 unique Blitz items with valid choices and unnormalized sinc in blitz-6
  assert.equal(SIGNALS_BLITZ_ITEMS.length, 18);
  const ids = new Set(SIGNALS_BLITZ_ITEMS.map((b) => b.id));
  assert.equal(ids.size, 18);
  for (const item of SIGNALS_BLITZ_ITEMS) {
    assert.ok(item.choices.includes(item.correctModel), `${item.id} must include correctModel in choices`);
  }
  const blitz6 = SIGNALS_BLITZ_ITEMS.find((b) => b.id === 'sns-blitz-6')!;
  assert.match(blitz6.formulaFallback, /sinc\(ωT \/ 2\)/);

  // 2) Stage 5 trap labels fixed & FFT 204.8x consistent
  const stage5Labels = SIGNALS_CRAM_STAGES[4].anchors.map((a) => a.label).join(' | ');
  assert.match(stage5Labels, /Bilateral Z-Transform ROC Ambiguity/);
  assert.match(stage5Labels, /Aliasing vs\. 24-Bit Quantization Noise/);
  assert.match(stage5Labels, /Impulse Sifting vs\. Time-Shifting/);

  const s4Tokens = SIGNALS_GUIDED_STAGE_LESSONS['sns-cram-s4'].decoderTokens.map((t) => t.examTrap).join(' ');
  assert.match(s4Tokens, /204\.8×/);
  assert.ok(!s4Tokens.includes('102×'));

  // 3) All 3 previously unmounted visualizers are wired into Cram Stages 3-4
  const mountedVis = new Set<string>();
  for (const lesson of Object.values(SIGNALS_GUIDED_STAGE_LESSONS)) {
    mountedVis.add(lesson.visualizerKind);
    lesson.visualizerTabs?.forEach((t) => mountedVis.add(t.kind));
  }
  assert.ok(mountedVis.has('sns-adc-sampling'));
  assert.ok(mountedVis.has('sns-laplace-splane'));
  assert.ok(mountedVis.has('sns-ctft-sinc'));

  const s3Html = renderToStaticMarkup(
    React.createElement(ProbabilityGuidedStageLesson, {
      stage: SIGNALS_CRAM_STAGES[2],
      lesson: SIGNALS_GUIDED_STAGE_LESSONS['sns-cram-s3'],
      firstAnchor: null,
      firstTrap: null,
      onBack: () => {},
      onLaunchAnchor: () => {},
      onLaunchTrap: () => {},
      onLaunchMock: () => {},
    })
  );
  assert.match(s3Html, /guided-lesson-visualizer-tabs/);
  assert.match(s3Html, /Nyquist &amp; ADC/);
  assert.match(s3Html, /Laplace s-Plane/);

  // 4) commonMistakes fire accurately on high-trap Signals problems
  const pFftSpeedup = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m11-p3')!;
  const speedupMistake = verifyMathProblemAnswer(pFftSpeedup, '102.4');
  assert.equal(speedupMistake.passed, false);
  assert.equal(speedupMistake.errorCode, 'common-trap');
  assert.match(speedupMistake.feedback, /204\.8×/);

  const pFftLen = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m11-p5')!;
  const lenMistake = verifyMathProblemAnswer(pFftLen, '128');
  assert.equal(lenMistake.passed, false);
  assert.equal(lenMistake.errorCode, 'common-trap');
  assert.match(lenMistake.feedback, /64-point FFT/);
});

test('Signals Phase 3: s-plane Strip & z-plane Annular ROC, Log-Frequency Asymptotic Bode math & SSR', async () => {
  const { evaluateSPlaneSystem, evaluateZPlaneSystem } = await import(
    '../visualizers/signalsDspMath.ts'
  );
  const { evaluateAsymptoticBode } = await import('../visualizers/bodeSketchMath.ts');
  const { DraggablePoleZeroBode } = await import(
    '../../components/visualizers/DraggablePoleZeroBode.tsx'
  );
  const { SignalsVisualizerBundle } = await import(
    '../../components/visualizers/SignalsVisualizerBundle.tsx'
  );

  // 1) z-plane annular ROC & s-plane strip ROC stability
  const zAnnStable = evaluateZPlaneSystem({
    radius: 0.6,
    angleDeg: 45,
    causal: false,
    zeroMode: 'none',
    rocMode: 'annular',
    outerRadius: 1.4,
  });
  assert.equal(zAnnStable.isBiboStable, true);
  assert.equal(zAnnStable.rocLabel, '0.60 < |z| < 1.40');

  const zAnnUnstable = evaluateZPlaneSystem({
    radius: 0.4,
    angleDeg: 45,
    causal: false,
    zeroMode: 'none',
    rocMode: 'annular',
    outerRadius: 0.85,
  });
  assert.equal(zAnnUnstable.isBiboStable, false);

  const sStripStable = evaluateSPlaneSystem({
    sigma0: -1.2,
    omega0: 2,
    rocMode: 'strip',
    secondSigma: 0.8,
  });
  assert.equal(sStripStable.isBiboStable, true);
  assert.equal(sStripStable.rocLabel, '-1.20 < Re(s) < 0.80');

  // 2) DraggablePoleZeroBode SSR exposes ROC mode buttons
  const zHtml = renderToStaticMarkup(React.createElement(DraggablePoleZeroBode, { domain: 'z' }));
  assert.match(zHtml, /zplane-roc-annular/);
  const sHtml = renderToStaticMarkup(React.createElement(DraggablePoleZeroBode, { domain: 's' }));
  assert.match(sHtml, /splane-roc-strip/);

  // 3) True Log-Frequency Asymptotic Bode math
  const rcBode = evaluateAsymptoticBode({
    gainDb: 0,
    originOrder: 0,
    hasRealPole: true,
    realPoleOmega: 10,
    hasRealZero: false,
    realZeroOmega: 1,
    hasSecondOrder: false,
    omegaN: 20,
    zeta: 0.5,
  });
  assert.equal(rcBode.highFreqSlopeDbPerDec, -20);
  assert.ok(rcBode.cutoff3DbOmega !== null && Math.abs(rcBode.cutoff3DbOmega - 10) < 0.3);
  assert.ok(rcBode.phaseAtCutoffDeg !== null && Math.abs(rcBode.phaseAtCutoffDeg - (-45)) < 1.5);

  const rlcBode = evaluateAsymptoticBode({
    gainDb: 0,
    originOrder: 0,
    hasRealPole: false,
    realPoleOmega: 10,
    hasRealZero: false,
    realZeroOmega: 1,
    hasSecondOrder: true,
    omegaN: 20,
    zeta: 0.25,
  });
  assert.equal(rlcBode.highFreqSlopeDbPerDec, -40);
  assert.ok(rlcBode.resonantPeakDb !== null && rlcBode.resonantPeakDb > 6);

  // 4) SignalsVisualizerBundle defaults to Harmonics on sns-fourier-filter and opens AsymptoticBodeLab on Bode problems
  const bundleHtml = renderToStaticMarkup(
    React.createElement(SignalsVisualizerBundle, { kind: 'sns-fourier-filter' })
  );
  assert.match(bundleHtml, /sns-m9-tab-bode/);
  assert.match(bundleHtml, /sns-m9-tab-harmonics/);
  const bodeBundleHtml = renderToStaticMarkup(
    React.createElement(SignalsVisualizerBundle, {
      kind: 'sns-fourier-filter',
      activeProblem: {
        id: 'sns-m9-bode-test',
        moduleId: 'sns-m9',
        stepNumber: 1,
        title: 'RC Bode Cutoff',
        category: 'guided',
        prompt: 'Find the Bode magnitude slope in dB/decade above the cutoff frequency.',
        formulaHint: '20 log10 |H|',
        inputLabel: 'Slope',
        inputPlaceholder: '-20',
        answerSpec: { kind: 'numeric', expected: -20, tolerance: 0.1, canonicalDisplay: '-20' },
        derivationSteps: ['First-order pole rolls off at -20 dB/decade.'],
        takeaway: '-20 dB/decade per pole.',
      },
    })
  );
  assert.match(bodeBundleHtml, /asymptotic-bode-lab/);
});

test('Signals Phase 4: Spectral-Replica ADC, Window/Zero-Pad DFT/FFT SSR, and FVT RHP / Folding / Parseval / AM / Direct Form I-II items', async () => {
  const { AdcSamplingVisualizer } = await import('../../components/math/SignalsCoreVisualizers.tsx');
  const { DftFftVisualizer } = await import('../../components/math/SignalsTransformVisualizers.tsx');
  const { ALL_SIGNALS_PROBLEMS, ALL_SIGNALS_TRAPS } = await import('../../data/courses/signals/index.ts');
  const { verifyMathProblemAnswer } = await import('./mathAnswerVerifier.ts');

  // 1) Upgraded visualizers render new mode tabs cleanly
  const adcHtml = renderToStaticMarkup(React.createElement(AdcSamplingVisualizer));
  assert.match(adcHtml, /adc-tab-replicas/);
  assert.match(adcHtml, /Spectral Replicas/);

  const dftHtml = renderToStaticMarkup(React.createElement(DftFftVisualizer));
  assert.match(dftHtml, /dft-tab-leakage/);
  assert.match(dftHtml, /Window &amp; Zero-Pad/);

  // 2) New high-yield traps exist and are valid
  const directFormTrap = ALL_SIGNALS_TRAPS.find((t) => t.id === 'sns-m3-t3');
  const fvtRhpTrap = ALL_SIGNALS_TRAPS.find((t) => t.id === 'sns-m7-t3');
  assert.ok(directFormTrap, 'sns-m3-t3 Direct Form I/II trap must exist');
  assert.ok(fvtRhpTrap, 'sns-m7-t3 FVT RHP pole trap must exist');

  // 3) New high-yield problems pass with unit suffixes and catch commonMistakes
  const pFold = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m6-p4')!;
  assert.equal(verifyMathProblemAnswer(pFold, '300 Hz').passed, true);
  assert.equal(verifyMathProblemAnswer(pFold, '700').errorCode, 'common-trap');

  const pParseval = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m9-p5')!;
  assert.equal(verifyMathProblemAnswer(pParseval, '9').passed, true);
  assert.equal(verifyMathProblemAnswer(pParseval, '6.5').errorCode, 'common-trap');

  const pAm = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m10-p4')!;
  assert.equal(verifyMathProblemAnswer(pAm, '104 kHz').passed, true);
  assert.equal(verifyMathProblemAnswer(pAm, '96').errorCode, 'common-trap');
});

test('Cram Phase 1 bug fixes: Stage 5 budget cap, BKT calibration preservation, and KaTeX multi-char subscript & ALL_CAPS guard', async () => {
  const { computeDynamicStageBudgets } = await import('./cramDiagnosticEngine.ts');
  const { markConceptTaughtInStore, recordBktAttemptInStore } = await import('./cramBktMastery.ts');
  const { mathExpressionToLatex } = await import('./mathExpressionLatex.ts');
  const { tokenizeMathInlineText } = await import('../../components/math/MathInlineText.tsx');

  // 1) Stage 5 budget must never balloon to 400m when Stages 1-4 finish fast
  const now = Date.now();
  const budgets = computeDynamicStageBudgets({
    baseStageMinutes: { 1: 90, 2: 90, 3: 90, 4: 90, 5: 120 },
    stagePlacements: { 1: 'full-guided', 2: 'full-guided', 3: 'full-guided', 4: 'full-guided', 5: 'full-guided' },
    stageCompletedPctByNum: { 1: 100, 2: 100, 3: 100, 4: 100, 5: 0 },
    stageElapsedMs: { 1: 600_000, 2: 600_000, 3: 600_000, 4: 600_000, 5: 180_000 },
    sessionStartMs: now - 30 * 60_000,
    targetFinishMs: now + 8 * 3_600_000,
    nowMs: now,
  });
  assert.ok(budgets[5] <= 180, `Expected Stage 5 budget <= 180m, got ${budgets[5]}m`);

  // 2) BKT updates preserve calibrationByCourse
  const baseStore = {
    version: 1 as const,
    byConceptId: {},
    calibrationByCourse: { microprocessor: { lastRunMs: 12345 } } as Record<string, unknown>,
  };
  const taught = markConceptTaughtInStore(baseStore as never, 'mp-m4-flash-comp', 'mp-cram-s5');
  assert.ok((taught as unknown as { calibrationByCourse?: unknown }).calibrationByCourse);
  const attempted = recordBktAttemptInStore(taught, {
    conceptId: 'mp-m4-flash-comp',
    stageId: 'mp-cram-s5',
    isCorrect: true,
    isNumericInput: true,
  });
  assert.ok((attempted as unknown as { calibrationByCourse?: unknown }).calibrationByCourse);

  // 3) Multi-char subscripts & superscripts auto-brace cleanly; ALL_CAPS register names stay plain text
  assert.match(mathExpressionToLatex('N_comp = 2^M - 1'), /N_\{\\mathrm\{comp\}\}/);
  assert.match(mathExpressionToLatex('V_in'), /V_\{\\mathrm\{in\}\}/);
  assert.match(mathExpressionToLatex('2^-149'), /2\^\{-149\}/);
  const segs = tokenizeMathInlineText('Set GPIO_ENABLE_REG and IRAM_ATTR before N_comp.');
  assert.equal(segs.some((s) => s.kind === 'math' && s.value === 'GPIO_ENABLE_REG'), false);
  assert.equal(segs.some((s) => s.kind === 'math' && s.value === 'IRAM_ATTR'), false);
  assert.equal(segs.some((s) => s.kind === 'math' && s.value === 'N_comp'), true);
});

test('Phase 2 Calculator Shift-Block & Smart-Parentheses: mathInputEditor, bitwise/cbrt/hypot evaluator, EL3012 hex readout & SSR', async () => {
  const { applyMathEdit } = await import('./mathInputEditor.ts');
  const { evaluateMathExpression } = await import('./safeMathEvaluator.ts');
  const { evaluateScratchSheet } = await import('./scratch/scratchCalcEngine.ts');
  const { ScratchCalculatorTab } = await import('../../components/math/scratch/ScratchCalculatorTab.tsx');
  const { MathExpressionInput } = await import('../../components/math/MathExpressionInput.tsx');

  // 1) Smart wrap & fraction & backspace & CE/AC
  const wrapped = applyMathEdit('3 + 4', 0, 5, { kind: 'wrap', open: '(', close: ')' });
  assert.equal(wrapped.value, '(3 + 4)');
  assert.equal(wrapped.nextStart, 7);

  const emptyParens = applyMathEdit('2*', 2, 2, { kind: 'wrap', open: '(', close: ')' });
  assert.equal(emptyParens.value, '2*()');
  assert.equal(emptyParens.nextStart, 3);

  const deletedPair = applyMathEdit('2*()', 3, 3, { kind: 'backspace' });
  assert.equal(deletedPair.value, '2*');

  const fracSel = applyMathEdit('a + b', 0, 5, { kind: 'fraction' });
  assert.equal(fracSel.value, '(a + b)/');

  const clearLine = applyMathEdit('x = 2\ny = 9', 8, 8, { kind: 'clear-line' });
  assert.equal(clearLine.value, 'x = 2\n');

  // 2) Evaluator bitwise shifts, bitand/bitor, cbrt, hypot + EL3012 0x/0b readout
  const shlRes = evaluateMathExpression('(1 << 2) + (1 << 5)');
  assert.equal(shlRes.ok && shlRes.value, 36);
  const shrRes = evaluateMathExpression('64 >> 2');
  assert.equal(shrRes.ok && shrRes.value, 16);
  const bitRes = evaluateMathExpression('bitor(4, 32) + bitand(0x0F, 0x3A) + cbrt(27) + hypot(3, 4)');
  assert.equal(bitRes.ok && bitRes.value, 36 + 10 + 3 + 5);

  const mpSheet = evaluateScratchSheet('1 << 5', { courseId: 'microprocessor' });
  assert.equal(mpSheet[0].status, 'ok');
  assert.equal(mpSheet[0].displayValue, '32');
  assert.match(mpSheet[0].secondaryDisplay ?? '', /0x20.*0b100000/);

  // 3) SSR render of dual-layer keypad & MathExpressionInput symbol bar
  const calcHtml = renderToStaticMarkup(
    React.createElement(ScratchCalculatorTab, {
      courseId: 'microprocessor',
      calcText: '1 << 5',
      onChangeCalcText: () => {},
    })
  );
  assert.match(calcHtml, /calc-key-shift/);
  assert.match(calcHtml, /calc-key-parens/);
  assert.match(calcHtml, /calc-key-frac/);

  const inputHtml = renderToStaticMarkup(
    React.createElement(MathExpressionInput, {
      value: '(3+4)/2',
      onChange: () => {},
    })
  );
  assert.match(inputHtml, /math-expression-symbol-bar/);
});

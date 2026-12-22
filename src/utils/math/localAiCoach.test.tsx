import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderHtml } from '../../testUtils/ssrRender.ts';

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

  const html = renderHtml(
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
  const pulseHtml = renderHtml(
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

  const railHtml = renderHtml(
    React.createElement(AudioMuteToggleButton, { variant: 'rail', collapsed: false })
  );
  assert.match(railHtml, /nav-rail-audio-mute-toggle/);
  assert.match(railHtml, /Sound On/);

  const topbarHtml = renderHtml(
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
  const confHtml = renderHtml(
    React.createElement(MathMasteryConfidenceBar, {
      itemId: 'p1',
      tier: 'verified',
      onSoloRetry: () => {},
      onSetConfidence: () => {},
    })
  );
  assert.match(confHtml, /<kbd[^>]*>1<\/kbd>/);
  assert.match(confHtml, /<kbd[^>]*>3<\/kbd>/);

  const trapHtml = renderHtml(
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

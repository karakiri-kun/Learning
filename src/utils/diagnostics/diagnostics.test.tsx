import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { verifyMathProblemAnswer } from '../math/mathAnswerVerifier.ts';
import { buildMetacognitiveDiagnostics } from './metacognitiveDiagnostics.ts';
import { DiagnosticsInsightsStrip } from '../../components/retention/DiagnosticsInsightsStrip.tsx';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import type { MathProblem } from '../../types/course.ts';

test('mathAnswerVerifier emits structured errorCodes for complement, sign-flip, var-vs-sd, and unit-scale misses', () => {
  const baseProblem = PROBABILITY_MODULES[0].problems[0];
  const probProblem: MathProblem = {
    ...baseProblem,
    id: 'test-p1',
    answerSpec: { kind: 'numeric', expected: 0.25, tolerance: 0.005, canonicalDisplay: '0.25', scale: 'probability' },
  };
  assert.equal(verifyMathProblemAnswer(probProblem, '0.75').errorCode, 'complement');
  assert.equal(verifyMathProblemAnswer(probProblem, '25').errorCode, 'unit-scale');
  assert.equal(verifyMathProblemAnswer(probProblem, '0.25').errorCode, undefined);

  const plainProblem: MathProblem = {
    ...probProblem,
    id: 'test-p2',
    answerSpec: { kind: 'numeric', expected: 4, tolerance: 0.01, canonicalDisplay: '4', scale: 'plain' },
  };
  assert.equal(verifyMathProblemAnswer(plainProblem, '-4').errorCode, 'sign-flip');
  assert.equal(verifyMathProblemAnswer(plainProblem, '16').errorCode, 'var-vs-sd');
});

test('buildMetacognitiveDiagnostics aggregates Error Taxonomy, 7-Day Focus Health, Mock Trends, and SSR-renders', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const snapshot = buildMetacognitiveDiagnostics({
    nowMs: now,
    attempts: [
      { id: '1', courseId: 'probability', problemId: 'p1', microSkillId: 'kc1', modality: 'math-problem', lessonId: 1, passed: false, durationMs: 5000, errorCode: 'complement', createdAtMs: now - 1000 },
      { id: '2', courseId: 'probability', problemId: 'p2', microSkillId: 'kc2', modality: 'math-problem', lessonId: 2, passed: false, durationMs: 5000, errorCode: 'complement', createdAtMs: now - 2000 },
      { id: '3', courseId: 'probability', problemId: 'p3', microSkillId: 'kc3', modality: 'math-problem', lessonId: 3, passed: false, durationMs: 5000, errorCode: 'sign-flip', createdAtMs: now - 3000 },
      { id: '4', courseId: 'probability', problemId: 'p4', microSkillId: 'kc4', modality: 'math-problem', lessonId: 4, passed: true, durationMs: 5000, createdAtMs: now - 4000 },
    ],
    driftLog: [
      { at: now - 3_600_000, awaySeconds: 120, reason: 'looking-up-notes' },
      { at: now - 7_200_000, awaySeconds: 60, reason: 'looking-up-notes' },
      { at: now - 20 * 86_400_000, awaySeconds: 300, reason: 'got-distracted' }, // older than 7d -> excluded
    ],
    mockHistory: [
      { id: 'm1', courseId: 'probability', finishedAt: now - 86_400_000, examSize: 6, passed: 4, total: 6, scorePct: 67, weakModuleIds: ['prob-m2'], missedItemIds: ['p2'], skippedItemIds: [] },
      { id: 'm2', courseId: 'probability', finishedAt: now - 3_600_000, examSize: 6, passed: 5, total: 6, scorePct: 83, weakModuleIds: ['prob-m2'], missedItemIds: ['p2'], skippedItemIds: [] },
    ],
  });

  assert.equal(snapshot.totalFailedAttempts, 3);
  assert.equal(snapshot.errorTaxonomy[0].code, 'complement');
  assert.equal(snapshot.errorTaxonomy[0].sharePct, 67);
  assert.equal(snapshot.focusHealth.driftCount7d, 2);
  assert.equal(snapshot.focusHealth.totalAwayMinutes7d, 3);
  assert.match(snapshot.focusHealth.coachingTip, /Looking up notes/);
  assert.equal(snapshot.mockTrend.totalRuns, 2);
  assert.equal(snapshot.mockTrend.latestScorePct, 83);
  assert.equal(snapshot.mockTrend.deltaFromPrevPct, 16);
  assert.equal(snapshot.mockTrend.topWeakModuleId, 'prob-m2');

  const html = renderToStaticMarkup(React.createElement(DiagnosticsInsightsStrip, { snapshot }));
  assert.match(html, /Why You Lose Points/);
  assert.match(html, /Complement Trap/);
  assert.match(html, /7-Day Focus Health/);
  assert.match(html, /83%/);
});

test('Phase 2: buildSurgicalDrillSet ranks Illusion of Competence > Mock Miss > Assisted and SurgicalDrillModal SSR-renders', async () => {
  const { buildSurgicalDrillSet } = await import('./surgicalDrillEngine.ts');
  const { SurgicalDrillModal } = await import('../../components/retention/SurgicalDrillModal.tsx');

  const p1 = PROBABILITY_MODULES[0].problems[0].id;
  const p2 = PROBABILITY_MODULES[0].problems[1].id;
  const p3 = PROBABILITY_MODULES[1].problems[0].id;
  const now = Date.parse('2026-12-10T12:00:00Z');

  const items = buildSurgicalDrillSet({
    nowMs: now,
    courseFilter: 'probability',
    limit: 5,
    deck: {
      [`probability:${p1}`]: { s: 1, d: 7.6, last: now - 3 * 86_400_000, due: now - 86_400_000, r: 3, l: 2, st: 3 },
      [`probability:${p3}`]: { s: 5, d: 5.0, last: now - 86_400_000, due: now + 4 * 86_400_000, r: 2, l: 0, st: 2 },
    },
    probabilityProgress: {
      activeModuleId: 'prob-m1',
      completedProblemIds: [p1, p3],
      passedTrapIds: [],
      attemptsByItemId: { [p1]: 2, [p3]: 1 },
      masteryTierByItemId: { [p1]: 'verified', [p3]: 'assisted' },
      confidenceByItemId: { [p1]: 'solid' },
    },
    mockHistory: [
      { id: 'm1', courseId: 'probability', finishedAt: now - 3_600_000, examSize: 6, passed: 5, total: 6, scorePct: 83, weakModuleIds: ['prob-m1'], missedItemIds: [p2], skippedItemIds: [] },
    ],
  });

  assert.equal(items.length, 5);
  assert.equal(items[0].itemId, p1);
  assert.equal(items[0].reasonBadge, 'Illusion of Competence');
  assert.ok(items.some((it) => it.itemId === p2 && it.reasonBadge === 'Mock Exam Miss'));

  const modalHtml = renderToStaticMarkup(
    React.createElement(SurgicalDrillModal, {
      isOpen: true,
      items,
      onGraduateItem: () => {},
      onClose: () => {},
    })
  );
  assert.match(modalHtml, /5-Question Weak-Spot Drill/);
  assert.match(modalHtml, /No Hints/);
  assert.match(modalHtml, /Illusion of Competence/);
});

test('Phase 3: buildPrintableCribSheetHtml renders real KaTeX markup and Diagnostics Hub exposes Surgical Drill', async () => {
  const { buildPersonalizedCribSheet, buildPrintableCribSheetHtml } = await import('../fsrs/fsrsCribSheet.ts');
  const { CalibrationCribModal } = await import('../../components/retention/CalibrationCribModal.tsx');

  const p1 = PROBABILITY_MODULES[0].problems[0].id;
  const now = Date.parse('2026-12-10T12:00:00Z');
  const deck = {
    [`probability:${p1}`]: { s: 1, d: 7.5, last: now - 2 * 86_400_000, due: now - 86_400_000, r: 2, l: 1, st: 3 as const },
  };
  const sheet = buildPersonalizedCribSheet({ deck, nowMs: now });
  const html = buildPrintableCribSheetHtml(sheet);
  assert.match(html, /class="katex"/);
  assert.match(html, /class="math-expr"/);

  const hubHtml = renderToStaticMarkup(
    React.createElement(CalibrationCribModal, {
      isOpen: true,
      initialTab: 'calibration',
      deck,
      onClose: () => {},
      onLaunchReviewItem: () => {},
      onLaunchSurgicalDrill: () => {},
    })
  );
  assert.match(hubHtml, /5-Question Weak-Spot Drill/);
  assert.match(hubHtml, /Why You Lose Points/);
});

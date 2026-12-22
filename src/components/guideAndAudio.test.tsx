import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { FocusAudioContext } from '../context/focusAudioContext';
import { TopicModeHeader } from './navigation/TopicModeHeader';
import { noop, renderHtml } from '../testUtils/ssrRender';

test('i18n EN/ID dictionary has 100% key parity, localizes courses/AI prompts, and LanguageToggleButton SSR-renders cleanly', async () => {
  const { EN_TRANSLATIONS, ID_TRANSLATIONS } = await import('../utils/i18nTranslations.ts');
  const {
    getAiLanguageDirective,
    getLocalizedCourseText,
    getUiLanguage,
    setUiLanguage,
    toggleUiLanguage,
    translate,
  } = await import('../utils/i18n.ts');
  const { LanguageToggleButton } = await import('./navigation/LanguageToggleButton.tsx');
  const { COURSE_CATALOG } = await import('../data/courseCatalog.ts');

  const enKeys = Object.keys(EN_TRANSLATIONS) as Array<keyof typeof EN_TRANSLATIONS>;
  const idKeys = Object.keys(ID_TRANSLATIONS);
  assert.equal(idKeys.length, enKeys.length, 'EN and ID dictionaries must have identical key count');
  for (const key of enKeys) {
    assert.ok(
      typeof ID_TRANSLATIONS[key] === 'string' && ID_TRANSLATIONS[key].trim().length > 0,
      `Missing Indonesian translation for key "${key}"`
    );
  }

  setUiLanguage('en');
  assert.equal(getUiLanguage(), 'en');
  assert.equal(translate('nav.studyPlan', 'en'), 'Study Plan');
  assert.equal(translate('home.dueCount', 'id', { count: 4 }), '4 perlu diulas');
  assert.equal(getAiLanguageDirective('en'), '');
  assert.match(getAiLanguageDirective('id'), /Bahasa Indonesia/);

  assert.equal(toggleUiLanguage(), 'id');
  assert.equal(getUiLanguage(), 'id');
  for (const course of COURSE_CATALOG) {
    const localized = getLocalizedCourseText(course, 'id');
    assert.ok(localized.title.trim().length > 0);
    assert.ok(localized.shortTitle.trim().length > 0);
  }

  const topbarHtml = renderHtml(
    React.createElement(LanguageToggleButton, { variant: 'topbar' })
  );
  assert.match(topbarHtml, /data-testid="topbar-language-toggle"/);

  const segmentedHtml = renderHtml(
    React.createElement(LanguageToggleButton, { variant: 'segmented' })
  );
  assert.match(segmentedHtml, /Bahasa Indonesia/);
  assert.match(segmentedHtml, /English/);

  setUiLanguage('en');
  assert.equal(getUiLanguage(), 'en');
});

test('Check [12] Course & Foundation Invariants pass cleanly (bit/fraction exponents, mission solvability, catalog parity, zero raw markdown leaks)', async () => {
  const { auditCourseAndFoundationInvariants } = await import(
    '../../scripts/doctor/courseAndFoundationAudit.ts'
  );
  const { decodeUint8Binary, decodeBinaryFraction } = await import(
    '../utils/math/foundationsEngine.ts'
  );

  const uint8 = decodeUint8Binary(170);
  assert.deepEqual(
    uint8.bits.map((b) => b.exponent),
    [7, 6, 5, 4, 3, 2, 1, 0]
  );
  for (const bit of uint8.bits) {
    assert.equal(2 ** bit.exponent, bit.weight);
  }

  const frac = decodeBinaryFraction(0b110000);
  assert.deepEqual(
    frac.bits.map((b) => b.exponent),
    [-1, -2, -3, -4, -5, -6]
  );
  for (const bit of frac.bits) {
    assert.ok(Math.abs(2 ** bit.exponent - bit.decimalValue) < 1e-12);
  }

  const issues = auditCourseAndFoundationInvariants(process.cwd());
  assert.deepEqual(issues, [], `Expected 0 invariant issues, got:\n${issues.join('\n')}`);
});

test('LessonDiscoveryBar and MathProblemFeedbackBanner keep primary forward CTAs right-pinned with long copy', async () => {
  const { LessonDiscoveryBar } = await import('./math/LessonDiscoveryBar');
  const { MathProblemFeedbackBanner } = await import('./math/MathProblemFeedbackBanner');

  const longAha =
    'Aha! You constructed an exact IEEE 754 representation with sign, biased exponent, and normalized significand so every bit contributes directly to the final decoded value across the entire dynamic range.';
  const discoveryHtml = renderHtml(
    React.createElement(LessonDiscoveryBar, {
      totalMissions: 3,
      missionIdx: 0,
      missionSolved: true,
      allComplete: false,
      prompt: 'Match the target value.',
      ahaText: longAha,
      completeText: 'All discoveries complete.',
      onReveal: noop,
      onAdvance: noop,
      onReplay: noop,
    })
  );
  assert.match(discoveryHtml, /data-testid="lesson-mission-aha"[^>]*class="[^"]*flex-col sm:flex-row/);
  assert.doesNotMatch(discoveryHtml, /data-testid="lesson-mission-aha"[^>]*class="[^"]*flex-wrap/);
  assert.match(discoveryHtml, /class="[^"]*flex-1 min-w-0/);
  assert.match(
    discoveryHtml,
    /data-testid="lesson-mission-next-btn"[^>]*class="[^"]*shrink-0 self-end sm:self-center/
  );

  const feedbackHtml = renderHtml(
    React.createElement(MathProblemFeedbackBanner, {
      verification: {
        passed: true,
        feedback:
          'Exact match! Your probability derivation correctly accounts for the base rate, sensitivity, and false-positive rate across the entire sample space without dropping any conditioning term.',
      },
      itemId: 'prob-m1-p1',
      itemTitle: 'Bayes Update',
      tier: 'verified',
      hasProceduralFamily: false,
      hasNextItem: true,
      onGenerateVariation: noop,
      onNextItem: noop,
      onSoloRetry: noop,
    })
  );
  assert.match(feedbackHtml, /class="flex flex-col sm:flex-row sm:items-center justify-between[^"]*"/);
  assert.doesNotMatch(feedbackHtml, /class="flex flex-col sm:flex-row[^"]*flex-wrap/);
  assert.match(feedbackHtml, /class="flex items-start gap-1\.5 min-w-0 flex-1"/);
  assert.match(feedbackHtml, /shrink-0 self-end sm:self-center/);
  assert.match(feedbackHtml, /data-testid="math-next-item-btn"/);
});

test('TopicModeHeader renders Focus Audio trigger only inside FocusAudioContext.Provider', () => {
  const unwrappedHtml = renderHtml(
    React.createElement(TopicModeHeader, {
      mode: 'lesson',
      onSelectMode: noop,
      topicLabel: 'Bayes Rule',
    })
  );
  assert.doesNotMatch(unwrappedHtml, /data-testid="topic-mode-focus-audio-btn"/);

  const wrappedHtml = renderHtml(
    React.createElement(
      FocusAudioContext.Provider,
      { value: { isOpen: true, isActive: true, onToggle: noop } },
      React.createElement(TopicModeHeader, {
        mode: 'problem',
        onSelectMode: noop,
        topicLabel: 'Bayes Rule',
      })
    )
  );
  assert.match(wrappedHtml, /data-testid="topic-mode-focus-audio-btn"/);
  assert.match(wrappedHtml, /aria-pressed="true"/);
  assert.match(wrappedHtml, /rounded-full/);
});

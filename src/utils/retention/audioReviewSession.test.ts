import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { AudioFsrsReviewModal } from '../../components/retention/AudioFsrsReviewModal.tsx';
import { noop, renderHtml, stripHtmlTags } from '../../testUtils/ssrRender.ts';
import type { CourseId } from '../../types/course.ts';
import type { FsrsReviewQueueItem } from '../../types/fsrs.ts';
import {
  cleanTextForSpeech,
  formatCardForSpeech,
  parseVoiceRatingCommand,
  resolveSpeechLocale,
  THINK_PAUSE_OPTIONS,
} from './audioReviewSession.ts';

function makeCard(courseId: CourseId, title: string, subtitle: string): FsrsReviewQueueItem {
  const now = 1_750_000_000_000;
  return {
    cardKey: `${courseId}:item-1`,
    courseId,
    itemId: 'item-1',
    title,
    subtitle,
    card: { s: 2, d: 5, due: now - 1000, last: now - 86_400_000, r: 2, l: 0, st: 2 },
    retrievability: 0.72,
    retrievabilityPct: 72,
    isDue: true,
    overdueDays: 1,
    statusLabel: 'Overdue 1d',
  };
}

test('THINK_PAUSE_OPTIONS exposes 3, 5, and 8 second presets', () => {
  assert.deepEqual([...THINK_PAUSE_OPTIONS], [3, 5, 8]);
});

test('resolveSpeechLocale returns de-DE for german-reading and en-US for STEM/Rust courses', () => {
  assert.equal(resolveSpeechLocale('german-reading'), 'de-DE');
  const enCourses: CourseId[] = [
    'rust',
    'probability',
    'signals-systems',
    'linear-algebra',
    'engineering-math',
    'ieee754',
    'microprocessor',
  ];
  for (const id of enCourses) {
    assert.equal(resolveSpeechLocale(id), 'en-US');
  }
});

test('formatCardForSpeech cleans LaTeX fractions, sqrt, exponents, and raw markdown', () => {
  const formatted = formatCardForSpeech({
    courseId: 'probability',
    title: '**Compute** $\\frac{a}{b} + \\sqrt{x} + y^2$',
    subtitle: 'Use `Bayes` [theorem](https://example.com) with $$\\sigma^2 = \\frac{1}{n}$$',
  });

  assert.equal(formatted.locale, 'en-US');
  assert.equal(formatted.promptSpeech, 'Compute a over b + square root of x + y squared');
  assert.equal(formatted.answerSpeech, 'Use Bayes theorem with sigma squared = 1 over n');
  assert.ok(!formatted.promptSpeech.includes('\\'));
  assert.ok(!formatted.promptSpeech.includes('$'));
  assert.ok(!formatted.answerSpeech.includes('`'));
  assert.ok(!formatted.answerSpeech.includes('https://'));

  assert.equal(cleanTextForSpeech('$z^3 + 2^{n}$'), 'z cubed + 2 to the power of n');

  const german = formatCardForSpeech({
    courseId: 'german-reading',
    title: '## *Der* Nebensatz',
    subtitle: '> Verb am Ende',
  });
  assert.equal(german.locale, 'de-DE');
  assert.equal(german.promptSpeech, 'Der Nebensatz');
  assert.equal(german.answerSpeech, 'Verb am Ende');
});

test('parseVoiceRatingCommand maps all 4 FSRS ratings and rejects unrecognized input', () => {
  assert.equal(parseVoiceRatingCommand('again'), 1);
  assert.equal(parseVoiceRatingCommand('I forgot that one'), 1);
  assert.equal(parseVoiceRatingCommand('Repeat please!'), 1);

  assert.equal(parseVoiceRatingCommand('hard'), 2);
  assert.equal(parseVoiceRatingCommand('That was hard.'), 2);

  assert.equal(parseVoiceRatingCommand('good'), 3);
  assert.equal(parseVoiceRatingCommand('Got it!'), 3);
  assert.equal(parseVoiceRatingCommand('next card'), 3);

  assert.equal(parseVoiceRatingCommand('easy'), 4);
  assert.equal(parseVoiceRatingCommand('Super easy.'), 4);

  assert.equal(parseVoiceRatingCommand(''), null);
  assert.equal(parseVoiceRatingCommand('   '), null);
  assert.equal(parseVoiceRatingCommand('banana umbrella'), null);
});

test('AudioFsrsReviewModal SSR smoke renders active card controls and empty done state', () => {
  const card = makeCard('probability', 'Bayes Rule $\\frac{P(B|A)P(A)}{P(B)}$', 'Posterior probability');
  const html = renderHtml(
    React.createElement(AudioFsrsReviewModal, {
      isOpen: true,
      cards: [card],
      onClose: noop,
    })
  );
  const text = stripHtmlTags(html);

  assert.match(html, /data-testid="audio-fsrs-review-modal"/);
  assert.match(html, /data-testid="audio-review-countdown-ring"/);
  assert.match(html, /data-testid="audio-pause-3s"/);
  assert.match(html, /data-testid="audio-pause-5s"/);
  assert.match(html, /data-testid="audio-pause-8s"/);
  assert.match(html, /data-testid="audio-voice-rating-toggle"/);
  assert.match(html, /data-testid="audio-review-rate-1"/);
  assert.match(html, /data-testid="audio-review-rate-4"/);
  assert.match(text, /Audio Commute Mode/);
  assert.match(text, /Visual-only fallback/);
  assert.match(text, /Again/);
  assert.match(text, /Hard/);
  assert.match(text, /Good/);
  assert.match(text, /Easy/);

  const doneHtml = renderHtml(
    React.createElement(AudioFsrsReviewModal, {
      isOpen: true,
      cards: [],
      onClose: noop,
    })
  );
  assert.match(doneHtml, /data-testid="audio-review-done"/);
});

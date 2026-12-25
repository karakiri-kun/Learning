import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {
  SYNTAX_SENTENCES,
  groupFoldableTokens,
} from '../../data/courses/germanReading/germanSyntaxLabData.ts';
import {
  isGermanSpeechSupported,
  speakGermanText,
  stopGermanSpeech,
} from '../../utils/germanSpeech.ts';
import { renderHtml } from '../../testUtils/ssrRender.ts';
import { GermanSyntaxLab } from './GermanSyntaxLab.tsx';

test('groupFoldableTokens preserves unfolded tokens, collapses modifiers when folded, and expands individual groups', () => {
  const m8 = SYNTAX_SENTENCES.find((s) => s.moduleId === 'ger-m8');
  assert.ok(m8, 'Expected ger-m8 sentence');

  // Unfolded preserves every token with exact indices
  const unfolded = groupFoldableTokens(m8.tokens, false);
  assert.equal(unfolded.length, m8.tokens.length);
  unfolded.forEach((item, idx) => {
    assert.equal(item.kind, 'token');
    assert.equal(item.index, idx);
  });

  // Folded collapses the 3-token embedded relative clause into one fold group
  const folded = groupFoldableTokens(m8.tokens, true);
  assert.equal(folded.length, 3);
  assert.equal(folded[0].kind, 'token');
  assert.equal(folded[0].index, 0);
  assert.equal(folded[1].kind, 'fold');
  if (folded[1].kind === 'fold') {
    assert.equal(folded[1].startIndex, 1);
    assert.equal(folded[1].tokens.length, 3);
    assert.equal(folded[1].label, 'subordinate clause');
  }
  assert.equal(folded[2].kind, 'token');
  assert.equal(folded[2].index, 4);

  // Expanding that individual fold group restores exact token indices
  const expanded = groupFoldableTokens(m8.tokens, true, new Set(['fold-1']));
  assert.equal(expanded.length, m8.tokens.length);
  assert.deepEqual(
    expanded.map((item) => (item.kind === 'token' ? item.index : -1)),
    [0, 1, 2, 3, 4],
  );
});

test('all 12 SYNTAX_SENTENCES support meaningful clause-folding with spine and foldable tokens', () => {
  assert.equal(SYNTAX_SENTENCES.length, 12);
  for (const sentence of SYNTAX_SENTENCES) {
    const folded = groupFoldableTokens(sentence.tokens, true);
    const foldGroups = folded.filter((item) => item.kind === 'fold');
    const spineTokens = folded.filter((item) => item.kind === 'token');
    assert.ok(foldGroups.length >= 1, `${sentence.moduleId} should have at least one foldable group`);
    assert.ok(spineTokens.length >= 1, `${sentence.moduleId} should keep at least one core spine token`);
  }
});

test('germanSpeech is SSR-safe when unavailable and uses de-DE voice + rate clamping when mocked', () => {
  // SSR environment (no window)
  assert.equal(isGermanSpeechSupported(), false);
  assert.equal(speakGermanText('Der Traum'), false);
  assert.doesNotThrow(() => stopGermanSpeech());

  const spoken: Array<{
    text: string;
    lang: string;
    rate: number;
    voice: { lang: string; name: string } | null;
    onend: (() => void) | null;
    onerror: (() => void) | null;
  }> = [];
  let cancelCount = 0;

  class MockUtterance {
    text: string;
    lang = '';
    rate = 1;
    voice: { lang: string; name: string } | null = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }

  const origWindow = (globalThis as Record<string, unknown>).window;
  const origUtterance = (globalThis as Record<string, unknown>).SpeechSynthesisUtterance;

  try {
    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = MockUtterance;
    (globalThis as Record<string, unknown>).window = {
      speechSynthesis: {
        cancel: () => {
          cancelCount += 1;
        },
        getVoices: () => [
          { lang: 'en-US', name: 'English' },
          { lang: 'de-DE', name: 'Anna' },
        ],
        speak: (u: MockUtterance) => {
          spoken.push(u);
        },
      },
    };

    assert.equal(isGermanSpeechSupported(), true);
    assert.equal(speakGermanText('   '), false);

    let ended = 0;
    assert.equal(speakGermanText('Den Mann tötet der Wolf', { rate: 0.72, onEnd: () => { ended += 1; } }), true);
    assert.equal(cancelCount, 1);
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].lang, 'de-DE');
    assert.equal(spoken[0].rate, 0.72);
    assert.equal(spoken[0].voice?.name, 'Anna');
    spoken[0].onend?.();
    assert.equal(ended, 1);

    // Rate clamping bounds [0.5, 1.5]
    assert.equal(speakGermanText('Heute', { rate: 0.1 }), true);
    assert.equal(spoken[1].rate, 0.5);
    assert.equal(speakGermanText('Heute', { rate: 4.0 }), true);
    assert.equal(spoken[2].rate, 1.5);
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = origWindow;
    }
    if (origUtterance === undefined) {
      delete (globalThis as Record<string, unknown>).SpeechSynthesisUtterance;
    } else {
      (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = origUtterance;
    }
  }
});

test('GermanSyntaxLab renders cleanly in SSR for moduleId ger-m3 with fold and FSRS controls', () => {
  const html = renderHtml(React.createElement(GermanSyntaxLab, { moduleId: 'ger-m3' }));
  assert.ok(html.includes('data-testid="german-syntax-lab"'));
  assert.ok(html.includes('data-testid="german-fold-spine-btn"'));
  assert.ok(html.includes('Fold to Core Spine'));
  assert.ok(html.includes('data-testid="german-fsrs-capture-btn"'));
  assert.ok(html.includes('Save to FSRS'));
  assert.ok(html.includes('data-testid="ger-token-0"'));
  assert.ok(html.includes('Den'));
  assert.ok(html.includes('Mann'));
  assert.ok(html.includes('tötet'));
  assert.ok(html.includes('Wolf'));
});

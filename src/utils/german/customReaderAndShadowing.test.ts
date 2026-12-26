import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {
  analyzeGermanSentenceTokens,
  CUSTOM_PASSAGE_STORAGE_KEY,
  deleteCustomPassage,
  FREUD_SAMPLE_PASSAGE,
  loadCustomPassages,
  MAX_CUSTOM_PASSAGE_CHARS,
  MAX_CUSTOM_PASSAGES,
  saveCustomPassage,
  segmentGermanSentences,
} from './customPassageStore.ts';
import {
  detectGermanPronunciationTraps,
  evaluateGermanShadowing,
  normalizeGermanWord,
} from './shadowingEvaluator.ts';
import { groupFoldableTokens } from '../germanClauseFold.ts';
import { renderHtml } from '../../testUtils/ssrRender.ts';
import { GermanShadowingPanel } from '../../components/german/GermanShadowingPanel.tsx';
import { GermanCustomReaderModal } from '../../components/german/GermanCustomReaderModal.tsx';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('customPassageStore saves, loads, updates, and deletes passages in rbw.germanCustomPassages.v1', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadCustomPassages(storage), []);

  const first = saveCustomPassage(
    { title: FREUD_SAMPLE_PASSAGE.title, text: FREUD_SAMPLE_PASSAGE.text },
    storage,
  );
  assert.ok(first.saved);
  assert.equal(first.passages.length, 1);
  assert.ok(storage.getItem(CUSTOM_PASSAGE_STORAGE_KEY)?.includes('Traumdeutung'));

  // Update same passage id without duplicating
  const updated = saveCustomPassage(
    { id: first.saved.id, title: 'Freud Revised', text: 'Der Traum ist sinnvoll.' },
    storage,
  );
  assert.equal(updated.passages.length, 1);
  assert.equal(updated.saved?.title, 'Freud Revised');
  assert.equal(loadCustomPassages(storage)[0]?.text, 'Der Traum ist sinnvoll.');

  // Delete passage
  const afterDelete = deleteCustomPassage(first.saved.id, storage);
  assert.equal(afterDelete.length, 0);
  assert.equal(loadCustomPassages(storage).length, 0);
});

test('customPassageStore enforces 30-passage cap and 8,000-char clamp', () => {
  const storage = createMemoryStorage();

  // 8,000-char clamp
  const oversized = 'A'.repeat(MAX_CUSTOM_PASSAGE_CHARS + 500);
  const clamped = saveCustomPassage({ title: 'Long', text: oversized }, storage);
  assert.equal(clamped.saved?.text.length, MAX_CUSTOM_PASSAGE_CHARS);

  // 30-passage cap
  for (let i = 1; i <= MAX_CUSTOM_PASSAGES + 5; i += 1) {
    saveCustomPassage({ id: `p-${i}`, title: `Passage ${i}`, text: `Satz Nummer ${i}.` }, storage);
  }
  const loaded = loadCustomPassages(storage);
  assert.equal(loaded.length, MAX_CUSTOM_PASSAGES);
  assert.equal(loaded[0]?.id, `p-${MAX_CUSTOM_PASSAGES + 5}`);
});

test('segmentGermanSentences splits multi-sentence passages and respects abbreviations', () => {
  const freudSentences = segmentGermanSentences(FREUD_SAMPLE_PASSAGE.text);
  assert.equal(freudSentences.length, 2);
  assert.ok(freudSentences[0].startsWith('Die Traumdeutung'));
  assert.ok(freudSentences[1].startsWith('Wenn wir den verdrängten Wunsch'));

  const withAbbrev = segmentGermanSentences(
    'Dr. Freud erklärt z.B. den Traum sehr klar. Danach prüft er die Ursache!',
  );
  assert.equal(withAbbrev.length, 2);
  assert.ok(withAbbrev[0].includes('Dr. Freud') && withAbbrev[0].includes('z.B.'));
  assert.equal(withAbbrev[1], 'Danach prüft er die Ursache!');

  assert.deepEqual(segmentGermanSentences('   '), []);
});

test('analyzeGermanSentenceTokens produces core spine and foldable clause groups for groupFoldableTokens', () => {
  const sentences = segmentGermanSentences(FREUD_SAMPLE_PASSAGE.text);
  const tokens = analyzeGermanSentenceTokens(sentences[1]);
  assert.ok(tokens.length >= 10);

  const folded = groupFoldableTokens(tokens, true);
  const foldGroups = folded.filter((item) => item.kind === 'fold');
  const spineTokens = folded.filter((item) => item.kind === 'token');
  assert.ok(foldGroups.length >= 1, 'Expected at least one folded subordinate/modifier group');
  assert.ok(spineTokens.length >= 1, 'Expected at least one core spine token');
  assert.ok(tokens.some((t) => t.lemma === 'der Traum'));
});

test('evaluateGermanShadowing scores exact match as 100% and handles German umlauts, ß, and punctuation', () => {
  const target = 'Die Traumdeutung ist die Via regia zur Kenntnis des Unbewußten, über Träume!';
  const exact = evaluateGermanShadowing(target, target);
  assert.equal(exact.accuracyPct, 100);
  assert.equal(exact.matchedCount, exact.totalWords);
  assert.ok(exact.words.every((w) => w.status === 'matched'));

  // Umlaut / ß / ASCII folding & punctuation normalization
  assert.equal(normalizeGermanWord('Träume,'), 'traeume');
  assert.equal(normalizeGermanWord('Unbewußten!'), 'unbewussten');

  const asciiSpoken = 'die traumdeutung ist die via regia zur kenntnis des unbewussten ueber traeume';
  const normalizedResult = evaluateGermanShadowing(target, asciiSpoken);
  assert.equal(normalizedResult.accuracyPct, 100);
  assert.ok(normalizedResult.words.every((w) => w.status === 'matched'));
});

test('evaluateGermanShadowing accurately identifies missed and substituted words without cascading errors', () => {
  const target = 'Wenn wir den verdrängten Wunsch erkennen, verstehen wir die Bedeutung.';
  // Missed "verdrängten", substituted "Traum" for "Wunsch"
  const spoken = 'Wenn wir den Traum erkennen verstehen wir die Bedeutung';
  const result = evaluateGermanShadowing(target, spoken);

  assert.equal(result.totalWords, 10);
  assert.equal(result.matchedCount, 8);
  assert.equal(result.accuracyPct, 80);

  const missed = result.words.filter((w) => w.status === 'missed');
  const substituted = result.words.filter((w) => w.status === 'substituted');
  assert.equal(missed.length, 1);
  assert.equal(substituted.length, 1);
  assert.equal(substituted[0]?.spoken, 'Traum');
});

test('detectGermanPronunciationTraps detects ch, sch, ei/ie, ä/ö/ü, and ß', () => {
  const sentence = 'Ich schreibe über schöne Träume und die Straße nicht falsch.';
  const traps = detectGermanPronunciationTraps(sentence);
  const ids = new Set(traps.map((t) => t.id));

  assert.ok(ids.has('ch'), 'Expected ch trap');
  assert.ok(ids.has('sch'), 'Expected sch trap');
  assert.ok(ids.has('ei-ie'), 'Expected ei/ie trap');
  assert.ok(ids.has('umlaut'), 'Expected ä/ö/ü umlaut trap');
  assert.ok(ids.has('eszett'), 'Expected ß trap');

  const chTrap = traps.find((t) => t.id === 'ch');
  assert.ok(chTrap?.examples.includes('Ich'));
  assert.ok(chTrap?.examples.includes('nicht'));
});

test('GermanShadowingPanel and GermanCustomReaderModal render cleanly in SSR', () => {
  const shadowHtml = renderHtml(
    React.createElement(GermanShadowingPanel, {
      targetSentence: 'Die Traumdeutung ist die Via regia zur Kenntnis des Unbewußten.',
    }),
  );
  assert.ok(shadowHtml.includes('data-testid="german-shadowing-panel"'));
  assert.ok(shadowHtml.includes('data-testid="shadow-ask-gemma-btn"'));
  assert.ok(shadowHtml.includes('Ask Local Gemma 4'));

  const modalHtml = renderHtml(
    React.createElement(GermanCustomReaderModal, {
      isOpen: true,
      onClose: () => {},
    }),
  );
  assert.ok(modalHtml.includes('data-testid="german-custom-reader-modal"'));
  assert.ok(modalHtml.includes('data-testid="german-load-freud-btn"'));
  assert.ok(modalHtml.includes('Load Sample Freud Excerpt'));
});

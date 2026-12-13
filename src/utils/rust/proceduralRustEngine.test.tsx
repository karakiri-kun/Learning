import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { GuidedConceptBriefing } from '../../components/lesson/GuidedConceptBriefing.tsx';
import {
  buildDynamicRustConceptBrief,
  generateProceduralRustDrill,
  generateProceduralRustPredictQuestion,
} from './proceduralRustEngine.ts';

test('buildDynamicRustConceptBrief generates dynamic worked traces across all 14 Rust lessons', () => {
  for (const lesson of DEFAULT_LESSONS) {
    const b1 = buildDynamicRustConceptBrief({ lesson, seed: 101 });
    const b2 = buildDynamicRustConceptBrief({ lesson, seed: 409 });
    assert.equal(b1.lessonId, lesson.id);
    assert.ok(b1.workedTrace.code.includes('fn main()'), `Lesson ${lesson.id} trace must be valid Rust main`);
    assert.ok(b1.workedTrace.traceSteps.length >= 2);
    assert.ok(b1.coachNote.length > 20);
    assert.notEqual(b1.nextSeed, b1.seed);
    assert.ok(b2.workedTrace.code.length > 10);
  }

  const l1a = buildDynamicRustConceptBrief({ lesson: DEFAULT_LESSONS[0], seed: 13 });
  const l1b = buildDynamicRustConceptBrief({ lesson: DEFAULT_LESSONS[0], seed: 88 });
  assert.notEqual(l1a.workedTrace.code, l1b.workedTrace.code, 'Rust brief trace should change across seeds');
});

test('generateProceduralRustPredictQuestion produces 4 distinct choices with valid correctChoiceId for all 14 lessons', () => {
  for (let lessonId = 1; lessonId <= 14; lessonId += 1) {
    const q1 = generateProceduralRustPredictQuestion({ lessonId, seed: 100 + lessonId });
    const q2 = generateProceduralRustPredictQuestion({ lessonId, seed: 900 + lessonId });
    assert.equal(q1.choices.length, 4);
    assert.ok(q1.choices.some((c) => c.id === q1.correctChoiceId), `L${lessonId} missing correctChoiceId`);
    const labels = new Set(q1.choices.map((c) => c.label));
    assert.equal(labels.size, 4, `L${lessonId} has duplicate Predict choice labels`);
    assert.ok(q1.lessons.includes(lessonId));
    assert.notEqual(q1.id, q2.id);
  }
});

test('generateProceduralRustDrill creates verifiable scratch-challenge and fix-bug drills across seeds', () => {
  for (const lessonId of [1, 2, 3, 4, 5, 6, 7, 10]) {
    const scratch = generateProceduralRustDrill({ lessonId, mode: 'scratch-challenge', seed: 42 });
    const fixBug = generateProceduralRustDrill({ lessonId, mode: 'fix-bug', seed: 42 });
    assert.ok(scratch.starterCode && scratch.starterCode.includes('fn main()'));
    assert.ok(fixBug.starterCode && fixBug.starterCode.includes('fn main()'));
    assert.ok(scratch.verificationHarness?.expectedStdout);
    assert.ok(fixBug.verificationHarness?.expectedStdout);
    assert.notEqual(scratch.title, fixBug.title);
  }
});

test('GuidedConceptBriefing SSR renders dynamic live Rust trace and Fresh Example button when expanded', () => {
  const html = renderToStaticMarkup(
    React.createElement(GuidedConceptBriefing, {
      lesson: DEFAULT_LESSONS[0],
      defaultCollapsed: false,
      justLoadedKey: null,
      onLoadStarterClick: () => {},
      onOpenFullGlossary: () => {},
    })
  );
  assert.match(html, /data-testid="rust-brief-idea-pane"/);
  assert.match(html, /Plain-English Mental Model/);
  assert.match(html, /data-testid="rust-brief-tab-trace"/);
});

test('procedural Rust L3 and L5 generators comply with FORBIDDEN_CONCEPT_RULES (no &c, no .iter(), no ::<T>)', async () => {
  const { detectForbiddenRustConcepts } = await import('../specGuard.ts');
  for (const lessonId of [3, 5, 7, 8, 11, 12, 13, 14]) {
    const drill = generateProceduralRustDrill({ lessonId, mode: 'fix-bug', seed: 77 });
    const predict = generateProceduralRustPredictQuestion({ lessonId, seed: 77 });
    const brief = buildDynamicRustConceptBrief({ lesson: DEFAULT_LESSONS[lessonId - 1], seed: 77 });
    assert.deepEqual(
      detectForbiddenRustConcepts(drill.starterCode ?? ''),
      [],
      `L${lessonId} fix-bug starterCode violated forbidden rules`
    );
    assert.deepEqual(
      detectForbiddenRustConcepts(predict.code),
      [],
      `L${lessonId} predict code violated forbidden rules`
    );
    assert.deepEqual(
      detectForbiddenRustConcepts(brief.workedTrace.code),
      [],
      `L${lessonId} live trace violated forbidden rules`
    );
  }
});

test('Phase 3: L7/L8/L11-L14 dedicated drills, KC branching, Sprint procedural slots, interpolated Quick Cards & ranked Quirks', async () => {
  const { buildSprintDeck } = await import('../mastery/sprintEngine.ts');
  const { MASTERY_PREDICT_BANK } = await import('../../data/masteryBank.ts');
  const { getQuickErrorCard } = await import('../../data/rustcQuickCards.ts');
  const { getRankedLessonQuirks } = await import('../../data/rustQuirks.ts');

  // L8 & L12 drills must be lesson-specific (never generic (a + b) * c)
  const l8 = generateProceduralRustDrill({ lessonId: 8, mode: 'fix-bug', seed: 51 });
  const l12 = generateProceduralRustDrill({ lessonId: 12, mode: 'fix-bug', seed: 51 });
  const l13 = generateProceduralRustDrill({ lessonId: 13, mode: 'fix-bug', seed: 51 });
  assert.match(l8.title, /Short-Circuit/);
  assert.match(l12.title, /binary32/);
  assert.match(l13.title, /NaN/);

  // KC branching produces distinct L7 drills for kc-l7-1 vs kc-l7-3
  const l7Kc1 = generateProceduralRustDrill({ lessonId: 7, mode: 'fix-bug', microSkillId: 'kc-l7-1', seed: 99 });
  const l7Kc3 = generateProceduralRustDrill({ lessonId: 7, mode: 'fix-bug', microSkillId: 'kc-l7-3', seed: 99 });
  assert.notEqual(l7Kc1.title, l7Kc3.title);

  // L14 Predict varies across seeds/KCs
  const l14a = generateProceduralRustPredictQuestion({ lessonId: 14, microSkillId: 'kc-l14-1', seed: 11 });
  const l14b = generateProceduralRustPredictQuestion({ lessonId: 14, microSkillId: 'kc-l14-3', seed: 11 });
  assert.notEqual(l14a.code, l14b.code);

  // Sprint deck injects procedural slots when requested
  const deck = buildSprintDeck(MASTERY_PREDICT_BANK, {
    lessonIds: [1, 2, 3],
    count: 6,
    proceduralSlots: 2,
    seed: 1234,
  });
  assert.equal(deck.length, 6);
  assert.ok(deck.filter((q) => q.id.startsWith('proc-rust-')).length >= 2);

  // Quick Error Card interpolates live variable/types from stderr
  const e0308 = getQuickErrorCard(
    [{ severity: 'error', code: 'E0308', line: 2, message: 'mismatched types: expected `u16`, found `u8`' }],
    ''
  );
  assert.ok(e0308 && e0308.headline.includes('`u16`') && e0308.headline.includes('`u8`'));

  const e0384 = getQuickErrorCard(
    [{ severity: 'error', code: 'E0384', line: 3, message: 'cannot assign twice to immutable variable `score`' }],
    ''
  );
  assert.ok(e0384 && e0384.headline.includes('`score`'));

  const e0308Char = getQuickErrorCard(
    [{ severity: 'error', code: 'E0308', line: 2, message: 'mismatched types: expected `char`, found `&str`' }],
    ''
  );
  assert.ok(e0308Char && /single quotes/i.test(e0308Char.headline));

  const e0369Xor = getQuickErrorCard(
    [{ severity: 'error', code: 'E0369', line: 2, message: 'no implementation for `f64 ^ f64`' }],
    ''
  );
  assert.ok(e0369Xor && /XOR/i.test(e0369Xor.headline));

  const e0369Shift = getQuickErrorCard(
    [{ severity: 'error', code: 'E0369', line: 2, message: 'no implementation for `f32 >> {integer}`' }],
    ''
  );
  assert.ok(e0369Shift && /\.to_bits\(\)/i.test(e0369Shift.quickCheck));

  // Ranked Quirks promote top compiler error prompts to the front
  const ranked = getRankedLessonQuirks(1, { E0384: 4, E0308: 1 });
  assert.match(ranked[0], /E0384/);
  assert.match(ranked[1], /E0308/);
});

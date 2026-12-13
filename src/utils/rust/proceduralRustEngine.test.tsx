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
  assert.match(html, /data-testid="rust-brief-live-example"/);
  assert.match(html, /data-testid="rust-brief-fresh-example-btn"/);
  assert.match(html, /Fresh Example/);
  assert.match(html, /Dynamic Concept Brief/);
});

test('procedural Rust L3 and L5 generators comply with FORBIDDEN_CONCEPT_RULES (no &c, no .iter(), no ::<T>)', async () => {
  const { detectForbiddenRustConcepts } = await import('../specGuard.ts');
  for (const lessonId of [3, 5]) {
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

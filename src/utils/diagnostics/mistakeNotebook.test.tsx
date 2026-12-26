import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';
import { noop, renderHtml } from '../../testUtils/ssrRender.ts';
import type { CloudProblemAttemptRecord } from '../cloudSyncMerge.ts';
import {
  buildMistakeNotebookSummary,
  classifyMistakePattern,
  loadMistakeNotes,
  MISTAKE_NOTES_STORAGE_KEY,
  saveMistakeNote,
} from './mistakeNotebook.ts';
import { MistakeNotebookTab } from '../../components/retention/MistakeNotebookTab.tsx';
import { CalibrationCribModal } from '../../components/retention/CalibrationCribModal.tsx';

test('classifyMistakePattern classifies Rust, IEEE 754, German, Linear Algebra, and conceptual misses', () => {
  assert.equal(classifyMistakePattern({ courseId: 'rust', errorCode: 'E0308' }), 'type-and-borrow');
  assert.equal(classifyMistakePattern({ courseId: 'rust', errorCode: 'E0384', diagnosis: 'cannot assign twice to immutable variable' }), 'type-and-borrow');
  assert.equal(classifyMistakePattern({ courseId: 'ieee754', diagnosis: 'Off by 1 ULP due to overflow in rounding' }), 'bounds-and-precision');
  assert.equal(classifyMistakePattern({ courseId: 'german-reading', topicLabel: 'Accusative vs Dative & V2 word order' }), 'syntax-and-case');
  assert.equal(classifyMistakePattern({ courseId: 'linear-algebra', errorCode: 'sign-flip', diagnosis: 'Sign error on projection vector' }), 'sign-and-direction');
  assert.equal(classifyMistakePattern({ courseId: 'probability', errorCode: 'wrong-choice', topicLabel: 'Bayes prior intuition' }), 'conceptual-gap');
});

test('buildMistakeNotebookSummary aggregates failed attempts + Rust errors, deduplicates, ranks radar, and keeps notes', () => {
  const attempts: CloudProblemAttemptRecord[] = [
    {
      id: 'a1',
      courseId: 'linear-algebra',
      problemId: 'la-proj-1',
      microSkillId: 'projection-sign',
      modality: 'math-problem',
      lessonId: 2,
      passed: false,
      durationMs: 4200,
      errorCode: 'sign-flip',
      createdAtMs: 1_000,
    },
    {
      id: 'a2',
      courseId: 'linear-algebra',
      problemId: 'la-proj-1',
      microSkillId: 'projection-sign',
      modality: 'math-problem',
      lessonId: 2,
      passed: false,
      durationMs: 3100,
      errorCode: 'sign-flip',
      createdAtMs: 2_000,
    },
    {
      id: 'a3',
      courseId: 'ieee754',
      problemId: 'ieee-round-2',
      microSkillId: 'ulp-rounding',
      modality: 'math-problem',
      lessonId: 4,
      passed: false,
      durationMs: 5000,
      errorCode: 'numeric-miss',
      createdAtMs: 3_000,
    },
    {
      id: 'a4',
      courseId: 'probability',
      problemId: 'prob-passed-1',
      microSkillId: 'bayes',
      modality: 'math-problem',
      lessonId: 1,
      passed: true,
      durationMs: 2500,
      createdAtMs: 4_000,
    },
  ];

  const summary = buildMistakeNotebookSummary({
    recentAttempts: attempts,
    errorCountsByLesson: { 3: { E0308: 3 } },
    notesByKey: {
      'linear-algebra:la-proj-1': 'Check subtraction order u - proj(u)',
    },
  });

  assert.equal(summary.totalMisses, 6);
  assert.equal(summary.entries.length, 3);
  assert.equal(summary.entries[0].key, 'rust:lesson-3:E0308');
  assert.equal(summary.entries[0].missCount, 3);
  assert.equal(summary.entries[1].key, 'linear-algebra:la-proj-1');
  assert.equal(summary.entries[1].missCount, 2);
  assert.equal(summary.entries[1].lastMissedAtMs, 2_000);
  assert.equal(summary.entries[1].note, 'Check subtraction order u - proj(u)');
  assert.equal(summary.patternRadar[0].category, 'type-and-borrow');
  assert.equal(summary.patternRadar[0].sharePct, 50);
  assert.equal(summary.patternRadar[1].category, 'sign-and-direction');
  assert.equal(summary.patternRadar[1].sharePct, 33);
});

test('saveMistakeNote and loadMistakeNotes persist, truncate to 240 chars, and clear empty notes', async () => {
  await withMockLocalStorage((storage) => {
    const longNote = 'x'.repeat(300);
    saveMistakeNote('rust:lesson-3:E0308', `  ${longNote}  `);
    const loaded = loadMistakeNotes();
    assert.equal(loaded['rust:lesson-3:E0308']?.length, 240);
    assert.ok(storage.getItem(MISTAKE_NOTES_STORAGE_KEY)?.includes('rust:lesson-3:E0308'));

    saveMistakeNote('rust:lesson-3:E0308', '   ');
    assert.equal(loadMistakeNotes()['rust:lesson-3:E0308'], undefined);
  });
});

test('MistakeNotebookTab and CalibrationCribModal mistakes tab SSR-render empty and populated states', () => {
  const emptyHtml = renderHtml(
    React.createElement(MistakeNotebookTab, {
      summary: { totalMisses: 0, entries: [], patternRadar: [] },
      onSaveNote: noop,
    })
  );
  assert.match(emptyHtml, /No Recorded Mistakes Yet/);

  const populatedSummary = buildMistakeNotebookSummary({
    recentAttempts: [
      {
        id: 'm1',
        courseId: 'german-reading',
        problemId: 'ger-v2-clause',
        microSkillId: 'v2-word-order',
        modality: 'math-problem',
        lessonId: 1,
        passed: false,
        durationMs: 3000,
        errorCode: 'word-order',
        createdAtMs: 5_000,
      },
    ],
    errorCountsByLesson: { 2: { E0308: 2 } },
    notesByKey: { 'rust:lesson-2:E0308': 'Add explicit i32 annotation' },
  });

  const populatedHtml = renderHtml(
    React.createElement(MistakeNotebookTab, {
      summary: populatedSummary,
      onSaveNote: noop,
    })
  );
  assert.match(populatedHtml, /Error-Pattern Radar/);
  assert.match(populatedHtml, /Type &amp; Borrow/);
  assert.match(populatedHtml, /data-testid="mistake-note-input"/);
  assert.match(populatedHtml, /Add explicit i32 annotation/);

  const modalHtml = renderHtml(
    React.createElement(CalibrationCribModal, {
      isOpen: true,
      initialTab: 'mistakes',
      deck: {},
      errorCountsByLesson: { 2: { E0308: 2 } },
      onClose: noop,
      onLaunchReviewItem: noop,
    })
  );
  assert.match(modalHtml, /Mistakes/);
  assert.match(modalHtml, /Error-Pattern Radar/);
});

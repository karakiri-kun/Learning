import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UniversalTimedExamModal } from '../../components/math/UniversalTimedExamModal.tsx';
import type { MathCourseSpec, MathModuleSpec } from '../../types/course.ts';
import {
  assembleUniversalExamQuestions,
  captureMissedItemsToFsrsAndNotebook,
  gradeUniversalExam,
  persistUniversalExamRun,
  UNIVERSAL_EXAM_PRESETS,
} from './universalExamEngine.ts';

function buildSyntheticCourse(moduleCount = 6): MathCourseSpec {
  const modules: MathModuleSpec[] = Array.from({ length: moduleCount }, (_, idx) => {
    const n = idx + 1;
    const modId = `mod-${n}`;
    return {
      id: modId,
      number: n,
      weekLabel: `Week ${n}`,
      title: `Module ${n} Title`,
      shortTitle: `Topic ${n}`,
      summary: `Summary ${n}`,
      textbookRef: `Ch.${n}`,
      bilingualTerms: [],
      visualizerKind: 'bayes-tree',
      formulas: [],
      problems: [
        {
          id: `${modId}-p1`,
          moduleId: modId,
          stepNumber: 1,
          title: `Numeric Problem ${n}.1`,
          category: 'guided',
          prompt: `Compute ${n} + ${n}`,
          formulaHint: 'Add',
          inputLabel: 'Answer',
          inputPlaceholder: '0',
          answerSpec: { kind: 'numeric', expected: n * 2, tolerance: 0.01, canonicalDisplay: String(n * 2) },
          derivationSteps: [`${n} + ${n} = ${n * 2}`],
          takeaway: `Double ${n}.`,
        },
        {
          id: `${modId}-p2`,
          moduleId: modId,
          stepNumber: 2,
          title: `Choice Problem ${n}.2`,
          category: 'guided',
          prompt: `Pick choice B for module ${n}`,
          formulaHint: 'Pick B',
          inputLabel: 'Choice',
          inputPlaceholder: '',
          answerSpec: {
            kind: 'choice',
            choices: [
              { id: 'a', label: 'Wrong A' },
              { id: 'b', label: 'Right B' },
            ],
            correctChoiceId: 'b',
            canonicalDisplay: 'Right B',
          },
          derivationSteps: ['Choice B satisfies the invariant.'],
          takeaway: 'Always verify invariant.',
        },
      ],
      traps: [
        {
          id: `${modId}-t1`,
          moduleId: modId,
          title: `Exam Trap ${n}`,
          statement: `Trap statement for module ${n}`,
          choices: [
            { id: 'a', label: 'Trap A' },
            { id: 'b', label: 'Correct Trap B' },
          ],
          correctChoiceId: 'b',
          explanation: `Explanation ${n}`,
          examRule: `Rule ${n}`,
        },
      ],
    };
  });

  return {
    courseId: 'probability',
    title: 'Probability & Stochastic Processes',
    courseCode: 'ECE-302',
    textbook: 'Yates & Goodman',
    examFocusNote: 'Closed-book timed test',
    modules,
  };
}

test('presets define exact 5 / 10 / 16 counts and 900 / 1800 / 3600 durations', () => {
  assert.equal(UNIVERSAL_EXAM_PRESETS['quiz-15'].questionCount, 5);
  assert.equal(UNIVERSAL_EXAM_PRESETS['quiz-15'].durationSeconds, 900);
  assert.equal(UNIVERSAL_EXAM_PRESETS['midterm-30'].questionCount, 10);
  assert.equal(UNIVERSAL_EXAM_PRESETS['midterm-30'].durationSeconds, 1800);
  assert.equal(UNIVERSAL_EXAM_PRESETS['final-60'].questionCount, 16);
  assert.equal(UNIVERSAL_EXAM_PRESETS['final-60'].durationSeconds, 3600);
});

test('assembleUniversalExamQuestions guarantees deterministic non-duplicate items and balanced module spread', () => {
  const course = buildSyntheticCourse(6);

  const q5a = assembleUniversalExamQuestions(course, 'quiz-15', 1337);
  const q5b = assembleUniversalExamQuestions(course, 'quiz-15', 1337);
  assert.equal(q5a.length, 5);
  assert.deepEqual(q5a.map((q) => q.id), q5b.map((q) => q.id));
  assert.equal(new Set(q5a.map((q) => q.moduleId)).size, 5);

  const q10 = assembleUniversalExamQuestions(course, 'midterm-30', 2026);
  assert.equal(q10.length, 10);
  assert.equal(new Set(q10.map((q) => q.id)).size, 10);
  assert.equal(new Set(q10.map((q) => q.moduleId)).size, 6);

  const q16 = assembleUniversalExamQuestions(course, 'final-60', 99);
  assert.equal(q16.length, 16);
  assert.equal(new Set(q16.map((q) => q.id)).size, 16);
  assert.equal(new Set(q16.map((q) => q.moduleId)).size, 6);
  assert.ok(q16.some((q) => q.kind === 'problem'));
  assert.ok(q16.some((q) => q.kind === 'trap'));
});

test('gradeUniversalExam grades problems & traps, detects time outliers, and extracts missed items', () => {
  const course = buildSyntheticCourse(5);
  const questions = assembleUniversalExamQuestions(course, 'quiz-15', 77);
  const answersById: Record<string, string> = {};
  const elapsedById: Record<string, number> = {};

  questions.forEach((q, idx) => {
    elapsedById[q.id] = idx === 0 ? 400 : 60; // Q0 is both >1.75x median (60) and >2x target pace (180)
    if (idx < 3) {
      if (q.kind === 'trap') answersById[q.id] = q.trap.correctChoiceId;
      else if (q.problem.answerSpec.kind === 'numeric') answersById[q.id] = String(q.problem.answerSpec.expected);
      else if (q.problem.answerSpec.kind === 'choice') answersById[q.id] = q.problem.answerSpec.correctChoiceId;
    } else if (idx === 3) {
      answersById[q.id] = q.kind === 'trap' ? 'a' : '9999';
    }
    // idx === 4 left skipped
  });

  const graded = gradeUniversalExam(questions, answersById, elapsedById, { presetId: 'quiz-15' });
  assert.equal(graded.passedCount, 3);
  assert.equal(graded.totalCount, 5);
  assert.equal(graded.scorePct, 60);
  assert.equal(graded.passedExam, false);
  assert.equal(graded.missedItems.length, 2);
  assert.equal(graded.missedItems.filter((m) => !m.answered).length, 1);
  assert.equal(graded.timeOutliers.length, 1);
  assert.equal(graded.timeOutliers[0].itemId, questions[0].id);
  assert.equal(graded.timeOutliers[0].outlierReason, 'both');
  assert.ok(graded.weakModuleIds.length >= 2);
  assert.equal(graded.moduleBreakdown[0].accuracyPct, 0);

  const run = persistUniversalExamRun({ courseId: 'probability', presetId: 'quiz-15', result: graded, nowMs: 1700000000000 });
  assert.equal(run.examSize, 5);
  assert.equal(run.scorePct, 60);

  const recorded: string[] = [];
  const captured = captureMissedItemsToFsrsAndNotebook({
    courseId: 'probability',
    missedItems: graded.missedItems,
    onRecordMathAttempt: (id) => recorded.push(id),
    nowMs: 1700000001000,
  });
  assert.equal(captured, 2);
  assert.equal(recorded.length, 2);
});

test('UniversalTimedExamModal SSR smoke renders preset selector cleanly when open', () => {
  const course = buildSyntheticCourse(3);
  const html = renderToStaticMarkup(
    React.createElement(UniversalTimedExamModal, {
      isOpen: true,
      course,
      onRecordAttempt: () => undefined,
      onClose: () => undefined,
    }),
  );
  assert.ok(html.includes('universal-timed-exam-modal'));
  assert.ok(html.includes('15-Min Quick Quiz'));
  assert.ok(html.includes('30-Min Midterm'));
  assert.ok(html.includes('60-Min Full Exam'));
  assert.ok(html.includes('Probability &amp; Stochastic Processes'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { CourseHubProvider } from '../../context/courseHubContext';
import { DEFAULT_LESSONS } from '../../data/curriculum';
import { DEFAULT_MASTERY_STATS, evaluateCurriculumGates } from '../../utils/masteryEngine';
import { noop, renderHtml } from '../../testUtils/ssrRender';

test('Phase 3 Unified Shell: Rust LessonGuideTab enforces zero overlap between Lesson and Problem modes', async () => {
  const { LessonGuideTab } = await import('./LessonGuideTab.tsx');
  const lesson = DEFAULT_LESSONS[0];
  const gateSnapshot = evaluateCurriculumGates({
    lessons: DEFAULT_LESSONS,
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
  });
  const baseProps = {
    lesson,
    gateStatus: gateSnapshot.byLessonId[lesson.id],
    completedTaskIds: [],
    staleTaskIds: [],
    activeTaskId: null,
    taskAttemptsById: {},
    syntaxHintUsedTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    justLoadedKey: null,
    nextLessonLabel: 'Lesson 2',
    onLoadStarterClick: noop,
    onLoadTaskClick: noop,
    onOpenFullGlossary: noop,
    onNextLesson: noop,
    onStartPractice: noop,
  };

  const lessonHtml = renderHtml(
    React.createElement(
      CourseHubProvider,
      null,
      React.createElement(LessonGuideTab, { ...baseProps, topicMode: 'lesson' })
    )
  );
  assert.match(lessonHtml, /data-testid="rust-lesson-stage"/);
  assert.match(lessonHtml, /data-testid="rust-visual-concept-stage"/);
  assert.match(lessonHtml, /data-testid="rust-lesson-chapter-concepts"/);
  assert.match(lessonHtml, /data-testid="rust-lesson-chapter-syntax"/);
  assert.doesNotMatch(lessonHtml, /data-testid="rust-lesson-chapter-bit-lab"/);
  assert.match(lessonHtml, /data-testid="rust-lesson-next-chapter-btn"/);
  assert.match(lessonHtml, /data-testid="rust-start-practice-btn"/);
  // Single-focus rail: Code & Syntax is not stacked beneath Visual Concepts on initial load
  assert.doesNotMatch(lessonHtml, /aria-labelledby="plain-idea-heading"/);
  assert.doesNotMatch(lessonHtml, /data-testid="lesson-mastery-gate"/);
  assert.doesNotMatch(lessonHtml, /data-testid="load-task-l1-t1"/);
  assert.doesNotMatch(lessonHtml, /data-testid="load-task-l1-t3"/);

  const lesson11 = DEFAULT_LESSONS.find((l) => l.id === 11)!;
  const lesson11Html = renderHtml(
    React.createElement(
      CourseHubProvider,
      null,
      React.createElement(LessonGuideTab, {
        ...baseProps,
        lesson: lesson11,
        topicMode: 'lesson',
      })
    )
  );
  assert.match(lesson11Html, /data-testid="rust-lesson-stage"/);
  assert.match(lesson11Html, /data-testid="rust-lesson-chapter-concepts"/);
  assert.match(lesson11Html, /data-testid="rust-lesson-chapter-syntax"/);
  assert.match(lesson11Html, /data-testid="rust-lesson-chapter-bit-lab"/);

  const problemHtml = renderHtml(
    React.createElement(
      CourseHubProvider,
      null,
      React.createElement(LessonGuideTab, { ...baseProps, topicMode: 'problem' })
    )
  );
  assert.match(problemHtml, /data-testid="lesson-mastery-gate"/);
  assert.match(problemHtml, /data-testid="load-task-l1-t1"/);
  assert.match(problemHtml, /data-testid="load-task-l1-t3"/);
  assert.doesNotMatch(problemHtml, /data-testid="rust-lesson-stage"/);
  assert.doesNotMatch(problemHtml, /data-testid="rust-start-practice-btn"/);
  assert.doesNotMatch(problemHtml, /aria-labelledby="plain-idea-heading"/);
});

test('Phase 5 Visual Concept Engine: All 14 Rust topics integrate into registry and LessonGuideTab SSR (76/76 total coverage)', async () => {
  const { CONCEPT_SEQUENCE_REGISTRY } = await import('../../data/courses/conceptSequenceRegistry');
  const { RUST_CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceForRustLesson } = await import(
    '../../data/lessons/rustConceptRegistry'
  );
  const { LessonGuideTab } = await import('./LessonGuideTab');

  assert.equal(RUST_CONCEPT_SEQUENCE_REGISTRY.length, 14);
  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length + RUST_CONCEPT_SEQUENCE_REGISTRY.length, 76);
  const rustSynthesisIds = new Set([1, 6, 10, 12, 13]);
  for (let id = 1; id <= 14; id += 1) {
    const seq = getConceptSequenceForRustLesson(id);
    assert.ok(seq, `Expected visual concept sequence for rust-${id}`);
    assert.equal(seq.moduleId, `rust-${id}`);
    const expectedStages = rustSynthesisIds.has(id) ? 3 : 2;
    assert.equal(seq.stages.length, expectedStages, `Expected ${expectedStages} focused stages for rust-${id}`);
    if (rustSynthesisIds.has(id)) {
      assert.equal(seq.stages[2].visual.kind, 'assembly-pipeline');
    }
  }

  const lesson1 = DEFAULT_LESSONS.find((l) => l.id === 1)!;
  const guideHtml = renderHtml(
    React.createElement(
      CourseHubProvider,
      null,
      React.createElement(LessonGuideTab, {
        lesson: lesson1,
        topicMode: 'lesson',
        completedTaskIds: [],
        activeTaskId: lesson1.miniTasks[0].id,
        taskAttemptsById: {},
        syntaxHintUsedTaskIds: [],
        masteryStats: DEFAULT_MASTERY_STATS,
        justLoadedKey: null,
        nextLessonLabel: null,
        onLoadStarterClick: noop,
        onLoadTaskClick: noop,
        onOpenFullGlossary: noop,
        onNextLesson: noop,
      })
    )
  );
  assert.match(guideHtml, /data-testid="rust-lesson-stage"/);
  assert.match(guideHtml, /data-testid="lesson-anchor-goal"/);
  assert.match(guideHtml, /data-testid="rust-visual-concept-stage"/);
  assert.match(guideHtml, /data-testid="rust-lesson-chapter-concepts"/);
  assert.match(guideHtml, /data-testid="rust-lesson-chapter-syntax"/);
  assert.match(guideHtml, /data-testid="concept-sequence-bridge-rust-1"/);
  assert.match(guideHtml, /data-testid="rust-start-practice-btn"/);
});

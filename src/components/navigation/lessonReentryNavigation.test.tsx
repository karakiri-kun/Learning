import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { LessonChapterRail } from './LessonChapterRail';
import { TopicModeHeader } from './TopicModeHeader';
import { noop, renderHtml } from '../../testUtils/ssrRender';

test('LessonChapterRail renders Restart button when onRestartLesson is provided and omits it when absent', () => {
  const chapters = [
    { id: 'intro', shortLabel: 'Intro' },
    { id: 'lab', shortLabel: 'Lab' },
  ] as const;

  const withRestartHtml = renderHtml(
    React.createElement(LessonChapterRail<'intro' | 'lab'>, {
      ariaLabel: 'Lesson chapters',
      chapters,
      activeId: 'lab',
      completedIds: new Set<'intro' | 'lab'>(['intro']),
      testIdPrefix: 'lesson-chapter-',
      onSelect: noop,
      onRestartLesson: noop,
    })
  );
  assert.match(withRestartHtml, /data-testid="lesson-restart-btn"/);
  assert.match(
    withRestartHtml,
    /title="Restart lesson from Chapter 1 \(keeps solved practice progress\)"/
  );
  assert.match(withRestartHtml, />Restart</);

  const withoutRestartHtml = renderHtml(
    React.createElement(LessonChapterRail<'intro' | 'lab'>, {
      ariaLabel: 'Lesson chapters',
      chapters,
      activeId: 'intro',
      completedIds: new Set<'intro' | 'lab'>(),
      testIdPrefix: 'lesson-chapter-',
      onSelect: noop,
    })
  );
  assert.doesNotMatch(withoutRestartHtml, /data-testid="lesson-restart-btn"/);
});

test('TopicModeHeader renders lesson-updated dot only in Practice mode when lessonUpdated is true', () => {
  const practiceUpdatedHtml = renderHtml(
    React.createElement(TopicModeHeader, {
      mode: 'problem',
      onSelectMode: noop,
      topicLabel: 'Topic 1',
      lessonUpdated: true,
    })
  );
  assert.match(practiceUpdatedHtml, /data-testid="topic-mode-lesson-updated-dot"/);
  assert.match(practiceUpdatedHtml, /aria-label="Lesson updated"/);

  const practiceNotUpdatedHtml = renderHtml(
    React.createElement(TopicModeHeader, {
      mode: 'problem',
      onSelectMode: noop,
      topicLabel: 'Topic 1',
      lessonUpdated: false,
    })
  );
  assert.doesNotMatch(practiceNotUpdatedHtml, /data-testid="topic-mode-lesson-updated-dot"/);

  const lessonModeUpdatedHtml = renderHtml(
    React.createElement(TopicModeHeader, {
      mode: 'lesson',
      onSelectMode: noop,
      topicLabel: 'Topic 1',
      lessonUpdated: true,
    })
  );
  assert.doesNotMatch(lessonModeUpdatedHtml, /data-testid="topic-mode-lesson-updated-dot"/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getInterpretiveCourse,
  INTERPRETIVE_COURSES,
} from '../../data/interpretive/interpretiveCourseRegistry.ts';
import { noop, renderHtml, stripHtmlTags } from '../../testUtils/ssrRender.ts';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';
import type { InterpretiveCourseSpec } from '../../types/interpretive.ts';
import {
  buildSocraticMirrorPrompt,
  createEmptyTopicProgress,
  getInterpretiveStorageKey,
  loadInterpretiveProgress,
  mergeInterpretiveProgressMaps,
  saveInterpretiveProgress,
  updateInterpretiveTopicProgress,
} from '../../utils/interpretive/interpretiveProgress.ts';
import {
  mergeCloudAndLocalWorkbenchState,
  sanitizeWorkbenchCloudPayload,
} from '../../utils/cloudSyncMerge.ts';
import { InsightReflectionPane } from './InsightReflectionPane.tsx';
import { InterpretiveWorkspace } from './InterpretiveWorkspace.tsx';
import { PassageParserPane } from './PassageParserPane.tsx';
import { TensionLensExplorer } from './TensionLensExplorer.tsx';

const SYNTHETIC_COURSE: InterpretiveCourseSpec = {
  courseId: 'synthetic-reading',
  title: 'Synthetic Reading Seminar',
  epistemology: 'interpretive',
  description: 'A test-only interpretive sequence with open tensions.',
  topics: [
    {
      id: 'topic-1',
      number: 1,
      title: 'The Quiet Harbour',
      subtitle: 'Hold two readings of silence alongside each other.',
      openingIntuitionPrompt: 'What does silence do to the people waiting at the pier?',
      passage: {
        id: 'passage-1',
        title: 'Harbour at Dusk',
        sourceCitation: 'Synthetic Archive, p. 12',
        paragraphs: [
          'The harbour held a steady silence while the lanterns swayed over dark water.',
          'Each listener heard a different promise in the unhurried tide.',
        ],
        glosses: [
          {
            id: 'steady-silence',
            phrase: 'steady silence',
            plainContext: 'A quiet pause shared by everyone waiting on shore.',
            tensionNote: 'It can feel like patient calm or withheld news.',
          },
          {
            id: 'unhurried-tide',
            phrase: 'unhurried tide',
            plainContext: 'Water rising slowly regardless of human urgency.',
            tensionNote: 'Suggests indifference and continuity at the same time.',
          },
        ],
      },
      lenses: [
        {
          id: 'temporal',
          label: 'Time & Waiting',
          question: 'How does the pace of water reshape the mood of waiting?',
          angle: 'Reads the harbour as a clock that refuses to hurry.',
        },
        {
          id: 'relational',
          label: 'Listener',
          question: 'Why might two people hear opposite meanings in the same hush?',
          angle: 'Reads silence as a mirror shaped by expectation.',
        },
      ],
      socraticPrompts: [
        'Which phrase pulled your eye first, and what did it stir?',
        'What shifts if the narrator sounds relieved rather than anxious?',
      ],
    },
  ],
};

test('interpretive course registry starts empty in Phase I1', () => {
  assert.equal(INTERPRETIVE_COURSES.length, 0);
  assert.equal(getInterpretiveCourse('synthetic-reading'), null);
});

test('PassageParserPane renders gloss buttons without right/wrong language', () => {
  const topic = SYNTHETIC_COURSE.topics[0];
  const html = renderHtml(
    <PassageParserPane
      passage={topic.passage}
      openedGlossIds={['steady-silence']}
      onOpenGloss={noop}
    />
  );
  assert.ok(html.includes('data-testid="passage-gloss-btn-steady-silence"'));
  assert.ok(html.includes('data-testid="passage-gloss-btn-unhurried-tide"'));
  assert.ok(html.includes('Synthetic Archive, p. 12'));
  assert.ok(html.includes('max-w-[66ch]'));
  assert.ok(!/correct answer|wrong answer|incorrect answer|verify answer|0\/5 solved/i.test(stripHtmlTags(html)));
});

test('TensionLensExplorer renders SegmentedControl tabs and active lens angle', () => {
  const topic = SYNTHETIC_COURSE.topics[0];
  const html = renderHtml(<TensionLensExplorer lenses={topic.lenses} />);
  assert.ok(html.includes('data-testid="tension-lens-tab-temporal"'));
  assert.ok(html.includes('data-testid="tension-lens-tab-relational"'));
  assert.ok(html.includes('data-testid="tension-lens-panel-temporal"'));
  assert.ok(html.includes(topic.lenses[0].question));
  assert.ok(html.includes(topic.lenses[0].angle));
});

test('InsightReflectionPane shows before/after comparison, Socratic prompt, and organic state selector', () => {
  const topic = SYNTHETIC_COURSE.topics[0];
  const progress = {
    ...createEmptyTopicProgress(),
    beforeIntuition: 'Silence feels lonely at first.',
    reflectionNote: 'Now silence feels shared and watchful.',
    state: 'breakthrough' as const,
    breakthroughSummary: 'Quiet holds both patience and uncertainty.',
  };

  const html = renderHtml(
    <InsightReflectionPane
      topic={topic}
      progress={progress}
      onChangeReflection={noop}
      onChangeState={noop}
      onChangeBreakthroughSummary={noop}
      onAskSocraticMirror={noop}
    />
  );
  assert.ok(html.includes('Silence feels lonely at first.'));
  assert.ok(html.includes('Now silence feels shared and watchful.'));
  assert.ok(html.includes('data-testid="cycle-socratic-prompt-btn"'));
  assert.ok(html.includes('data-testid="ask-socratic-mirror-btn"'));
  assert.ok(html.includes('data-testid="understanding-state-foggy"'));
  assert.ok(html.includes('data-testid="understanding-state-unpacking"'));
  assert.ok(html.includes('data-testid="understanding-state-breakthrough"'));
  assert.ok(html.includes('data-testid="breakthrough-summary-input"'));
});

test('InterpretiveWorkspace renders synthetic course and calm empty state', () => {
  const activeHtml = renderHtml(
    <InterpretiveWorkspace courseId="synthetic-reading" courseSpec={SYNTHETIC_COURSE} />
  );
  const plain = stripHtmlTags(activeHtml);
  assert.ok(plain.includes('Synthetic Reading Seminar'));
  assert.ok(plain.includes('The Quiet Harbour'));
  assert.ok(activeHtml.includes('Reading'));
  assert.ok(activeHtml.includes('Insight Log'));
  assert.ok(activeHtml.includes('data-testid="opening-intuition-input"'));
  assert.ok(!/correct answer|wrong answer|incorrect answer|verify answer|0\/5 solved/i.test(plain));

  const emptyHtml = renderHtml(<InterpretiveWorkspace courseId="unregistered-course" />);
  assert.ok(emptyHtml.includes('Reading room is ready'));
});

test('updateInterpretiveTopicProgress schedules revisit on foggy and clears on breakthrough', () => {
  const nowMs = Date.UTC(2026, 11, 1, 12, 0, 0);
  const foggy = updateInterpretiveTopicProgress(
    {},
    'topic-1',
    { state: 'foggy', beforeIntuition: 'First hunch' },
    nowMs
  );
  assert.equal(foggy['topic-1'].revisitAfterIso, new Date(nowMs + 3 * 24 * 60 * 60 * 1000).toISOString());
  assert.equal(foggy['topic-1'].updatedAtIso, new Date(nowMs).toISOString());

  const breakthrough = updateInterpretiveTopicProgress(
    foggy,
    'topic-1',
    { state: 'breakthrough', breakthroughSummary: 'Clicked on second pass.' },
    nowMs + 60_000
  );
  assert.equal(breakthrough['topic-1'].revisitAfterIso, null);
  assert.equal(breakthrough['topic-1'].beforeIntuition, 'First hunch');
  assert.equal(breakthrough['topic-1'].breakthroughSummary, 'Clicked on second pass.');
});

test('load/save, mergeInterpretiveProgressMaps, cloud merge, and Socratic mirror prompt work cleanly', async () => {
  await withMockLocalStorage((storage) => {
    const initial = updateInterpretiveTopicProgress(
      {},
      'topic-1',
      { beforeIntuition: 'Local note', openedGlossIds: ['g1'], state: 'unpacking' },
      1_000
    );
    saveInterpretiveProgress('synthetic-reading', initial);
    assert.ok(storage.getItem(getInterpretiveStorageKey('synthetic-reading')));
    assert.deepEqual(loadInterpretiveProgress('synthetic-reading'), initial);
  });

  const localMap = updateInterpretiveTopicProgress(
    {},
    'topic-1',
    { reflectionNote: 'Older local', openedGlossIds: ['g1'], state: 'foggy' },
    10_000
  );
  const remoteMap = updateInterpretiveTopicProgress(
    {},
    'topic-1',
    { reflectionNote: 'Newer remote', openedGlossIds: ['g2'], state: 'breakthrough' },
    20_000
  );
  const merged = mergeInterpretiveProgressMaps(localMap, remoteMap);
  assert.equal(merged['topic-1'].reflectionNote, 'Newer remote');
  assert.equal(merged['topic-1'].state, 'breakthrough');
  assert.deepEqual(merged['topic-1'].openedGlossIds.sort(), ['g1', 'g2']);

  const basePayload = {
    schemaVersion: 1,
    activeLessonId: 1,
    completedLessons: [1],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: {
      totalAnswered: 0,
      totalCorrect: 0,
      bestSprintPct: null,
      sprintsCompleted: 0,
      bySkill: {},
      byMicroSkill: {},
      seenQuestionIds: [],
      passedQuestionIds: [],
      missedQuestionIds: [],
      solvedDrillIds: [],
      drillPassHistory: [],
      cumulativeSprintHistory: [],
      taskMastery: {},
      missedProgress: {},
    },
  };
  assert.equal(sanitizeWorkbenchCloudPayload(basePayload).interpretiveProgress, undefined);

  const cloudMerged = mergeCloudAndLocalWorkbenchState({
    local: { ...basePayload, interpretiveProgress: { 'synthetic-reading': localMap } },
    cloud: { ...basePayload, interpretiveProgress: { 'synthetic-reading': remoteMap } },
  });
  assert.equal(
    cloudMerged.interpretiveProgress?.['synthetic-reading']?.['topic-1']?.reflectionNote,
    'Newer remote'
  );

  const prompt = buildSocraticMirrorPrompt(
    SYNTHETIC_COURSE.topics[0],
    'Initial hunch',
    'Updated synthesis'
  );
  assert.ok(prompt.includes('Never grade, correct, or lecture.'));
  assert.ok(prompt.includes('ONE concise probing question'));
  assert.ok(prompt.includes('Initial hunch'));
  assert.ok(prompt.includes('Updated synthesis'));
});

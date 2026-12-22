import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { DEFAULT_LESSONS } from '../../data/curriculum';
import { DEFAULT_MASTERY_STATS } from '../../utils/masteryEngine';
import { noop, renderHtml } from '../../testUtils/ssrRender';

test('tokenizeMathInlineText and MathInlineText render inline probability/signals expressions as KaTeX spans', async () => {
  const { tokenizeMathInlineText, MathInlineText } = await import('./MathInlineText');
  const { buildMathNextDirective } = await import('./mathWorkspaceDirectives');
  const { getMathCourseSpec } = await import('../../data/courses/mathCourses');

  const tokens = tokenizeMathInlineText(
    'Given P(D) = 0.01 and P(+ | D) = 0.99, compute E[X] and Var(X).'
  );
  const mathValues = tokens.filter((t) => t.kind === 'math').map((t) => t.value);
  assert.deepEqual(mathValues, ['P(D) = 0.01', 'P(+ | D) = 0.99', 'E[X]', 'Var(X)']);

  const extendedTokens = tokenizeMathInlineText(
    'Slide to 1.xxx × 2^e, 2^k, 2^(E−127), e^(−2t), f_{X,Y}(x,y), ‖A‖_F, ||Ax−b||^2, x[n−1], ω_c, and 10_000 (not math).'
  );
  const extendedMath = extendedTokens.filter((t) => t.kind === 'math').map((t) => t.value);
  assert.deepEqual(extendedMath, [
    '2^e',
    '2^k',
    '2^(E−127)',
    'e^(−2t)',
    'f_{X,Y}(x,y)',
    '‖A‖_F',
    '||Ax−b||^2',
    'x[n−1]',
    'ω_c',
  ]);

  const { mathExpressionToLatex } = await import('../../utils/math/mathExpressionLatex');
  assert.equal(mathExpressionToLatex('2^(E−127)'), '2^{E-127}');
  assert.equal(mathExpressionToLatex('e^(−2t)'), 'e^{-2t}');
  assert.equal(mathExpressionToLatex('‖A‖_F'), String.raw`\lVert A \rVert_F`);
  assert.equal(mathExpressionToLatex('||Ax−b||^2'), String.raw`\lVert Ax-b \rVert^2`);
  assert.equal(mathExpressionToLatex('z^-1'), 'z^{-1}');
  assert.equal(mathExpressionToLatex('z⁻¹'), 'z^{-1}');

  const html = renderHtml(
    React.createElement(MathInlineText, {
      text: 'Evaluate P(A ∩ B) = P(A) · P(B) and H(e^{j\\omega}).',
    })
  );
  assert.match(html, /katex/);

  const courseSpec = getMathCourseSpec('probability');
  const firstMod = courseSpec.modules[0];
  const directive = buildMathNextDirective({
    activeModule: firstMod,
    courseSpec,
    progress: {
      activeModuleId: firstMod.id,
      completedProblemIds: [],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
    onSelectProblem: noop,
    onSelectTrap: noop,
    onSelectModule: noop,
  });
  assert.equal(directive.targetItemId, firstMod.problems[0]?.id ?? null);
});

test('normalizeCourseScopedLessonCopy, resolveNextMenuItemIndex, isPureMathTableCell, and MathProblemLab enforce course-accent theme parity and ARIA keyboard navigation', async () => {
  const { buildCalmGuidePresentation, normalizeCourseScopedLessonCopy } = await import(
    '../../utils/guideCalmCopy'
  );
  const { resolveNextMenuItemIndex, resolveNextTabIndex } = await import('../../utils/tablistKeyboard');
  const { MathProblemLab, isPureMathTableCell } = await import('./MathProblemLab');
  const { getMathCourseSpec } = await import('../../data/courses/mathCourses');

  // 1. Course-scoped lesson numbering normalization for IEEE 754 (Lessons 11-14 -> 1-4)
  assert.equal(
    normalizeCourseScopedLessonCopy('Complete Lesson 11 and L13 before Lesson 14', 'ieee754'),
    'Complete Lesson 1 and L3 before Lesson 4'
  );
  assert.equal(
    normalizeCourseScopedLessonCopy('Complete Lesson 11 and L13', 'rust'),
    'Complete Lesson 11 and L13'
  );

  const ieeeLesson = DEFAULT_LESSONS.find((l) => l.id === 12) ?? DEFAULT_LESSONS[0];
  const ieeePresentation = buildCalmGuidePresentation({
    courseId: 'ieee754',
    leftPaneTab: 'courses',
    lesson: ieeeLesson,
    planSummary: {
      isConfigured: false,
      todayCompletedBlocks: 0,
      todayTotalBlocks: 0,
      nextTodayBlock: null,
    },
    directive: {
      id: 'ieee-l12-step1',
      tone: 'complete',
      stageLabel: 'Guided Step',
      highlightTarget: 'editor-pane',
      headline: 'Complete Lesson 12 steps before Lesson 13',
      detail: 'Review L11 before finishing Lesson 12.',
      primaryAction: { kind: 'open-lesson-tab', label: 'Resume L12' },
      journey: [
        { id: 'guided', label: 'Steps', status: 'active', detail: '1/3' },
        { id: 'predict', label: 'Predict', status: 'upcoming', detail: '0/2' },
        { id: 'drill', label: 'Drill', status: 'upcoming', detail: '0/1' },
      ],
    },
  });
  assert.equal(ieeePresentation.contextLabel, 'Roadmap · Lesson 2');
  assert.equal(ieeePresentation.primaryAction.label, 'Resume L2');
  assert.match(ieeePresentation.detailText, /Complete Lesson 2's steps/);
  assert.doesNotMatch(ieeePresentation.detailText, /Lesson 12|Lesson 13/);

  // 2. Vertical menu & horizontal tablist keyboard cycling
  assert.equal(resolveNextMenuItemIndex('ArrowDown', 0, 4), 1);
  assert.equal(resolveNextMenuItemIndex('ArrowDown', 3, 4), 0);
  assert.equal(resolveNextMenuItemIndex('ArrowUp', 0, 4), 3);
  assert.equal(resolveNextMenuItemIndex('Home', 2, 4), 0);
  assert.equal(resolveNextMenuItemIndex('End', 1, 4), 3);
  assert.equal(resolveNextTabIndex('ArrowRight', 2, 3), 0);

  // 3. Table cell math classification & MathProblemLab course-accent rendering
  assert.equal(isPureMathTableCell('P(X = k)'), true);
  assert.equal(isPureMathTableCell('H(j\\omega)'), true);
  assert.equal(isPureMathTableCell('Total Marginal Probability'), false);

  const signalsSpec = getMathCourseSpec('signals-systems');
  const firstSignalsMod = signalsSpec.modules[0];
  const firstSignalsProb = firstSignalsMod.problems[0];
  const problemLabHtml = renderHtml(
    React.createElement(MathProblemLab, {
      module: firstSignalsMod,
      activeItem: { kind: 'problem', problem: firstSignalsProb },
      isSolved: false,
      hasNextItem: true,
      onMarkProblemPassed: noop,
      onMarkTrapPassed: noop,
      onRecordAttempt: noop,
      onNextItem: noop,
    })
  );
  assert.match(problemLabHtml, /var\(--course-accent\)/);
  assert.match(problemLabHtml, /data-testid="math-verify-btn"/);
  assert.match(problemLabHtml, /data-testid="math-problem-aid-bar"/);
  assert.match(problemLabHtml, /data-testid="lab-fresh-variation-btn"/);
  assert.match(problemLabHtml, /data-testid="topic-mode-lesson-tab"/);
  assert.match(problemLabHtml, /data-testid="topic-mode-practice-tab"/);
  assert.match(problemLabHtml, /data-testid="toggle-math-visualizer-btn"/);
  assert.match(problemLabHtml, /data-testid="toggle-math-visualizer-btn" aria-expanded="false"/);
  assert.doesNotMatch(problemLabHtml, /Fresh Problem Variation #1/);
  assert.doesNotMatch(problemLabHtml, /data-testid="math-visualizer-panel"/);
  assert.doesNotMatch(problemLabHtml, /data-testid="math-topic-primer-card"/);
  assert.doesNotMatch(problemLabHtml, /data-testid="left-lens-concept-tab"/);
  assert.doesNotMatch(problemLabHtml, /data-testid="lab-reset-anchor-btn"/);

  const firstSignalsTrap = firstSignalsMod.traps[0];
  const trapLabHtml = renderHtml(
    React.createElement(MathProblemLab, {
      module: firstSignalsMod,
      activeItem: { kind: 'trap', trap: firstSignalsTrap },
      isSolved: false,
      hasNextItem: true,
      onMarkProblemPassed: noop,
      onMarkTrapPassed: noop,
      onRecordAttempt: noop,
      onNextItem: noop,
    })
  );
  assert.match(trapLabHtml, /Concept Check/);
  assert.match(trapLabHtml, /data-testid="check-trap-btn"/);
  assert.doesNotMatch(trapLabHtml, /Fresh Trap Variation #1/);
  assert.doesNotMatch(trapLabHtml, /data-testid="lab-reset-anchor-btn"/);

  const { CramFadedExampleStep } = await import('./CramFadedExampleStep');
  const { PROBABILITY_CRAM_PACK } = await import('../../data/courses/mathCramPacks');
  const fadedHtml = renderHtml(
    React.createElement(CramFadedExampleStep, {
      stageId: 'cram-s1',
      baseExample: PROBABILITY_CRAM_PACK.guidedLessons['cram-s1'].fadedExample,
      onAttempted: noop,
    })
  );
  assert.match(fadedHtml, /Guided Calc · Fresh Variation #1/);
  assert.match(fadedHtml, /data-testid="cram-faded-bkt-readout"/);
  assert.match(fadedHtml, /data-testid="cram-faded-reset-btn"/);
});

test('MathCoursePane lands directly on Topics without Course Home lobby, Contextual Formulas render inline, and Casual Bank is read-only', async () => {
  const { MathCoursePane } = await import('./MathCoursePane');
  const { MathCramToolDrawers } = await import('./MathCramToolDrawers');
  const { MathContextualFormulasCard } = await import('./MathContextualFormulasCard');
  const { CourseProblemBankPanel } = await import('../bank/CourseProblemBankPanel');
  const { getCourseById } = await import('../../data/courseCatalog');
  const { getMathCourseSpec } = await import('../../data/courses/mathCourses');

  const ieeeCourse = getCourseById('ieee754');
  const ieeeSpec = getMathCourseSpec('ieee754');
  const mathPaneHtml = renderHtml(
    React.createElement(MathCoursePane, {
      course: ieeeSpec,
      activeModule: ieeeSpec.modules[0],
      activeItem: { kind: 'problem', problem: ieeeSpec.modules[0].problems[0] },
      progress: {
        activeModuleId: ieeeSpec.modules[0].id,
        completedProblemIds: [],
        passedTrapIds: [],
        attemptsByItemId: {},
      },
      onSelectModule: noop,
      onSelectProblem: noop,
      onSelectTrap: noop,
    })
  );
  assert.match(mathPaneHtml, /data-testid="math-course-pane"/);
  assert.match(mathPaneHtml, /data-testid="math-module-continue-btn"/);
  assert.doesNotMatch(mathPaneHtml, /data-testid="math-tab-home"/);
  assert.doesNotMatch(mathPaneHtml, /Course Home/);
  assert.doesNotMatch(mathPaneHtml, /IEEE-754 · 4 Topics/);
  assert.doesNotMatch(mathPaneHtml, /0\/20 verified/);

  const drawersHtml = renderHtml(
    React.createElement(MathCramToolDrawers, {
      courseId: 'ieee754',
      courseSpec: ieeeSpec,
      activeDrawer: 'none',
      onChangeDrawer: noop,
      onUseScratchpadResult: noop,
      courseContextPrefix: '',
      quickPrompts: [],
      chatPlaceholder: 'Ask...',
    })
  );
  assert.doesNotMatch(drawersHtml, /Topic 1 of 4/);
  assert.doesNotMatch(drawersHtml, /Study Tools/);

  const formulasCardHtml = renderHtml(
    React.createElement(MathContextualFormulasCard, {
      moduleNumber: 1,
      formulas: ieeeSpec.modules[0].formulas,
      collapsible: true,
      defaultExpanded: true,
    })
  );
  assert.match(formulasCardHtml, /Key Formulas for Topic 1 &amp; When to Use Them/);
  assert.match(formulasCardHtml, /When to use:/);
  assert.match(formulasCardHtml, /katex/);

  const casualBankHtml = renderHtml(
    React.createElement(CourseProblemBankPanel, {
      courseId: 'ieee754',
      courseTitle: ieeeCourse.title,
      customProblems: [],
      recentAttempts: [],
      isSolved: () => false,
      onSelectRecord: noop,
    })
  );
  assert.doesNotMatch(casualBankHtml, /data-testid="bank-add-custom-btn"/);
  assert.doesNotMatch(casualBankHtml, /Personal \(0\)/);
});

test('EL3012 Microprocessor Systems course renders all 4 visualizers, foundation lab, and 1-Day Cram pack cleanly', async () => {
  const { getMathCourseSpec } = await import('../../data/courses/mathCourses.ts');
  const { getMathCramPack } = await import('../../data/courses/mathCramPacks.ts');
  const MicroprocessorVisualizerBundle = (
    await import('../visualizers/MicroprocessorVisualizerBundle.tsx')
  ).default;

  const spec = getMathCourseSpec('microprocessor');
  assert.equal(spec.courseCode, 'EL3012');
  assert.equal(spec.modules.length, 9);

  const pack = getMathCramPack('microprocessor');
  assert.equal(pack.courseId, 'microprocessor');
  assert.equal(pack.stages.length, 5);
  assert.equal(pack.blitzItems.length, 12);

  for (const kind of ['mp-gpio-register', 'mp-adc-timer', 'mp-rtos-fsm', 'mp-soc-wireless'] as const) {
    const html = renderHtml(
      React.createElement(MicroprocessorVisualizerBundle, { kind })
    );
    assert.match(html, new RegExp(`data-testid="${kind}-visualizer"`));
  }
});

test('Phase 2: Microprocessor sync, FSRS backfill/calibration/crib, procedural lab variations & Quick-ID Blitz work with zero Probability fallback', async () => {
  const { buildPerCourseProgressDocs } = await import('../../utils/cloudSyncLocalStore.ts');
  const { backfillFsrsDeckFromProgress } = await import('../../utils/fsrs/fsrsGradeMapper.ts');
  const { computeCalibrationMatrix } = await import('../../utils/fsrs/fsrsCalibration.ts');
  const { buildPersonalizedCribSheet } = await import('../../utils/fsrs/fsrsCribSheet.ts');
  const { getProceduralFamiliesForLabItem } = await import('../../utils/math/proceduralCourseAdapter.ts');
  const { buildProceduralBlitzDeck } = await import('../../utils/math/proceduralBlitzGenerator.ts');
  const { getMathCourseSpec } = await import('../../data/courses/mathCourses.ts');

  const mpProgress = {
    activeModuleId: 'mp-m2',
    completedProblemIds: ['mp-m2-p1'],
    passedTrapIds: [],
    attemptsByItemId: { 'mp-m2-p1': 2 },
    masteryTierByItemId: { 'mp-m2-p1': 'assisted' as const },
    confidenceByItemId: { 'mp-m2-p1': 'solid' as const },
  };
  const mathProgressByCourse = { microprocessor: mpProgress };

  const docs = buildPerCourseProgressDocs({
    activeLessonId: 1,
    completedTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    mathProgressByCourse,
  });
  assert.ok(
    docs.some((d) => d.courseId === 'microprocessor' && d.completedItemIds.includes('mp-m2-p1')),
    'buildPerCourseProgressDocs must include microprocessor'
  );

  const deck = backfillFsrsDeckFromProgress({}, { mathProgressByCourse }, Date.now());
  assert.ok(deck['microprocessor:mp-m2-p1'], 'FSRS backfill must seed microprocessor items');

  const cal = computeCalibrationMatrix({ deck, mathProgressByCourse });
  assert.ok(
    cal.illusionItems.some((item) => item.courseId === 'microprocessor'),
    'Calibration Matrix must detect microprocessor Illusion of Competence'
  );

  const crib = buildPersonalizedCribSheet({ deck, mathProgressByCourse, courseFilter: 'microprocessor' });
  assert.ok(
    crib.sections.some((s) => s.courseId === 'microprocessor'),
    'Personalized Crib Sheet must include microprocessor weak sections'
  );

  for (const mod of getMathCourseSpec('microprocessor').modules) {
    const fams = getProceduralFamiliesForLabItem(mod.id, mod.problems[0]?.id);
    assert.ok(fams.length >= 1, `Expected procedural lab family for ${mod.id}`);
  }

  const blitz = buildProceduralBlitzDeck({ courseId: 'microprocessor', seed: 42, count: 6 });
  assert.equal(blitz.length, 6);
  for (const card of blitz) {
    assert.ok(card.conceptId.startsWith('mp-'), `Blitz card fell back to non-MP concept: ${card.conceptId}`);
    for (const cue of card.cueWords) {
      assert.ok(
        card.prompt.toLowerCase().includes(cue.toLowerCase()),
        `Cue "${cue}" missing from prompt: ${card.prompt}`
      );
    }
  }
});

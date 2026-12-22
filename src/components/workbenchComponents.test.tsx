import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../App';
import { CodeLabWorkspace } from './code/CodeLabWorkspace';
import { CompilerOutputView } from './CompilerOutputView';
import { CurriculumRulesModal } from './CurriculumRulesModal';
import { CurriculumUpgradeBanner } from './lesson/CurriculumUpgradeBanner';
import { CoursesTab } from './lesson/CoursesTab';
import { QuirkQAView } from './QuirkQAView';
import { CourseHubProvider } from '../context/courseHubContext';
import { FocusAudioContext } from '../context/focusAudioContext';
import { WorkbenchProvider } from '../context/WorkbenchContext';
import { TopicModeHeader } from './navigation/TopicModeHeader';
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../data/curriculum';
import {
  buildWhatsNewCatalogReport,
  reconcileUpgradeReportWithProgress,
} from '../data/curriculumManifest';
import { TOTAL_LESSONS, TOTAL_MINI_TASKS } from '../data/lessonRegistry';
import { DEFAULT_MASTERY_STATS, evaluateCurriculumGates } from '../utils/masteryEngine';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';

const noop = () => {};

test('App mounts inside WorkbenchProvider via React SSR with Lesson 1, 14-lesson verified progress, Course Switcher, and accessible splitters', () => {
  const appHtml = renderToStaticMarkup(React.createElement(App));
  const appVisibleText = appHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  assert.match(appVisibleText, /Mastery Workbench/);
  assert.match(appHtml, /data-testid="topbar-home-btn"/);
  assert.match(appHtml, /data-testid="course-switcher-btn"/);
  assert.doesNotMatch(appHtml, /data-testid="app-nav-rail"/);
  assert.doesNotMatch(appVisibleText, new RegExp(`0\\s*/\\s*${TOTAL_LESSONS}`));
  assert.doesNotMatch(appHtml, /data-testid="topbar-course-progress"/);

  // CodeLabWorkspace is lazy-loaded in App so Math routes skip CodeMirror; verify its SSR directly
  const workspaceHtml = renderToStaticMarkup(
    React.createElement(
      CourseHubProvider,
      null,
      React.createElement(WorkbenchProvider, null, React.createElement(CodeLabWorkspace))
    )
  );
  const workspaceText = workspaceHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  assert.match(workspaceHtml, /data-testid="run-rustc-btn"/);
  assert.doesNotMatch(workspaceHtml, /data-testid="check-drill-code-btn"/);
  assert.match(workspaceText, /First Steps in Rust, Bindings &amp; Booleans/);
  assert.match(workspaceHtml, /role="tablist"/);
  assert.match(workspaceHtml, /data-testid="topic-mode-lesson-tab"/);
  assert.match(workspaceHtml, /data-testid="topic-mode-practice-tab"/);
  assert.match(workspaceHtml, /data-testid="rust-lesson-stage"/);
  assert.match(workspaceHtml, /data-testid="rust-start-practice-btn"/);
  assert.doesNotMatch(workspaceHtml, /data-testid="lesson-mastery-gate"/);
  assert.doesNotMatch(workspaceHtml, /data-testid="load-task-l1-t3"/);
  assert.match(workspaceHtml, /id="right-ide-stack" aria-hidden="true"[^>]*class="hidden"/);
  assert.match(workspaceText, /Ready to compile with rustc/);
});

test('CompilerOutputView renders ready state, rustc error quick-card, and verified pass banners accurately', () => {
  const readyHtml = renderToStaticMarkup(
    React.createElement(CompilerOutputView, {
      lessonId: 1,
      isRunningRust: false,
      executeResult: null,
      isOutputStale: false,
      diagnostics: [],
      taskVerification: null,
      activeDrill: null,
      drillCheckResult: null,
      hasNextTaskInLesson: false,
      onLoadNextTask: noop,
      isTutorLoading: false,
      tutorLoadingMode: null,
      liveStreamBody: '',
      tutorStatusText: '',
      tutorError: null,
      errorExplanation: null,
      onExplainError: noop,
      onCheckDrillCode: noop,
      onAskWhy: noop,
      onJumpToLine: noop,
    })
  );
  assert.match(readyHtml, /Ready to compile with rustc/);

  const errorHtml = renderToStaticMarkup(
    React.createElement(CompilerOutputView, {
      lessonId: 6,
      isRunningRust: false,
      executeResult: {
        success: false,
        stdout: '',
        stderr: 'error[E0604]: only `u8` can be cast as `char`, not `u16`\n --> src/main.rs:2:13',
        durationMs: 42,
      },
      isOutputStale: false,
      diagnostics: [
        {
          severity: 'error',
          code: 'E0604',
          message: 'only `u8` can be cast as `char`, not `u16`',
          line: 2,
        },
      ],
      taskVerification: null,
      activeDrill: null,
      drillCheckResult: null,
      hasNextTaskInLesson: false,
      onLoadNextTask: noop,
      isTutorLoading: false,
      tutorLoadingMode: null,
      liveStreamBody: '',
      tutorStatusText: '',
      tutorError: null,
      errorExplanation: null,
      onExplainError: noop,
      onCheckDrillCode: noop,
      onAskWhy: noop,
      onJumpToLine: noop,
    })
  );
  assert.match(errorHtml, /E0604/);
  assert.match(errorHtml, /Explain This Error for a Beginner/);

  const passHtml = renderToStaticMarkup(
    React.createElement(CompilerOutputView, {
      lessonId: 9,
      isRunningRust: false,
      executeResult: {
        success: true,
        stdout: 'exact = true\n',
        stderr: '',
        durationMs: 18,
      },
      isOutputStale: false,
      diagnostics: [],
      taskVerification: {
        taskId: 'l9-t1',
        status: 'pass',
        message: 'Step 1 passed! Dyadic fractions are exact in binary64.',
        checks: [
          { label: 'Compiles cleanly with rustc', passed: true },
          { label: 'Demonstrates exact dyadic fraction addition', passed: true },
        ],
      },
      activeDrill: null,
      drillCheckResult: null,
      hasNextTaskInLesson: true,
      onLoadNextTask: noop,
      isTutorLoading: false,
      tutorLoadingMode: null,
      liveStreamBody: '',
      tutorStatusText: '',
      tutorError: null,
      errorExplanation: null,
      onExplainError: noop,
      onCheckDrillCode: noop,
      onAskWhy: noop,
      onJumpToLine: noop,
    })
  );
  assert.match(passHtml, /Step 1 passed!/);
  assert.match(passHtml, /exact = true/);
});

test('CurriculumRulesModal and QuirkQAView render cleanly with live curriculum metadata', () => {
  const dummyBackup: WorkbenchProgressBackup = {
    schema: 'rust-workbench-progress.v1',
    exportedAt: new Date().toISOString(),
    activeLessonId: 1,
    completedLessons: [1],
    completedTaskIds: ['l1-t1'],
    codeByLesson: {},
    codeByTaskId: {},
    errorCountsByLesson: {},
    quirkHistoryByLesson: {},
    rules: DEFAULT_CURRICULUM_RULES,
  };

  const casualModalHtml = renderToStaticMarkup(
    React.createElement(CurriculumRulesModal, {
      isOpen: true,
      isMaintainer: false,
      rules: DEFAULT_CURRICULUM_RULES,
      progressSummary: {
        completedLessons: 1,
        totalLessons: TOTAL_LESSONS,
        completedTasks: 1,
        totalTasks: TOTAL_MINI_TASKS,
        savedQuirks: 0,
      },
      onExportProgress: () => dummyBackup,
      onImportProgress: noop,
      onResetAllProgress: noop,
      onSave: noop,
      onClose: noop,
    })
  );
  assert.match(casualModalHtml, />Preferences</);
  assert.match(casualModalHtml, /Progress &amp; Backup/);
  assert.doesNotMatch(casualModalHtml, /Syntax Rules/);
  assert.doesNotMatch(casualModalHtml, /Edit Curriculum Rules/);

  const maintainerModalHtml = renderToStaticMarkup(
    React.createElement(CurriculumRulesModal, {
      isOpen: true,
      isMaintainer: true,
      rules: DEFAULT_CURRICULUM_RULES,
      progressSummary: {
        completedLessons: 1,
        totalLessons: TOTAL_LESSONS,
        completedTasks: 1,
        totalTasks: TOTAL_MINI_TASKS,
        savedQuirks: 0,
      },
      onExportProgress: () => dummyBackup,
      onImportProgress: noop,
      onResetAllProgress: noop,
      onSave: noop,
      onClose: noop,
    })
  );
  assert.match(maintainerModalHtml, /Preferences &amp; Curriculum Rules/);
  assert.match(maintainerModalHtml, /Syntax Rules/);
  assert.match(maintainerModalHtml, /Progress &amp; Backup/);

  const quirkHtml = renderToStaticMarkup(
    React.createElement(WorkbenchProvider, null, React.createElement(QuirkQAView))
  );
  assert.match(quirkHtml, /Rust Spec Q&amp;A/);
  assert.match(quirkHtml, /IEEE 754-2019/);
  assert.match(quirkHtml, new RegExp(DEFAULT_LESSONS[0].sections[0].replace('.', '\\.')));
});

test('CoursesTab renders 3 curriculum tracks, locked downstream lessons + stale re-verify flags and CurriculumUpgradeBanner shows live rustc verification', () => {
  const gateSnapshot = evaluateCurriculumGates({
    lessons: DEFAULT_LESSONS,
    completedTaskIds: ['l1-t1', 'l1-t2'],
    staleTaskIds: ['l1-t3'],
    masteryStats: DEFAULT_MASTERY_STATS,
  });

  const coursesHtml = renderToStaticMarkup(
    React.createElement(CoursesTab, {
      lesson: DEFAULT_LESSONS[0],
      lessons: DEFAULT_LESSONS,
      completedLessons: [],
      completedTaskIds: ['l1-t1', 'l1-t2'],
      staleTaskIds: ['l1-t3'],
      errorCountsByLesson: {},
      gateSnapshot,
      onSelectLessonFromList: noop,
      onOpenMastery: noop,
      onOpenWhatsNew: noop,
    })
  );
  assert.match(coursesHtml, /3-Track Curriculum/);
  assert.match(coursesHtml, /track-section-rust-core/);
  assert.match(coursesHtml, /track-section-expressions-bits/);
  assert.match(coursesHtml, /track-section-ieee-754/);
  assert.match(coursesHtml, /data-locked="true"/);
  assert.match(coursesHtml, /Re-verify/);
  assert.match(coursesHtml, /1\/14 unlocked/);

  const reconciled = reconcileUpgradeReportWithProgress(buildWhatsNewCatalogReport(), {
    completedLessons: [1],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    staleTaskIds: ['l11-t1'],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      taskMastery: {
        'l1-t3': {
          independence: 'independent',
          attempts: 1,
          hintsUsed: 0,
          completedAt: 1000,
          verifiedRevision: 2,
        },
      },
    },
  });

  const bannerHtml = renderToStaticMarkup(
    React.createElement(CurriculumUpgradeBanner, {
      report: reconciled,
      onApplyRecommendation: noop,
      onDismiss: noop,
    })
  );
  assert.match(bannerHtml, /curriculum-upgrade-banner/);
  assert.match(bannerHtml, /1\/4 verified with rustc/);
  assert.match(bannerHtml, /Verified with rustc/);
  assert.match(bannerHtml, /Redo L11 Step 1/);
  assert.match(bannerHtml, /Open Lesson 9/);
  assert.match(bannerHtml, /Open Lesson 10/);
});

test('tokenizeMathInlineText and MathInlineText render inline probability/signals expressions as KaTeX spans', async () => {
  const { tokenizeMathInlineText, MathInlineText } = await import('./math/MathInlineText');
  const { buildMathNextDirective } = await import('./math/mathWorkspaceDirectives');
  const { getMathCourseSpec } = await import('../data/courses/mathCourses');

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

  const { mathExpressionToLatex } = await import('../utils/math/mathExpressionLatex');
  assert.equal(mathExpressionToLatex('2^(E−127)'), '2^{E-127}');
  assert.equal(mathExpressionToLatex('e^(−2t)'), 'e^{-2t}');
  assert.equal(mathExpressionToLatex('‖A‖_F'), String.raw`\lVert A \rVert_F`);
  assert.equal(mathExpressionToLatex('||Ax−b||^2'), String.raw`\lVert Ax-b \rVert^2`);
  assert.equal(mathExpressionToLatex('z^-1'), 'z^{-1}');
  assert.equal(mathExpressionToLatex('z⁻¹'), 'z^{-1}');

  const html = renderToStaticMarkup(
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
    '../utils/guideCalmCopy'
  );
  const { resolveNextMenuItemIndex, resolveNextTabIndex } = await import('../utils/tablistKeyboard');
  const { MathProblemLab, isPureMathTableCell } = await import('./math/MathProblemLab');
  const { getMathCourseSpec } = await import('../data/courses/mathCourses');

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
  const problemLabHtml = renderToStaticMarkup(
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
  const trapLabHtml = renderToStaticMarkup(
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

  const { CramFadedExampleStep } = await import('./math/CramFadedExampleStep');
  const { PROBABILITY_CRAM_PACK } = await import('../data/courses/mathCramPacks');
  const fadedHtml = renderToStaticMarkup(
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

test('Modularity & Redundancy: domainValidators, WorkspacePaneTabBar, MobileWorkspaceTablist, and GuideConductorBarShell', async () => {
  const {
    clampValidLessonId,
    sanitizeValidLessonIdList,
    sanitizeValidTaskIdList,
    sanitizeEditorSplitPct,
    sanitizeMathCourseProgress,
  } = await import('../utils/domainValidators');
  const { WorkspacePaneTabBar } = await import('./navigation/WorkspacePaneTabBar');
  const { MobileWorkspaceTablist } = await import('./navigation/MobileWorkspaceTablist');
  const { GuideConductorBarShell } = await import('./guide/GuideConductorBarShell');

  assert.equal(clampValidLessonId(1, 2), 1);
  assert.equal(clampValidLessonId(9999, 2), 2);
  assert.deepEqual(sanitizeValidLessonIdList([1, 2, 1, 999, 'bad']), [1, 2]);
  assert.deepEqual(sanitizeValidTaskIdList(['l1-t1', 'l1-t1', 'invalid-id']), ['l1-t1']);
  assert.equal(sanitizeEditorSplitPct(50), 50);
  assert.equal(sanitizeEditorSplitPct(10), null);

  const sanitizedMath = sanitizeMathCourseProgress(
    { activeModuleId: 'prob-m1', completedProblemIds: ['p1', 42], passedTrapIds: ['t1'] },
    'prob-m2'
  );
  assert.equal(sanitizedMath?.activeModuleId, 'prob-m1');
  assert.deepEqual(sanitizedMath?.completedProblemIds, ['p1']);

  const paneTabBarHtml = renderToStaticMarkup(
    React.createElement(WorkspacePaneTabBar, {
      ariaLabel: 'Course pane views',
      activeTab: 'lesson',
      onSelectTab: noop,
      isPaneExpanded: false,
      onToggleExpandPane: noop,
      tabs: [
        { id: 'lesson', label: 'Lesson', testId: 'tab-lesson', Icon: () => null },
        { id: 'tasks', label: 'Practice', testId: 'tab-tasks', Icon: () => null },
      ],
    })
  );
  assert.match(paneTabBarHtml, /role="tablist"/);
  assert.match(paneTabBarHtml, /data-testid="tab-lesson"/);
  assert.match(paneTabBarHtml, /var\(--course-accent\)/);

  const mobileTabHtml = renderToStaticMarkup(
    React.createElement(MobileWorkspaceTablist, {
      ariaLabel: 'Mobile workspace view',
      activeTab: 'lesson',
      onSelectTab: noop,
      tabs: [
        { id: 'lesson', label: 'Lesson', Icon: () => null },
        { id: 'editor', label: 'Code', Icon: () => null },
      ],
    })
  );
  assert.match(mobileTabHtml, /role="tablist"/);
  assert.match(mobileTabHtml, /aria-selected="true"/);

  const conductorHtml = renderToStaticMarkup(
    React.createElement(GuideConductorBarShell, {
      ariaLabel: 'Unified Course Guide',
      testId: 'test-guide-conductor',
      accentColor: '#f59e0b',
      leadIcon: null,
      contextNode: React.createElement('span', null, 'Mod 1'),
      headlineText: 'Master Continuous Signals',
      actionsSlot: React.createElement('button', { type: 'button' }, 'Start Step 1'),
      askGuideBtnTestId: 'test-ask-guide-btn',
      detailsDrawerContent: React.createElement('div', null, 'Details'),
      renderChatDrawer: () => React.createElement('div', null, 'Drawer'),
    })
  );
  assert.match(conductorHtml, /Master Continuous Signals/);
  assert.match(conductorHtml, /Start Step 1/);
  assert.match(conductorHtml, /AI Guide/);
  assert.match(conductorHtml, /relative z-25/);
  assert.match(conductorHtml, /min-h-8/);

  const {
    formatCourseDisplayKcCode,
    getCourseDisplayLessonNumber,
    selectCourseProgressViewModel,
  } = await import('../hooks/progress/courseLessonScope');
  assert.equal(getCourseDisplayLessonNumber(11, 'ieee754'), 1);
  assert.equal(formatCourseDisplayKcCode('KC 11.2', 'ieee754'), 'KC 1.2');
  assert.equal(formatCourseDisplayKcCode('KC 14.1', 'ieee754'), 'KC 4.1');
  assert.equal(formatCourseDisplayKcCode('KC 11.2', 'rust'), 'KC 11.2');

  const probViewModel = selectCourseProgressViewModel({
    activeCourseId: 'probability',
    activeCourseLabMode: 'math',
    activeCourseCode: 'PROB-101',
    completedCount: 3,
    totalLessons: 14,
    rustCompletedCount: 3,
    ieeeCompletedCount: 1,
    probCuratedIndex: new Set(['p1', 'p2', 't1']),
    probTotal: 10,
    probabilityProgress: {
      completedProblemIds: ['p1', 'p2', 'custom-p1'],
      passedTrapIds: ['t1'],
    },
    snsCuratedIndex: new Set(['s1']),
    snsTotal: 8,
    signalsProgress: {
      completedProblemIds: [],
      passedTrapIds: [],
    },
  });
  assert.equal(probViewModel.progressText, '3/10 verified (+1)');
  assert.equal(probViewModel.progressByCourse.probability.done, 3);
  assert.equal(probViewModel.progressByCourse.probability.total, 10);
  assert.equal(probViewModel.progressByCourse.rust.done, 3);
  assert.equal(probViewModel.progressByCourse.ieee754.done, 1);

  const { createShallowSelectorSnapshot, createWorkbenchStore } = await import(
    '../context/workbenchStore'
  );
  const store = createWorkbenchStore({ lessonId: 1, editorText: 'fn main() {}' });
  let notifyCount = 0;
  store.subscribe(() => {
    notifyCount += 1;
  });
  const getLessonSlice = createShallowSelectorSnapshot(store, (s) => ({ lessonId: s.lessonId }));
  const firstSnap = getLessonSlice();
  // Setting shallow-equal root state is a no-op
  store.setState({ lessonId: 1, editorText: 'fn main() {}' });
  assert.equal(notifyCount, 0);
  // Updating unrelated editorText notifies subscribers, but getLessonSlice returns the exact same object reference
  store.setState({ lessonId: 1, editorText: 'fn main() { println!("hi"); }' });
  assert.equal(notifyCount, 1);
  assert.equal(getLessonSlice(), firstSnap);
});

test('MathCoursePane lands directly on Topics without Course Home lobby, Contextual Formulas render inline, and Casual Bank is read-only', async () => {
  const { MathCoursePane } = await import('./math/MathCoursePane');
  const { MathCramToolDrawers } = await import('./math/MathCramToolDrawers');
  const { MathContextualFormulasCard } = await import('./math/MathContextualFormulasCard');
  const { CourseProblemBankPanel } = await import('./bank/CourseProblemBankPanel');
  const { getCourseById } = await import('../data/courseCatalog');
  const { getMathCourseSpec } = await import('../data/courses/mathCourses');

  const ieeeCourse = getCourseById('ieee754');
  const ieeeSpec = getMathCourseSpec('ieee754');
  const mathPaneHtml = renderToStaticMarkup(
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

  const drawersHtml = renderToStaticMarkup(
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

  const formulasCardHtml = renderToStaticMarkup(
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

  const casualBankHtml = renderToStaticMarkup(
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

test('Every topic across all registered courses renders a unique visual specimen (key + SVG markup)', async () => {
  const { getMathCourseSpec, MATH_COURSE_IDS } = await import('../data/courses/mathCourses');
  const { renderTopicSpecimenSvg, resolveTopicSpecimenKey } = await import(
    './math/topicSpecimenSvgs'
  );
  const { resolveRustLessonSpecimenKey } = await import('./code/rustLessonSpecimenSvgs');
  const { RustCourseLobbyView } = await import('./code/RustCourseLobbyView');

  for (const courseId of MATH_COURSE_IDS) {
    const spec = getMathCourseSpec(courseId);
    const seenKeys = new Map<string, string>();
    const seenSvgs = new Map<string, string>();
    for (const mod of spec.modules) {
      const key = resolveTopicSpecimenKey(mod.visualizerKind, mod.id);
      assert.ok(
        !seenKeys.has(key),
        `Duplicate topic visual key "${key}" in ${courseId}: ${seenKeys.get(key)} and ${mod.id}`
      );
      seenKeys.set(key, mod.id);

      const svgHtml = renderToStaticMarkup(renderTopicSpecimenSvg(mod.visualizerKind, mod.id));
      assert.ok(
        !seenSvgs.has(svgHtml),
        `Duplicate rendered SVG in ${courseId}: ${seenSvgs.get(svgHtml)} and ${mod.id}`
      );
      seenSvgs.set(svgHtml, mod.id);
    }
  }

  const rustSeen = new Set<string>();
  for (const lesson of DEFAULT_LESSONS) {
    const key = resolveRustLessonSpecimenKey(lesson.id);
    assert.ok(!rustSeen.has(key), `Duplicate Rust visual "${key}" for lesson ${lesson.id}`);
    rustSeen.add(key);
  }
  assert.equal(rustSeen.size, DEFAULT_LESSONS.length);

  const rustLobbyHtml = renderToStaticMarkup(
    React.createElement(
      CourseHubProvider,
      null,
      React.createElement(
        WorkbenchProvider,
        null,
        React.createElement(RustCourseLobbyView, { onLaunchLesson: () => {} })
      )
    )
  );
  assert.match(rustLobbyHtml, /data-testid="rust-course-lobby"/);
  assert.match(rustLobbyHtml, /Choose a topic/);
  assert.match(rustLobbyHtml, /data-testid="rust-lesson-continue-btn"/);
  assert.match(rustLobbyHtml, /U\+03B1/);
  assert.match(rustLobbyHtml, />B1</);
  assert.doesNotMatch(rustLobbyHtml, />F9</);

  const { MathCoursePane } = await import('./math/MathCoursePane');
  const probSpec = getMathCourseSpec('probability');
  const probHtml = renderToStaticMarkup(
    React.createElement(MathCoursePane, {
      course: probSpec,
      activeModule: probSpec.modules[0],
      activeItem: { kind: 'problem', problem: probSpec.modules[0].problems[0] },
      progress: {
        activeModuleId: probSpec.modules[0].id,
        completedProblemIds: [],
        passedTrapIds: [],
        attemptsByItemId: {},
      },
      onSelectModule: noop,
      onSelectProblem: noop,
      onSelectTrap: noop,
    })
  );
  assert.match(probHtml, /Unlock after Topic 1/);
  assert.match(probHtml, /Lesson \+ \d+ steps/);
  assert.match(probHtml, /disabled=""/);

  const { MathTopicLessonStage } = await import('./math/MathTopicLessonStage');
  const { computeModuleLessonSummary } = await import('./math/mathWorkspaceDirectives');
  const {
    formatIeeeHeroBreakdown,
    getBayesMissionsForModule,
    getIeeeMissionsForModule,
  } = await import('./math/lessonMissions');
  const { stripDirectionalVisualCue } = await import('./math/mathLessonFlow');
  const { decodeIeee754Bits, IEEE754_PRESETS } = await import('../utils/visualizers/ieee754Bits');

  assert.equal(
    stripDirectionalVisualCue('Lower sampling rate f_s below 2 f_max in the ADC sampler below to watch.'),
    'Lower sampling rate f_s below 2 f_max in the ADC sampler to watch.'
  );

  const m1Missions = getIeeeMissionsForModule('ieee-m1');
  assert.equal(m1Missions.length, 3);
  assert.equal(m1Missions[0].check(decodeIeee754Bits(0xc0d0_0000n, 'f32')), false);
  assert.equal(m1Missions[0].check(decodeIeee754Bits(0x40d0_0000n, 'f32')), true);
  assert.equal(m1Missions[1].check(decodeIeee754Bits(0x4050_0000n, 'f32')), true);
  assert.equal(m1Missions[2].check(decodeIeee754Bits(0x40c0_0000n, 'f32')), true);

  const bayesMissions = getBayesMissionsForModule('prob-m1');
  assert.equal(bayesMissions.length, 2);
  assert.equal(
    bayesMissions[0].check({ prevalencePct: 1, sensitivityPct: 95, falsePosPct: 5, posterior: 0.16, tpCount: 10, fpCount: 50 }),
    true
  );

  const sixPreset = IEEE754_PRESETS.find((p) => p.id === 'six')!;
  const sixChambers = formatIeeeHeroBreakdown(decodeIeee754Bits(sixPreset.bits32, 'f32'));
  assert.equal(sixChambers.signSymbol, '+');
  assert.equal(sixChambers.expBits.length, 8);
  assert.equal(sixChambers.topFracBits[0].weightLabel, '½');
  assert.equal(sixChambers.topFracBits[0].value, 1);
  assert.equal(sixChambers.significandLabel, '1.5');

  const {
    BINARY_FOUNDATION_MISSIONS,
    FRACTION_FOUNDATION_MISSIONS,
    HEX_FOUNDATION_MISSIONS,
    decodeBinaryFraction,
    decodeHexByte,
    decodeUint8Binary,
    resolveLessonChapterPlan,
    stepUint8,
    toggleFractionBit,
    toggleUint8Bit,
  } = await import('../utils/math/foundationsEngine');

  const b13 = decodeUint8Binary(13);
  assert.equal(b13.groupedBinary, '0000 1101');
  assert.deepEqual(b13.activeWeights, [8, 4, 1]);
  assert.equal(toggleUint8Bit(5, 3), 13);
  assert.equal(stepUint8(7, 1), 8);
  assert.equal(BINARY_FOUNDATION_MISSIONS[0].check(5), true);
  assert.equal(BINARY_FOUNDATION_MISSIONS[1].check(13), true);
  assert.equal(BINARY_FOUNDATION_MISSIONS[2].check(8), true);

  const f075 = decodeBinaryFraction(toggleFractionBit(toggleFractionBit(0, 1), 2));
  assert.equal(f075.value, 0.75);
  assert.equal(FRACTION_FOUNDATION_MISSIONS[0].check(f075.mask), true);
  assert.equal(FRACTION_FOUNDATION_MISSIONS[1].check(0b000110), true);

  const hex4c = decodeHexByte(0x4c);
  assert.equal(hex4c.hexCode, '0x4C');
  assert.equal(hex4c.high.hexChar, '4');
  assert.equal(hex4c.low.hexChar, 'C');
  assert.equal(HEX_FOUNDATION_MISSIONS[0].check(0x0a), true);
  assert.equal(HEX_FOUNDATION_MISSIONS[1].check(0x0f), true);
  assert.equal(HEX_FOUNDATION_MISSIONS[2].check(0x4c), true);

  const ieeeSpec = getMathCourseSpec('ieee754');
  const ieeeSummary = computeModuleLessonSummary(ieeeSpec.modules[0], [], []);
  assert.equal(ieeeSummary.nextPracticeLabel, 'Start Problem 1');

  const ieeePlanFresh = resolveLessonChapterPlan({
    moduleId: ieeeSpec.modules[0].id,
    moduleNumber: 1,
    moduleTitle: ieeeSpec.modules[0].title,
    moduleShortTitle: ieeeSpec.modules[0].shortTitle,
    coreIdea: ieeeSpec.modules[0].summary,
    isIeee: true,
    doneCount: 0,
  });
  assert.equal(ieeePlanFresh.defaultChapterId, 'found-bits');
  assert.equal(ieeePlanFresh.chapters.length, 7);

  // Fresh IEEE Topic 1 opens on ground-zero Bits & Binary with zero premature jargon, zero chapter choices, and no Practice link
  const ieeeBitsHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: ieeeSummary.totalCount,
      nextPracticeLabel: ieeeSummary.nextPracticeLabel,
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeBitsHtml, /data-testid="math-topic-lesson-stage"/);
  assert.match(ieeeBitsHtml, /data-testid="lesson-anchor-goal"/);
  assert.match(ieeeBitsHtml, /data-testid="binary-foundations-lab"/);
  assert.match(ieeeBitsHtml, /data-testid="lesson-mission-prompt"/);
  assert.match(ieeeBitsHtml, /data-testid="lesson-next-chapter-btn"/);
  assert.match(ieeeBitsHtml, />Skip to Fractions</);
  assert.match(ieeeBitsHtml, /data-testid="topic-mode-lesson-tab"/);
  assert.match(ieeeBitsHtml, /data-testid="topic-mode-practice-tab"/);
  assert.doesNotMatch(ieeeBitsHtml, /data-testid="lesson-start-practice-btn"/);
  assert.doesNotMatch(ieeeBitsHtml, /data-testid="lesson-quiet-practice-link"/);
  assert.doesNotMatch(ieeeBitsHtml, /data-testid="lesson-chapter-found-hex"/);
  assert.doesNotMatch(ieeeBitsHtml, /Before 32-bit|First:/);
  assert.doesNotMatch(ieeeBitsHtml, /data-testid="hero-ieee754-stage"/);
  assert.doesNotMatch(ieeeBitsHtml, /id="math-answer-input"/);

  // Returning learner (doneCount > 0) gets chapter jump rail & Practice link
  const ieeeReturningHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 2,
      totalCount: 5,
      nextPracticeLabel: 'Continue Problem 3',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeReturningHtml, /data-testid="hero-ieee754-stage"/);
  assert.match(ieeeReturningHtml, /data-testid="lesson-chapter-found-bits"/);
  assert.match(ieeeReturningHtml, /data-testid="topic-mode-lesson-tab"/);
  assert.match(ieeeReturningHtml, /data-testid="topic-mode-practice-tab"/);
  assert.match(ieeeReturningHtml, /2\/5/);

  // Chapter 2 (Binary Fractions) & Chapter 3 (Hexadecimal)
  const ieeeFracHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'found-fractions',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeFracHtml, /data-testid="fraction-foundations-lab"/);
  assert.match(ieeeFracHtml, /Skip to /);

  const ieeeHexHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[1],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'found-hex',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeHexHtml, /data-testid="hex-foundations-lab"/);
  assert.match(ieeeHexHtml, /data-testid="lesson-anchor-goal"/);
  assert.match(ieeeHexHtml, /Skip to /);

  // Chapter 4 (32-Bit Float Stage)
  const ieeeLabHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'lab',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeLabHtml, /data-testid="hero-ieee754-stage"/);
  assert.match(ieeeLabHtml, /Skip to /);
  assert.doesNotMatch(ieeeLabHtml, /data-testid="lesson-start-practice-btn"/);

  // Chapter 5 (Formula Theater)
  const ieeeFormulaHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'formula',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeFormulaHtml, /data-testid="lesson-formula-theater"/);
  assert.match(ieeeFormulaHtml, /data-testid="lesson-active-variable"/);
  assert.match(ieeeFormulaHtml, />Continue</);
  assert.doesNotMatch(ieeeFormulaHtml, /data-testid="lesson-start-practice-btn"/);

  // Chapter 6 (Worked Example -> earned practice CTA appears here!)
  const ieeeExampleHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'example',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeExampleHtml, /data-testid="lesson-worked-case"/);
  assert.match(ieeeExampleHtml, /data-testid="lesson-reveal-example-btn"/);
  assert.match(ieeeExampleHtml, /data-testid="lesson-load-worked-preset-btn"/);
  assert.match(ieeeExampleHtml, /data-testid="lesson-faded-check"/);
  assert.match(ieeeExampleHtml, /data-testid="lesson-start-practice-btn"/);

  // Ground-zero foundation engines for Probability, Linear Algebra, and Signals
  const {
    LA_COMBINE_MISSIONS,
    PROB_CHANCE_MISSIONS,
    PROB_COMBINE_MISSIONS,
    SNS_SHIFT_MISSIONS,
    computeMarbleChance,
    computeVectorCombination,
    computeWeatherOverlap,
    describeTimeTransform,
  } = await import('../utils/math/courseFoundationLabs');
  const { buildMathGuideQuickPrompts } = await import('./math/mathWorkspaceDirectives');

  assert.equal(computeMarbleChance(5, 10).pct, 50);
  assert.equal(PROB_CHANCE_MISSIONS[0].check(5), true);
  assert.equal(computeWeatherOverlap(3).eitherCount, 11);
  assert.equal(PROB_COMBINE_MISSIONS[0].check({ filterMode: 'and', overlapCount: 3 }), true);
  assert.equal(computeVectorCombination(2, 1).hitTarget, true);
  assert.equal(LA_COMBINE_MISSIONS[0].check({ a: 1, b: 1 }), true);
  assert.equal(LA_COMBINE_MISSIONS[1].check({ a: 2, b: 1 }), true);
  assert.equal(describeTimeTransform(2, false).formulaText, 'x(t − 2)');
  assert.equal(SNS_SHIFT_MISSIONS[0].check({ shift: 2, reversed: false }), true);

  const lessonPrompts = buildMathGuideQuickPrompts(
    probSpec.modules[0],
    { kind: 'problem', problem: probSpec.modules[0].problems[0] },
    { isLessonView: true }
  );
  assert.equal(lessonPrompts[0].label, 'Explain this simply');

  // Probability Topic 1 opens from true ground-zero (Marbles Chance -> AND vs OR -> 100-Tile Conditioning)
  const probChanceHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: probSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(probChanceHtml, /data-testid="prob-chance-lab"/);
  assert.match(probChanceHtml, /Skip to /);
  assert.doesNotMatch(probChanceHtml, /Before Bayes/);
  assert.doesNotMatch(probChanceHtml, /data-testid="lesson-start-practice-btn"/);

  const probCombineHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: probSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'found-prob-combine',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(probCombineHtml, /data-testid="prob-combine-lab"/);

  const probPrimerHtml = renderToStaticMarkup(
    React.createElement(MathTopicLessonStage, {
      module: probSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'found-primer',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(probPrimerHtml, /data-testid="prob-foundations-primer"/);
});

test('i18n EN/ID dictionary has 100% key parity, localizes courses/AI prompts, and LanguageToggleButton SSR-renders cleanly', async () => {
  const { EN_TRANSLATIONS, ID_TRANSLATIONS } = await import('../utils/i18nTranslations.ts');
  const {
    getAiLanguageDirective,
    getLocalizedCourseText,
    getUiLanguage,
    setUiLanguage,
    toggleUiLanguage,
    translate,
  } = await import('../utils/i18n.ts');
  const { LanguageToggleButton } = await import('./navigation/LanguageToggleButton.tsx');
  const { COURSE_CATALOG } = await import('../data/courseCatalog.ts');

  const enKeys = Object.keys(EN_TRANSLATIONS) as Array<keyof typeof EN_TRANSLATIONS>;
  const idKeys = Object.keys(ID_TRANSLATIONS);
  assert.equal(idKeys.length, enKeys.length, 'EN and ID dictionaries must have identical key count');
  for (const key of enKeys) {
    assert.ok(
      typeof ID_TRANSLATIONS[key] === 'string' && ID_TRANSLATIONS[key].trim().length > 0,
      `Missing Indonesian translation for key "${key}"`
    );
  }

  setUiLanguage('en');
  assert.equal(getUiLanguage(), 'en');
  assert.equal(translate('nav.studyPlan', 'en'), 'Study Plan');
  assert.equal(translate('home.dueCount', 'id', { count: 4 }), '4 perlu diulas');
  assert.equal(getAiLanguageDirective('en'), '');
  assert.match(getAiLanguageDirective('id'), /Bahasa Indonesia/);

  assert.equal(toggleUiLanguage(), 'id');
  assert.equal(getUiLanguage(), 'id');
  for (const course of COURSE_CATALOG) {
    const localized = getLocalizedCourseText(course, 'id');
    assert.ok(localized.title.trim().length > 0);
    assert.ok(localized.shortTitle.trim().length > 0);
  }

  const topbarHtml = renderToStaticMarkup(
    React.createElement(LanguageToggleButton, { variant: 'topbar' })
  );
  assert.match(topbarHtml, /data-testid="topbar-language-toggle"/);

  const segmentedHtml = renderToStaticMarkup(
    React.createElement(LanguageToggleButton, { variant: 'segmented' })
  );
  assert.match(segmentedHtml, /Bahasa Indonesia/);
  assert.match(segmentedHtml, /English/);

  setUiLanguage('en');
  assert.equal(getUiLanguage(), 'en');
});

test('Check [12] Course & Foundation Invariants pass cleanly (bit/fraction exponents, mission solvability, catalog parity, zero raw markdown leaks)', async () => {
  const { auditCourseAndFoundationInvariants } = await import(
    '../../scripts/doctor/courseAndFoundationAudit.ts'
  );
  const { decodeUint8Binary, decodeBinaryFraction } = await import(
    '../utils/math/foundationsEngine.ts'
  );

  const uint8 = decodeUint8Binary(170);
  assert.deepEqual(
    uint8.bits.map((b) => b.exponent),
    [7, 6, 5, 4, 3, 2, 1, 0]
  );
  for (const bit of uint8.bits) {
    assert.equal(2 ** bit.exponent, bit.weight);
  }

  const frac = decodeBinaryFraction(0b110000);
  assert.deepEqual(
    frac.bits.map((b) => b.exponent),
    [-1, -2, -3, -4, -5, -6]
  );
  for (const bit of frac.bits) {
    assert.ok(Math.abs(2 ** bit.exponent - bit.decimalValue) < 1e-12);
  }

  const issues = auditCourseAndFoundationInvariants(process.cwd());
  assert.deepEqual(issues, [], `Expected 0 invariant issues, got:\n${issues.join('\n')}`);
});

test('Phase 3: FOUNDATION_LAB_REGISTRY drives chapter order, mission flags, and single-hook MathFoundationsStage SSR cleanly', async () => {
  const {
    FOUNDATION_LAB_REGISTRY,
    getFoundationChaptersForModule,
    isMissionBackedFoundationChapter,
  } = await import('./math/foundationLabRegistry.tsx');
  const { MathFoundationsStage } = await import('./math/MathFoundationsStage.tsx');

  assert.ok(FOUNDATION_LAB_REGISTRY.length >= 9);
  assert.deepEqual(
    getFoundationChaptersForModule('mp-m2').map((c) => c.id),
    ['found-mp-bitmask']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('ieee-m1').map((c) => c.id),
    ['found-bits', 'found-fractions', 'found-sci2', 'found-normal-bias']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('ieee-m2').map((c) => c.id),
    ['found-hex']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('prob-m1').map((c) => c.id),
    ['found-prob-chance', 'found-prob-combine', 'found-primer']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('la-m1').map((c) => c.id),
    ['found-primer', 'found-la-combine']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('sns-m1').map((c) => c.id),
    ['found-primer', 'found-sns-shift']
  );

  assert.equal(isMissionBackedFoundationChapter('found-primer'), false);
  assert.equal(isMissionBackedFoundationChapter('lab'), false);

  for (const entry of FOUNDATION_LAB_REGISTRY) {
    assert.equal(isMissionBackedFoundationChapter(entry.id), true);
    const html = renderToStaticMarkup(
      React.createElement(MathFoundationsStage, {
        moduleId: entry.moduleId,
        chapterId: entry.id,
        onChapterComplete: noop,
      })
    );
    assert.ok(html.length > 100, `Expected non-empty SSR render for foundation lab "${entry.id}"`);
  }
});

test('Phase 4: Unified COURSE_CATALOG derivation and single-map mathProgressByCourse work across router, TopBar selector, surgical drill, and CalibrationCribModal', async () => {
  const { COURSE_CATALOG, CATALOG_MATH_COURSE_IDS, isCatalogMathCourseId } = await import(
    '../data/courseCatalog.ts'
  );
  const { isMathCourseId, MATH_COURSE_IDS } = await import('../data/courses/mathCourses.ts');
  const { selectCourseProgressViewModel } = await import('../hooks/progress/courseLessonScope.ts');
  const { parseWorkbenchUrl } = await import('../utils/urlRouter.ts');
  const { buildSurgicalDrillSet } = await import('../utils/diagnostics/surgicalDrillEngine.ts');
  const { CalibrationCribModal } = await import('./retention/CalibrationCribModal.tsx');

  const expectedMathIds = COURSE_CATALOG.filter((c) => c.labMode === 'math').map((c) => c.id);
  assert.deepEqual([...CATALOG_MATH_COURSE_IDS], expectedMathIds);
  assert.deepEqual([...MATH_COURSE_IDS].sort(), [...expectedMathIds].sort());
  assert.equal(isMathCourseId('rust'), false);
  for (const id of expectedMathIds) {
    assert.equal(isCatalogMathCourseId(id), true);
    assert.equal(isMathCourseId(id), true);
  }

  assert.equal(parseWorkbenchUrl('/course/linear-algebra/module/la-m3').moduleId, 'la-m3');
  assert.equal(parseWorkbenchUrl('/course/ieee754/module/ieee-m2').moduleId, 'ieee-m2');
  assert.equal(parseWorkbenchUrl('/course/ieee754/module/la-m3').moduleId, undefined);

  const mathProgressByCourse = {
    probability: {
      activeModuleId: 'prob-m1',
      completedProblemIds: ['prob-m1-p1'],
      passedTrapIds: [],
      attemptsByItemId: {},
      confidenceByItemId: {},
    },
    'signals-systems': {
      activeModuleId: 'sns-m1',
      completedProblemIds: [],
      passedTrapIds: [],
      attemptsByItemId: {},
      confidenceByItemId: {},
    },
    'linear-algebra': {
      activeModuleId: 'la-m1',
      completedProblemIds: ['la-m1-p1'],
      passedTrapIds: [],
      attemptsByItemId: {},
      masteryTierByItemId: { 'la-m1-p1': 'assisted' as const },
      confidenceByItemId: { 'la-m1-p1': 'solid' as const },
    },
    ieee754: {
      activeModuleId: 'ieee-m1',
      completedProblemIds: ['ieee-m1-p1'],
      passedTrapIds: [],
      attemptsByItemId: {},
      masteryTierByItemId: { 'ieee-m1-p1': 'assisted' as const },
      confidenceByItemId: { 'ieee-m1-p1': 'solid' as const },
    },
  };

  const vm = selectCourseProgressViewModel({
    activeCourseId: 'linear-algebra',
    activeCourseLabMode: 'math',
    activeCourseCode: 'EE-ALIN',
    completedCount: 0,
    totalLessons: 14,
    rustCompletedCount: 2,
    ieeeCompletedCount: 0,
    mathProgressByCourse,
  });
  assert.equal(vm.progressByCourse['linear-algebra'].done, 1);
  assert.equal(vm.progressByCourse.ieee754.done, 1);
  assert.match(vm.progressText, /^1\/\d+ verified$/);

  const surgical = buildSurgicalDrillSet({
    deck: {},
    mathProgressByCourse,
    courseFilter: 'ieee754',
    limit: 3,
  });
  assert.ok(surgical.length > 0 && surgical.every((item) => item.courseId === 'ieee754'));

  const modalHtml = renderToStaticMarkup(
    React.createElement(CalibrationCribModal, {
      isOpen: true,
      initialTab: 'crib',
      deck: {},
      mathProgressByCourse,
      onClose: noop,
      onLaunchReviewItem: noop,
    })
  );
  assert.match(modalHtml, /Linear Algebra/);
  assert.match(modalHtml, /IEEE 754/);
});

test('EL3012 Microprocessor Systems course renders all 4 visualizers, foundation lab, and 1-Day Cram pack cleanly', async () => {
  const { getMathCourseSpec } = await import('../data/courses/mathCourses.ts');
  const { getMathCramPack } = await import('../data/courses/mathCramPacks.ts');
  const MicroprocessorVisualizerBundle = (
    await import('./visualizers/MicroprocessorVisualizerBundle.tsx')
  ).default;

  const spec = getMathCourseSpec('microprocessor');
  assert.equal(spec.courseCode, 'EL3012');
  assert.equal(spec.modules.length, 9);

  const pack = getMathCramPack('microprocessor');
  assert.equal(pack.courseId, 'microprocessor');
  assert.equal(pack.stages.length, 5);
  assert.equal(pack.blitzItems.length, 12);

  for (const kind of ['mp-gpio-register', 'mp-adc-timer', 'mp-rtos-fsm', 'mp-soc-wireless'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(MicroprocessorVisualizerBundle, { kind })
    );
    assert.match(html, new RegExp(`data-testid="${kind}-visualizer"`));
  }
});

test('Phase 2: Microprocessor sync, FSRS backfill/calibration/crib, procedural lab variations & Quick-ID Blitz work with zero Probability fallback', async () => {
  const { buildPerCourseProgressDocs } = await import('../utils/cloudSyncLocalStore.ts');
  const { backfillFsrsDeckFromProgress } = await import('../utils/fsrs/fsrsGradeMapper.ts');
  const { computeCalibrationMatrix } = await import('../utils/fsrs/fsrsCalibration.ts');
  const { buildPersonalizedCribSheet } = await import('../utils/fsrs/fsrsCribSheet.ts');
  const { getProceduralFamiliesForLabItem } = await import('../utils/math/proceduralCourseAdapter.ts');
  const { buildProceduralBlitzDeck } = await import('../utils/math/proceduralBlitzGenerator.ts');
  const { getMathCourseSpec } = await import('../data/courses/mathCourses.ts');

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

test('Phase 2: ConceptSequence chapters, LAB_MISSION_REGISTRY, and progressive visualizer disclosure work cleanly', async () => {
  const { resolveLessonChapterPlan } = await import('../utils/math/foundationsEngine.ts');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceBridgeChapters } = await import(
    '../data/courses/conceptSequenceRegistry.ts'
  );
  const { ConceptSequenceBridgeCard } = await import('./math/conceptEngine/ConceptSequenceBridgeCard.tsx');
  const { LAB_MISSION_REGISTRY, getGuidedLabMissionsForModule } = await import('./math/labMissionRegistry.ts');
  const { VectorGeometryLab } = await import('./visualizers/LinalgCoreLabs.tsx');
  const { DraggablePoleZeroBode } = await import('./visualizers/DraggablePoleZeroBode.tsx');

  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length, 62);
  for (const seq of CONCEPT_SEQUENCE_REGISTRY) {
    const plan = resolveLessonChapterPlan({
      moduleId: seq.moduleId,
      moduleNumber: 2,
      moduleTitle: seq.headline,
      moduleShortTitle: seq.shortLabel,
      coreIdea: seq.subtitle,
      isIeee: seq.moduleId.startsWith('ieee-'),
      doneCount: 0,
      bridgeChapters: getConceptSequenceBridgeChapters(seq.moduleId),
    });
    if (seq.moduleId === 'ieee-m1') {
      assert.ok(plan.chapters.some((c) => c.id === 'bridge' && c.shortLabel === 'Put It Together'));
      assert.equal(plan.defaultChapterId, 'found-bits');
    } else {
      assert.equal(plan.chapters[0].id, 'bridge');
      assert.equal(plan.defaultChapterId, 'bridge');
    }
    const html = renderToStaticMarkup(
      React.createElement(ConceptSequenceBridgeCard, { sequence: seq, onComplete: () => {} })
    );
    assert.ok(html.includes(`concept-sequence-bridge-${seq.moduleId}`));
  }

  assert.ok(LAB_MISSION_REGISTRY.length >= 10);
  assert.ok(getGuidedLabMissionsForModule('la-m1').length >= 1);
  assert.ok(getGuidedLabMissionsForModule('sns-m3').length >= 1);
  assert.ok(getGuidedLabMissionsForModule('mp-m1').length >= 1);

  const laM1Html = renderToStaticMarkup(React.createElement(VectorGeometryLab, { moduleId: 'la-m1' }));
  assert.ok(laM1Html.includes('la-vec-unlock-advanced'), 'la-m1 should gate Angle & Projection behind progressive toggle');

  const snsM3Html = renderToStaticMarkup(
    React.createElement(DraggablePoleZeroBode, { domain: 'z', moduleId: 'sns-m3' })
  );
  assert.ok(snsM3Html.includes('zplane-unlock-full'), 'sns-m3 should gate ROC & Bode behind progressive toggle');

  const {
    IoDriverVisualizer,
    BilinearFsmVisualizer,
    RtosGanttTimeline,
  } = await import('./visualizers/MpDriverAndDspVisualizers.tsx');

  assert.ok(renderToStaticMarkup(React.createElement(IoDriverVisualizer, {})).includes('mp-io-driver-visualizer'));
  assert.ok(renderToStaticMarkup(React.createElement(BilinearFsmVisualizer, {})).includes('mp-bilinear-visualizer'));
  assert.ok(
    renderToStaticMarkup(
      React.createElement(RtosGanttTimeline, { c1: 2, t1: 10, c2: 6, t2: 20, hyperperiod: 20 })
    ).includes('mp-rtos-gantt')
  );
});

test('Phase 1 Parametric Design Engine: non-unique valid designs pass, flawed designs fail with itemized checks, and DesignWorkbenchForm SSRs cleanly', async () => {
  const { verifyMathProblemAnswer } = await import('../utils/math/mathAnswerVerifier.ts');
  const { serializeDesignValues } = await import('../utils/math/designConstraintVerifier.ts');
  const {
    MP_M3_RELAY_DRIVER_DESIGN,
    MP_M5_TIMER_PRESCALER_DESIGN,
    IEEE_M2_CUSTOM_FP8_DESIGN,
    SNS_M6_ADC_FRONTEND_DESIGN,
    LA_M9_RIDGE_PARETO_DESIGN,
  } = await import('../data/courses/flagshipDesignProblems.ts');
  const { MathProblemPromptForm } = await import('./math/MathProblemPromptForm.tsx');
  const { MathProblemFeedbackBanner } = await import('./math/MathProblemFeedbackBanner.tsx');

  const all5 = [
    MP_M3_RELAY_DRIVER_DESIGN,
    MP_M5_TIMER_PRESCALER_DESIGN,
    IEEE_M2_CUSTOM_FP8_DESIGN,
    SNS_M6_ADC_FRONTEND_DESIGN,
    LA_M9_RIDGE_PARETO_DESIGN,
  ];
  for (const prob of all5) {
    assert.equal(prob.answerSpec.kind, 'design');
    const passRes = verifyMathProblemAnswer(prob, serializeDesignValues(prob.answerSpec.canonicalSolution));
    assert.equal(passRes.passed, true, `${prob.id} canonicalSolution should pass`);
    assert.ok((passRes.checks?.length ?? 0) >= 3);
    const failRes = verifyMathProblemAnswer(prob, serializeDesignValues(prob.answerSpec.canonicalFlawedAttempt));
    assert.equal(failRes.passed, false, `${prob.id} canonicalFlawedAttempt should fail`);
    assert.equal(failRes.errorCode, 'design-constraint');
  }

  // Non-unique design verification: two distinct ESP32 (P, N_alarm) pairs both pass!
  const altTimer = verifyMathProblemAnswer(
    MP_M5_TIMER_PRESCALER_DESIGN,
    serializeDesignValues({ prescaler: 800, nAlarm: 2500, isrStyle: 'volatile-flag' })
  );
  assert.equal(altTimer.passed, true);

  // SSR render of DesignWorkbenchForm + itemized checklist feedback banner
  const formHtml = renderToStaticMarkup(
    React.createElement(MathProblemPromptForm, {
      problem: MP_M3_RELAY_DRIVER_DESIGN,
      answerText: '',
      selectedChoiceId: null,
      isVerified: false,
      onChangeAnswerText: noop,
      onSelectChoice: noop,
      onSubmit: noop,
    })
  );
  assert.match(formHtml, /design-workbench-form/);
  assert.match(formHtml, /design-live-metrics/);

  const failRelay = verifyMathProblemAnswer(MP_M3_RELAY_DRIVER_DESIGN, '');
  const feedbackHtml = renderToStaticMarkup(
    React.createElement(MathProblemFeedbackBanner, {
      verification: failRelay,
      itemId: MP_M3_RELAY_DRIVER_DESIGN.id,
      itemTitle: MP_M3_RELAY_DRIVER_DESIGN.title,
      tier: 'verified',
      hasProceduralFamily: false,
      hasNextItem: false,
      onGenerateVariation: noop,
      onNextItem: noop,
      onSoloRetry: noop,
    })
  );
  assert.match(feedbackHtml, /design-constraint-checklist/);
});

test('Phase 2 Interactive Flowchart / FSM Builder & Trace Simulator: all 4 flagship labs pass canonical traces, catch loops/flaws, and SSR cleanly', async () => {
  const { verifyMathProblemAnswer } = await import('../utils/math/mathAnswerVerifier.ts');
  const { serializeFlowchartPayload } = await import('../utils/math/flowchartSimulator.ts');
  const {
    MP_M7_DEBOUNCE_FSM_FLOWCHART,
    MP_M7_EXTENDED_FSM_BLINK,
    IEEE_M4_DECODER_FLOWCHART,
    PROB_M3_DISTRIBUTION_FLOWCHART,
  } = await import('../data/courses/flagshipFlowchartProblems.ts');
  const { MathProblemPromptForm } = await import('./math/MathProblemPromptForm.tsx');

  const all4 = [
    MP_M7_DEBOUNCE_FSM_FLOWCHART,
    MP_M7_EXTENDED_FSM_BLINK,
    IEEE_M4_DECODER_FLOWCHART,
    PROB_M3_DISTRIBUTION_FLOWCHART,
  ];
  for (const prob of all4) {
    assert.equal(prob.answerSpec.kind, 'flowchart');
    const passRes = verifyMathProblemAnswer(
      prob,
      serializeFlowchartPayload(prob.answerSpec.canonicalSolution)
    );
    assert.equal(passRes.passed, true, `${prob.id} canonicalSolution should pass: ${passRes.feedback}`);
    assert.ok((passRes.checks?.length ?? 0) >= 2);
    const failRes = verifyMathProblemAnswer(
      prob,
      serializeFlowchartPayload(prob.answerSpec.canonicalFlawedAttempt)
    );
    assert.equal(failRes.passed, false, `${prob.id} canonicalFlawedAttempt should fail`);
    assert.equal(failRes.errorCode, 'flowchart-trace');
  }

  const formHtml = renderToStaticMarkup(
    React.createElement(MathProblemPromptForm, {
      problem: MP_M7_DEBOUNCE_FSM_FLOWCHART,
      answerText: '',
      selectedChoiceId: null,
      isVerified: false,
      onChangeAnswerText: noop,
      onSelectChoice: noop,
      onSubmit: noop,
    })
  );
  assert.match(formHtml, /flowchart-builder-form/);
  assert.match(formHtml, /flowchart-trace-player/);
  assert.match(formHtml, /<svg/);
});

test('Phase 3 Cross-Course Diagram Builders & Rust MasteryView Adapter: Bayes, Markov, FreeRTOS, and Rust L6/L8/L10 labs verify and SSR cleanly', async () => {
  const { verifyMathProblemAnswer } = await import('../utils/math/mathAnswerVerifier.ts');
  const {
    PROB_M1_BAYES_TREE_DESIGN,
    PROB_M10_AUGMENTED_MARKOV_FLOWCHART,
    MP_M8_FREERTOS_ARCH_DESIGN,
  } = await import('../data/courses/flagshipCrossCourseLabs.ts');
  const { RUST_DESIGN_FLOWCHART_LABS } = await import('../data/lessons/rustDesignFlowchartLabs.ts');
  const { RustDesignFlowchartTab } = await import('./mastery/RustDesignFlowchartTab.tsx');

  const all6 = [
    PROB_M1_BAYES_TREE_DESIGN,
    PROB_M10_AUGMENTED_MARKOV_FLOWCHART,
    MP_M8_FREERTOS_ARCH_DESIGN,
    ...RUST_DESIGN_FLOWCHART_LABS.map((l) => l.problem),
  ];

  for (const prob of all6) {
    assert.ok(prob.answerSpec.kind === 'design' || prob.answerSpec.kind === 'flowchart');
    const passRes = verifyMathProblemAnswer(prob, JSON.stringify(prob.answerSpec.canonicalSolution));
    assert.equal(passRes.passed, true, `${prob.id} canonicalSolution should pass: ${passRes.feedback}`);
    const failRes = verifyMathProblemAnswer(prob, JSON.stringify(prob.answerSpec.canonicalFlawedAttempt));
    assert.equal(failRes.passed, false, `${prob.id} canonicalFlawedAttempt should fail`);
  }

  // Non-unique Rust L10 bitfield layout check (alternate permutation passes!)
  const l10Prob = RUST_DESIGN_FLOWCHART_LABS.find((l) => l.lessonId === 10)!.problem;
  const altBitfield = verifyMathProblemAnswer(
    l10Prob,
    JSON.stringify({ sValid: 0, sMode: 1, sId: 4, sReading: 8 })
  );
  assert.equal(altBitfield.passed, true);

  const rustTabHtml = renderToStaticMarkup(
    React.createElement(RustDesignFlowchartTab, { activeLessonId: 6 })
  );
  assert.match(rustTabHtml, /rust-design-flowchart-tab/);
  assert.match(rustTabHtml, /flowchart-builder-form/);
});

test('Phase 4 Signal-Flow & Structural Diagram Evaluator + Procedural Design Variations: DF-II, Pole-Zero, KKT, and seeded variations verify & SSR cleanly', async () => {
  const { verifyMathProblemAnswer } = await import('../utils/math/mathAnswerVerifier.ts');
  const {
    SNS_M3_DIRECT_FORM_2_DIAGRAM,
    SNS_M4_POLE_ZERO_FILTER_DIAGRAM,
    LA_M10_KKT_BLOCKS_DIAGRAM,
  } = await import('../data/courses/flagshipDiagramProblems.ts');
  const {
    MP_M5_TIMER_PRESCALER_DESIGN,
    MP_M3_RELAY_DRIVER_DESIGN,
    SNS_M6_ADC_FRONTEND_DESIGN,
    LA_M9_RIDGE_PARETO_DESIGN,
  } = await import('../data/courses/flagshipDesignProblems.ts');
  const { generateProceduralDesignVariation } = await import('../utils/math/cramGenerators/index.ts');
  const { MathProblemPromptForm } = await import('./math/MathProblemPromptForm.tsx');

  for (const prob of [
    SNS_M3_DIRECT_FORM_2_DIAGRAM,
    SNS_M4_POLE_ZERO_FILTER_DIAGRAM,
    LA_M10_KKT_BLOCKS_DIAGRAM,
  ]) {
    assert.equal(prob.answerSpec.kind, 'diagram');
    const passRes = verifyMathProblemAnswer(prob, JSON.stringify(prob.answerSpec.canonicalSolution));
    assert.equal(passRes.passed, true, `${prob.id} canonicalSolution should pass: ${passRes.feedback}`);
    const failRes = verifyMathProblemAnswer(prob, JSON.stringify(prob.answerSpec.canonicalFlawedAttempt));
    assert.equal(failRes.passed, false, `${prob.id} canonicalFlawedAttempt should fail`);
    assert.equal(failRes.errorCode, 'diagram-invariant');

    const html = renderToStaticMarkup(
      React.createElement(MathProblemPromptForm, {
        problem: prob,
        answerText: '',
        selectedChoiceId: null,
        isVerified: false,
        onChangeAnswerText: noop,
        onSelectChoice: noop,
        onSubmit: noop,
      })
    );
    assert.match(html, /diagram-workbench-form/);
  }

  for (const base of [
    MP_M5_TIMER_PRESCALER_DESIGN,
    MP_M3_RELAY_DRIVER_DESIGN,
    SNS_M6_ADC_FRONTEND_DESIGN,
    LA_M9_RIDGE_PARETO_DESIGN,
  ]) {
    for (const seed of [1, 2, 3]) {
      const generated = generateProceduralDesignVariation(base, seed);
      assert.ok(generated && generated.answerSpec.kind === 'design', `${base.id} seed ${seed} should generate a design spec`);
      const p = verifyMathProblemAnswer(generated, JSON.stringify(generated.answerSpec.canonicalSolution));
      assert.equal(p.passed, true, `${base.id} seed ${seed} canonicalSolution must pass`);
      const f = verifyMathProblemAnswer(generated, JSON.stringify(generated.answerSpec.canonicalFlawedAttempt));
      assert.equal(f.passed, false, `${base.id} seed ${seed} canonicalFlawedAttempt must fail`);
    }
  }
});

test('Phase 3 Unified Shell: Rust LessonGuideTab enforces zero overlap between Lesson and Problem modes', async () => {
  const { LessonGuideTab } = await import('./lesson/LessonGuideTab.tsx');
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

  const lessonHtml = renderToStaticMarkup(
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
  const lesson11Html = renderToStaticMarkup(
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

  const problemHtml = renderToStaticMarkup(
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

test('LessonDiscoveryBar and MathProblemFeedbackBanner keep primary forward CTAs right-pinned with long copy', async () => {
  const { LessonDiscoveryBar } = await import('./math/LessonDiscoveryBar');
  const { MathProblemFeedbackBanner } = await import('./math/MathProblemFeedbackBanner');

  const longAha =
    'Aha! You constructed an exact IEEE 754 representation with sign, biased exponent, and normalized significand so every bit contributes directly to the final decoded value across the entire dynamic range.';
  const discoveryHtml = renderToStaticMarkup(
    React.createElement(LessonDiscoveryBar, {
      totalMissions: 3,
      missionIdx: 0,
      missionSolved: true,
      allComplete: false,
      prompt: 'Match the target value.',
      ahaText: longAha,
      completeText: 'All discoveries complete.',
      onReveal: noop,
      onAdvance: noop,
      onReplay: noop,
    })
  );
  assert.match(discoveryHtml, /data-testid="lesson-mission-aha"[^>]*class="[^"]*flex-col sm:flex-row/);
  assert.doesNotMatch(discoveryHtml, /data-testid="lesson-mission-aha"[^>]*class="[^"]*flex-wrap/);
  assert.match(discoveryHtml, /class="[^"]*flex-1 min-w-0/);
  assert.match(
    discoveryHtml,
    /data-testid="lesson-mission-next-btn"[^>]*class="[^"]*shrink-0 self-end sm:self-center/
  );

  const feedbackHtml = renderToStaticMarkup(
    React.createElement(MathProblemFeedbackBanner, {
      verification: {
        passed: true,
        feedback:
          'Exact match! Your probability derivation correctly accounts for the base rate, sensitivity, and false-positive rate across the entire sample space without dropping any conditioning term.',
      },
      itemId: 'prob-m1-p1',
      itemTitle: 'Bayes Update',
      tier: 'verified',
      hasProceduralFamily: false,
      hasNextItem: true,
      onGenerateVariation: noop,
      onNextItem: noop,
      onSoloRetry: noop,
    })
  );
  assert.match(feedbackHtml, /class="flex flex-col sm:flex-row sm:items-center justify-between[^"]*"/);
  assert.doesNotMatch(feedbackHtml, /class="flex flex-col sm:flex-row[^"]*flex-wrap/);
  assert.match(feedbackHtml, /class="flex items-start gap-1\.5 min-w-0 flex-1"/);
  assert.match(feedbackHtml, /shrink-0 self-end sm:self-center/);
  assert.match(feedbackHtml, /data-testid="math-next-item-btn"/);
});

test('TopicModeHeader renders Focus Audio trigger only inside FocusAudioContext.Provider', () => {
  const unwrappedHtml = renderToStaticMarkup(
    React.createElement(TopicModeHeader, {
      mode: 'lesson',
      onSelectMode: noop,
      topicLabel: 'Bayes Rule',
    })
  );
  assert.doesNotMatch(unwrappedHtml, /data-testid="topic-mode-focus-audio-btn"/);

  const wrappedHtml = renderToStaticMarkup(
    React.createElement(
      FocusAudioContext.Provider,
      { value: { isOpen: true, isActive: true, onToggle: noop } },
      React.createElement(TopicModeHeader, {
        mode: 'problem',
        onSelectMode: noop,
        topicLabel: 'Bayes Rule',
      })
    )
  );
  assert.match(wrappedHtml, /data-testid="topic-mode-focus-audio-btn"/);
  assert.match(wrappedHtml, /aria-pressed="true"/);
  assert.match(wrappedHtml, /rounded-full/);
});

test('LessonFormulaTheater renders all topic formulas visibly by default and ieee-m1 uses interactive Normal & Bias lab without Bridge label jargon', async () => {
  const { LessonFormulaTheater } = await import('./math/LessonFormulaTheater');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceBridgeChapters } = await import(
    '../data/courses/conceptSequenceRegistry'
  );
  const { getFoundationChaptersForModule } = await import('./math/foundationLabRegistry');
  const {
    INITIAL_NORMAL_BIAS_STATE,
    NORMAL_BIAS_FOUNDATION_MISSIONS,
    NormalBiasFoundationsLab,
  } = await import('./math/NormalBiasFoundationsLab');
  const { resolveLessonChapterPlan } = await import('../utils/math/foundationsEngine');
  const { getMathCourseSpec } = await import('../data/courses/mathCourses');
  const { MATH_TOPIC_INTUITION_BY_MODULE } = await import('../data/courses/mathTopicIntuitionData');

  const probCourse = getMathCourseSpec('probability');
  const sampleMod = probCourse.modules.find((m) => m.formulas.length >= 3) ?? probCourse.modules[0];
  assert.ok(sampleMod.formulas.length >= 2, 'Test module must have supporting formulas');

  const formulaHtml = renderToStaticMarkup(
    React.createElement(LessonFormulaTheater, {
      module: sampleMod,
      intuition: MATH_TOPIC_INTUITION_BY_MODULE[sampleMod.id],
      mode: 'formula',
    })
  );
  assert.match(formulaHtml, /data-testid="lesson-supporting-formulas"/);
  assert.match(formulaHtml, /Key Formulas &amp; Rules for This Topic/);
  assert.doesNotMatch(formulaHtml, /Show \d+ supporting formulas/);
  for (const extra of sampleMod.formulas.slice(1)) {
    assert.match(formulaHtml, new RegExp(`data-testid="lesson-formula-card-${extra.id}"`));
  }

  // ieee-m1 has its "Put It Together" assembly-pipeline bridge right after found-normal-bias
  const ieeeM1Bridges = getConceptSequenceBridgeChapters('ieee-m1');
  assert.equal(ieeeM1Bridges.length, 1);
  assert.equal(ieeeM1Bridges[0].shortLabel, 'Put It Together');
  const ieeeMod1 = getMathCourseSpec('ieee754').modules.find((m) => m.id === 'ieee-m1');
  assert.ok(ieeeMod1);
  const ieeePlan = resolveLessonChapterPlan({
    moduleId: ieeeMod1.id,
    moduleNumber: ieeeMod1.number,
    moduleTitle: ieeeMod1.title,
    moduleShortTitle: ieeeMod1.shortTitle,
    coreIdea: 'IEEE 754 normal format',
    isIeee: true,
    doneCount: 0,
    foundationChapters: getFoundationChaptersForModule('ieee-m1'),
    bridgeChapters: ieeeM1Bridges,
  });
  const ieeeChapterIds = ieeePlan.chapters.map((c) => c.id);
  assert.equal(ieeeChapterIds.includes('found-hex'), false, 'found-hex must not detour inside ieee-m1');
  const normalBiasIdx = ieeeChapterIds.indexOf('found-normal-bias');
  const bridgeIdx = ieeeChapterIds.indexOf('bridge');
  assert.ok(normalBiasIdx >= 0, 'Expected found-normal-bias in ieee-m1 chapter plan');
  assert.equal(bridgeIdx, normalBiasIdx + 1, 'Expected Put It Together bridge right after found-normal-bias');
  assert.equal(ieeePlan.chapters[normalBiasIdx].shortLabel, 'Normal & Bias');
  assert.equal(ieeePlan.chapters[bridgeIdx].shortLabel, 'Put It Together');

  // No CONCEPT_SEQUENCE_REGISTRY entry should leak the word "Bridge" in shortLabel
  for (const entry of CONCEPT_SEQUENCE_REGISTRY) {
    assert.doesNotMatch(
      entry.shortLabel,
      /\bBridge\b/i,
      `Bridge jargon leaked in shortLabel for ${entry.moduleId}: "${entry.shortLabel}"`
    );
  }

  // Verify declarative 4-stage sequence & zero formula symbols in Stage 1 headline/subtitle
  const { IEEE_M1_NORMAL_BIAS_SEQUENCE } = await import(
    '../data/courses/ieee754/ieeeM1ConceptSequence'
  );
  const { BitPartitionStrip } = await import('./math/conceptEngine/BitPartitionStrip');
  const { ZoneNumberLine } = await import('./math/conceptEngine/ZoneNumberLine');
  const { SwitchBarBuilder } = await import('./math/conceptEngine/SwitchBarBuilder');

  assert.equal(IEEE_M1_NORMAL_BIAS_SEQUENCE.length, 4);
  const stage1 = IEEE_M1_NORMAL_BIAS_SEQUENCE[0];
  for (const forbidden of ['2^', 'e_max', '2^(-t)']) {
    assert.ok(
      !stage1.headline.includes(forbidden) && !stage1.subtitle.includes(forbidden),
      `Stage 1 must not contain formula symbol "${forbidden}"`
    );
  }

  // Verify NormalBiasFoundationsLab SSR renders Stage 1 physical bit chambers & format switcher
  const labHtml = renderToStaticMarkup(
    React.createElement(NormalBiasFoundationsLab, {
      moduleId: 'ieee-m1',
      ctrl: {
        value: INITIAL_NORMAL_BIAS_STATE,
        missionIdx: 0,
        totalMissions: NORMAL_BIAS_FOUNDATION_MISSIONS.length,
        missionSolved: false,
        allComplete: false,
        prompt: NORMAL_BIAS_FOUNDATION_MISSIONS[0].prompt,
        ahaText: NORMAL_BIAS_FOUNDATION_MISSIONS[0].ahaText,
        endlessMode: false,
        endlessStreak: 0,
        canStartEndless: false,
        activeRevealValue: NORMAL_BIAS_FOUNDATION_MISSIONS[0].revealValue,
        onChange: noop,
        onReveal: noop,
        onAdvance: noop,
        onReplay: noop,
        onStartEndless: noop,
      },
    })
  );
  assert.match(labHtml, /Sign/);
  assert.match(labHtml, /Exponent/);
  assert.match(labHtml, /Fraction/);
  assert.match(labHtml, /16-bit/);
  assert.match(labHtml, /32-bit/);
  assert.match(labHtml, /64-bit/);

  // Verify all 3 visual primitives render cleanly in SSR
  assert.equal(IEEE_M1_NORMAL_BIAS_SEQUENCE[0].visual.kind, 'bit-partition');
  const bitStripHtml = renderToStaticMarkup(
    React.createElement(BitPartitionStrip, { spec: IEEE_M1_NORMAL_BIAS_SEQUENCE[0].visual })
  );
  assert.match(bitStripHtml, /data-testid="bit-partition-strip"/);

  assert.equal(IEEE_M1_NORMAL_BIAS_SEQUENCE[2].visual.kind, 'zone-number-line');
  const zoneLineHtml = renderToStaticMarkup(
    React.createElement(ZoneNumberLine, { spec: IEEE_M1_NORMAL_BIAS_SEQUENCE[2].visual })
  );
  assert.match(zoneLineHtml, /data-testid="zone-number-line"/);
  assert.match(zoneLineHtml, /data-testid="zone-bias-shift-tracks"/);

  assert.equal(IEEE_M1_NORMAL_BIAS_SEQUENCE[3].visual.kind, 'switch-bar');
  const switchBarHtml = renderToStaticMarkup(
    React.createElement(SwitchBarBuilder, { spec: IEEE_M1_NORMAL_BIAS_SEQUENCE[3].visual })
  );
  assert.match(switchBarHtml, /data-testid="switch-bar-builder"/);
  assert.match(switchBarHtml, /Turn All ON/);
});

test('Phase 2 Visual Concept Engine: DecisionFlowPrimitive, SymbolOverlayReveal, and IEEE 754 m2..m10 sequences render cleanly', async () => {
  const { DecisionFlowPrimitive } = await import('./math/conceptEngine/DecisionFlowPrimitive');
  const { SymbolOverlayReveal } = await import('./math/conceptEngine/SymbolOverlayReveal');
  const { ConceptSequenceBridgeCard } = await import('./math/conceptEngine/ConceptSequenceBridgeCard');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceForModule, getConceptSequenceBridgeChapters } =
    await import('../data/courses/conceptSequenceRegistry');
  const { resolveLessonChapterPlan } = await import('../utils/math/foundationsEngine');

  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length, 62);

  // Verify AssemblyPipelinePrimitive SSR renders cleanly for ieee-m1 Put It Together
  const { AssemblyPipelinePrimitive } = await import('./math/conceptEngine/AssemblyPipelinePrimitive');
  const m1AssemblySeq = getConceptSequenceForModule('ieee-m1');
  assert.ok(m1AssemblySeq);
  assert.equal(m1AssemblySeq.stages[0].visual.kind, 'assembly-pipeline');
  const assemblyHtml = renderToStaticMarkup(
    React.createElement(AssemblyPipelinePrimitive, { spec: m1AssemblySeq.stages[0].visual })
  );
  assert.match(assemblyHtml, /data-testid="assembly-pipeline-primitive"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-neg-six-five"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-max-f16"/);
  assert.match(assemblyHtml, /data-testid="assembly-output-strip"/);

  const m4Seq = getConceptSequenceForModule('ieee-m4');
  assert.ok(m4Seq);
  assert.equal(m4Seq.stages[1].visual.kind, 'decision-flow');
  const flowHtml = renderToStaticMarkup(
    React.createElement(DecisionFlowPrimitive, { spec: m4Seq.stages[1].visual })
  );
  assert.match(flowHtml, /data-testid="decision-flow-primitive"/);
  assert.match(flowHtml, /data-testid="decision-flow-callout"/);

  const m7Seq = getConceptSequenceForModule('ieee-m7');
  assert.ok(m7Seq);
  assert.equal(m7Seq.stages[0].visual.kind, 'bit-partition');
  const { BitPartitionStrip } = await import('./math/conceptEngine/BitPartitionStrip');
  const m7Html = renderToStaticMarkup(
    React.createElement(BitPartitionStrip, { spec: m7Seq.stages[0].visual })
  );
  assert.match(m7Html, /data-testid="bit-partition-strip"/);

  const m8Seq = getConceptSequenceForModule('ieee-m8');
  assert.ok(m8Seq);
  assert.equal(m8Seq.stages[0].visual.kind, 'symbol-overlay');
  const overlayHtml = renderToStaticMarkup(
    React.createElement(SymbolOverlayReveal, { spec: m8Seq.stages[0].visual })
  );
  assert.match(overlayHtml, /data-testid="symbol-overlay-reveal"/);
  assert.match(overlayHtml, /data-testid="symbol-overlay-card"/);

  const mp3Seq = getConceptSequenceForModule('mp-m3');
  assert.ok(mp3Seq);
  assert.equal(mp3Seq.stages[1].visual.kind, 'switch-bar');
  const { SwitchBarBuilder } = await import('./math/conceptEngine/SwitchBarBuilder');
  const mp3Html = renderToStaticMarkup(
    React.createElement(SwitchBarBuilder, { spec: mp3Seq.stages[1].visual })
  );
  assert.match(mp3Html, /Average motor voltage/);
  assert.doesNotMatch(mp3Html, /Hidden .* is locked ON/);
  assert.doesNotMatch(mp3Html, /biggest normal jump/);

  const cardHtml = renderToStaticMarkup(
    React.createElement(ConceptSequenceBridgeCard, { sequence: m4Seq, onComplete: noop })
  );
  assert.match(cardHtml, /data-testid="concept-sequence-bridge-ieee-m4"/);
  assert.match(cardHtml, /data-testid="concept-sequence-runner"/);

  for (const modId of ['ieee-m3', 'ieee-m4'] as const) {
    const chapters = getConceptSequenceBridgeChapters(modId);
    assert.equal(chapters.length, 1);
    assert.equal(chapters[0].id, 'bridge');
    const plan = resolveLessonChapterPlan({
      moduleId: modId,
      moduleNumber: modId === 'ieee-m3' ? 3 : 4,
      moduleTitle: modId,
      moduleShortTitle: modId,
      coreIdea: 'Core idea',
      isIeee: true,
      doneCount: 0,
      bridgeChapters: chapters,
    });
    assert.ok(plan.chapters.some((c) => c.id === 'bridge'), `Expected ${modId} plan to include 'bridge'`);
  }
});

test('Phase 3 Visual Concept Engine: OutcomeGridLab renders cleanly and Probability (10) + Microprocessor (9) sequences integrate', async () => {
  const { OutcomeGridLab } = await import('./math/conceptEngine/OutcomeGridLab');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceForModule, getConceptSequenceBridgeChapters } =
    await import('../data/courses/conceptSequenceRegistry');
  const { resolveLessonChapterPlan } = await import('../utils/math/foundationsEngine');

  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length, 62);

  // Verify AssemblyPipelinePrimitive SSR renders cleanly for ieee-m1 Put It Together
  const { AssemblyPipelinePrimitive } = await import('./math/conceptEngine/AssemblyPipelinePrimitive');
  const m1AssemblySeq = getConceptSequenceForModule('ieee-m1');
  assert.ok(m1AssemblySeq);
  assert.equal(m1AssemblySeq.stages[0].visual.kind, 'assembly-pipeline');
  const assemblyHtml = renderToStaticMarkup(
    React.createElement(AssemblyPipelinePrimitive, { spec: m1AssemblySeq.stages[0].visual })
  );
  assert.match(assemblyHtml, /data-testid="assembly-pipeline-primitive"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-neg-six-five"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-max-f16"/);
  assert.match(assemblyHtml, /data-testid="assembly-output-strip"/);

  const prob1Seq = getConceptSequenceForModule('prob-m1');
  assert.ok(prob1Seq);
  assert.equal(prob1Seq.stages[0].visual.kind, 'outcome-grid');
  const gridHtml = renderToStaticMarkup(
    React.createElement(OutcomeGridLab, { spec: prob1Seq.stages[0].visual })
  );
  assert.match(gridHtml, /data-testid="outcome-grid-lab"/);
  assert.match(gridHtml, /data-testid="outcome-grid-zoom-toggle"/);
  assert.match(gridHtml, /data-testid="outcome-grid-readout"/);
  assert.match(gridHtml, /data-testid="outcome-grid-callout"/);

  for (const modId of ['prob-m1', 'mp-m1'] as const) {
    const seq = getConceptSequenceForModule(modId);
    assert.ok(seq, `Expected sequence for ${modId}`);
    const chapters = getConceptSequenceBridgeChapters(modId);
    assert.ok(chapters.some((c) => c.id === 'bridge'), `Expected bridge chapter for ${modId}`);
    const plan = resolveLessonChapterPlan({
      moduleId: modId,
      moduleNumber: 1,
      moduleTitle: modId,
      moduleShortTitle: modId,
      coreIdea: 'Core idea',
      isIeee: false,
      doneCount: 0,
      bridgeChapters: chapters,
    });
    assert.ok(plan.chapters.some((c) => c.id === 'bridge'), `Expected ${modId} plan to include 'bridge'`);
    assert.ok(
      plan.chapters.findIndex((c) => c.id === 'bridge') < plan.chapters.findIndex((c) => c.id === 'lab'),
      `Expected ${modId} bridge chapter before lab`
    );
  }
});

test('Phase 4 Visual Concept Engine: TransformPlotPrimitive renders wave & vector-2d modes and completes 62/62 coverage', async () => {
  const { TransformPlotPrimitive } = await import('./math/conceptEngine/TransformPlotPrimitive');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceForModule, getConceptSequenceBridgeChapters } =
    await import('../data/courses/conceptSequenceRegistry');
  const { resolveLessonChapterPlan } = await import('../utils/math/foundationsEngine');

  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length, 62);

  // Verify AssemblyPipelinePrimitive SSR renders cleanly for ieee-m1 Put It Together
  const { AssemblyPipelinePrimitive } = await import('./math/conceptEngine/AssemblyPipelinePrimitive');
  const m1AssemblySeq = getConceptSequenceForModule('ieee-m1');
  assert.ok(m1AssemblySeq);
  assert.equal(m1AssemblySeq.stages[0].visual.kind, 'assembly-pipeline');
  const assemblyHtml = renderToStaticMarkup(
    React.createElement(AssemblyPipelinePrimitive, { spec: m1AssemblySeq.stages[0].visual })
  );
  assert.match(assemblyHtml, /data-testid="assembly-pipeline-primitive"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-neg-six-five"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-max-f16"/);
  assert.match(assemblyHtml, /data-testid="assembly-output-strip"/);

  const sns1Seq = getConceptSequenceForModule('sns-m1');
  assert.ok(sns1Seq);
  assert.equal(sns1Seq.stages[0].visual.kind, 'transform-plot');
  const waveHtml = renderToStaticMarkup(
    React.createElement(TransformPlotPrimitive, { spec: sns1Seq.stages[0].visual })
  );
  assert.match(waveHtml, /data-testid="transform-plot-primitive"/);
  assert.match(waveHtml, /data-testid="transform-plot-svg"/);
  assert.match(waveHtml, /data-testid="transform-plot-slider"/);
  assert.match(waveHtml, /data-testid="transform-plot-callout"/);

  const la4Seq = getConceptSequenceForModule('la-m4');
  assert.ok(la4Seq);
  assert.equal(la4Seq.stages[0].visual.kind, 'transform-plot');
  const vecHtml = renderToStaticMarkup(
    React.createElement(TransformPlotPrimitive, { spec: la4Seq.stages[0].visual })
  );
  assert.match(vecHtml, /data-testid="transform-plot-primitive"/);
  assert.match(vecHtml, /data-testid="transform-plot-area-readout"/);
  assert.match(vecHtml, /Area Scale:/);

  for (const modId of ['sns-m1', 'la-m1', 'em-m1'] as const) {
    const seq = getConceptSequenceForModule(modId);
    assert.ok(seq, `Expected sequence for ${modId}`);
    const chapters = getConceptSequenceBridgeChapters(modId);
    assert.ok(chapters.some((c) => c.id === 'bridge'), `Expected bridge chapter for ${modId}`);
    const plan = resolveLessonChapterPlan({
      moduleId: modId,
      moduleNumber: 1,
      moduleTitle: modId,
      moduleShortTitle: modId,
      coreIdea: 'Core idea',
      isIeee: false,
      doneCount: 0,
      bridgeChapters: chapters,
    });
    assert.ok(plan.chapters.some((c) => c.id === 'bridge'), `Expected ${modId} plan to include 'bridge'`);
    assert.ok(
      plan.chapters.findIndex((c) => c.id === 'bridge') < plan.chapters.findIndex((c) => c.id === 'lab'),
      `Expected ${modId} bridge chapter before lab`
    );
  }
});

test('Phase 5 Visual Concept Engine: All 14 Rust topics integrate into registry and LessonGuideTab SSR (76/76 total coverage)', async () => {
  const { CONCEPT_SEQUENCE_REGISTRY } = await import('../data/courses/conceptSequenceRegistry');
  const { RUST_CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceForRustLesson } = await import(
    '../data/lessons/rustConceptRegistry'
  );
  const { LessonGuideTab } = await import('./lesson/LessonGuideTab');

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
  const guideHtml = renderToStaticMarkup(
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

test('NormalBiasFoundationsLab hides ConceptSequenceRunner footer bar to avoid duplicate discovery bar', async () => {
  const {
    NormalBiasFoundationsLab,
    INITIAL_NORMAL_BIAS_STATE,
    NORMAL_BIAS_FOUNDATION_MISSIONS,
  } = await import('./math/NormalBiasFoundationsLab');

  const html = renderToStaticMarkup(
    React.createElement(NormalBiasFoundationsLab, {
      moduleId: 'ieee-m1',
      ctrl: {
        value: INITIAL_NORMAL_BIAS_STATE,
        missionIdx: 0,
        missionSolved: false,
        allComplete: false,
        totalMissions: NORMAL_BIAS_FOUNDATION_MISSIONS.length,
        prompt: NORMAL_BIAS_FOUNDATION_MISSIONS[0].prompt,
        ahaText: NORMAL_BIAS_FOUNDATION_MISSIONS[0].ahaText,
        activeRevealValue: NORMAL_BIAS_FOUNDATION_MISSIONS[0].revealValue,
        endlessMode: false,
        endlessStreak: 0,
        canStartEndless: false,
        onChange: noop,
        onReveal: noop,
        onAdvance: noop,
        onReplay: noop,
        onStartEndless: noop,
      },
    })
  );

  assert.match(html, /data-testid="normal-bias-foundations-lab"/);
  assert.match(html, /data-testid="concept-sequence-runner"/);
  assert.doesNotMatch(html, /data-testid="concept-stage-next-btn"/);
  assert.doesNotMatch(html, /data-testid="concept-stage-prev-btn"/);
  assert.doesNotMatch(html, /data-testid="concept-stage-guidance"/);
});

test('computeZoneMarkerPct maps codes strictly inside their visual zone boxes', async () => {
  const { computeZoneMarkerPct } = await import('./math/conceptEngine/ZoneNumberLine');
  assert.equal(computeZoneMarkerPct(0, 31), 9);
  assert.equal(computeZoneMarkerPct(1, 31), 19);
  assert.equal(computeZoneMarkerPct(30, 31), 81);
  assert.equal(computeZoneMarkerPct(31, 31), 91);
});

test('ZoneNumberLine renders custom zoneCopy without IEEE hidden-1 copy for rust-2', async () => {
  const { ZoneNumberLine } = await import('./math/conceptEngine/ZoneNumberLine');
  const { getConceptSequenceForRustLesson } = await import('../data/lessons/rustConceptRegistry');
  const rust2 = getConceptSequenceForRustLesson(2);
  assert.ok(rust2);
  const stage2 = rust2.stages[1];
  assert.equal(stage2.visual.kind, 'zone-number-line');
  const html = renderToStaticMarkup(React.createElement(ZoneNumberLine, { spec: stage2.visual }));
  assert.match(html, /Lower Bound/);
  assert.match(html, /Safe In-Range Integers/);
  assert.match(html, /Upper Limit \/ Overflow/);
  assert.doesNotMatch(html, /hidden 1\./i);
  assert.doesNotMatch(html, /data-testid="zone-leading-bit-pill"/);
  assert.doesNotMatch(html, /256 ÷ 2 − 1/);
});

test('BinarySciFoundationsLab full stage omits duplicate Bias +127 panel (owned by Normal & Bias)', async () => {
  const { BinarySciFoundationsLab } = await import('./math/BinarySciFoundationsLab');
  const html = renderToStaticMarkup(
    React.createElement(BinarySciFoundationsLab, {
      value: { fracMask: 4, exp: -2, slideStep: 2 },
      progressiveStage: 'full',
      onChange: noop,
    })
  );

  assert.match(html, /data-testid="binary-sci-foundations-lab"/);
  assert.match(html, /Step 2 of 2 · Scaling \(1\.fff\)₂ by Powers of 2/);
  assert.match(html, /data-testid="sci2-exp-inc"/);
  assert.match(html, /data-testid="sci2-exp-dec"/);
  assert.doesNotMatch(html, /Why We Add \+127/);
  assert.doesNotMatch(html, /data-testid="sci2-stage2-bias"/);
  assert.doesNotMatch(html, /data-testid="sci2-bias-readout"/);
});






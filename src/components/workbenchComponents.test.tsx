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
import { WorkbenchProvider } from '../context/WorkbenchContext';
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
  assert.match(appHtml, /data-testid="nav-rail-course-rust"/);
  assert.match(appHtml, /data-testid="nav-rail-course-ieee754"/);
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
  assert.match(workspaceHtml, /role="separator"/);
  assert.match(workspaceHtml, /data-testid="lesson-mastery-gate"/);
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
  assert.match(quirkHtml, /Quirk &amp; Spec Chat/);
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
  assert.match(problemLabHtml, /Fresh Problem Variation #1/);
  assert.match(problemLabHtml, /data-testid="lab-reset-anchor-btn"/);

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
  assert.match(trapLabHtml, /Fresh Trap Variation #1/);
  assert.match(trapLabHtml, /data-testid="lab-reset-anchor-btn"/);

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

test('Course Home Shells, Contextual Formulas, and Casual Read-Only Bank render cleanly without duplicate navigation', async () => {
  const { MathCourseHomeView } = await import('./math/MathCourseHomeView');
  const { MathContextualFormulasCard } = await import('./math/MathContextualFormulasCard');
  const { CourseProblemBankPanel } = await import('./bank/CourseProblemBankPanel');
  const { CourseLobbyCard } = await import('./courses/CourseLobbyCard');
  const { getCourseById } = await import('../data/courseCatalog');
  const { getMathCourseSpec } = await import('../data/courses/mathCourses');

  const ieeeCourse = getCourseById('ieee754');
  const ieeeSpec = getMathCourseSpec('ieee754');
  const mathHomeHtml = renderToStaticMarkup(
    React.createElement(MathCourseHomeView, {
      course: ieeeSpec,
      catalogEntry: ieeeCourse,
      activeModule: ieeeSpec.modules[0],
      progress: {
        activeModuleId: ieeeSpec.modules[0].id,
        completedProblemIds: [],
        passedTrapIds: [],
        attemptsByItemId: {},
      },
      onOpenTab: noop,
      onContinueNextItem: noop,
    })
  );
  assert.match(mathHomeHtml, /data-testid="math-course-home-view"/);
  assert.match(mathHomeHtml, /data-testid="math-course-home-continue-btn"/);
  assert.match(mathHomeHtml, /data-testid="math-course-home-cram-btn"/);
  assert.doesNotMatch(mathHomeHtml, /Modules &amp; Syllabus/);
  assert.doesNotMatch(mathHomeHtml, /0\/20 verified/);
  assert.doesNotMatch(mathHomeHtml, /Formula Sheet/);
  assert.doesNotMatch(mathHomeHtml, /math-course-home-module-/);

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

  const rustCourse = getCourseById('rust');
  const rustHomeHtml = renderToStaticMarkup(
    React.createElement(CourseLobbyCard, {
      course: rustCourse,
      completedLessonsCount: 0,
      totalLessonsCount: 14,
      activeLessonNumber: 1,
      activeLessonTitle: 'First Steps in Rust',
      activeLessonSummary: 'Bindings, booleans, and shadowing.',
      onEnterCodeLab: noop,
      onBrowseRoadmap: noop,
      onOpenMastery: noop,
      onOpenReference: noop,
      onOpenPlanner: noop,
    })
  );
  assert.match(rustHomeHtml, /data-testid="course-lobby-view"/);
  assert.match(rustHomeHtml, /data-testid="course-lobby-continue-btn"/);
  assert.doesNotMatch(rustHomeHtml, /Syllabus &amp; Roadmap/);
  assert.doesNotMatch(rustHomeHtml, /Mastery Drills/);
  assert.doesNotMatch(rustHomeHtml, /0\/14/);
  assert.doesNotMatch(rustHomeHtml, /rust-course-home-lesson-/);
});




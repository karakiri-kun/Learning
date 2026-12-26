import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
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
import { noop, renderHtml, stripHtmlTags } from '../testUtils/ssrRender';

test('App mounts inside WorkbenchProvider via React SSR with Lesson 1, 14-lesson verified progress, Course Switcher, and accessible splitters', () => {
  const appHtml = renderHtml(React.createElement(App));
  const appVisibleText = stripHtmlTags(appHtml);

  assert.match(appVisibleText, /Mastery Workbench/);
  assert.match(appHtml, /data-testid="topbar-home-btn"/);
  assert.match(appHtml, /data-testid="course-switcher-btn"/);
  assert.doesNotMatch(appHtml, /data-testid="app-nav-rail"/);
  assert.doesNotMatch(appVisibleText, new RegExp(`0\\s*/\\s*${TOTAL_LESSONS}`));
  assert.doesNotMatch(appHtml, /data-testid="topbar-course-progress"/);

  // CodeLabWorkspace is lazy-loaded in App so Math routes skip CodeMirror; verify its SSR directly
  const workspaceHtml = renderHtml(
    React.createElement(
      CourseHubProvider,
      null,
      React.createElement(WorkbenchProvider, null, React.createElement(CodeLabWorkspace))
    )
  );
  const workspaceText = stripHtmlTags(workspaceHtml);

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
  const readyHtml = renderHtml(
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

  const errorHtml = renderHtml(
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

  const passHtml = renderHtml(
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

  const casualModalHtml = renderHtml(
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
  assert.match(casualModalHtml, /Backup &amp; Snapshots/);
  assert.match(casualModalHtml, /Local AI/);
  assert.match(casualModalHtml, /Offline Packs/);
  assert.match(casualModalHtml, /Integrations/);
  assert.match(casualModalHtml, /Time-Travel Restore Points/);
  assert.doesNotMatch(casualModalHtml, /toggle-offline-course-packs-btn/);
  assert.doesNotMatch(casualModalHtml, /toggle-discord-integration-btn/);
  assert.doesNotMatch(casualModalHtml, /Syntax Rules/);
  assert.doesNotMatch(casualModalHtml, /Edit Curriculum Rules/);

  const maintainerModalHtml = renderHtml(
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
  assert.match(maintainerModalHtml, /Backup &amp; Snapshots/);
  assert.match(maintainerModalHtml, /Offline Packs/);
  assert.match(maintainerModalHtml, /Integrations/);

  const quirkHtml = renderHtml(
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

  const coursesHtml = renderHtml(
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

  const bannerHtml = renderHtml(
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

test('Modularity & Redundancy: domainValidators, WorkspacePaneTabBar, MobileWorkspaceTablist, and GuideConductorBarShell', async () => {
  const {
    clampValidLessonId,
    sanitizeValidLessonIdList,
    sanitizeValidTaskIdList,
    sanitizeEditorSplitPct,
  } = await import('../utils/domainValidators');
  const { sanitizeMathCourseProgress } = await import('../utils/math/mathProgressMerge');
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
    undefined,
    'prob-m2'
  );
  assert.equal(sanitizedMath?.activeModuleId, 'prob-m1');
  assert.deepEqual(sanitizedMath?.completedProblemIds, ['p1']);

  const paneTabBarHtml = renderHtml(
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

  const mobileTabHtml = renderHtml(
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

  const conductorHtml = renderHtml(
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

  const modalHtml = renderHtml(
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

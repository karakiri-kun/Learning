import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../App';
import { CompilerOutputView } from './CompilerOutputView';
import { CurriculumRulesModal } from './CurriculumRulesModal';
import { CurriculumUpgradeBanner } from './lesson/CurriculumUpgradeBanner';
import { CoursesTab } from './lesson/CoursesTab';
import { QuirkQAView } from './QuirkQAView';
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
  const html = renderToStaticMarkup(React.createElement(App));
  const visibleText = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  assert.match(visibleText, /Mastery Workbench/);
  assert.match(html, /data-testid="course-switcher-btn"/);
  assert.match(visibleText, /First Steps in Rust, Bindings &amp; Booleans/);
  assert.match(visibleText, new RegExp(`0\\s*/\\s*${TOTAL_LESSONS}\\s+verified`));
  assert.match(html, /role="tablist"/);
  assert.match(html, /role="separator"/);
  assert.match(html, /data-testid="lesson-mastery-gate"/);
  assert.match(visibleText, /Ready to compile with rustc/);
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

  const modalHtml = renderToStaticMarkup(
    React.createElement(CurriculumRulesModal, {
      isOpen: true,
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
  assert.match(modalHtml, /Edit Curriculum Rules/);
  assert.match(modalHtml, /Syntax Rules/);
  assert.match(modalHtml, /Progress &amp; Data/);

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

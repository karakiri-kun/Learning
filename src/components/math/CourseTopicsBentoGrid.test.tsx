import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { BookOpen } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import type { CourseId, MathModuleSpec } from '../../types/course';
import type { FsrsDeckSummary } from '../../types/fsrs';
import { noop, renderHtml } from '../../testUtils/ssrRender';
import { HomeCourseBentoGrid } from '../home/HomeCourseBentoGrid';
import { CourseTopicsBentoGrid, type CourseTopicCardData } from './CourseTopicsBentoGrid';

const SAMPLE_MODULE: MathModuleSpec = {
  id: 'prob-axioms',
  number: 1,
  weekLabel: 'Week 1',
  title: 'Probability Axioms & Sample Spaces',
  shortTitle: 'Axioms',
  summary: 'Sample spaces and Kolmogorov axioms',
  textbookRef: 'Ch. 1',
  bilingualTerms: [],
  visualizerKind: 'bayes-tree',
  formulas: [],
  problems: [],
  traps: [],
};

const SAMPLE_TOPICS: CourseTopicCardData[] = [
  {
    module: SAMPLE_MODULE,
    done: 0,
    total: 5,
    pct: 0,
    isComplete: false,
    isUnlocked: true,
    unlockAfterNumber: null,
  },
];

const EMPTY_FSRS_SUMMARY: FsrsDeckSummary = {
  totalTracked: 0,
  totalDue: 0,
  avgRetrievabilityPct: 100,
  byCourse: {},
  queue: [],
};

const ALL_COURSE_ICONS = Object.fromEntries(
  COURSE_CATALOG.map((course) => [course.id, BookOpen])
) as Record<CourseId, typeof BookOpen>;

test('CourseTopicsBentoGrid onboarding renders 5-Min Placement primary tool + Course Tools trigger without secondary buttons in closed header', () => {
  const html = renderHtml(
    React.createElement(CourseTopicsBentoGrid, {
      mode: 'onboarding',
      heading: 'Start with Topic 1',
      topics: SAMPLE_TOPICS,
      showCramLink: true,
      showBankLink: true,
      primaryContinueModuleId: SAMPLE_MODULE.id,
      onLaunchTopic: noop,
      onOpenCram: noop,
      onOpenBank: noop,
      onOpenPlacementDiagnostic: noop,
      onOpenFormulaSheet: noop,
      onOpenTimedExam: noop,
      onOpenCustomGermanReader: noop,
    })
  );

  assert.match(html, /data-testid="adaptive-placement-btn"/);
  assert.match(html, /5-Min Placement/);
  assert.match(html, /data-testid="course-tools-menu-btn"/);
  assert.match(html, /Course Tools/);
  assert.doesNotMatch(html, /data-testid="timed-exam-btn"/);
  assert.doesNotMatch(html, /data-testid="formula-sheet-btn"/);
  assert.doesNotMatch(html, /data-testid="math-tab-bank"/);
  assert.doesNotMatch(html, /data-testid="math-tab-cram"/);
  assert.doesNotMatch(html, /data-testid="german-custom-reader-btn"/);
});

test('CourseTopicsBentoGrid returning renders Timed Exam primary tool + Course Tools trigger', () => {
  const html = renderHtml(
    React.createElement(CourseTopicsBentoGrid, {
      mode: 'returning',
      heading: 'Topics',
      topics: SAMPLE_TOPICS,
      showCramLink: true,
      showBankLink: true,
      primaryContinueModuleId: SAMPLE_MODULE.id,
      onLaunchTopic: noop,
      onOpenCram: noop,
      onOpenBank: noop,
      onOpenPlacementDiagnostic: noop,
      onOpenFormulaSheet: noop,
      onOpenTimedExam: noop,
    })
  );

  assert.match(html, /data-testid="timed-exam-btn"/);
  assert.match(html, /Timed Exam/);
  assert.match(html, /data-testid="course-tools-menu-btn"/);
  assert.doesNotMatch(html, /data-testid="adaptive-placement-btn"/);
  assert.doesNotMatch(html, /data-testid="formula-sheet-btn"/);
});

test('HomeCourseBentoGrid onboarding renders zero header utility buttons and returning caps at 3', () => {
  const sampleCourse = COURSE_CATALOG[0];
  const commonProps = {
    heading: 'Courses',
    courses: [
      {
        course: sampleCourse,
        done: 0,
        total: 10,
        pct: 0,
        nextLabel: 'Topic 1',
        ctaLabel: 'Start Topic 1',
        hasCram: false,
      },
    ],
    courseIcons: ALL_COURSE_ICONS,
    fsrsSummary: EMPTY_FSRS_SUMMARY,
    showCaughtUpReviewsLink: true,
    showQuickGoalLink: true,
    onOpenCourse: noop,
    onOpenReviewDrawer: noop,
    onOpenPlanner: noop,
    onOpenKnowledgeGraph: noop,
    onOpenObservatory: noop,
  };

  const onboardingHtml = renderHtml(
    React.createElement(HomeCourseBentoGrid, {
      ...commonProps,
      mode: 'onboarding',
    })
  );

  assert.doesNotMatch(onboardingHtml, /data-testid="home-open-observatory-btn"/);
  assert.doesNotMatch(onboardingHtml, /data-testid="home-open-knowledge-graph-btn"/);
  assert.doesNotMatch(onboardingHtml, /data-testid="fsrs-open-review-drawer-btn"/);
  assert.doesNotMatch(onboardingHtml, /data-testid="home-open-planner-btn"/);

  const returningHtml = renderHtml(
    React.createElement(HomeCourseBentoGrid, {
      ...commonProps,
      mode: 'returning',
    })
  );

  assert.match(returningHtml, /data-testid="home-open-knowledge-graph-btn"/);
  assert.match(returningHtml, /data-testid="home-open-observatory-btn"/);
  assert.match(returningHtml, /data-testid="home-open-planner-btn"/);
  assert.doesNotMatch(returningHtml, /data-testid="fsrs-open-review-drawer-btn"/);
});

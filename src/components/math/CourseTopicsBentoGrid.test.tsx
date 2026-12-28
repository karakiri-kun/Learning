import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { BookOpen } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import type { CourseId, MathModuleSpec } from '../../types/course';
import type { FsrsDeckSummary } from '../../types/fsrs';
import { noop, renderHtml } from '../../testUtils/ssrRender';
import { HomeCourseBentoGrid } from '../home/HomeCourseBentoGrid';
import {
  resolveSymmetricalColumns,
  SymmetricalCardGrid,
  SymmetricalCardGridItem,
} from '../ui/SymmetricalCardGrid';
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
  assert.match(html, /data-testid="math-module-continue-btn"/);
  assert.match(
    html,
    /data-testid="course-topics-bento-grid" data-symmetrical-cols="3" class="flex flex-wrap justify-center gap-4 items-stretch"/
  );
  assert.doesNotMatch(html, /md:col-span-6/);
  assert.match(html, /data-testid="course-topic-footer-prob-axioms"/);
  assert.match(html, /data-testid="course-topic-active-indicator-prob-axioms"/);
});

test('CourseTopicsBentoGrid renders symmetrical lg:grid-cols-4 for multiples of 4 topics with uniform footers', () => {
  const fourTopics: CourseTopicCardData[] = [1, 2, 3, 4].map((num) => ({
    module: {
      ...SAMPLE_MODULE,
      id: `topic-${num}`,
      number: num,
      shortTitle: `Topic ${num}`,
    },
    done: num === 1 ? 2 : 0,
    total: 5,
    pct: num === 1 ? 40 : 0,
    isComplete: false,
    isUnlocked: num <= 2,
    unlockAfterNumber: num > 2 ? num - 1 : null,
  }));

  const html = renderHtml(
    React.createElement(CourseTopicsBentoGrid, {
      mode: 'returning',
      heading: 'Topics',
      topics: fourTopics,
      showCramLink: true,
      showBankLink: true,
      primaryContinueModuleId: 'topic-1',
      onLaunchTopic: noop,
      onOpenCram: noop,
      onOpenBank: noop,
    })
  );

  assert.match(
    html,
    /data-testid="course-topics-bento-grid" data-symmetrical-cols="4" class="flex flex-wrap justify-center gap-4 items-stretch"/
  );
  assert.doesNotMatch(html, /md:col-span-6/);
  assert.match(html, /data-testid="math-module-continue-btn"/);
  for (const num of [1, 2, 3, 4]) {
    assert.match(html, new RegExp(`data-testid="course-topic-footer-topic-${num}"`));
  }
  assert.match(html, /data-testid="course-topic-active-indicator-topic-1"/);
  assert.match(html, /Unlock after Topic 2/);
});

test('CourseTopicsBentoGrid renders Lesson / Updated Lesson buttons only on started or visited unlocked cards', () => {
  const topics: CourseTopicCardData[] = [
    {
      module: { ...SAMPLE_MODULE, id: 'topic-started', number: 1, shortTitle: 'Started' },
      done: 2,
      total: 5,
      pct: 40,
      isComplete: false,
      isUnlocked: true,
      unlockAfterNumber: null,
      lessonVisited: true,
      lessonUpdated: false,
    },
    {
      module: { ...SAMPLE_MODULE, id: 'topic-updated', number: 2, shortTitle: 'Updated' },
      done: 0,
      total: 5,
      pct: 0,
      isComplete: false,
      isUnlocked: true,
      unlockAfterNumber: null,
      lessonVisited: true,
      lessonUpdated: true,
    },
    {
      module: { ...SAMPLE_MODULE, id: 'topic-fresh', number: 3, shortTitle: 'Fresh' },
      done: 0,
      total: 5,
      pct: 0,
      isComplete: false,
      isUnlocked: true,
      unlockAfterNumber: null,
      lessonVisited: false,
      lessonUpdated: false,
    },
    {
      module: { ...SAMPLE_MODULE, id: 'topic-locked', number: 4, shortTitle: 'Locked' },
      done: 1,
      total: 5,
      pct: 20,
      isComplete: false,
      isUnlocked: false,
      unlockAfterNumber: 3,
      lessonVisited: true,
      lessonUpdated: true,
    },
  ];

  const html = renderHtml(
    React.createElement(CourseTopicsBentoGrid, {
      mode: 'returning',
      heading: 'Topics',
      topics,
      showCramLink: true,
      showBankLink: true,
      primaryContinueModuleId: 'topic-started',
      onLaunchTopic: noop,
      onOpenLesson: noop,
      onOpenCram: noop,
      onOpenBank: noop,
    })
  );

  assert.match(html, /data-testid="topic-open-lesson-topic-started"[^>]*>.*?Lesson<\/span><\/button>/);
  assert.match(
    html,
    /data-testid="topic-open-lesson-topic-updated"[^>]*text-tone-info[^>]*>.*?Updated Lesson<\/span><\/button>/
  );
  assert.doesNotMatch(html, /data-testid="topic-open-lesson-topic-fresh"/);
  assert.doesNotMatch(html, /data-testid="topic-open-lesson-topic-locked"/);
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

test('HomeCourseBentoGrid with 1 enrolled course renders discoverable Remove button and keeps Browse More Courses collapsed by default', () => {
  const enrolledCourse = COURSE_CATALOG[0];
  const catalogCourses = COURSE_CATALOG.slice(1, 3).map((course) => ({
    course,
    done: 0,
    total: 10,
    pct: 0,
    nextLabel: 'Topic 1',
    ctaLabel: 'Start Topic 1',
    hasCram: false,
  }));

  const html = renderHtml(
    React.createElement(HomeCourseBentoGrid, {
      mode: 'returning',
      heading: 'My Courses',
      courses: [
        {
          course: enrolledCourse,
          done: 3,
          total: 10,
          pct: 30,
          nextLabel: 'Topic 2',
          ctaLabel: 'Continue Topic 2',
          hasCram: false,
        },
      ],
      activeCourseId: enrolledCourse.id,
      catalogCourses,
      courseIcons: ALL_COURSE_ICONS,
      fsrsSummary: EMPTY_FSRS_SUMMARY,
      showCaughtUpReviewsLink: false,
      showQuickGoalLink: true,
      onOpenCourse: noop,
      onEnrollCourse: noop,
      onUnenrollCourse: noop,
      onOpenReviewDrawer: noop,
      onOpenPlanner: noop,
      onOpenKnowledgeGraph: noop,
      onOpenObservatory: noop,
    })
  );

  assert.match(html, new RegExp(`data-testid="home-course-card-${enrolledCourse.id}"`));
  assert.match(html, new RegExp(`data-testid="home-unenroll-course-${enrolledCourse.id}"`));
  assert.match(html, /opacity-60 group-hover:opacity-100/);
  assert.match(html, /data-testid="home-course-bento-grid" data-symmetrical-cols="3" class="flex flex-wrap justify-center gap-4 items-stretch"/);
  assert.doesNotMatch(html, /md:col-span-6/);
  assert.doesNotMatch(html, /data-testid="home-browse-catalog-grid"/);
  assert.match(html, /data-testid="home-browse-catalog-toggle"/);

  // When 3+ courses are enrolled, Browse More Courses starts collapsed
  const threeEnrolledHtml = renderHtml(
    React.createElement(HomeCourseBentoGrid, {
      mode: 'returning',
      heading: 'My Courses',
      courses: COURSE_CATALOG.slice(0, 3).map((course) => ({
        course,
        done: 1,
        total: 10,
        pct: 10,
        nextLabel: 'Topic 1',
        ctaLabel: 'Continue Topic 1',
        hasCram: false,
      })),
      activeCourseId: enrolledCourse.id,
      catalogCourses: COURSE_CATALOG.slice(3, 5).map((course) => ({
        course,
        done: 0,
        total: 10,
        pct: 0,
        nextLabel: 'Topic 1',
        ctaLabel: 'Start Topic 1',
        hasCram: false,
      })),
      courseIcons: ALL_COURSE_ICONS,
      fsrsSummary: EMPTY_FSRS_SUMMARY,
      showCaughtUpReviewsLink: false,
      showQuickGoalLink: true,
      onOpenCourse: noop,
      onEnrollCourse: noop,
      onUnenrollCourse: noop,
      onOpenReviewDrawer: noop,
      onOpenPlanner: noop,
      onOpenKnowledgeGraph: noop,
      onOpenObservatory: noop,
    })
  );

  assert.match(threeEnrolledHtml, /data-testid="home-browse-catalog-toggle"/);
  assert.doesNotMatch(threeEnrolledHtml, /data-testid="home-browse-catalog-grid"/);
  assert.match(
    threeEnrolledHtml,
    /data-testid="home-course-bento-grid" data-symmetrical-cols="3" class="flex flex-wrap justify-center gap-4 items-stretch"/
  );
});

test('HomeCourseBentoGrid renders symmetrical lg:grid-cols-4 for 8 courses, uniform footers, and non-overlapping Active indicator', () => {
  assert.equal(COURSE_CATALOG.length, 8);
  const activeCourse = COURSE_CATALOG[0];
  const unstartedCourse = COURSE_CATALOG[1];

  const html = renderHtml(
    React.createElement(HomeCourseBentoGrid, {
      mode: 'returning',
      heading: 'My Courses',
      courses: COURSE_CATALOG.map((course, idx) => ({
        course,
        done: idx === 0 ? 2 : 0,
        total: 54,
        pct: idx === 0 ? 4 : 0,
        nextLabel: 'Topic 1',
        ctaLabel: idx === 0 ? 'Continue Topic 1' : 'Start Topic 1',
        hasCram: false,
      })),
      activeCourseId: activeCourse.id,
      catalogCourses: [],
      courseIcons: ALL_COURSE_ICONS,
      fsrsSummary: EMPTY_FSRS_SUMMARY,
      showCaughtUpReviewsLink: false,
      showQuickGoalLink: true,
      onOpenCourse: noop,
      onOpenReviewDrawer: noop,
      onOpenPlanner: noop,
      onOpenKnowledgeGraph: noop,
      onOpenObservatory: noop,
    })
  );

  // 8 courses -> symmetrical 4x2 grid (zero orphan slot)
  assert.match(
    html,
    /data-testid="home-course-bento-grid" data-symmetrical-cols="4" class="flex flex-wrap justify-center gap-4 items-stretch"/
  );

  // Uniform footer rendered on every card (started and unstarted)
  for (const course of COURSE_CATALOG) {
    assert.match(html, new RegExp(`data-testid="home-course-footer-${course.id}"`));
  }
  assert.match(html, /2\/54/);
  assert.match(html, /4%/);
  assert.match(html, /0\/54/);
  assert.match(html, /Not started/);

  // Active indicator is placed inside the card footer, NOT overlaid on the specimen art container
  const specimenMatch = html.match(
    new RegExp(`data-testid="home-course-specimen-${activeCourse.id}"[\\s\\S]*?data-testid="home-course-footer-${activeCourse.id}"`)
  );
  assert.ok(specimenMatch, 'expected specimen and footer sections for active course');
  assert.doesNotMatch(specimenMatch[0], new RegExp(`data-testid="home-course-active-indicator-${activeCourse.id}"`));

  const footerStart = html.indexOf(`data-testid="home-course-footer-${activeCourse.id}"`);
  const activeIndicatorPos = html.indexOf(`data-testid="home-course-active-indicator-${activeCourse.id}"`);
  assert.ok(footerStart !== -1 && activeIndicatorPos > footerStart, 'Active indicator must render inside card footer');
  assert.doesNotMatch(html, new RegExp(`data-testid="home-course-active-indicator-${unstartedCourse.id}"`));
});

test('SymmetricalCardGrid centers every cardinality with 4 cols for 4/8/12 and 3 cols for 1/3/10/11/14', () => {
  for (const count of [4, 8, 12]) {
    assert.equal(resolveSymmetricalColumns(count), 4);
    const html = renderHtml(
      React.createElement(SymmetricalCardGrid, {
        itemCount: count,
        testId: `grid-${count}`,
        children: React.createElement(SymmetricalCardGridItem, { cols: 4, children: 'Card' }),
      })
    );
    assert.match(html, new RegExp(`data-testid="grid-${count}" data-symmetrical-cols="4"`));
    assert.match(html, /flex flex-wrap justify-center gap-4 items-stretch/);
    assert.match(html, /lg:w-\[calc\(\(100%-3rem\)\/4\)\]/);
  }

  for (const count of [1, 3, 10, 11, 14]) {
    assert.equal(resolveSymmetricalColumns(count), 3);
    const html = renderHtml(
      React.createElement(SymmetricalCardGrid, {
        itemCount: count,
        testId: `grid-${count}`,
        children: React.createElement(SymmetricalCardGridItem, { cols: 3, children: 'Card' }),
      })
    );
    assert.match(html, new RegExp(`data-testid="grid-${count}" data-symmetrical-cols="3"`));
    assert.match(html, /flex flex-wrap justify-center gap-4 items-stretch/);
    assert.match(html, /lg:w-\[calc\(\(100%-2rem\)\/3\)\]/);
  }
});

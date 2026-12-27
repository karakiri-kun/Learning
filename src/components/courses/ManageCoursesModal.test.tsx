import assert from 'node:assert/strict';
import test from 'node:test';
import { BookOpen } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog.ts';
import type { CourseId } from '../../types/course.ts';
import type { FsrsDeckSummary } from '../../types/fsrs.ts';
import { noop, renderHtml } from '../../testUtils/ssrRender.ts';
import { HomeCourseBentoGrid } from '../home/HomeCourseBentoGrid.tsx';
import type { HomeCourseSummary } from '../home/HomeActiveFocusRow.tsx';
import { ManageCoursesModal } from './ManageCoursesModal.tsx';

const ALL_COURSE_IDS: CourseId[] = COURSE_CATALOG.map((c) => c.id);

const EMPTY_FSRS_SUMMARY: FsrsDeckSummary = {
  totalTracked: 0,
  totalDue: 0,
  avgRetrievabilityPct: 100,
  byCourse: {},
  queue: [],
};

const MOCK_ICONS = Object.fromEntries(
  ALL_COURSE_IDS.map((id) => [id, BookOpen])
) as Record<CourseId, typeof BookOpen>;

function makeSummary(courseId: CourseId, done = 0, total = 14): HomeCourseSummary {
  const course = COURSE_CATALOG.find((c) => c.id === courseId) ?? COURSE_CATALOG[0];
  return {
    course,
    done,
    total,
    pct: total > 0 ? Math.round((done / total) * 100) : 0,
    nextLabel: 'Topic 1 · Getting Started',
    ctaLabel: 'Continue',
    hasCram: false,
  };
}

test('ManageCoursesModal returns empty HTML when closed', () => {
  const html = renderHtml(
    <ManageCoursesModal
      isOpen={false}
      onClose={noop}
      enrolledCourseIds={[]}
      progressByCourse={{}}
      onEnrollCourse={noop}
      onUnenrollCourse={noop}
      onOpenCourse={noop}
    />
  );
  assert.equal(html, '');
});

test('ManageCoursesModal with 0 enrolled omits My Courses ghost section and renders Course Catalog', () => {
  const html = renderHtml(
    <ManageCoursesModal
      isOpen
      onClose={noop}
      enrolledCourseIds={[]}
      progressByCourse={{}}
      onEnrollCourse={noop}
      onUnenrollCourse={noop}
      onOpenCourse={noop}
    />
  );

  assert.ok(html.includes('data-testid="manage-courses-modal"'));
  assert.ok(html.includes('Manage My Courses'));
  assert.ok(html.includes('0 of 8 in My Courses'));
  assert.equal(
    html.includes('data-testid="manage-courses-enrolled-section"'),
    false,
    'Expected no empty My Courses ghost section when 0 enrolled'
  );
  assert.ok(html.includes('data-testid="manage-courses-catalog-section"'));
  assert.ok(html.includes('data-testid="manage-course-toggle-rust"'));
  assert.ok(html.includes('Add to My Courses'));
  assert.equal(
    html.includes('data-testid="manage-course-open-rust"'),
    false,
    'Unenrolled catalog courses should not render manage-course-open-*'
  );
});

test('ManageCoursesModal with 1 enrolled renders both My Courses and Course Catalog with progress and actions', () => {
  const html = renderHtml(
    <ManageCoursesModal
      isOpen
      onClose={noop}
      enrolledCourseIds={['rust']}
      progressByCourse={{
        rust: { done: 5, total: 14 },
        probability: { done: 3, total: 65 },
      }}
      onEnrollCourse={noop}
      onUnenrollCourse={noop}
      onOpenCourse={noop}
    />
  );

  assert.ok(html.includes('1 of 8 in My Courses'));
  assert.ok(html.includes('data-testid="manage-courses-enrolled-section"'));
  assert.ok(html.includes('data-testid="manage-courses-catalog-section"'));
  assert.ok(html.includes('data-testid="manage-course-open-rust"'));
  assert.ok(html.includes('data-testid="manage-course-toggle-rust"'));
  assert.ok(html.includes('5/14 · 36%'));
  assert.ok(html.includes('Remove'));
  assert.ok(html.includes('data-testid="manage-course-toggle-probability"'));
  assert.ok(html.includes('3/65 saved'));
  assert.ok(html.includes('Add to My Courses'));
});

test('ManageCoursesModal with all 8 enrolled omits empty Course Catalog ghost section', () => {
  const html = renderHtml(
    <ManageCoursesModal
      isOpen
      onClose={noop}
      enrolledCourseIds={ALL_COURSE_IDS}
      progressByCourse={{ rust: { done: 0, total: 14 } }}
      onEnrollCourse={noop}
      onUnenrollCourse={noop}
      onOpenCourse={noop}
    />
  );

  assert.ok(html.includes('8 of 8 in My Courses'));
  assert.ok(html.includes('data-testid="manage-courses-enrolled-section"'));
  assert.ok(html.includes('Not started'));
  assert.equal(
    html.includes('data-testid="manage-courses-catalog-section"'),
    false,
    'Expected no empty Course Catalog ghost section when all 8 courses are enrolled'
  );
  for (const id of ALL_COURSE_IDS) {
    assert.ok(html.includes(`data-testid="manage-course-open-${id}"`));
    assert.ok(html.includes(`data-testid="manage-course-toggle-${id}"`));
  }
});

test('HomeCourseBentoGrid renders home-manage-courses-btn when returning and hides it on onboarding', () => {
  const returningWithCatalogHtml = renderHtml(
    <HomeCourseBentoGrid
      mode="returning"
      heading="My Courses"
      courses={[makeSummary('rust', 2, 14)]}
      catalogCourses={[makeSummary('probability', 0, 65)]}
      courseIcons={MOCK_ICONS}
      fsrsSummary={EMPTY_FSRS_SUMMARY}
      showCaughtUpReviewsLink={false}
      showQuickGoalLink={false}
      onOpenCourse={noop}
      onOpenReviewDrawer={noop}
      onOpenPlanner={noop}
      onManageCourses={noop}
    />
  );
  assert.ok(returningWithCatalogHtml.includes('data-testid="home-manage-courses-btn"'));
  assert.ok(returningWithCatalogHtml.includes('data-testid="home-browse-catalog-toggle"'));

  const returningAllEnrolledHtml = renderHtml(
    <HomeCourseBentoGrid
      mode="returning"
      heading="My Courses"
      courses={ALL_COURSE_IDS.map((id) => makeSummary(id, 1, 14))}
      catalogCourses={[]}
      courseIcons={MOCK_ICONS}
      fsrsSummary={EMPTY_FSRS_SUMMARY}
      showCaughtUpReviewsLink={false}
      showQuickGoalLink={false}
      onOpenCourse={noop}
      onOpenReviewDrawer={noop}
      onOpenPlanner={noop}
      onManageCourses={noop}
    />
  );
  assert.ok(returningAllEnrolledHtml.includes('data-testid="home-manage-courses-btn"'));
  assert.equal(returningAllEnrolledHtml.includes('data-testid="home-browse-catalog-toggle"'), false);

  const onboardingHtml = renderHtml(
    <HomeCourseBentoGrid
      mode="onboarding"
      heading="Choose a course"
      courses={ALL_COURSE_IDS.map((id) => makeSummary(id, 0, 14))}
      catalogCourses={[]}
      courseIcons={MOCK_ICONS}
      fsrsSummary={EMPTY_FSRS_SUMMARY}
      showCaughtUpReviewsLink={false}
      showQuickGoalLink={false}
      onOpenCourse={noop}
      onOpenReviewDrawer={noop}
      onOpenPlanner={noop}
      onManageCourses={noop}
    />
  );
  assert.equal(
    onboardingHtml.includes('data-testid="home-manage-courses-btn"'),
    false,
    'Onboarding mode must hide Manage Courses button'
  );
});

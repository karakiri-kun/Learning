import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMathCourseTopicLocks,
  resolveCourseLayoutState,
  resolveHomeLayoutState,
  resolveSequentialTopicLocks,
  resolveTopBarAdaptiveState,
} from './adaptiveShellState';

test('resolveHomeLayoutState hides Resume hero and empty Today card for brand-new learners', () => {
  const state = resolveHomeLayoutState({
    totalCompletedAcrossCourses: 0,
    activeCourseDone: 0,
    activeCourseTotal: 14,
    hasPlannerActivity: false,
    timerActive: false,
    dueReviewCount: 0,
    totalTrackedReviews: 0,
  });

  assert.equal(state.mode, 'onboarding');
  assert.equal(state.showContinueHero, false);
  assert.equal(state.showTodayCard, false);
  assert.equal(state.showQuickGoalLink, true);
  assert.equal(state.excludeActiveCourseFromGrid, false);
  assert.equal(state.coursesHeading, 'Choose a course');
  assert.equal(state.reviewPlacement, 'hidden');
});

test('resolveHomeLayoutState keeps active course inside My Courses without a separate Continue hero', () => {
  const state = resolveHomeLayoutState({
    totalCompletedAcrossCourses: 3,
    activeCourseDone: 3,
    activeCourseTotal: 16,
    hasPlannerActivity: false,
    timerActive: false,
    dueReviewCount: 0,
    totalTrackedReviews: 3,
  });

  assert.equal(state.mode, 'returning');
  assert.equal(state.showContinueHero, false);
  assert.equal(state.activeCourseCompleted, false);
  assert.equal(state.showTodayCard, false);
  assert.equal(state.showQuickGoalLink, true);
  assert.equal(state.excludeActiveCourseFromGrid, false);
  assert.equal(state.coursesHeading, 'Courses');
  assert.equal(state.reviewPlacement, 'compact-bottom');
});

test('resolveHomeLayoutState surfaces Today card and priority Review banner when active/due', () => {
  const state = resolveHomeLayoutState({
    totalCompletedAcrossCourses: 16,
    activeCourseDone: 16,
    activeCourseTotal: 16,
    hasPlannerActivity: true,
    timerActive: true,
    dueReviewCount: 2,
    totalTrackedReviews: 12,
  });

  assert.equal(state.mode, 'returning');
  assert.equal(state.showContinueHero, false);
  assert.equal(state.activeCourseCompleted, true);
  assert.equal(state.showTodayCard, true);
  assert.equal(state.showQuickGoalLink, false);
  assert.equal(state.excludeActiveCourseFromGrid, false);
  assert.equal(state.reviewPlacement, 'priority-top');
});

test('resolveTopBarAdaptiveState swaps Study Plan into live timer and hides empty notification bell', () => {
  const idleHome = resolveTopBarAdaptiveState({
    isHomeView: true,
    timerActive: false,
    notificationCount: 0,
    unreadCount: 0,
  });
  assert.equal(idleHome.showCourseSwitcher, false);
  assert.equal(idleHome.showStaticStudyPlanButton, true);
  assert.equal(idleHome.showLiveTimerPill, false);
  assert.equal(idleHome.showNotificationBell, false);

  const activeCourseRunning = resolveTopBarAdaptiveState({
    isHomeView: false,
    timerActive: true,
    notificationCount: 1,
    unreadCount: 1,
  });
  assert.equal(activeCourseRunning.showCourseSwitcher, true);
  assert.equal(activeCourseRunning.showStaticStudyPlanButton, false);
  assert.equal(activeCourseRunning.showLiveTimerPill, true);
  assert.equal(activeCourseRunning.showNotificationBell, true);
});

test('resolveCourseLayoutState keeps all topics in a unified grid without Focus Hero hijack across all states', () => {
  const onboarding = resolveCourseLayoutState({
    totalDoneAcrossCourse: 0,
    totalItemsAcrossCourse: 20,
    hasCram: true,
  });
  assert.equal(onboarding.mode, 'onboarding');
  assert.equal(onboarding.showContinueHero, false);
  assert.equal(onboarding.excludeActiveTopicFromGrid, false);
  assert.equal(onboarding.topicsHeading, 'Choose a topic');
  assert.equal(onboarding.showCramLink, true);
  assert.equal(onboarding.showBankLink, false);

  const returning = resolveCourseLayoutState({
    totalDoneAcrossCourse: 4,
    totalItemsAcrossCourse: 20,
    hasCram: true,
  });
  assert.equal(returning.mode, 'returning');
  assert.equal(returning.showContinueHero, false);
  assert.equal(returning.excludeActiveTopicFromGrid, false);
  assert.equal(returning.topicsHeading, 'Topics');
  assert.equal(returning.showCramLink, true);
  assert.equal(returning.showBankLink, true);

  const completed = resolveCourseLayoutState({
    totalDoneAcrossCourse: 20,
    totalItemsAcrossCourse: 20,
    hasCram: true,
  });
  assert.equal(completed.mode, 'completed');
  assert.equal(completed.showContinueHero, false);
  assert.equal(completed.excludeActiveTopicFromGrid, false);
  assert.equal(completed.topicsHeading, 'Topics');
  assert.equal(completed.showCramLink, true);
  assert.equal(completed.showBankLink, true);
});

test('resolveSequentialTopicLocks unlocks Topic 1 by default and gates downstream topics sequentially', () => {
  const initial = resolveSequentialTopicLocks([
    { id: 't1', number: 1, done: 0, total: 3, isComplete: false },
    { id: 't2', number: 2, done: 0, total: 3, isComplete: false },
    { id: 't3', number: 3, done: 0, total: 3, isComplete: false },
  ]);
  assert.equal(initial.get('t1')?.isUnlocked, true);
  assert.equal(initial.get('t1')?.unlockAfterNumber, null);
  assert.equal(initial.get('t2')?.isUnlocked, false);
  assert.equal(initial.get('t2')?.unlockAfterNumber, 1);
  assert.equal(initial.get('t3')?.isUnlocked, false);
  assert.equal(initial.get('t3')?.unlockAfterNumber, 2);

  const afterTopic1 = resolveSequentialTopicLocks([
    { id: 't1', number: 1, done: 3, total: 3, isComplete: true },
    { id: 't2', number: 2, done: 0, total: 3, isComplete: false },
    { id: 't3', number: 3, done: 0, total: 3, isComplete: false },
  ]);
  assert.equal(afterTopic1.get('t1')?.isUnlocked, true);
  assert.equal(afterTopic1.get('t2')?.isUnlocked, true);
  assert.equal(afterTopic1.get('t2')?.unlockAfterNumber, null);
  assert.equal(afterTopic1.get('t3')?.isUnlocked, false);
  assert.equal(afterTopic1.get('t3')?.unlockAfterNumber, 2);

  // Legacy progress grace: if user already solved something in Topic 3, keep Topic 3 unlocked
  const withLegacyProgress = computeMathCourseTopicLocks(
    [
      { id: 'm1', number: 1, problems: [{ id: 'p1' }], traps: [] },
      { id: 'm2', number: 2, problems: [{ id: 'p2' }], traps: [] },
      { id: 'm3', number: 3, problems: [{ id: 'p3' }], traps: [] },
    ],
    ['p3'],
    []
  );
  assert.equal(withLegacyProgress.get('m1')?.isUnlocked, true);
  assert.equal(withLegacyProgress.get('m2')?.isUnlocked, false);
  assert.equal(withLegacyProgress.get('m3')?.isUnlocked, true);
});


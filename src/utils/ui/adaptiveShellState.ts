export interface HomeLayoutInput {
  totalCompletedAcrossCourses: number;
  activeCourseDone: number;
  activeCourseTotal: number;
  hasPlannerActivity: boolean;
  timerActive: boolean;
  dueReviewCount: number;
  totalTrackedReviews: number;
}

export type HomeReviewPlacement = 'hidden' | 'priority-top' | 'compact-bottom';

export interface HomeLayoutState {
  mode: 'onboarding' | 'returning';
  showContinueHero: boolean;
  activeCourseCompleted: boolean;
  showTodayCard: boolean;
  showQuickGoalLink: boolean;
  excludeActiveCourseFromGrid: boolean;
  coursesHeading: string;
  reviewPlacement: HomeReviewPlacement;
}

/**
 * Pure state machine deciding what appears, morphs, or disappears on Home (/)
 * based on actual learner progress, study plan configuration, and review urgency.
 */
export function resolveHomeLayoutState(input: HomeLayoutInput): HomeLayoutState {
  const hasAnyCourseProgress = input.totalCompletedAcrossCourses > 0;
  const hasActivePlanner = input.hasPlannerActivity || input.timerActive;
  const hasDueReviews = input.dueReviewCount > 0;
  const hasTrackedReviews = input.totalTrackedReviews > 0;

  const isOnboarding = !hasAnyCourseProgress && !hasActivePlanner && !hasDueReviews;

  if (isOnboarding) {
    return {
      mode: 'onboarding',
      showContinueHero: false,
      activeCourseCompleted: false,
      showTodayCard: false,
      showQuickGoalLink: true,
      excludeActiveCourseFromGrid: false,
      coursesHeading: 'Choose a course',
      reviewPlacement: hasTrackedReviews ? 'compact-bottom' : 'hidden',
    };
  }

  const activeCourseCompleted =
    hasAnyCourseProgress &&
    input.activeCourseTotal > 0 &&
    input.activeCourseDone >= input.activeCourseTotal;

  const reviewPlacement: HomeReviewPlacement = hasDueReviews
    ? 'priority-top'
    : hasTrackedReviews
      ? 'compact-bottom'
      : 'hidden';

  return {
    mode: 'returning',
    showContinueHero: hasAnyCourseProgress,
    activeCourseCompleted,
    showTodayCard: hasActivePlanner,
    showQuickGoalLink: !hasActivePlanner,
    excludeActiveCourseFromGrid: hasAnyCourseProgress,
    coursesHeading: hasAnyCourseProgress ? 'Other courses' : 'Courses',
    reviewPlacement,
  };
}

export interface TopBarAdaptiveInput {
  isHomeView: boolean;
  timerActive: boolean;
  notificationCount: number;
  unreadCount: number;
}

export interface TopBarAdaptiveState {
  showCourseSwitcher: boolean;
  showLiveTimerPill: boolean;
  showStaticStudyPlanButton: boolean;
  showNotificationBell: boolean;
}

/**
 * Keeps TopBar minimal and conditional:
 * - Course switcher appears only inside a course
 * - Running focus timer replaces the static Study Plan button instead of duplicating it
 * - Notification bell appears only once notifications exist
 */
export function resolveTopBarAdaptiveState(input: TopBarAdaptiveInput): TopBarAdaptiveState {
  return {
    showCourseSwitcher: !input.isHomeView,
    showLiveTimerPill: input.timerActive,
    showStaticStudyPlanButton: !input.timerActive,
    showNotificationBell: input.notificationCount > 0 || input.unreadCount > 0,
  };
}

export interface TopicPrimaryActionInput {
  nextProblemStep: number | null;
  hasNextTrap: boolean;
  problemsDoneCount: number;
  nextTopicNumber: number | null;
  hasCram: boolean;
}

export interface TopicPrimaryAction {
  kind: 'lesson' | 'problem' | 'trap' | 'next-topic' | 'cram' | 'review';
  label: string;
}

export function resolveTopicPrimaryAction(input: TopicPrimaryActionInput): TopicPrimaryAction {
  if (input.nextProblemStep !== null) {
    if (input.problemsDoneCount === 0) {
      return {
        kind: 'lesson',
        label: 'Start Lesson',
      };
    }
    return {
      kind: 'problem',
      label: `Continue Problem ${input.nextProblemStep}`,
    };
  }
  if (input.hasNextTrap) {
    return {
      kind: 'trap',
      label: 'Try Concept Check',
    };
  }
  if (input.nextTopicNumber !== null) {
    return {
      kind: 'next-topic',
      label: `Next: Topic ${input.nextTopicNumber}`,
    };
  }
  if (input.hasCram) {
    return {
      kind: 'cram',
      label: 'Open 1-Day Cram',
    };
  }
  return {
    kind: 'review',
    label: 'Review Topic',
  };
}

export interface CourseLayoutInput {
  totalDoneAcrossCourse: number;
  totalItemsAcrossCourse: number;
  hasCram: boolean;
  hasCustomBankItems?: boolean;
}

export type CourseLayoutMode = 'onboarding' | 'returning' | 'completed';

export interface CourseLayoutState {
  mode: CourseLayoutMode;
  showContinueHero: boolean;
  excludeActiveTopicFromGrid: boolean;
  topicsHeading: string;
  showCramLink: boolean;
  showBankLink: boolean;
}

/**
 * Pure state machine mirroring Home's adaptive layout inside every course:
 * - onboarding (0 done): clean "Choose a topic" visual bento; hides Continue hero & Problem Bank
 * - returning (in progress): promotes active topic to Continue hero, removes duplicate from grid, reveals Bank
 * - completed (all done): switches hero to Mastery/Cram state and displays all topics for review
 */
export function resolveCourseLayoutState(input: CourseLayoutInput): CourseLayoutState {
  const hasProgress = input.totalDoneAcrossCourse > 0;
  const isCompleted =
    hasProgress &&
    input.totalItemsAcrossCourse > 0 &&
    input.totalDoneAcrossCourse >= input.totalItemsAcrossCourse;

  if (!hasProgress) {
    return {
      mode: 'onboarding',
      showContinueHero: false,
      excludeActiveTopicFromGrid: false,
      topicsHeading: 'Choose a topic',
      showCramLink: input.hasCram,
      showBankLink: Boolean(input.hasCustomBankItems),
    };
  }

  if (isCompleted) {
    return {
      mode: 'completed',
      showContinueHero: true,
      excludeActiveTopicFromGrid: false,
      topicsHeading: 'Review any topic',
      showCramLink: false,
      showBankLink: false,
    };
  }

  return {
    mode: 'returning',
    showContinueHero: true,
    excludeActiveTopicFromGrid: true,
    topicsHeading: 'Other topics',
    showCramLink: input.hasCram,
    showBankLink: true,
  };
}

/**
 * Computes exact 6-column Bento spans (`md:col-span-*`) so every row sums to 6
 * and no grid count >= 1 ever leaves an orphan card.
 */
export function resolveBentoColumnSpans(count: number): Array<2 | 3 | 6> {
  if (count <= 0) return [];
  if (count === 1) return [6];
  if (count === 2) return [3, 3];
  if (count === 4) return [3, 3, 3, 3];

  const rem = count % 3;
  const featuredTwoColCards = rem === 0 ? 0 : rem === 2 ? 2 : 4;
  const spans: Array<2 | 3 | 6> = [];
  for (let i = 0; i < count; i += 1) {
    spans.push(i < featuredTwoColCards ? 3 : 2);
  }
  return spans;
}

export interface SequentialTopicProgressInput {
  id: string;
  number: number;
  done: number;
  total: number;
  isComplete: boolean;
}

export interface SequentialTopicLockStatus {
  moduleId: string;
  isUnlocked: boolean;
  unlockAfterNumber: number | null;
}

/**
 * Sequential lock state machine for course topics (matching Rust's sequential lesson gate):
 * - Topic 1 (index 0) is always unlocked.
 * - Topic i unlocks once every preceding topic 0..i-1 is complete (or if legacy progress exists on topic i).
 */
export function resolveSequentialTopicLocks(
  topics: ReadonlyArray<SequentialTopicProgressInput>,
  options?: { testedOutModuleIds?: ReadonlySet<string> }
): Map<string, SequentialTopicLockStatus> {
  const result = new Map<string, SequentialTopicLockStatus>();
  const testedOut = options?.testedOutModuleIds;
  let allPriorComplete = true;

  for (let i = 0; i < topics.length; i += 1) {
    const topic = topics[i];
    const hasExistingProgress = topic.done > 0;
    const isTestedOut = Boolean(testedOut?.has(topic.id));
    const isUnlocked = i === 0 || allPriorComplete || hasExistingProgress || isTestedOut;
    const prevNumber = i > 0 ? topics[i - 1].number : null;

    result.set(topic.id, {
      moduleId: topic.id,
      isUnlocked,
      unlockAfterNumber: isUnlocked ? null : prevNumber,
    });

    if (!topic.isComplete && !isTestedOut) {
      allPriorComplete = false;
    }
  }

  return result;
}

export function computeMathCourseTopicLocks(
  modules: ReadonlyArray<{
    id: string;
    number: number;
    problems: ReadonlyArray<{ id: string }>;
    traps: ReadonlyArray<{ id: string }>;
  }>,
  completedProblemIds: ReadonlyArray<string> | ReadonlySet<string>,
  passedTrapIds: ReadonlyArray<string> | ReadonlySet<string>,
  options?: { testedOutModuleIds?: ReadonlySet<string> }
): Map<string, SequentialTopicLockStatus> {
  const completedSet =
    completedProblemIds instanceof Set
      ? completedProblemIds
      : new Set(completedProblemIds);
  const trapSet =
    passedTrapIds instanceof Set ? passedTrapIds : new Set(passedTrapIds);

  return resolveSequentialTopicLocks(
    modules.map((mod) => {
      const total = mod.problems.length + mod.traps.length;
      const done =
        mod.problems.filter((p) => completedSet.has(p.id)).length +
        mod.traps.filter((t) => trapSet.has(t.id)).length;
      return {
        id: mod.id,
        number: mod.number,
        done,
        total,
        isComplete: total > 0 && done >= total,
      };
    }),
    options
  );
}



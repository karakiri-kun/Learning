import { MASTERY_PREDICT_BANK, SKILL_FOCUS_META } from '../data/masteryBank.ts';
import {
  computeSkillMasteryScore,
  getWeakMasterySkills,
  MISSED_CLEARANCE_TARGET,
} from './masteryEngine.ts';
import type {
  DrillSkillFocus,
  LessonSpec,
  MasteryStats,
  MiniTask,
} from '../types/workbench.ts';

export interface NextBestAction {
  kind:
    | 'reverify-upgraded-task'
    | 'review-missed'
    | 'reinforce-skill'
    | 'verify-lesson-mastery'
    | 'continue-task'
    | 'next-lesson'
    | 'timed-sprint';
  label: string;
  detail: string;
  ctaLabel: string;
  lessonId: number;
  taskId?: string;
  masterySubTab?: 'predict' | 'sprint' | 'drills';
  skillFocus?: DrillSkillFocus;
  missedOnly?: boolean;
}

export interface ComputeNextBestActionParams {
  lessons: readonly LessonSpec[];
  activeLessonId: number;
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds?: readonly string[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  masteryStats: MasteryStats;
  now?: number;
}

/**
 * Synthesizes upgraded-task re-verification obligations, guided progress, compiler error patterns,
 * spaced-repetition misses, and recency/forgetting-decayed skill scores into a single prioritized action.
 */
export function computeNextBestAction({
  lessons,
  activeLessonId,
  completedLessons,
  completedTaskIds,
  staleTaskIds = [],
  errorCountsByLesson,
  masteryStats,
  now = Date.now(),
}: ComputeNextBestActionParams): NextBestAction | null {
  if (lessons.length === 0) return null;

  const activeLesson = lessons.find((l) => l.id === activeLessonId) ?? lessons[0];
  const completedTaskSet = new Set(completedTaskIds);
  const completedLessonSet = new Set(completedLessons);
  const staleTaskSet = new Set(staleTaskIds);

  // 0. Upgraded v3 tasks requiring real rustc re-verification (prefer active lesson first)
  if (staleTaskSet.size > 0) {
    const activeStaleTask = activeLesson.miniTasks.find((t) => staleTaskSet.has(t.id));
    if (activeStaleTask) {
      return {
        kind: 'reverify-upgraded-task',
        label: `Re-verify Lesson ${activeLesson.id} · Step ${activeStaleTask.stepNumber} (Upgraded in v3)`,
        detail: `"${activeStaleTask.title}" was upgraded — compile & pass with rustc to prove mastery and restore Lesson ${activeLesson.id}.`,
        ctaLabel: `Verify Step ${activeStaleTask.stepNumber}`,
        lessonId: activeLesson.id,
        taskId: activeStaleTask.id,
      };
    }

    for (const candidateLesson of lessons) {
      const candidateTask = candidateLesson.miniTasks.find((t) => staleTaskSet.has(t.id));
      if (candidateTask) {
        return {
          kind: 'reverify-upgraded-task',
          label: `Re-verify Lesson ${candidateLesson.id} · Step ${candidateTask.stepNumber} (Upgraded in v3)`,
          detail: `"${candidateTask.title}" changed in v3 — compile & pass with rustc to restore Lesson ${candidateLesson.id} completion.`,
          ctaLabel: `Verify L${candidateLesson.id} Step ${candidateTask.stepNumber}`,
          lessonId: candidateLesson.id,
          taskId: candidateTask.id,
        };
      }
    }
  }

  // 1. Due spaced-repetition misses (waiting for 2-hit clearance)
  const missedIds = masteryStats.missedQuestionIds ?? [];
  const missedProgress = masteryStats.missedProgress ?? {};
  const dueMissedIds = missedIds.filter((id) => {
    const prog = missedProgress[id];
    return !prog || prog.nextReviewAt <= now;
  });

  if (dueMissedIds.length > 0) {
    const sampleProg = missedProgress[dueMissedIds[0]];
    const recallsLeft = Math.max(
      1,
      MISSED_CLEARANCE_TARGET - (sampleProg?.consecutiveCorrect ?? 0)
    );
    return {
      kind: 'review-missed',
      label: `Review ${dueMissedIds.length} due missed ${dueMissedIds.length === 1 ? 'item' : 'items'}`,
      detail: `${recallsLeft} more clean ${recallsLeft === 1 ? 'recall' : 'recalls'} needed to clear your spaced queue.`,
      ctaLabel: 'Review Missed',
      lessonId: activeLesson.id,
      masterySubTab: 'predict',
      missedOnly: true,
    };
  }

  // 2. Weak or stale skill (effective mastery < 75% or overdue after 7-day grace period)
  const weakSkills = getWeakMasterySkills(masteryStats, 2, now);
  if (weakSkills.length > 0) {
    const topWeak = weakSkills[0];
    const score = computeSkillMasteryScore(masteryStats.bySkill[topWeak], now);
    if (score.effectivePct < 75 || score.isStaleReviewDue) {
      const meta = SKILL_FOCUS_META[topWeak];
      const targetLesson = meta.lessons[0] ?? activeLesson.id;
      return {
        kind: 'reinforce-skill',
        label: score.isStaleReviewDue
          ? `Refresh ${meta.shortLabel} (review due)`
          : `Strengthen ${meta.shortLabel} (${score.effectivePct}% recent)`,
        detail: score.isStaleReviewDue
          ? 'Not practiced in over a week — quick drill locks retention back in.'
          : 'Targeted AI drill clears weak signals and updates your skill mastery.',
        ctaLabel: 'Practice Skill',
        lessonId: targetLesson,
        masterySubTab: 'drills',
        skillFocus: topWeak,
      };
    }
  }

  // 3. Current lesson has incomplete guided practice steps
  const nextTaskInActive = activeLesson.miniTasks.find((t) => !completedTaskSet.has(t.id));
  if (nextTaskInActive) {
    const lessonErrors = errorCountsByLesson[activeLesson.id] ?? {};
    const topError = Object.entries(lessonErrors)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])[0];

    return {
      kind: 'continue-task',
      label: `Lesson ${activeLesson.id} · Step ${nextTaskInActive.stepNumber}: ${nextTaskInActive.title}`,
      detail: topError
        ? `Recent compiler focus: ${topError[0]} (×${topError[1]}). Run rustc to verify.`
        : nextTaskInActive.level === 'Fix the Error'
          ? 'Run the broken starter first so rustc shows the exact diagnostic.'
          : nextTaskInActive.goal,
      ctaLabel: `Load Step ${nextTaskInActive.stepNumber}`,
      lessonId: activeLesson.id,
      taskId: nextTaskInActive.id,
    };
  }

  // 4. Current lesson's guided tasks are all done, but learner hasn't PASSED a Predict rustc check for this lesson yet
  const passedSet = new Set(masteryStats.passedQuestionIds ?? []);
  const missedSet = new Set(missedIds);
  const lessonPredictItems = MASTERY_PREDICT_BANK.filter((q) =>
    q.lessons.includes(activeLesson.id)
  );
  const hasVerifiedLessonInPredict = lessonPredictItems.some(
    (q) => passedSet.has(q.id) && !missedSet.has(q.id)
  );
  const hasUnresolvedLessonMiss = lessonPredictItems.some((q) => missedSet.has(q.id));

  if (lessonPredictItems.length > 0 && !hasVerifiedLessonInPredict) {
    return {
      kind: 'verify-lesson-mastery',
      label: hasUnresolvedLessonMiss
        ? `Retry Lesson ${activeLesson.id} mastery check before moving on`
        : `Verify Lesson ${activeLesson.id} mastery before moving on`,
      detail: hasUnresolvedLessonMiss
        ? 'A recent check was missed — nail 1 clean Predict rustc item to unlock the next lesson.'
        : 'Guided tasks passed — prove recall on 1 clean Predict rustc question.',
      ctaLabel: `Predict L${activeLesson.id}`,
      lessonId: activeLesson.id,
      masterySubTab: 'predict',
    };
  }

  // 5. Next incomplete lesson
  const nextIncompleteLesson = lessons.find(
    (l) => l.id > activeLesson.id && !completedLessonSet.has(l.id)
  ) ?? lessons.find((l) => !completedLessonSet.has(l.id));

  if (nextIncompleteLesson && nextIncompleteLesson.id !== activeLesson.id) {
    return {
      kind: 'next-lesson',
      label: `Ready for Lesson ${nextIncompleteLesson.id}: ${nextIncompleteLesson.shortLabel}`,
      detail: `Ref ${nextIncompleteLesson.sections.join(', ')} · Build on Lesson ${activeLesson.id}.`,
      ctaLabel: `Start Lesson ${nextIncompleteLesson.id}`,
      lessonId: nextIncompleteLesson.id,
    };
  }

  // 6. All lessons solid -> cross-lesson Timed Sprint
  return {
    kind: 'timed-sprint',
    label: 'All lessons complete — test fluency under time',
    detail: 'Run a 5-question cross-lesson Timed Sprint to lock in Chapters 8 & 10.',
    ctaLabel: 'Start Sprint',
    lessonId: activeLesson.id,
    masterySubTab: 'sprint',
  };
}

/**
 * Produces a Stage-1 conceptual nudge for a guided task without leaking the verbatim code fix.
 * Gives learners a productive mental-model cue before revealing the Stage-2 syntax hint.
 */
export function buildTaskConceptualNudge(
  task: Pick<MiniTask, 'level' | 'expectedCue'>,
  lesson: Pick<LessonSpec, 'sections' | 'compilerMentalModel'>
): string {
  const refTag = lesson.sections[0] ? `Ref ${lesson.sections[0]}` : 'Rust Reference';
  if (task.level === 'Fix the Error') {
    return `Run the starter code first and read the first rustc error line (${refTag}). Check which variable binding, type annotation, or operator violates the rule: ${lesson.compilerMentalModel}`;
  }
  if (task.level === 'Hands-on') {
    return `Think about the exact Rust type rule (${refTag}) needed to satisfy "${task.expectedCue}". ${lesson.compilerMentalModel}`;
  }
  return `Start by checking what rustc expects for "${task.expectedCue}" (${refTag}). ${lesson.compilerMentalModel}`;
}

import { SKILL_FOCUS_META } from '../data/mastery/metadata.ts';
import { getMicroSkillForTask } from '../data/rustKcGraphData.ts';
import {
  MISSED_CLEARANCE_TARGET,
  computeSkillMasteryScore,
  getWeakMasterySkills,
} from './mastery/masteryModel.ts';
import { evaluateCurriculumGates } from './mastery/masteryGate.ts';
import { getWeakMicroSkills } from './mastery/microSkillBackfill.ts';
import type {
  DrillSkillFocus,
  LessonSpec,
  MasteryStats,
  MiniTask,
} from '../types/workbench.ts';
import { computeMasteryGateDirective } from './masteryGateDirective.ts';

export interface NextBestAction {
  kind:
    | 'reverify-upgraded-task'
    | 'review-missed'
    | 'reinforce-skill'
    | 'verify-lesson-mastery'
    | 'synthesis-exam'
    | 'synthesis-drill'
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
  microSkillId?: string;
  microSkillCode?: string;
  missedOnly?: boolean;
  synthesisUpToLessonId?: number;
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
 * Unified Next-Best-Action recommendation engine.
 * Shares Stage B & Stage C Mastery/Synthesis Gate decisions directly with `computeMasteryGateDirective`
 * so Your Guide, Navigation Compass, and Mentor Snapshot never disagree.
 */
export function computeNextBestAction({
  lessons,
  activeLessonId,
  completedTaskIds,
  staleTaskIds = [],
  errorCountsByLesson,
  masteryStats,
  now = Date.now(),
}: ComputeNextBestActionParams): NextBestAction | null {
  if (lessons.length === 0) return null;

  const gateSnapshot = evaluateCurriculumGates({
    lessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    now,
  });
  const unlockedSet = new Set(gateSnapshot.unlockedLessonIds);
  const verifiedCompletedSet = new Set(gateSnapshot.verifiedCompletedLessons);

  const clampedActiveId = unlockedSet.has(activeLessonId)
    ? activeLessonId
    : gateSnapshot.maxUnlockedLessonId;
  const activeLesson = lessons.find((l) => l.id === clampedActiveId) ?? lessons[0];
  const activeGate = gateSnapshot.byLessonId[activeLesson.id] ?? null;
  const completedTaskSet = new Set(completedTaskIds);
  const staleTaskSet = new Set(staleTaskIds);

  // 0. Upgraded tasks requiring real rustc re-verification
  if (staleTaskSet.size > 0) {
    const staleInActive = activeLesson.miniTasks.find((t) => staleTaskSet.has(t.id));
    const targetLesson =
      staleInActive
        ? activeLesson
        : lessons.find((l) => unlockedSet.has(l.id) && l.miniTasks.some((t) => staleTaskSet.has(t.id)));
    const targetTask = targetLesson?.miniTasks.find((t) => staleTaskSet.has(t.id));
    if (targetLesson && targetTask) {
      const kc = getMicroSkillForTask(targetTask.id);
      return {
        kind: 'reverify-upgraded-task',
        label: `Re-verify Lesson ${targetLesson.id} · Step ${targetTask.stepNumber} (Upgraded)`,
        detail: `"${targetTask.title}" was upgraded — compile & pass with rustc to verify Lesson ${targetLesson.id}.`,
        ctaLabel:
          targetLesson.id === activeLesson.id
            ? `Verify Step ${targetTask.stepNumber}`
            : `Verify L${targetLesson.id} Step ${targetTask.stepNumber}`,
        lessonId: targetLesson.id,
        taskId: targetTask.id,
        ...(kc ? { microSkillId: kc.id, microSkillCode: kc.code } : {}),
      };
    }
  }

  // 1. Due spaced-repetition misses (waiting for 2-hit clearance)
  const missedProgress = masteryStats.missedProgress ?? {};
  const dueMissedIds = (masteryStats.missedQuestionIds ?? []).filter((id) => {
    const prog = missedProgress[id];
    return !prog || prog.nextReviewAt <= now;
  });
  if (dueMissedIds.length > 0) {
    const recallsLeft = Math.max(
      1,
      MISSED_CLEARANCE_TARGET - (missedProgress[dueMissedIds[0]]?.consecutiveCorrect ?? 0)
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

  // 2. Weak (with actual misses) or stale skill belonging to an already unlocked lesson
  for (const topWeak of getWeakMasterySkills(masteryStats, 3, now)) {
    const meta = SKILL_FOCUS_META[topWeak];
    const unlockedTargetLesson = meta.lessons.find((lid) => unlockedSet.has(lid));
    if (!unlockedTargetLesson) continue;
    const entry = masteryStats.bySkill[topWeak];
    const hasMistakes = Boolean(entry && entry.correct < entry.answered);
    const score = computeSkillMasteryScore(entry, now);
    if ((hasMistakes && score.effectivePct < 75) || score.isStaleReviewDue) {
      const targetKc = getWeakMicroSkills(masteryStats, [unlockedTargetLesson], 1, now)[0];
      return {
        kind: 'reinforce-skill',
        label: score.isStaleReviewDue
          ? `Refresh ${meta.shortLabel} (review due)`
          : `Strengthen ${meta.shortLabel} (${score.effectivePct}% recent)`,
        detail: score.isStaleReviewDue
          ? 'Not practiced in over a week — quick drill locks retention back in.'
          : 'Targeted rustc drill clears weak signals and raises your skill mastery toward the 80% gate.',
        ctaLabel: 'Practice Skill',
        lessonId: unlockedTargetLesson,
        masterySubTab: 'drills',
        skillFocus: topWeak,
        ...(targetKc ? { microSkillId: targetKc.id, microSkillCode: targetKc.code } : {}),
      };
    }
  }

  // 3. Stage A: Current lesson has incomplete or unverified guided practice steps
  const nextTaskInActive = activeLesson.miniTasks.find((t) => {
    if (!completedTaskSet.has(t.id) || staleTaskSet.has(t.id)) return true;
    const ev = masteryStats.taskMastery?.[t.id];
    return !ev || ev.independence === 'manual';
  });
  if (nextTaskInActive) {
    const topError = Object.entries(errorCountsByLesson[activeLesson.id] ?? {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])[0];
    const kc = getMicroSkillForTask(nextTaskInActive.id);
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
      ...(kc ? { microSkillId: kc.id, microSkillCode: kc.code } : {}),
    };
  }

  // 4 & 5. Stage B (Deep Mastery Gate) + Stage C (Synthesis Gate) — delegated to computeMasteryGateDirective
  const gateDirective = computeMasteryGateDirective({
    activeLesson,
    totalTasks: activeLesson.miniTasks.length,
    gate: activeGate,
    journey: [],
  });
  if (gateDirective && activeGate) {
    const actionKind = gateDirective.primaryAction.kind;
    if (actionKind === 'review-missed') {
      return {
        kind: 'review-missed',
        label: gateDirective.headline,
        detail: gateDirective.detail,
        ctaLabel: gateDirective.primaryAction.label,
        lessonId: activeLesson.id,
        masterySubTab: 'predict',
        missedOnly: true,
      };
    }
    if (actionKind === 'open-predict') {
      return {
        kind: 'verify-lesson-mastery',
        label: gateDirective.headline,
        detail: gateDirective.detail,
        ctaLabel: gateDirective.primaryAction.label,
        lessonId: activeLesson.id,
        masterySubTab: 'predict',
        microSkillId: activeGate.nextTargetMicroSkillId,
        microSkillCode: activeGate.nextTargetMicroSkillCode,
      };
    }
    if (actionKind === 'open-drill') {
      const needsDrillCount = activeGate.lessonDrillCount < activeGate.requiredLessonDrillCount;
      return {
        kind: needsDrillCount ? 'reinforce-skill' : 'verify-lesson-mastery',
        label: gateDirective.headline,
        detail: gateDirective.detail,
        ctaLabel: gateDirective.primaryAction.label,
        lessonId: activeLesson.id,
        masterySubTab: needsDrillCount ? 'drills' : 'predict',
        ...(needsDrillCount ? { skillFocus: activeLesson.primarySkill } : {}),
        microSkillId: activeGate.nextTargetMicroSkillId,
        microSkillCode: activeGate.nextTargetMicroSkillCode,
      };
    }
    if (actionKind === 'open-synthesis-sprint') {
      return {
        kind: 'synthesis-exam',
        label: gateDirective.headline,
        detail: gateDirective.detail,
        ctaLabel: gateDirective.primaryAction.label,
        lessonId: activeLesson.id,
        masterySubTab: 'sprint',
        synthesisUpToLessonId: activeLesson.id,
      };
    }
    if (actionKind === 'open-synthesis-drill') {
      return {
        kind: 'synthesis-drill',
        label: gateDirective.headline,
        detail: gateDirective.detail,
        ctaLabel: gateDirective.primaryAction.label,
        lessonId: activeLesson.id,
        masterySubTab: 'drills',
        skillFocus: 'auto',
        synthesisUpToLessonId: activeLesson.id,
      };
    }
  }

  // 6. Next unlocked incomplete lesson
  const nextIncompleteLesson =
    lessons.find(
      (l) => l.id > activeLesson.id && unlockedSet.has(l.id) && !verifiedCompletedSet.has(l.id)
    ) ?? lessons.find((l) => unlockedSet.has(l.id) && !verifiedCompletedSet.has(l.id));
  if (nextIncompleteLesson && nextIncompleteLesson.id !== activeLesson.id) {
    return {
      kind: 'next-lesson',
      label: `Unlocked Lesson ${nextIncompleteLesson.id}: ${nextIncompleteLesson.shortLabel}`,
      detail: `Mastery Gate passed · Ref ${nextIncompleteLesson.sections.join(', ')}.`,
      ctaLabel: `Start Lesson ${nextIncompleteLesson.id}`,
      lessonId: nextIncompleteLesson.id,
    };
  }

  // 7. All 14 lessons verified complete -> Capstone Timed Sprint
  return {
    kind: 'timed-sprint',
    label: 'All 14 Mastery Gates verified — test full fluency',
    detail: 'Run a cross-track Timed Sprint to keep Chapters 8 & 10 and IEEE 754 razor-sharp.',
    ctaLabel: 'Start Sprint',
    lessonId: activeLesson.id,
    masterySubTab: 'sprint',
    synthesisUpToLessonId: lessons.length,
  };
}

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

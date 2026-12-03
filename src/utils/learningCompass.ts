import { SKILL_FOCUS_META } from '../data/masteryBank.ts';
import { getMicroSkillForTask } from '../data/microSkillGraph.ts';
import {
  MASTERY_GATE_MIN_SKILL_PCT,
  MISSED_CLEARANCE_TARGET,
  SYNTHESIS_GATE_MIN_SPRINT_PCT,
  computeSkillMasteryScore,
  evaluateCurriculumGates,
  getWeakMasterySkills,
  getWeakMicroSkills,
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
 * Synthesizes v4 Mastery Gates, 42-KC Atomic Micro-Skill graph targets, upgraded-task re-verification
 * obligations, guided progress, compiler error patterns, spaced-repetition misses, and forgetting-decayed
 * skill scores into a single prioritized action that never recommends locked lessons.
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
  const activeGate = gateSnapshot.byLessonId[activeLesson.id];
  const completedTaskSet = new Set(completedTaskIds);
  const staleTaskSet = new Set(staleTaskIds);

  // 0. Upgraded tasks requiring real rustc re-verification (only among unlocked lessons!)
  if (staleTaskSet.size > 0) {
    const activeStaleTask = activeLesson.miniTasks.find((t) => staleTaskSet.has(t.id));
    if (activeStaleTask) {
      const kc = getMicroSkillForTask(activeStaleTask.id);
      return {
        kind: 'reverify-upgraded-task',
        label: `Re-verify Lesson ${activeLesson.id} · Step ${activeStaleTask.stepNumber} (Upgraded)`,
        detail: `"${activeStaleTask.title}" was upgraded — compile & pass with rustc to verify Lesson ${activeLesson.id}.`,
        ctaLabel: `Verify Step ${activeStaleTask.stepNumber}`,
        lessonId: activeLesson.id,
        taskId: activeStaleTask.id,
        ...(kc ? { microSkillId: kc.id, microSkillCode: kc.code } : {}),
      };
    }

    for (const candidateLesson of lessons) {
      if (!unlockedSet.has(candidateLesson.id)) continue;
      const candidateTask = candidateLesson.miniTasks.find((t) => staleTaskSet.has(t.id));
      if (candidateTask) {
        const kc = getMicroSkillForTask(candidateTask.id);
        return {
          kind: 'reverify-upgraded-task',
          label: `Re-verify Lesson ${candidateLesson.id} · Step ${candidateTask.stepNumber} (Upgraded)`,
          detail: `"${candidateTask.title}" changed — compile & pass with rustc to verify Lesson ${candidateLesson.id}.`,
          ctaLabel: `Verify L${candidateLesson.id} Step ${candidateTask.stepNumber}`,
          lessonId: candidateLesson.id,
          taskId: candidateTask.id,
          ...(kc ? { microSkillId: kc.id, microSkillCode: kc.code } : {}),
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

  // 2. Weak (with actual misses) or stale skill belonging to an already unlocked lesson
  const weakSkills = getWeakMasterySkills(masteryStats, 3, now);
  for (const topWeak of weakSkills) {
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
    const lessonErrors = errorCountsByLesson[activeLesson.id] ?? {};
    const topError = Object.entries(lessonErrors)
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

  // 4. Stage B: Lesson K Deep Mastery Gate (Predict recall, coding drill, >= 80% skill, 0 misses)
  if (activeGate && !activeGate.lessonMasteryPassed) {
    if (activeGate.unresolvedLessonMissCount > 0) {
      return {
        kind: 'review-missed',
        label: `Clear ${activeGate.unresolvedLessonMissCount} Lesson ${activeLesson.id} missed ${activeGate.unresolvedLessonMissCount === 1 ? 'item' : 'items'}`,
        detail: `Resolve all Lesson ${activeLesson.id} misses to satisfy the Mastery Gate.`,
        ctaLabel: 'Clear Missed',
        lessonId: activeLesson.id,
        masterySubTab: 'predict',
        missedOnly: true,
      };
    }
    if (activeGate.passedPredictCount < activeGate.requiredPredictCount) {
      const remaining = activeGate.requiredPredictCount - activeGate.passedPredictCount;
      return {
        kind: 'verify-lesson-mastery',
        label: `Prove Lesson ${activeLesson.id} Predict-rustc recall (${activeGate.passedPredictCount}/${activeGate.requiredPredictCount})`,
        detail: `Pass ${remaining} more distinct Lesson ${activeLesson.id} Predict-rustc ${remaining === 1 ? 'check' : 'checks'} to unlock the next lesson.`,
        ctaLabel: `Predict L${activeLesson.id}`,
        lessonId: activeLesson.id,
        masterySubTab: 'predict',
        microSkillId: activeGate.nextTargetMicroSkillId,
        microSkillCode: activeGate.nextTargetMicroSkillCode,
      };
    }
    if (activeGate.lessonDrillCount < activeGate.requiredLessonDrillCount) {
      return {
        kind: 'reinforce-skill',
        label: `Pass a Lesson ${activeLesson.id} rustc coding drill`,
        detail: `Solve 1 Fix-the-Error or Write-from-Scratch drill targeting Lesson ${activeLesson.id} in rustc.`,
        ctaLabel: `Drill L${activeLesson.id}`,
        lessonId: activeLesson.id,
        masterySubTab: 'drills',
        skillFocus: activeLesson.primarySkill,
        microSkillId: activeGate.nextTargetMicroSkillId,
        microSkillCode: activeGate.nextTargetMicroSkillCode,
      };
    }
    const skillMeta = SKILL_FOCUS_META[activeLesson.primarySkill];
    return {
      kind: 'verify-lesson-mastery',
      label: `Reach ${MASTERY_GATE_MIN_SKILL_PCT}% in ${skillMeta.shortLabel} (currently ${activeGate.primarySkillPct}%)`,
      detail: `Lesson ${activeLesson.id} unlocks next only once ${skillMeta.shortLabel} reaches ${MASTERY_GATE_MIN_SKILL_PCT}% under Bayesian-shrunk scoring.`,
      ctaLabel: `Predict L${activeLesson.id}`,
      lessonId: activeLesson.id,
      masterySubTab: 'predict',
      microSkillId: activeGate.nextTargetMicroSkillId,
      microSkillCode: activeGate.nextTargetMicroSkillCode,
    };
  }

  // 5. Stage C: Cumulative Lessons 1..K Synthesis Gate (required for K >= 2)
  if (activeGate && activeGate.requiresSynthesis && !activeGate.synthesisPassed) {
    if (activeGate.synthesisUnresolvedMissCount > 0) {
      return {
        kind: 'review-missed',
        label: `Clear ${activeGate.synthesisUnresolvedMissCount} missed ${activeGate.synthesisUnresolvedMissCount === 1 ? 'item' : 'items'} in Lessons 1–${activeLesson.id}`,
        detail: `Zero unresolved misses across Lessons 1–${activeLesson.id} are required before advancing.`,
        ctaLabel: 'Review Missed',
        lessonId: activeLesson.id,
        masterySubTab: 'predict',
        missedOnly: true,
      };
    }
    if (!activeGate.synthesisSprintPassed) {
      return {
        kind: 'synthesis-exam',
        label: `Pass Combined Lessons 1–${activeLesson.id} Synthesis Exam (>= ${SYNTHESIS_GATE_MIN_SPRINT_PCT}%)`,
        detail: `Prove cumulative retention across Lessons 1–${activeLesson.id} in a Timed Sprint or Training Camp to unlock Lesson ${Math.min(lessons.length, activeLesson.id + 1)}.`,
        ctaLabel: `Exam L1–${activeLesson.id}`,
        lessonId: activeLesson.id,
        masterySubTab: 'sprint',
        synthesisUpToLessonId: activeLesson.id,
      };
    }
    return {
      kind: 'synthesis-drill',
      label: `Pass a Combined Lessons 1–${activeLesson.id} Coding Drill`,
      detail: `Solve 1 rustc-verified coding drill combining Lesson ${activeLesson.id} with earlier lessons to unlock Lesson ${Math.min(lessons.length, activeLesson.id + 1)}.`,
      ctaLabel: `Synthesize L1–${activeLesson.id}`,
      lessonId: activeLesson.id,
      masterySubTab: 'drills',
      skillFocus: 'auto',
      synthesisUpToLessonId: activeLesson.id,
    };
  }

  // 6. Next unlocked incomplete lesson (strictly verified as unlocked!)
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

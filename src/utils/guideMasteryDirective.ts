import type { LessonMasteryGateStatus, LessonSpec } from '../types/workbench.ts';
import type { GuideJourneyStage, LiveGuideDirective } from './guideTourSteps.ts';

export function trimGuideSentence(text: string, maxLen = 132): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export function buildJourneyStages(
  activeLesson: LessonSpec,
  completedTaskSet: ReadonlySet<string>,
  gate: LessonMasteryGateStatus | null,
  nextLessonId: number | null
): GuideJourneyStage[] {
  const totalTasks = activeLesson.miniTasks.length;
  const doneTasks = Math.min(
    totalTasks,
    activeLesson.miniTasks.filter((t) => completedTaskSet.has(t.id)).length
  );
  const guidedDone = gate ? gate.guidedTasksPassed : totalTasks > 0 && doneTasks >= totalTasks;
  const predictDone = gate
    ? gate.passedPredictCount >= gate.requiredPredictCount && gate.unresolvedLessonMissCount === 0
    : false;
  const drillDone = gate ? gate.lessonDrillCount >= gate.requiredLessonDrillCount : false;
  const unlockDone = gate ? gate.gatePassed : false;
  const clampedPredictCount = gate
    ? Math.min(gate.passedPredictCount, gate.requiredPredictCount)
    : 0;
  const clampedDrillCount = gate
    ? Math.min(gate.lessonDrillCount, gate.requiredLessonDrillCount)
    : 0;

  return [
    {
      id: 'guided',
      label: 'Steps',
      detail: `${doneTasks}/${totalTasks}`,
      status: guidedDone ? 'done' : 'active',
    },
    {
      id: 'predict',
      label: 'Predict',
      detail: gate ? `${clampedPredictCount}/${gate.requiredPredictCount}` : '0/2',
      status: predictDone ? 'done' : guidedDone ? 'active' : 'upcoming',
    },
    {
      id: 'drill',
      label: 'Drill',
      detail: gate ? `${clampedDrillCount}/${gate.requiredLessonDrillCount}` : '0/1',
      status: drillDone ? 'done' : guidedDone && predictDone ? 'active' : 'upcoming',
    },
    {
      id: 'unlock',
      label: gate?.requiresSynthesis ? 'Synthesis' : nextLessonId ? `Unlock L${nextLessonId}` : 'Complete',
      detail: unlockDone ? 'Ready' : '',
      status: unlockDone
        ? 'done'
        : guidedDone && predictDone && drillDone
          ? 'active'
          : 'upcoming',
    },
  ];
}

export function computeMasteryGateDirective(params: {
  activeLesson: LessonSpec;
  totalTasks: number;
  gate: LessonMasteryGateStatus | null;
  journey: GuideJourneyStage[];
}): LiveGuideDirective | null {
  const { activeLesson, totalTasks, gate, journey } = params;
  if (!gate || gate.gatePassed) return null;

  if (gate.unresolvedLessonMissCount > 0) {
    const plural = gate.unresolvedLessonMissCount === 1 ? 'question' : 'questions';
    return {
      id: `gate-missed:${activeLesson.id}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · Mastery Gate`,
      headline: `Clear ${gate.unresolvedLessonMissCount} missed Predict ${plural} to finish Lesson ${activeLesson.id}.`,
      detail: 'Answering missed questions cleanly builds durable rustc intuition and satisfies the Mastery Gate.',
      primaryAction: { kind: 'review-missed', label: 'Review Missed', lessonId: activeLesson.id },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  if (gate.passedPredictCount < gate.requiredPredictCount) {
    const remaining = gate.requiredPredictCount - gate.passedPredictCount;
    const clampedPredict = Math.min(gate.passedPredictCount, gate.requiredPredictCount);
    return {
      id: `gate-predict:${activeLesson.id}:${remaining}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · Mastery Gate (Predict)`,
      headline: `All ${totalTasks} steps passed! Now prove recall with ${remaining} quick Predict ${remaining === 1 ? 'check' : 'checks'}.`,
      detail: 'Predict what rustc will do before running code—this is Stage 2 of unlocking the next lesson.',
      primaryAction: {
        kind: 'open-predict',
        label: `Start Predict (${clampedPredict}/${gate.requiredPredictCount})`,
        lessonId: activeLesson.id,
      },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  if (gate.lessonDrillCount < gate.requiredLessonDrillCount) {
    return {
      id: `gate-drill:${activeLesson.id}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · Mastery Gate (Drill)`,
      headline: `Predict recall cleared! Solve 1 short Coding Drill to lock in Lesson ${activeLesson.id}.`,
      detail: 'Write or fix a fresh Rust snippet from memory and verify it with rustc.',
      primaryAction: { kind: 'open-drill', label: 'Start Coding Drill', lessonId: activeLesson.id },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  if (gate.requiresSynthesis && !gate.synthesisPassed) {
    if (!gate.synthesisSprintPassed) {
      return {
        id: `gate-synth-sprint:${activeLesson.id}`,
        tone: 'mastery',
        stageLabel: `Lesson ${activeLesson.id} · Synthesis Checkpoint`,
        headline: `Checkpoint reached! Pass a Combined Lessons 1–${activeLesson.id} Sprint to unlock Lesson ${activeLesson.id + 1}.`,
        detail: 'Synthesis checkpoints verify you can combine earlier Rust rules with what you just learned.',
        primaryAction: {
          kind: 'open-synthesis-sprint',
          label: `Start 1–${activeLesson.id} Sprint`,
          lessonId: activeLesson.id,
        },
        highlightTarget: 'mastery-tab',
        journey,
      };
    }
    return {
      id: `gate-synth-drill:${activeLesson.id}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · Synthesis Checkpoint`,
      headline: `Sprint cleared! Complete 1 Combined Lessons 1–${activeLesson.id} Coding Drill to unlock the next track.`,
      detail: 'A single cross-lesson coding drill proves you can apply concepts together under rustc.',
      primaryAction: {
        kind: 'open-synthesis-drill',
        label: 'Start Combined Drill',
        lessonId: activeLesson.id,
      },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  return null;
}

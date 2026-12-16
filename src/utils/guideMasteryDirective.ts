import { getMicroSkillsForLesson } from '../data/microSkillGraph.ts';
import type {
  LessonMasteryGateStatus,
  LessonSpec,
} from '../types/workbench.ts';
import type { GuideJourneyStage } from './guideTourSteps.ts';

export {
  buildTaskConceptualNudge,
  computeNextBestAction,
  type ComputeNextBestActionParams,
  type NextBestAction,
} from './nextBestAction.ts';
export { trimGuideSentence } from './guideText.ts';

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
  const drillDone = gate
    ? gate.lessonDrillCount >= gate.requiredLessonDrillCount && gate.lessonMasteryPassed
    : false;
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


export { computeMasteryGateDirective } from './masteryGateDirective.ts';

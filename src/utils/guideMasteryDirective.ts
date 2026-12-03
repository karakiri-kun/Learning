import { SKILL_FOCUS_META } from '../data/masteryBank.ts';
import { getMicroSkillsForLesson } from '../data/microSkillGraph.ts';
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

export function computeMasteryGateDirective(params: {
  activeLesson: LessonSpec;
  totalTasks: number;
  gate: LessonMasteryGateStatus | null;
  journey: GuideJourneyStage[];
}): LiveGuideDirective | null {
  const { activeLesson, totalTasks, gate, journey } = params;
  if (!gate || gate.gatePassed) return null;

  const skillMeta = SKILL_FOCUS_META[gate.primarySkill] ?? SKILL_FOCUS_META[activeLesson.primarySkill];
  const lessonKcs = getMicroSkillsForLesson(activeLesson.id);
  const predictKc =
    lessonKcs[Math.min(gate.passedPredictCount, Math.max(0, lessonKcs.length - 1))] ?? lessonKcs[0];
  const drillKc =
    lessonKcs[Math.min(gate.lessonDrillCount + 1, Math.max(0, lessonKcs.length - 1))] ?? lessonKcs[0];

  if (gate.unresolvedLessonMissCount > 0) {
    const plural = gate.unresolvedLessonMissCount === 1 ? 'question' : 'questions';
    return {
      id: `gate-missed:${activeLesson.id}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · Fix Missed (${predictKc?.code ?? ''} · ${skillMeta.shortLabel})`,
      headline: `Clear ${gate.unresolvedLessonMissCount} missed ${skillMeta.shortLabel} Predict ${plural} (${gate.primarySkillPct}% mastery, 80% needed).`,
      detail: `Target Micro-Skill ${predictKc?.code ?? ''} (${predictKc?.shortLabel ?? skillMeta.label}) — answer ${gate.unresolvedLessonMissCount === 1 ? 'it' : 'them'} cleanly to advance Lesson ${activeLesson.id}.`,
      primaryAction: {
        kind: 'review-missed',
        label: `Review ${gate.unresolvedLessonMissCount} Missed (${skillMeta.shortLabel})`,
        lessonId: activeLesson.id,
      },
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
      stageLabel: `Lesson ${activeLesson.id} · ${predictKc?.code ?? 'KC'} · Prescribed Predict (${skillMeta.shortLabel})`,
      headline: `All ${totalTasks} steps passed! Train ${skillMeta.shortLabel} (${predictKc?.code ?? ''} · ${predictKc?.shortLabel ?? ''}) with ${remaining} Predict ${remaining === 1 ? 'check' : 'checks'} (${clampedPredict}/${gate.requiredPredictCount} done · ${gate.primarySkillPct}% mastery).`,
      detail: `Atomic Micro-Skill ${predictKc?.code ?? ''}: ${trimGuideSentence(predictKc?.invariant ?? skillMeta.description, 128)}`,
      primaryAction: {
        kind: 'open-predict',
        label: `Train ${skillMeta.shortLabel} Predict (${clampedPredict}/${gate.requiredPredictCount})`,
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
      stageLabel: `Lesson ${activeLesson.id} · ${drillKc?.code ?? 'KC'} · Prescribed Drill (${skillMeta.shortLabel})`,
      headline: `Predict recall cleared! Now train ${skillMeta.shortLabel} (${drillKc?.code ?? ''} · ${drillKc?.shortLabel ?? ''} · ${gate.primarySkillPct}% mastery, 80% target) with 1 prescribed Coding Drill.`,
      detail: `Atomic Target ${drillKc?.code ?? ''} (${drillKc?.specRef ?? ''}): I'll load a verified problem from the Problem Bank straight into your editor.`,
      primaryAction: {
        kind: 'open-drill',
        label: `Launch ${skillMeta.shortLabel} Drill (${drillKc?.code ?? ''})`,
        lessonId: activeLesson.id,
      },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  if (!gate.lessonMasteryPassed) {
    return {
      id: `gate-skill-boost:${activeLesson.id}:${gate.primarySkillPct}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · ${drillKc?.code ?? 'KC'} · Boost ${skillMeta.shortLabel} (${gate.primarySkillPct}% → 80%)`,
      headline: gate.primarySkillStale
        ? `${skillMeta.shortLabel} retention is due for a refresh (${gate.primarySkillPct}% effective, 80% needed).`
        : `${skillMeta.shortLabel} is at ${gate.primarySkillPct}% (80% required to unlock Lesson ${activeLesson.id + 1}).`,
      detail: `Targeting ${drillKc?.code ?? ''} (${drillKc?.shortLabel ?? skillMeta.label}) from the Problem Bank to push your mastery score past the 80% gate.`,
      primaryAction: {
        kind: 'open-drill',
        label: `Boost ${skillMeta.shortLabel} (${gate.primarySkillPct}% → 80%)`,
        lessonId: activeLesson.id,
      },
      secondaryAction: {
        kind: 'open-predict',
        label: `Practice ${skillMeta.shortLabel} Predict`,
        lessonId: activeLesson.id,
      },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  if (gate.requiresSynthesis && !gate.synthesisPassed) {
    if (gate.synthesisUnresolvedMissCount > 0) {
      const plural = gate.synthesisUnresolvedMissCount === 1 ? 'question' : 'questions';
      return {
        id: `gate-synth-missed:${activeLesson.id}`,
        tone: 'mastery',
        stageLabel: `Lesson ${activeLesson.id} · Synthesis Missed Queue`,
        headline: `Clear ${gate.synthesisUnresolvedMissCount} missed Predict ${plural} across Lessons 1–${activeLesson.id} to finish synthesis.`,
        detail: `I've queued your missed questions so you can clear them without hunting through filters.`,
        primaryAction: {
          kind: 'review-missed',
          label: `Review ${gate.synthesisUnresolvedMissCount} Missed`,
          lessonId: activeLesson.id,
        },
        highlightTarget: 'mastery-tab',
        journey,
      };
    }

    if (!gate.synthesisSprintPassed) {
      const bestLabel =
        gate.synthesisBestSprintPct !== null
          ? ` (best: ${gate.synthesisBestSprintPct}%, 80% needed)`
          : ' (80%+ accuracy needed)';
      return {
        id: `gate-synth-sprint:${activeLesson.id}`,
        tone: 'mastery',
        stageLabel: `Lesson ${activeLesson.id} · Synthesis Checkpoint`,
        headline: `Checkpoint reached! Pass a Combined Lessons 1–${activeLesson.id} Sprint${bestLabel} to unlock Lesson ${activeLesson.id + 1}.`,
        detail: 'Synthesis checkpoints verify you can combine earlier Rust rules with what you just learned.',
        primaryAction: {
          kind: 'open-synthesis-sprint',
          label: `Start L1–${activeLesson.id} Sprint`,
          lessonId: activeLesson.id,
        },
        highlightTarget: 'mastery-tab',
        journey,
      };
    }
    return {
      id: `gate-synth-drill:${activeLesson.id}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · Synthesis Coding Drill`,
      headline: `Sprint cleared! Complete 1 Combined Lessons 1–${activeLesson.id} Coding Drill to unlock Lesson ${activeLesson.id + 1}.`,
      detail: `Click below and I'll generate and load a cross-lesson L1–${activeLesson.id} drill straight into your editor.`,
      primaryAction: {
        kind: 'open-synthesis-drill',
        label: `Launch Combined L1–${activeLesson.id} Drill`,
        lessonId: activeLesson.id,
      },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  return null;
}

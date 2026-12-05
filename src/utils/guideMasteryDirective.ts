import { SKILL_FOCUS_META } from '../data/masteryBank.ts';
import {
  getMicroSkillById,
  getMicroSkillsForLesson,
} from '../data/microSkillGraph.ts';
import type {
  LessonMasteryGateStatus,
  LessonSpec,
} from '../types/workbench.ts';
import type { GuideJourneyStage, LiveGuideDirective } from './guideTourSteps.ts';

export {
  buildTaskConceptualNudge,
  computeNextBestAction,
  type ComputeNextBestActionParams,
  type NextBestAction,
} from './nextBestAction.ts';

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
  const targetKc =
    getMicroSkillById(gate.nextTargetMicroSkillId) ??
    lessonKcs.find((kc) => !(gate.stageBVerifiedMicroSkillIds ?? []).includes(kc.id)) ??
    lessonKcs[0];
  const hasStageBKcTelemetry = Array.isArray(gate.stageBVerifiedMicroSkillIds);
  const stageBKcCount = gate.stageBVerifiedMicroSkillIds?.length ?? 0;
  const requiredBreadth = gate.requiredMicroSkillBreadth ?? Math.min(2, gate.requiredPredictCount);
  const breadthMissing =
    !gate.lessonMasteryPassed &&
    hasStageBKcTelemetry &&
    gate.passedPredictCount >= gate.requiredPredictCount &&
    requiredBreadth > 1 &&
    stageBKcCount < requiredBreadth;

  if (gate.unresolvedLessonMissCount > 0) {
    const plural = gate.unresolvedLessonMissCount === 1 ? 'question' : 'questions';
    return {
      id: `gate-missed:${activeLesson.id}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · Fix Missed (${targetKc?.code ?? ''} · ${skillMeta.shortLabel})`,
      headline: `Clear ${gate.unresolvedLessonMissCount} missed ${skillMeta.shortLabel} Predict ${plural} (${gate.primarySkillPct}% mastery, 80% needed).`,
      detail: `Target Micro-Skill ${targetKc?.code ?? ''} (${targetKc?.shortLabel ?? skillMeta.label}) — answer ${gate.unresolvedLessonMissCount === 1 ? 'it' : 'them'} cleanly to advance Lesson ${activeLesson.id}.`,
      primaryAction: {
        kind: 'review-missed',
        label: `Review ${gate.unresolvedLessonMissCount} Missed (${skillMeta.shortLabel})`,
        lessonId: activeLesson.id,
      },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  if (gate.passedPredictCount < gate.requiredPredictCount || breadthMissing) {
    const remaining = Math.max(
      1,
      breadthMissing
        ? requiredBreadth - stageBKcCount
        : gate.requiredPredictCount - gate.passedPredictCount
    );
    const clampedPredict = Math.min(gate.passedPredictCount, gate.requiredPredictCount);
    return {
      id: `gate-predict:${activeLesson.id}:${targetKc?.id ?? remaining}`,
      tone: 'mastery',
      stageLabel: breadthMissing
        ? `Lesson ${activeLesson.id} Mastery Gate · Predict Output (${stageBKcCount}/${requiredBreadth} sub-skills)`
        : `Lesson ${activeLesson.id} Mastery Gate · Predict Output (${clampedPredict}/${gate.requiredPredictCount})`,
      headline: breadthMissing
        ? `Lesson ${activeLesson.id} Mastery Gate: pass 1 ${skillMeta.shortLabel} Predict check on ${targetKc?.shortLabel ?? skillMeta.shortLabel} (${targetKc?.code ?? 'KC'}, ${gate.primarySkillPct}% mastery, ${stageBKcCount}/${requiredBreadth} sub-skills).`
        : `All ${totalTasks} steps verified! Next for Lesson ${activeLesson.id} Mastery Gate: pass ${remaining} ${skillMeta.shortLabel} Predict ${remaining === 1 ? 'check' : 'checks'} (${gate.primarySkillPct}% mastery, 80% goal).`,
      detail: `Focus: ${targetKc?.code ?? ''} · ${targetKc?.shortLabel ?? skillMeta.label} — ${trimGuideSentence(targetKc?.invariant ?? skillMeta.description, 118)}`,
      primaryAction: {
        kind: 'open-predict',
        label: breadthMissing
          ? `Predict ${targetKc?.code ?? 'KC'} (${stageBKcCount}/${requiredBreadth} sub-skills)`
          : `Train ${skillMeta.shortLabel} Predict (${targetKc ? `${targetKc.code} · ` : ''}${clampedPredict}/${gate.requiredPredictCount})`,
        lessonId: activeLesson.id,
        microSkillId: targetKc?.id,
      },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  if (gate.lessonDrillCount < gate.requiredLessonDrillCount) {
    return {
      id: `gate-drill:${activeLesson.id}:${targetKc?.id ?? 'kc'}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} Mastery Gate · Coding Drill (${gate.lessonDrillCount}/${gate.requiredLessonDrillCount})`,
      headline: `Predict checks done! Final step for Lesson ${activeLesson.id} Mastery Gate: pass 1 ${skillMeta.shortLabel} Coding Drill in rustc (${gate.primarySkillPct}% mastery, 80% goal).`,
      detail: `Click below to load the Lesson ${activeLesson.id} Coding Drill (${targetKc?.code ?? ''} · ${targetKc?.shortLabel ?? skillMeta.label}) straight into your editor.`,
      primaryAction: {
        kind: 'open-drill',
        label: `Launch ${skillMeta.shortLabel} Drill (${targetKc?.code ?? ''})`,
        lessonId: activeLesson.id,
        microSkillId: targetKc?.id,
      },
      highlightTarget: 'mastery-tab',
      journey,
    };
  }

  if (!gate.lessonMasteryPassed) {
    return {
      id: `gate-skill-boost:${activeLesson.id}:${gate.primarySkillPct}:${targetKc?.id ?? 'kc'}`,
      tone: 'mastery',
      stageLabel: `Lesson ${activeLesson.id} · ${targetKc?.code ?? 'KC'} · Boost ${skillMeta.shortLabel} (${gate.primarySkillPct}% → 80%)`,
      headline: gate.primarySkillStale
        ? `${skillMeta.shortLabel} retention is due for a refresh (${gate.primarySkillPct}% effective, 80% needed).`
        : `${skillMeta.shortLabel} is at ${gate.primarySkillPct}% (80% required to unlock Lesson ${activeLesson.id + 1}).`,
      detail: `Targeting ${targetKc?.code ?? ''} (${targetKc?.shortLabel ?? skillMeta.label}) from the Problem Bank to push your mastery score past the 80% gate.`,
      primaryAction: {
        kind: 'open-drill',
        label: `Boost ${skillMeta.shortLabel} (${gate.primarySkillPct}% → 80%)`,
        lessonId: activeLesson.id,
        microSkillId: targetKc?.id,
      },
      secondaryAction: {
        kind: 'open-predict',
        label: `Practice ${targetKc?.code ?? skillMeta.shortLabel} Predict`,
        lessonId: activeLesson.id,
        microSkillId: targetKc?.id,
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

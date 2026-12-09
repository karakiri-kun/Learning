import type { MathCourseSpec, MathModuleSpec, MathCourseProgress } from '../../types/course';
import { getMathCramPack, hasMathCramPack } from '../../data/courses/mathCramPacks';
import { PROBABILITY_CRAM_STAGES } from '../../data/courses/probability/cramData';
import type { MathCramPack } from '../../types/mathCramPack';
import { computeProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import type { CourseGuideQuickPrompt } from '../guide/CourseGuideInlineChat';
import type { ActiveMathLabItem } from './MathProblemLab';

export interface MathConductorDirective {
  text: string;
  actionLabel: string;
  targetItemId: string | null;
  onAction: () => void;
}

export function findNextProbabilityCramItem(
  progress: MathCourseProgress,
  currentItemId: string,
  pack?: MathCramPack
): { moduleId: string; itemId: string; kind: 'problem' | 'trap' } | null {
  const stages = pack?.stages ?? PROBABILITY_CRAM_STAGES;
  const ordered: Array<{ moduleId: string; itemId: string; kind: 'problem' | 'trap' }> = [];
  const seen = new Set<string>();
  for (const stage of stages) {
    for (const a of stage.anchors) {
      if (!seen.has(a.itemId)) {
        seen.add(a.itemId);
        ordered.push({ moduleId: a.moduleId, itemId: a.itemId, kind: a.kind });
      }
    }
    for (const trapId of stage.examTrapIds) {
      if (!seen.has(trapId)) {
        seen.add(trapId);
        ordered.push({ moduleId: trapId.replace(/-t\d+$/, ''), itemId: trapId, kind: 'trap' });
      }
    }
  }
  const idx = ordered.findIndex((item) => item.itemId === currentItemId);
  if (idx >= 0 && idx < ordered.length - 1) return ordered[idx + 1];
  const next = computeProbabilityCramReadiness(progress, stages, pack?.modules).nextTarget;
  return next ? { moduleId: next.moduleId, itemId: next.itemId, kind: next.kind } : null;
}

export function buildMathNextDirective(params: {
  activeModule: MathModuleSpec;
  courseSpec: MathCourseSpec;
  progress: MathCourseProgress;
  isCramMode?: boolean;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
  onSelectModule: (moduleId: string) => void;
}): MathConductorDirective {
  const {
    activeModule,
    courseSpec,
    progress,
    isCramMode = false,
    onSelectProblem,
    onSelectTrap,
    onSelectModule,
  } = params;

  if (isCramMode && hasMathCramPack(courseSpec.courseId)) {
    const pack = getMathCramPack(courseSpec.courseId);
    const readiness = computeProbabilityCramReadiness(progress, pack.stages, pack.modules, { courseId: pack.courseId });
    if (readiness.nextTarget) {
      const target = readiness.nextTarget;
      return {
        text: `1-Day Cram Stage ${target.stageNumber} (${readiness.overallReadinessPct}% ready): ${target.label}`,
        actionLabel: target.kind === 'trap' ? 'Open Exam Trap' : 'Open Cram Anchor',
        targetItemId: target.itemId,
        onAction: () =>
          target.kind === 'trap'
            ? onSelectTrap(target.moduleId, target.itemId)
            : onSelectProblem(target.moduleId, target.itemId),
      };
    }
    return {
      text: '1-Day Cram Spine 100% cleared — run a timed No-Hints Mock Exam to verify exam readiness.',
      actionLabel: 'Review Module 1',
      targetItemId: null,
      onAction: () => onSelectModule(courseSpec.modules[0].id),
    };
  }
  const completedSet = new Set(progress.completedProblemIds);
  const trapSet = new Set(progress.passedTrapIds);

  const modProb = activeModule.problems.find((p) => !completedSet.has(p.id));
  if (modProb) {
    return {
      text: `Module ${activeModule.number}: Solve Problem ${modProb.stepNumber} — ${modProb.title}`,
      actionLabel: `Open Problem ${modProb.stepNumber}`,
      targetItemId: modProb.id,
      onAction: () => onSelectProblem(activeModule.id, modProb.id),
    };
  }

  const modTrap = activeModule.traps.find((t) => !trapSet.has(t.id));
  if (modTrap) {
    return {
      text: `Module ${activeModule.number}: Clear Exam Trap — ${modTrap.title}`,
      actionLabel: 'Check Exam Trap',
      targetItemId: modTrap.id,
      onAction: () => onSelectTrap(activeModule.id, modTrap.id),
    };
  }

  const nextMod = courseSpec.modules.find(
    (m) =>
      m.problems.some((p) => !completedSet.has(p.id)) ||
      m.traps.some((t) => !trapSet.has(t.id))
  );
  if (nextMod) {
    return {
      text: `Module ${activeModule.number} verified — advance to Module ${nextMod.number}: ${nextMod.title}`,
      actionLabel: `Start Module ${nextMod.number}`,
      targetItemId: null,
      onAction: () => onSelectModule(nextMod.id),
    };
  }

  return {
    text: `All ${courseSpec.modules.length} exam modules verified — review formulas and run timed sprints before test day.`,
    actionLabel: 'Review Module 1',
    targetItemId: null,
    onAction: () => onSelectModule(courseSpec.modules[0].id),
  };
}

export function buildMathGuideQuickPrompts(
  activeModule: MathModuleSpec,
  activeItem: ActiveMathLabItem
): CourseGuideQuickPrompt[] {
  return [
    {
      label: `Walk me through Module ${activeModule.number}`,
      prompt: `Walk me through Module ${activeModule.number} (${activeModule.title}) key theorems and common exam traps step by step.`,
    },
    {
      label: 'Hint for active problem',
      prompt:
        activeItem.kind === 'problem'
          ? `Give me a structured hint for "${activeItem.problem.title}" without spoiling the final numeric answer.`
          : `Explain the intuition behind the exam trap "${activeItem.trap.title}" without immediately giving the answer choice.`,
    },
    {
      label: 'Exam formula check',
      prompt: `Summarize the must-memorize formulas and domain conditions for ${activeModule.weekLabel}: ${activeModule.title}.`,
    },
  ];
}

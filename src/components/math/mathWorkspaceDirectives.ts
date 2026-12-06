import type { MathCourseSpec, MathModuleSpec, MathCourseProgress } from '../../types/course';
import type { CourseGuideQuickPrompt } from '../guide/CourseGuideInlineChat';
import type { ActiveMathLabItem } from './MathProblemLab';

export interface MathConductorDirective {
  text: string;
  actionLabel: string;
  targetItemId: string | null;
  onAction: () => void;
}

export function buildMathNextDirective(params: {
  activeModule: MathModuleSpec;
  courseSpec: MathCourseSpec;
  progress: MathCourseProgress;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
  onSelectModule: (moduleId: string) => void;
}): MathConductorDirective {
  const {
    activeModule,
    courseSpec,
    progress,
    onSelectProblem,
    onSelectTrap,
    onSelectModule,
  } = params;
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

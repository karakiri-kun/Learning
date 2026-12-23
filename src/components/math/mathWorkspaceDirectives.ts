import type { MathCourseSpec, MathModuleSpec, MathCourseProgress, MathProblem } from '../../types/course';
import {
  getMathCourseRegistryEntry,
  getMathModuleById,
  type MathCourseId,
} from '../../data/courses/mathCourses';
import { getMathCramPack, hasMathCramPack } from '../../data/courses/mathCramPacks';
import { PROBABILITY_CRAM_STAGES } from '../../data/courses/probability/cramData';
import type { MathCramPack } from '../../types/mathCramPack';
import { computeProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import type { CourseGuideQuickPrompt } from '../guide/CourseGuideInlineChat';
import type { ActiveMathLabItem } from './MathProblemLab';
import type { RoutableMathTab } from '../../utils/urlRouter';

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
  activeItem: ActiveMathLabItem,
  options?: { isLessonView?: boolean }
): CourseGuideQuickPrompt[] {
  if (options?.isLessonView) {
    return [
      {
        label: 'Explain this simply',
        prompt: `Explain Topic ${activeModule.number} (${activeModule.shortTitle}) in plain everyday language for a complete beginner with zero prior background.`,
      },
      {
        label: 'Give me an analogy',
        prompt: `Give me a concrete, everyday real-world analogy for ${activeModule.shortTitle} so the core idea clicks intuitively.`,
      },
      {
        label: 'Why does this matter?',
        prompt: `Where is ${activeModule.shortTitle} actually used in real life or engineering, and why do we care about it?`,
      },
    ];
  }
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

export function computeModuleLessonSummary(
  mod: MathModuleSpec,
  completedProblemIds: string[],
  passedTrapIds: string[]
) {
  const doneCount =
    mod.problems.filter((p) => completedProblemIds.includes(p.id)).length +
    mod.traps.filter((t) => passedTrapIds.includes(t.id)).length;
  const totalCount = mod.problems.length + mod.traps.length;
  const nextProblem = mod.problems.find((p) => !completedProblemIds.includes(p.id));
  const nextTrap = !nextProblem
    ? mod.traps.find((t) => !passedTrapIds.includes(t.id))
    : undefined;
  const nextPracticeLabel = nextProblem
    ? doneCount === 0
      ? `Start Problem ${nextProblem.stepNumber}`
      : `Continue Problem ${nextProblem.stepNumber}`
    : nextTrap
      ? 'Start Concept Check'
      : 'Practice Problem 1';
  return { doneCount, totalCount, nextProblem, nextTrap, nextPracticeLabel };
}

const MATH_CHAT_PLACEHOLDER_TOPIC_HINT: Record<MathCourseId, string> = {
  probability: 'probability rules, or Bayes',
  'signals-systems': 'waves, convolution, or Fourier',
  'linear-algebra': 'vectors, matrices, or least squares',
  'engineering-math': 'RREF, determinants, eigenvalues, Jacobians, or Green/Gauss/Stokes',
  ieee754: 'exponent bias, subnormals, or rounding',
  microprocessor: 'GPIO registers, ADC/timers, UART, or FreeRTOS',
  'german-reading': 'cognates, V2 word order, cases, or prepositions',
};

export function buildMathChatPlaceholder(
  courseId: MathCourseId,
  activeModule: MathModuleSpec,
  options?: { isLessonView?: boolean }
): string {
  if (options?.isLessonView) {
    return 'Ask anything about this step…';
  }
  return `Ask about Topic ${activeModule.number}, ${MATH_CHAT_PLACEHOLDER_TOPIC_HINT[courseId]}…`;
}

export function buildMathAttemptTelemetryPayload(params: {
  courseId: MathCourseId;
  targetMod: MathModuleSpec;
  itemId: string;
  isTrap: boolean;
  passed: boolean;
  durationMs: number;
  errorCode?: string;
}) {
  const { courseId, targetMod, itemId, isTrap, passed, durationMs, errorCode } = params;
  const prefix = getMathCourseRegistryEntry(courseId).idPrefix;
  const itemOrdinal = isTrap
    ? Math.max(1, targetMod.traps.findIndex((t) => t.id === itemId) + 1)
    : Math.max(1, targetMod.problems.findIndex((p) => p.id === itemId) + 1);
  return {
    courseId,
    unitId: targetMod.id,
    problemId: itemId,
    microSkillId: isTrap
      ? `${prefix}-m${targetMod.number}-trap${itemOrdinal}`
      : `${prefix}-m${targetMod.number}-kc${itemOrdinal}`,
    modality: isTrap ? ('exam-trap' as const) : ('math-problem' as const),
    lessonId: targetMod.number,
    passed,
    durationMs,
    ...(errorCode ? { errorCode } : {}),
  };
}

export function resolveInitialMathWorkspaceState(params: {
  courseId: MathCourseId;
  activeModule: MathModuleSpec;
  completedProblemIds: string[];
  parsedUrl: { courseId?: string; itemId?: string; mathTab?: string; view?: string };
}) {
  const { courseId, activeModule, completedProblemIds, parsedUrl } = params;
  const firstUnsolved = activeModule.problems.find((p) => !completedProblemIds.includes(p.id));
  const initialItemId = parsedUrl.itemId || firstUnsolved?.id || activeModule.problems[0]?.id || '';
  const initialTab: RoutableMathTab =
    parsedUrl.courseId === courseId &&
    (parsedUrl.mathTab === 'today' || parsedUrl.mathTab === 'cram' || parsedUrl.mathTab === 'bank')
      ? parsedUrl.mathTab
      : 'today';
  const initialFocusView: 'studio' | 'lesson' | 'lab' = parsedUrl.itemId
    ? 'lab'
    : parsedUrl.view === 'lesson'
      ? 'lesson'
      : 'studio';
  return { initialItemId, initialTab, initialFocusView };
}

export function resolveLaunchIntentTarget(params: {
  courseId: MathCourseId;
  launchIntent: { moduleId: string; itemId?: string; itemKind?: string };
  completedProblemIds: string[];
  passedTrapIds: string[];
}): string {
  const { courseId, launchIntent, completedProblemIds, passedTrapIds } = params;
  if (launchIntent.itemId) return launchIntent.itemId;
  const targetMod = getMathModuleById(courseId, launchIntent.moduleId);
  if (launchIntent.itemKind === 'trap') {
    const firstTrap = targetMod.traps.find((t) => !passedTrapIds.includes(t.id));
    return firstTrap?.id ?? targetMod.traps[0]?.id ?? targetMod.problems[0]?.id ?? '';
  }
  const firstProb = targetMod.problems.find((p) => !completedProblemIds.includes(p.id));
  return firstProb?.id ?? targetMod.problems[0]?.id ?? '';
}

export function resolveActiveMathItem(
  activeModule: MathModuleSpec,
  customMathProblems: MathProblem[],
  selectedItemId: string
): ActiveMathLabItem {
  const matchedCustom = customMathProblems.find(
    (p) => p.id === selectedItemId && p.moduleId === activeModule.id
  );
  if (matchedCustom) return { kind: 'problem', problem: matchedCustom };
  const matchedProblem = activeModule.problems.find((p) => p.id === selectedItemId);
  if (matchedProblem) return { kind: 'problem', problem: matchedProblem };
  const matchedTrap = activeModule.traps.find((t) => t.id === selectedItemId);
  if (matchedTrap) return { kind: 'trap', trap: matchedTrap };
  return { kind: 'problem', problem: activeModule.problems[0] };
}

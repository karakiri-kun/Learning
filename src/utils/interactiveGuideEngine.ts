import { getQuickErrorCard } from '../data/rustcQuickCards.ts';
import type {
  ActiveDrillContext,
  LessonMasteryGateStatus,
  LessonSpec,
  MiniTask,
  RustExecuteResult,
  RustcDiagnostic,
  ScheduledStudyBlock,
  TaskVerificationResult,
  TutorResponse,
} from '../types/workbench.ts';
import type {
  GuideAction,
  GuideActionKind,
  GuideFocalPane,
  GuideHighlightTarget,
  GuideJourneyStage,
  GuideSurfacePlacement,
  GuideTone,
  LiveGuideDirective,
  WorkbenchTourStep,
} from './guideTourSteps.ts';
import { WORKBENCH_TOUR_STEPS, resolveGuideSurfaces } from './guideTourSteps.ts';
import {
  buildJourneyStages,
  computeMasteryGateDirective,
  trimGuideSentence as trimSentence,
} from './guideMasteryDirective.ts';

export {
  WORKBENCH_TOUR_STEPS,
  resolveGuideSurfaces,
  type GuideAction,
  type GuideActionKind,
  type GuideFocalPane,
  type GuideHighlightTarget,
  type GuideJourneyStage,
  type GuideSurfacePlacement,
  type GuideTone,
  type LiveGuideDirective,
  type WorkbenchTourStep,
};

export interface LiveGuideInput {
  activeLesson: LessonSpec;
  totalLessons: number;
  activeTaskId: string | null;
  completedTaskIds: readonly string[];
  staleTaskIds: readonly string[];
  activeLessonGateStatus: LessonMasteryGateStatus | null;
  nextLessonId: number | null;
  nextLessonTitle: string | null;
  isNextLessonUnlocked: boolean;
  isRunningRust: boolean;
  executeResult: RustExecuteResult | null;
  isOutputStale: boolean;
  diagnostics: readonly RustcDiagnostic[];
  taskVerification: TaskVerificationResult | null;
  activeDrill: ActiveDrillContext | null;
  drillCheckResult: TutorResponse | null;
  currentCode: string;
  leftPaneTab: 'lesson' | 'courses' | 'mastery' | 'plan' | 'quirk';
  isPlanConfigured: boolean;
  nextTodayBlock?: ScheduledStudyBlock | null;
  timerPhase?: 'idle' | 'focus' | 'break';
  todayCompletedBlocks?: number;
  todayTotalBlocks?: number;
}

function findNextUnfinishedTask(
  lesson: LessonSpec,
  completedTaskSet: ReadonlySet<string>,
  afterTaskId?: string | null
): MiniTask | null {
  if (afterTaskId) {
    const idx = lesson.miniTasks.findIndex((t) => t.id === afterTaskId);
    if (idx >= 0) {
      for (let i = idx + 1; i < lesson.miniTasks.length; i += 1) {
        if (!completedTaskSet.has(lesson.miniTasks[i].id)) {
          return lesson.miniTasks[i];
        }
      }
    }
  }
  return lesson.miniTasks.find((t) => !completedTaskSet.has(t.id)) ?? null;
}

export function computeLiveGuideDirective(input: LiveGuideInput): LiveGuideDirective {
  const {
    activeLesson,
    totalLessons,
    activeTaskId,
    completedTaskIds,
    staleTaskIds,
    activeLessonGateStatus: gate,
    nextLessonId,
    nextLessonTitle,
    isNextLessonUnlocked,
    isRunningRust,
    executeResult,
    isOutputStale,
    diagnostics,
    taskVerification,
    activeDrill,
    drillCheckResult,
    currentCode,
    leftPaneTab,
    isPlanConfigured,
    nextTodayBlock = null,
    timerPhase = 'idle',
    todayCompletedBlocks = 0,
    todayTotalBlocks = 0,
  } = input;

  const completedTaskSet = new Set(completedTaskIds);
  const journey = buildJourneyStages(activeLesson, completedTaskSet, gate, nextLessonId);
  const activeTask = activeTaskId
    ? activeLesson.miniTasks.find((t) => t.id === activeTaskId) ?? null
    : null;
  const activeTaskIndex = activeTask
    ? activeLesson.miniTasks.findIndex((t) => t.id === activeTask.id)
    : -1;
  const totalTasks = activeLesson.miniTasks.length;
  const isFreshBeginner = completedTaskIds.length === 0 && activeLesson.id === 1;

  // 1. Live compiling feedback
  if (isRunningRust) {
    return {
      id: `running:${activeLesson.id}:${activeTask?.id ?? 'free'}`,
      tone: 'running',
      stageLabel: activeTask
        ? `Lesson ${activeLesson.id} · Step ${activeTaskIndex + 1} of ${totalTasks}`
        : `Lesson ${activeLesson.id} · Compiling`,
      headline: 'Running your code through real rustc…',
      detail: 'Checking compilation, stdout, and this step’s verification rules.',
      primaryAction: { kind: 'run-code', label: 'Compiling…' },
      highlightTarget: 'output-pane',
      journey,
    };
  }

  // 2. Active coding drill in editor
  if (activeDrill) {
    if (drillCheckResult?.verdict === 'pass') {
      return {
        id: `drill-pass:${activeDrill.title}`,
        tone: 'celebrate',
        stageLabel: `Lesson ${activeLesson.id} · Coding Drill Passed`,
        headline: 'Nice work — your coding drill passed!',
        detail: nextLessonId && isNextLessonUnlocked
          ? `Lesson ${nextLessonId} is now unlocked. Ready to continue?`
          : 'Check your Mastery Gate progress or take on another challenge.',
        primaryAction:
          nextLessonId && isNextLessonUnlocked
            ? { kind: 'next-lesson', label: `Start Lesson ${nextLessonId}`, lessonId: nextLessonId }
            : { kind: 'open-lesson-tab', label: 'Back to Lesson' },
        highlightTarget: 'lesson-pane',
        journey,
      };
    }

    const drillCompiled = Boolean(executeResult && !isOutputStale && executeResult.success);
    if (drillCompiled) {
      return {
        id: `drill-grade:${activeDrill.title}`,
        tone: 'action',
        stageLabel: `Lesson ${activeLesson.id} · Coding Drill`,
        headline: `Your code compiled — now click Check My Code to grade "${trimSentence(activeDrill.title, 42)}".`,
        detail: 'Grading verifies your solution against the drill requirements and counts toward your Mastery Gate.',
        primaryAction: { kind: 'check-code', label: 'Check My Code' },
        secondaryAction: { kind: 'open-mentor', label: 'Ask Guide' },
        highlightTarget: 'output-pane',
        journey,
      };
    }

    return {
      id: `drill-work:${activeDrill.title}`,
      tone: 'action',
      stageLabel: `Lesson ${activeLesson.id} · Coding Drill`,
      headline: `You're working on "${trimSentence(activeDrill.title, 46)}" — edit the code and run rustc.`,
      detail: 'Once rustc compiles cleanly, click Check My Code in the output pane to lock in credit.',
      primaryAction: { kind: 'run-code', label: 'Run with rustc' },
      secondaryAction: { kind: 'check-code', label: 'Check My Code' },
      highlightTarget: 'run-button',
      journey,
    };
  }

  // 3. Stale upgraded curriculum steps on this lesson
  const lessonStaleTask = activeLesson.miniTasks.find((t) => staleTaskIds.includes(t.id));
  if (lessonStaleTask && activeTask?.id !== lessonStaleTask.id) {
    const stepNum = activeLesson.miniTasks.findIndex((t) => t.id === lessonStaleTask.id) + 1;
    return {
      id: `stale:${lessonStaleTask.id}`,
      tone: 'check-fix',
      stageLabel: `Lesson ${activeLesson.id} · Updated Step ${stepNum}`,
      headline: `Step ${stepNum} ("${lessonStaleTask.title}") was updated — let's re-verify it with rustc.`,
      detail: 'Load the updated starter code and compile a passing solution to keep your lesson verified.',
      primaryAction: {
        kind: 'load-task',
        label: `Load Step ${stepNum}`,
        taskId: lessonStaleTask.id,
        lessonId: activeLesson.id,
      },
      highlightTarget: 'lesson-pane',
      journey,
    };
  }

  // 4. Active guided task is loaded in editor
  if (activeTask) {
    const stepNum = activeTaskIndex + 1;
    const isTaskAlreadyDone =
      completedTaskSet.has(activeTask.id) && !staleTaskIds.includes(activeTask.id);
    const hasFreshRun = Boolean(executeResult && !isOutputStale);
    const matchesVerification =
      Boolean(taskVerification && taskVerification.taskId === activeTask.id && hasFreshRun);

    // 4a. Fresh compiler error!
    if (hasFreshRun && executeResult && !executeResult.success) {
      const quickCard = getQuickErrorCard([...diagnostics], executeResult.stderr);
      const firstError = diagnostics.find((d) => d.severity === 'error');
      const errorCode = quickCard?.code || firstError?.code || null;
      const isFixErrorStep = activeTask.title.toLowerCase().includes('fix');

      const headline = errorCode
        ? isFixErrorStep
          ? `rustc caught ${errorCode} — that's the exact bug Step ${stepNum} wants you to fix.`
          : `rustc stopped with ${errorCode} on Step ${stepNum} — let's fix it together.`
        : `rustc found a compile error on Step ${stepNum} — check the line highlighted in the editor.`;

      const detail = quickCard
        ? trimSentence(quickCard.quickCheck, 140)
        : firstError?.message
          ? `Compiler says: ${trimSentence(firstError.message, 115)}`
          : 'Click Explain Error for a plain-English breakdown, then edit the code and run rustc again.';

      return {
        id: `error:${activeTask.id}:${errorCode ?? 'generic'}`,
        tone: 'compiler-error',
        stageLabel: `Lesson ${activeLesson.id} · Step ${stepNum} of ${totalTasks}`,
        headline,
        detail,
        primaryAction: {
          kind: 'explain-error',
          label: errorCode ? `Explain ${errorCode}` : 'Explain Error',
          errorCode: errorCode ?? undefined,
        },
        secondaryAction: { kind: 'run-code', label: 'Run Again' },
        highlightTarget: 'output-pane',
        journey,
      };
    }

    // 4b. Step verified & passed!
    if (
      (matchesVerification && taskVerification?.status === 'pass') ||
      (isTaskAlreadyDone && !isOutputStale)
    ) {
      const nextTask = findNextUnfinishedTask(activeLesson, completedTaskSet, activeTask.id);
      if (nextTask) {
        const nextStepNum = activeLesson.miniTasks.findIndex((t) => t.id === nextTask.id) + 1;
        return {
          id: `task-pass:${activeTask.id}:next:${nextTask.id}`,
          tone: 'celebrate',
          stageLabel: `Lesson ${activeLesson.id} · Step ${stepNum} Passed`,
          headline: `Step ${stepNum} verified! Ready for Step ${nextStepNum}: "${nextTask.title}"?`,
          detail: trimSentence(nextTask.goal, 130),
          primaryAction: {
            kind: 'load-task',
            label: `Load Step ${nextStepNum}`,
            taskId: nextTask.id,
            lessonId: activeLesson.id,
          },
          highlightTarget: hasFreshRun ? 'output-pane' : 'lesson-pane',
          journey,
        };
      }
      // All tasks in this lesson are done — fall through to Mastery Gate guidance below!
    }

    // 4c. Compiled cleanly, but a task spec check failed or partial
    if (matchesVerification && taskVerification && taskVerification.status !== 'pass') {
      const firstFailed = taskVerification.checks.find((c) => !c.passed);
      return {
        id: `task-partial:${activeTask.id}:${firstFailed?.label ?? 'check'}`,
        tone: 'check-fix',
        stageLabel: `Lesson ${activeLesson.id} · Step ${stepNum} of ${totalTasks}`,
        headline: `Your code compiled, but Step ${stepNum} still needs one adjustment.`,
        detail: firstFailed
          ? trimSentence(firstFailed.detail || firstFailed.label, 120)
          : trimSentence(taskVerification.message, 128),
        primaryAction: { kind: 'focus-editor', label: 'Edit Code' },
        secondaryAction: { kind: 'run-code', label: 'Run with rustc' },
        highlightTarget: 'editor-pane',
        journey,
      };
    }

    // 4d. Task is unfinished — guide learner based on whether they edited starter yet
    if (!isTaskAlreadyDone) {
      const normalizedCurrent = currentCode.trim();
      const normalizedStarter = activeTask.starterCode.trim();
      const hasEdited = normalizedCurrent !== normalizedStarter;

      if (hasEdited || isOutputStale) {
        return {
          id: `task-edited:${activeTask.id}`,
          tone: 'action',
          stageLabel: `Lesson ${activeLesson.id} · Step ${stepNum} of ${totalTasks}`,
          headline: `Your changes for Step ${stepNum} are ready — run rustc to verify them.`,
          detail: `Goal: ${trimSentence(activeTask.goal, 122)}`,
          primaryAction: { kind: 'run-code', label: 'Run with rustc' },
          secondaryAction: { kind: 'open-mentor', label: 'Need a hint?' },
          highlightTarget: 'run-button',
          journey,
        };
      }

      const isFixStep = activeTask.title.toLowerCase().includes('fix');
      return {
        id: `task-loaded:${activeTask.id}`,
        tone: 'action',
        stageLabel: `Lesson ${activeLesson.id} · Step ${stepNum} of ${totalTasks}`,
        headline: isFixStep
          ? `Step ${stepNum} ("${activeTask.title}") is loaded — run rustc first to see the compiler error.`
          : `Step ${stepNum} ("${activeTask.title}") is in your editor — press Run with rustc to test it.`,
        detail: `Goal: ${trimSentence(activeTask.goal, 122)}`,
        primaryAction: { kind: 'run-code', label: 'Run with rustc' },
        secondaryAction: { kind: 'focus-editor', label: 'Edit Code' },
        highlightTarget: 'run-button',
        journey,
      };
    }
  }

  // 4.5. Proactive Daily Plan Launch: when a schedule is active, timer is idle, and no step is loaded yet
  if (isPlanConfigured && timerPhase === 'idle' && nextTodayBlock && !activeTask) {
    const blockNum = Math.min(todayCompletedBlocks + 1, Math.max(1, todayTotalBlocks));
    const totalLabel = todayTotalBlocks > 0 ? ` of ${todayTotalBlocks}` : '';
    return {
      id: `plan-block:${nextTodayBlock.id}`,
      tone: 'action',
      stageLabel: `Today’s Plan · Block ${blockNum}${totalLabel} (${nextTodayBlock.durationMinutes}m)`,
      headline: `Next on your plan: ${trimSentence(nextTodayBlock.title, 58)}`,
      detail: `Start this ${nextTodayBlock.durationMinutes}-minute focus block to load the right task and start your timer.`,
      primaryAction: {
        kind: 'launch-next-block',
        label: `Start ${nextTodayBlock.durationMinutes}m Block`,
        blockId: nextTodayBlock.id,
        lessonId: nextTodayBlock.lessonId,
      },
      secondaryAction:
        leftPaneTab === 'plan'
          ? { kind: 'open-lesson-tab', label: 'Open Lesson' }
          : { kind: 'open-plan', label: 'Edit Plan' },
      highlightTarget: 'guide-bar',
      journey,
    };
  }

  // 5. No active task loaded yet (or active task is done and another task remains)
  const nextUnfinished = findNextUnfinishedTask(activeLesson, completedTaskSet, null);
  if (nextUnfinished) {
    const stepNum = activeLesson.miniTasks.findIndex((t) => t.id === nextUnfinished.id) + 1;
    if (isFreshBeginner && stepNum === 1) {
      if (leftPaneTab === 'plan' && !isPlanConfigured) {
        return {
          id: `welcome:plan-setup`,
          tone: 'welcome',
          stageLabel: `Start Here · Set Your Pace`,
          headline: `Pick Fast-Track or Custom below — or jump straight into Lesson 1.`,
          detail: `Your plan schedules all ${totalLessons} lessons with timed focus blocks and spaced reviews, or you can test Step 1 right away.`,
          primaryAction: {
            kind: 'load-task',
            label: 'Try Step 1 First',
            taskId: nextUnfinished.id,
            lessonId: activeLesson.id,
          },
          highlightTarget: 'plan-tab',
          journey,
        };
      }

      return {
        id: `welcome:l1:t1`,
        tone: 'welcome',
        stageLabel: `Lesson 1 · Start Here`,
        headline: `Welcome! Load Step 1 to run your first Rust program — or set a daily study pace.`,
        detail: `Start coding right away with real rustc, or pick a 1-click study schedule to guide every session.`,
        primaryAction: {
          kind: 'load-task',
          label: 'Load Step 1',
          taskId: nextUnfinished.id,
          lessonId: activeLesson.id,
        },
        secondaryAction: !isPlanConfigured
          ? { kind: 'open-plan', label: 'Set Study Pace' }
          : undefined,
        highlightTarget: 'lesson-pane',
        journey,
      };
    }

    return {
      id: `next-task:${activeLesson.id}:${nextUnfinished.id}`,
      tone: 'action',
      stageLabel: `Lesson ${activeLesson.id} · Step ${stepNum} of ${totalTasks}`,
      headline: `Next up: Step ${stepNum} — "${nextUnfinished.title}".`,
      detail: trimSentence(nextUnfinished.goal, 130),
      primaryAction: {
        kind: 'load-task',
        label: `Load Step ${stepNum}`,
        taskId: nextUnfinished.id,
        lessonId: activeLesson.id,
      },
      highlightTarget: 'lesson-pane',
      journey,
    };
  }

  // 6. All 3 Guided Steps are done! Guide through Mastery Gate stages -> Next Lesson
  const gateDirective = computeMasteryGateDirective({
    activeLesson,
    totalTasks,
    gate,
    journey,
  });
  if (gateDirective) return gateDirective;

  // 7. Current lesson mastered -> advance to next lesson!
  if (nextLessonId && isNextLessonUnlocked) {
    return {
      id: `unlock-next:${activeLesson.id}->${nextLessonId}`,
      tone: 'celebrate',
      stageLabel: `Lesson ${activeLesson.id} · Mastered`,
      headline: `Lesson ${activeLesson.id} mastered! Lesson ${nextLessonId}${nextLessonTitle ? ` (${trimSentence(nextLessonTitle, 38)})` : ''} is unlocked.`,
      detail: isPlanConfigured
        ? 'Jump straight into the next lesson, or check your Plan tab for your next scheduled focus block.'
        : 'Continue to the next lesson whenever you are ready—or set up a Study Plan to pace your sessions.',
      primaryAction: {
        kind: 'next-lesson',
        label: `Start Lesson ${nextLessonId}`,
        lessonId: nextLessonId,
      },
      secondaryAction: !isPlanConfigured
        ? { kind: 'open-plan', label: 'Set Up Study Plan' }
        : undefined,
      highlightTarget: 'lesson-pane',
      journey,
    };
  }

  // 8. Final curriculum complete!
  return {
    id: `curriculum-complete:${totalLessons}`,
    tone: 'complete',
    stageLabel: `All ${totalLessons} Lessons Verified`,
    headline: `You verified all ${totalLessons} lessons! Keep your Rust edge sharp with a Timed Sprint.`,
    detail: 'Mix concepts across Core Types, Ops & Bits, and IEEE 754-2019, or ask your Guide for an edge-case audit.',
    primaryAction: {
      kind: 'open-synthesis-sprint',
      label: 'Run Timed Sprint',
      lessonId: activeLesson.id,
    },
    secondaryAction: { kind: 'open-mentor', label: 'Ask Guide' },
    highlightTarget: 'mastery-tab',
    journey,
  };
}

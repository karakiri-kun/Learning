import { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  Crosshair,
  Loader2,
  Lock,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import {
  buildTaskConceptualNudge,
  type NextBestAction,
} from '../../utils/learningCompass';
import { pingGuideTarget } from '../../utils/guideSpotlight';
import type { GuideTone } from '../../utils/interactiveGuideEngine';
import type {
  LessonMasteryGateStatus,
  LessonSpec,
  MasteryStats,
  MiniTask,
} from '../../types/workbench';
import { UnifiedGuideChatSection } from '../guide/UnifiedGuideChatSection';
import { GuidedConceptBriefing } from './GuidedConceptBriefing';
import { LessonMasteryGateCard } from './LessonMasteryGateCard';

interface LessonGuideTabProps {
  lesson: LessonSpec;
  gateStatus?: LessonMasteryGateStatus;
  completedTaskIds: string[];
  staleTaskIds?: string[];
  activeTaskId: string | null;
  taskAttemptsById: Record<string, number>;
  syntaxHintUsedTaskIds: string[];
  masteryStats: MasteryStats;
  justLoadedKey: string | null;
  nextLessonLabel: string | null;
  nextBestAction?: NextBestAction | null;
  onExecuteNextBestAction?: (action: NextBestAction) => void;
  onLoadStarterClick: () => void;
  onLoadTaskClick: (task: MiniTask) => void;
  onPrefetchCode?: (code: string) => void;
  onSyntaxHintRevealed?: (taskId: string) => void;
  onOpenFullGlossary: () => void;
  onStartLessonMasteryPredict?: (lessonId: number) => void;
  onStartLessonMasteryDrill?: (lessonId: number) => void;
  onStartSynthesisSprint?: (upToLessonId: number) => void;
  onStartSynthesisDrill?: (upToLessonId: number) => void;
  onReviewMissedQueue?: () => void;
  onNextLesson: () => void;
}

function getToneIcon(tone: GuideTone) {
  switch (tone) {
    case 'running':
      return <Loader2 className="w-4 h-4 text-[#E05A2B] animate-spin shrink-0" aria-hidden="true" />;
    case 'compiler-error':
      return <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />;
    case 'check-fix':
      return <Wrench className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'celebrate':
    case 'complete':
      return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'mastery':
      return <BookOpenCheck className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />;
    case 'welcome':
      return <Sparkles className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />;
    default:
      return <Compass className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />;
  }
}

export const LessonGuideTab = memo(function LessonGuideTab({
  lesson,
  gateStatus,
  completedTaskIds,
  staleTaskIds = [],
  activeTaskId,
  taskAttemptsById,
  syntaxHintUsedTaskIds,
  masteryStats,
  justLoadedKey,
  nextLessonLabel,
  onLoadStarterClick,
  onLoadTaskClick,
  onPrefetchCode,
  onSyntaxHintRevealed,
  onOpenFullGlossary,
  onStartLessonMasteryPredict,
  onStartLessonMasteryDrill,
  onStartSynthesisSprint,
  onStartSynthesisDrill,
  onReviewMissedQueue,
  onNextLesson,
}: LessonGuideTabProps) {
  const hasStore = useHasWorkbenchStore();
  const guideState = hasStore ? useActiveGuideState() : null;
  const directive = guideState?.directive ?? null;
  const isRunningRust = guideState?.isRunningRust ?? false;
  const executeAction = guideState?.executeAction;

  const firstPendingTask =
    lesson.miniTasks.find(
      (t) => staleTaskIds.includes(t.id) || !completedTaskIds.includes(t.id)
    ) ?? lesson.miniTasks[0];

  const [selectedStepId, setSelectedStepId] = useState<string>(
    activeTaskId ?? firstPendingTask.id
  );
  const [hintStageByTaskId, setHintStageByTaskId] = useState<Record<string, 0 | 1 | 2>>({});

  // Automatically follow whichever step is loaded in the editor or becomes next pending
  useEffect(() => {
    if (activeTaskId && lesson.miniTasks.some((t) => t.id === activeTaskId)) {
      setSelectedStepId(activeTaskId);
    } else if (firstPendingTask) {
      setSelectedStepId(firstPendingTask.id);
    }
  }, [activeTaskId, firstPendingTask, lesson.miniTasks]);

  const focusedTask =
    lesson.miniTasks.find((t) => t.id === selectedStepId) ??
    firstPendingTask ??
    lesson.miniTasks[0];

  const completedInLesson = lesson.miniTasks.filter((t) =>
    completedTaskIds.includes(t.id)
  ).length;
  const staleInLessonCount = lesson.miniTasks.filter((t) =>
    staleTaskIds.includes(t.id)
  ).length;

  const toggleNudge = (taskId: string) => {
    const alreadyRevealedSyntax = syntaxHintUsedTaskIds.includes(taskId);
    setHintStageByTaskId((prev) => ({
      ...prev,
      [taskId]: (prev[taskId] ?? 0) === 0 ? (alreadyRevealedSyntax ? 2 : 1) : 0,
    }));
  };

  const revealSyntaxHint = (taskId: string) => {
    setHintStageByTaskId((prev) => ({ ...prev, [taskId]: 2 }));
    onSyntaxHintRevealed?.(taskId);
  };

  const focusedIsStale = staleTaskIds.includes(focusedTask.id);
  const focusedIsDone = !focusedIsStale && completedTaskIds.includes(focusedTask.id);
  const focusedIsLoaded = activeTaskId === focusedTask.id;
  const focusedHintStage = hintStageByTaskId[focusedTask.id] ?? 0;
  const focusedAttempts = taskAttemptsById[focusedTask.id] ?? 0;
  const focusedConceptualNudge = buildTaskConceptualNudge(focusedTask, lesson);
  const isRunAction = directive?.primaryAction.kind === 'run-code';

  return (
    <div className="space-y-4">
      {/* 1. 4-Stage Lesson Journey Stepper */}
      {directive && (
        <ol aria-label="Lesson mastery journey" className="grid grid-cols-4 gap-1.5">
          {directive.journey.map((stage) => {
            const isDone = stage.status === 'done';
            const isActive = stage.status === 'active';
            return (
              <li
                key={stage.id}
                className={`px-2 py-1.5 rounded-[4px] border text-[10.5px] font-mono flex flex-col justify-between gap-0.5 min-w-0 transition-colors ${
                  isDone
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                    : isActive
                      ? 'bg-[#262120] border-[#E05A2B]/65 text-white font-semibold'
                      : 'bg-[#15171D] border-[#262A34] text-[#7D8594]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="truncate">{stage.label}</span>
                  {isDone && (
                    <Check className="w-2.5 h-2.5 shrink-0 text-emerald-400" aria-hidden="true" />
                  )}
                </div>
                <span className="text-[10px] opacity-85 truncate">
                  {stage.detail || (isDone ? 'Done' : isActive ? 'Now' : 'Locked')}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {/* 2. Conversational Concept Briefing & Interactive Syntax Decoder (Compact by default) */}
      <GuidedConceptBriefing
        lesson={lesson}
        defaultCollapsed={true}
        justLoadedKey={justLoadedKey}
        onLoadStarterClick={onLoadStarterClick}
        onPrefetchCode={onPrefetchCode}
        onOpenFullGlossary={onOpenFullGlossary}
      />

      {/* 3. Unified Step-by-Step Guided Practice Stage (Focused on One Active Step at a Time) */}
      <section aria-labelledby="mini-tasks-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="mini-tasks-heading" className="text-xs font-semibold text-[#ECEEF2]">
            Guided Practice Steps
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#8B92A0] flex items-center gap-1.5">
            <span>
              {completedInLesson}/{lesson.miniTasks.length} verified
            </span>
            {staleInLessonCount > 0 && (
              <span className="text-amber-300">
                · {staleInLessonCount} needs v3 rustc pass
              </span>
            )}
          </span>
        </div>

        {/* 3-Step Compact Selector Rail */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {lesson.miniTasks.map((task) => {
            const isStale = staleTaskIds.includes(task.id);
            const isDone = !isStale && completedTaskIds.includes(task.id);
            const isLoaded = activeTaskId === task.id;
            const isSelected = focusedTask.id === task.id;
            const evidence = masteryStats.taskMastery?.[task.id];

            return (
              <div
                key={task.id}
                data-testid={`task-card-${task.id}`}
                data-stale={isStale ? 'true' : 'false'}
                onClick={() => setSelectedStepId(task.id)}
                className={`p-2.5 rounded-md border cursor-pointer transition-colors flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#1D212B] border-[#E05A2B]/80'
                    : isStale
                      ? 'bg-[#1D1914] border-amber-500/50 hover:border-amber-400'
                      : isDone
                        ? 'bg-[#161B1A] border-emerald-500/35 hover:border-emerald-500/60'
                        : 'bg-[#16181E] border-[#282C36] hover:border-[#383E4C]'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-mono font-semibold text-[#ECEEF2]">
                      Step {task.stepNumber} · {task.level}
                    </span>
                    {isStale ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    ) : isDone && evidence && evidence.independence !== 'manual' ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-[#525866] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-xs font-medium text-[#D4D9E2] line-clamp-1">
                    {task.title}
                  </div>
                  {isLoaded && (
                    <div className="text-[10.5px] font-mono text-[#F38C63]">● In editor</div>
                  )}
                </div>

                <button
                  type="button"
                  data-testid={`load-task-${task.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedStepId(task.id);
                    onLoadTaskClick(task);
                  }}
                  onPointerEnter={() => onPrefetchCode?.(task.starterCode)}
                  onFocus={() => onPrefetchCode?.(task.starterCode)}
                  className={`w-full px-2 py-1 text-[11px] font-medium rounded-[4px] border flex items-center justify-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                    justLoadedKey === task.id
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45'
                      : isStale
                        ? 'bg-[#2B2118] hover:bg-[#E05A2B] text-amber-100 hover:text-white border-amber-500/45'
                        : isSelected && !isDone
                          ? 'bg-[#E05A2B] hover:bg-[#EB6A3D] text-white border-[#E05A2B]'
                          : 'bg-[#232732] hover:bg-[#2D3240] text-[#F3F4F6] border-[#343A48]'
                  }`}
                >
                  {justLoadedKey === task.id ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      <span>Loaded</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {isStale
                          ? 'Load Updated v3 Step'
                          : isDone
                            ? 'Practice Fresh'
                            : `Load Step ${task.stepNumber}`}
                      </span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Focused Conversational Step Coaching Bubble from Your Guide */}
        <div
          key={focusedTask.id}
          data-testid="active-step-guide-bubble"
          className="p-4 rounded-md bg-[#1B1E27] border border-[#E05A2B]/60 space-y-3"
        >
          {/* Guide Persona Header */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="relative flex items-center justify-center w-6 h-6 rounded-full bg-[#2A201D] border border-[#E05A2B]/50 shrink-0">
                {getToneIcon(directive?.tone ?? 'action')}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#1B1E27]"
                />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-semibold text-[#F3F4F6]">Your Guide</span>
                  <span aria-hidden="true" className="text-[#4B5263]">
                    ·
                  </span>
                  <span className="text-[11px] font-mono text-[#F38C63]">
                    Step {focusedTask.stepNumber} of {lesson.miniTasks.length} ({focusedTask.level})
                  </span>
                  {focusedIsLoaded && (
                    <span className="text-[10.5px] font-mono text-emerald-400">
                      · Loaded in Editor
                    </span>
                  )}
                  {focusedIsDone && (
                    <span className="text-[10.5px] font-mono text-emerald-400">
                      · Verified with rustc
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-[#F5F7FA] mt-0.5">
                  {focusedTask.title}
                </h3>
              </div>
            </div>

            {directive && (
              <button
                type="button"
                onClick={() => pingGuideTarget(directive.highlightTarget, 1800)}
                title="Highlight where to look or click next"
                className="px-2 py-1 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#232733] hover:bg-[#2C3140] border border-[#323847] rounded-[4px] inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                <Crosshair className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>Show me where</span>
              </button>
            )}
          </div>

          {/* Direct Conversational Instructions for This Step */}
          <div className="space-y-1.5 text-[13px] leading-relaxed text-[#D4D9E2]">
            <p>{focusedTask.goal}</p>
            <div className="text-xs text-[#9BA3B0]">
              What <code className="font-mono text-[#7DD3FC]">rustc</code> checks:{' '}
              <span className="text-[#E5E7EB]">{focusedTask.expectedCue}</span>
            </div>
          </div>

          {/* Live Reactive Coaching Callout (What to do right now) */}
          {directive && executeAction && (
            <div className="p-3 rounded-[4px] bg-[#14171F] border border-[#2B3140] space-y-2">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#F5F7FA] leading-snug">
                  {directive.headline}
                </p>
                <p className="text-[11.5px] text-[#AEB6C4] leading-snug">{directive.detail}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isRunningRust}
                    onClick={() => {
                      executeAction(directive.primaryAction);
                      pingGuideTarget(directive.highlightTarget, 1400);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-60 rounded-[4px] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                  >
                    {isRunAction ? (
                      isRunningRust ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                      )
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{directive.primaryAction.label}</span>
                  </button>

                  {!focusedIsLoaded && (
                    <button
                      type="button"
                      onClick={() => onLoadTaskClick(focusedTask)}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] hover:text-white bg-[#232733] hover:bg-[#2D3242] border border-[#343B4B] rounded-[4px] inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Load Step {focusedTask.stepNumber} into Editor</span>
                      <ArrowRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleNudge(focusedTask.id)}
                  aria-expanded={focusedHintStage > 0}
                  className="text-xs text-[#AEB6C4] hover:text-white transition-colors inline-flex items-center gap-1 px-1.5 py-1 rounded"
                >
                  <span>{focusedHintStage > 0 ? 'Hide Nudge' : 'Need a Nudge?'}</span>
                  {focusedHintStage > 0 ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Progressive 2-Stage Hint inside the Guide Bubble */}
          {focusedHintStage >= 1 && (
            <div className="p-3 rounded-[4px] bg-[#14171F] border border-[#2B3140] space-y-2 text-xs leading-relaxed text-[#D0D5DF]">
              <div>
                <span className="font-semibold text-[#7DD3FC]">
                  Stage 1 · Conceptual Nudge:{' '}
                </span>
                {focusedConceptualNudge}
              </div>

              {focusedHintStage === 1 ? (
                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  {focusedAttempts >= 1 ? (
                    <button
                      type="button"
                      onClick={() => revealSyntaxHint(focusedTask.id)}
                      className="text-xs font-medium text-[#E05A2B] hover:text-[#F07347] transition-colors"
                    >
                      Reveal Stage 2 · Syntax Hint →
                    </button>
                  ) : (
                    <>
                      <span className="text-[11px] font-mono text-[#8B92A0]">
                        Run with rustc once to unlock syntax hint
                      </span>
                      <button
                        type="button"
                        onClick={() => revealSyntaxHint(focusedTask.id)}
                        className="text-[11px] text-[#9CA3AF] hover:text-[#ECEEF2] underline underline-offset-2"
                      >
                        Reveal anyway
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="pt-2 border-t border-[#252933]">
                  <span className="font-semibold text-[#E05A2B]">
                    Stage 2 · Syntax Hint:{' '}
                  </span>
                  {focusedTask.hint}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4. Unified Conversational Guide Q&A Thread & Always-Present Prompt Composer */}
      {hasStore && <UnifiedGuideChatSection lesson={lesson} activeStep={focusedTask} />}

      {/* 5. Mandatory Mastery Gate Milestone */}
      {gateStatus && (
        <LessonMasteryGateCard
          lesson={lesson}
          gateStatus={gateStatus}
          nextLessonLabel={nextLessonLabel}
          onLoadTaskClick={onLoadTaskClick}
          onStartLessonMasteryPredict={(lid) => onStartLessonMasteryPredict?.(lid)}
          onStartLessonMasteryDrill={(lid) => onStartLessonMasteryDrill?.(lid)}
          onStartSynthesisSprint={(upTo) => onStartSynthesisSprint?.(upTo)}
          onStartSynthesisDrill={(upTo) => onStartSynthesisDrill?.(upTo)}
          onReviewMissedQueue={() => onReviewMissedQueue?.()}
          onNextLesson={onNextLesson}
        />
      )}
    </div>
  );
});

import { memo, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Lock,
  Play,
} from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { useCourseHubState } from '../../context/courseHubContext';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
import {
  buildTaskConceptualNudge,
  type NextBestAction,
} from '../../utils/guideMasteryDirective';
import type {
  LessonMasteryGateStatus,
  LessonSpec,
  MasteryStats,
  MiniTask,
} from '../../types/workbench';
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
  onStartLessonMasteryPredict?: (lessonId: number, microSkillId?: string) => void;
  onStartLessonMasteryDrill?: (lessonId: number, microSkillId?: string) => void;
  onStartSynthesisSprint?: (upToLessonId: number) => void;
  onStartSynthesisDrill?: (upToLessonId: number) => void;
  onReviewMissedQueue?: () => void;
  onNextLesson: () => void;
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

  const firstPendingTask =
    lesson.miniTasks.find(
      (t) => staleTaskIds.includes(t.id) || !completedTaskIds.includes(t.id)
    ) ?? lesson.miniTasks[0];

  const [selectedStepId, setSelectedStepId] = useState<string>(
    activeTaskId ?? firstPendingTask.id
  );
  const [hintStageByTaskId, setHintStageByTaskId] = useState<Record<string, 0 | 1 | 2>>({});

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

  const handleJourneyStageClick = (stageId: string) => {
    if (stageId === 'guided') {
      const targetTask = firstPendingTask ?? lesson.miniTasks[0];
      if (targetTask) {
        setSelectedStepId(targetTask.id);
        onLoadTaskClick(targetTask);
      }
      return;
    }
    if (stageId === 'predict') {
      onStartLessonMasteryPredict?.(lesson.id, gateStatus?.nextTargetMicroSkillId);
      return;
    }
    if (stageId === 'drill') {
      onStartLessonMasteryDrill?.(lesson.id, gateStatus?.nextTargetMicroSkillId);
      return;
    }
    if (stageId === 'unlock') {
      if (gateStatus?.gatePassed) {
        onNextLesson();
      } else {
        document
          .querySelector('[data-testid="lesson-mastery-gate"]')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const { activeCourseId } = useCourseHubState();
  const displayLessonNum = getCourseDisplayLessonNumber(lesson.id, activeCourseId);
  const focusedIsStale = staleTaskIds.includes(focusedTask.id);
  const focusedIsDone = !focusedIsStale && completedTaskIds.includes(focusedTask.id);
  const focusedIsLoaded = activeTaskId === focusedTask.id;
  const focusedHintStage = hintStageByTaskId[focusedTask.id] ?? 0;
  const focusedAttempts = taskAttemptsById[focusedTask.id] ?? 0;
  const focusedConceptualNudge = buildTaskConceptualNudge(focusedTask, lesson);

  return (
    <div className="space-y-4">
      {/* 1. Interactive 4-Stage Lesson Path (Click any stage to jump straight to that check) */}
      {directive && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#9BA3B0]">
            <span className="font-medium text-[#CBD1DC]">Lesson {displayLessonNum} Path</span>
            <span className="font-mono text-[10.5px] text-[#8B92A0]">
              {gateStatus?.gatePassed ? 'Verified' : `Unlocks Lesson ${displayLessonNum + 1}`}
            </span>
          </div>
          <ol aria-label="Lesson mastery journey" className="grid grid-cols-4 gap-1.5">
            {directive.journey.map((stage, idx) => {
              const isDone = stage.status === 'done';
              const isActive = stage.status === 'active';
              return (
                <li key={stage.id} className="min-w-0">
                  <button
                    type="button"
                    data-testid={`journey-stage-${stage.id}`}
                    onClick={() => handleJourneyStageClick(stage.id)}
                    title={
                      stage.id === 'guided'
                        ? 'Load active practice step into the editor'
                        : stage.id === 'predict'
                          ? `Open Lesson ${lesson.id} Predict Output checks`
                          : stage.id === 'drill'
                            ? `Launch Lesson ${lesson.id} Coding Drill in editor`
                            : gateStatus?.gatePassed
                              ? 'Continue to next lesson'
                              : 'View remaining unlock checklist'
                    }
                    className={`w-full px-2 py-1.5 rounded-[4px] border text-[10.5px] font-mono flex flex-col justify-between gap-0.5 min-w-0 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                      isDone
                        ? 'bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : isActive
                          ? 'bg-[#25201E] hover:bg-[#2E2623] border-[#E05A2B]/65 text-white font-semibold'
                          : 'bg-[#15171D] hover:bg-[#1D2028] border-[#262A34] text-[#9CA3AF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 min-w-0 w-full">
                      <span className="truncate">
                        {idx + 1}.{' '}
                        {stage.id === 'unlock' && activeCourseId === 'ieee754'
                          ? stage.label.replace(`L${lesson.id + 1}`, `L${displayLessonNum + 1}`)
                          : stage.label}
                      </span>
                      {isDone ? (
                        <Check className="w-2.5 h-2.5 shrink-0 text-emerald-400" aria-hidden="true" />
                      ) : isActive ? (
                        <ArrowRight className="w-2.5 h-2.5 shrink-0 text-[#E05A2B]" aria-hidden="true" />
                      ) : null}
                    </div>
                    <span className="text-[10px] opacity-85 truncate tabular-nums">
                      {stage.detail || (isDone ? 'Done' : isActive ? 'Active now' : 'Click to open')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* 2. Compact Concept Briefing & Syntax Decoder */}
      <GuidedConceptBriefing
        lesson={lesson}
        defaultCollapsed={true}
        justLoadedKey={justLoadedKey}
        onLoadStarterClick={onLoadStarterClick}
        onPrefetchCode={onPrefetchCode}
        onOpenFullGlossary={onOpenFullGlossary}
      />

      {/* 3. Guided Practice Steps (1-Click Sync with CodeMirror Editor) */}
      <section aria-labelledby="mini-tasks-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="mini-tasks-heading" className="text-xs font-semibold text-[#ECEEF2]">
            Practice Steps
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

        {/* 3-Step Selector Rail (Clicking any card selects AND loads it into the editor) */}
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
                onClick={() => {
                  setSelectedStepId(task.id);
                  if (activeTaskId !== task.id) {
                    onLoadTaskClick(task);
                  }
                }}
                className={`p-2.5 rounded-md border cursor-pointer transition-colors flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#1D212B] border-[#E05A2B]/60'
                    : isStale
                      ? 'bg-[#1D1914] border-amber-500/50 hover:border-amber-400'
                      : isDone
                        ? 'bg-[#161B1A] border-emerald-500/35 hover:border-emerald-500/60'
                        : 'bg-[#16181E] border-[#282C36] hover:border-[#383E4C]'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span className="text-[11px] font-mono font-semibold text-[#ECEEF2] truncate">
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
                        ? 'bg-[#2B2118] hover:bg-[#3A2B1D] text-amber-100 border-amber-500/45'
                        : isLoaded && !isDone
                          ? 'bg-[#251E1C] text-[#F5D0C0] border-[#E05A2B]/55'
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
                            : isLoaded
                              ? 'In Editor · Ready'
                              : `Load Step ${task.stepNumber}`}
                      </span>
                      <ArrowRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Focused Step Instructions & 2-Stage Progressive Nudge */}
        <div
          key={focusedTask.id}
          data-testid="active-step-guide-bubble"
          className="p-3.5 rounded-md bg-[#1A1D25] border border-[#2B303E] space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono">
                <span className="text-[#E8916E]">
                  Step {focusedTask.stepNumber} of {lesson.miniTasks.length} ({focusedTask.level})
                </span>
                {focusedIsLoaded && (
                  <span className="text-emerald-400 inline-flex items-center gap-1">
                    · <Play className="w-2.5 h-2.5 fill-current inline" aria-hidden="true" /> Active in Editor on the right
                  </span>
                )}
                {focusedIsDone && (
                  <span className="text-emerald-400">· Verified with rustc</span>
                )}
              </div>
              <h3 className="text-sm font-semibold text-[#F5F7FA] mt-0.5">
                {focusedTask.title}
              </h3>
            </div>

            {!focusedIsLoaded && (
              <button
                type="button"
                onClick={() => onLoadTaskClick(focusedTask)}
                className="px-2.5 py-1 text-xs font-medium text-[#ECEEF2] hover:text-white bg-[#232733] hover:bg-[#2D3242] border border-[#343B4B] rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Load Step {focusedTask.stepNumber}</span>
                <ArrowRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="space-y-1.5 text-[13px] leading-relaxed text-[#D4D9E2]">
            <p>{focusedTask.goal}</p>
            <div className="text-xs text-[#9BA3B0]">
              What <code className="font-mono text-[#7DD3FC]">rustc</code> checks:{' '}
              <span className="text-[#E5E7EB]">{focusedTask.expectedCue}</span>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => toggleNudge(focusedTask.id)}
              aria-expanded={focusedHintStage > 0}
              className="text-xs text-[#AEB6C4] hover:text-white transition-colors inline-flex items-center gap-1 py-0.5 rounded"
            >
              <span>{focusedHintStage > 0 ? 'Hide Nudge' : 'Need a Nudge?'}</span>
              {focusedHintStage > 0 ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {completedInLesson === lesson.miniTasks.length && !gateStatus?.gatePassed && (
              <button
                type="button"
                onClick={() =>
                  onStartLessonMasteryPredict?.(lesson.id, gateStatus?.nextTargetMicroSkillId)
                }
                className="px-2.5 py-1 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] inline-flex items-center gap-1 transition-colors"
              >
                <span>Continue to Stage 2: Predict Output</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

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

      {/* 4. Mandatory Mastery Gate Milestone */}
      {gateStatus && (
        <LessonMasteryGateCard
          lesson={lesson}
          gateStatus={gateStatus}
          nextLessonLabel={nextLessonLabel}
          onLoadTaskClick={onLoadTaskClick}
          onStartLessonMasteryPredict={(lid, kcId) => onStartLessonMasteryPredict?.(lid, kcId)}
          onStartLessonMasteryDrill={(lid, kcId) => onStartLessonMasteryDrill?.(lid, kcId)}
          onStartSynthesisSprint={(upTo) => onStartSynthesisSprint?.(upTo)}
          onStartSynthesisDrill={(upTo) => onStartSynthesisDrill?.(upTo)}
          onReviewMissedQueue={() => onReviewMissedQueue?.()}
          onNextLesson={onNextLesson}
        />
      )}
    </div>
  );
});

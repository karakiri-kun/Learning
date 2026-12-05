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
import { InlineFormattedText } from '../InlineFormattedText';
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

  const { activeCourseId, activeCourse } = useCourseHubState();
  const displayLessonNum = getCourseDisplayLessonNumber(lesson.id, activeCourseId);

  return (
    <div className="space-y-6">
      {/* 1. Sleek Unboxed 4-Stage Progress Strip */}
      {directive && (
        <ol
          aria-label="Lesson mastery journey"
          className="grid grid-cols-4 gap-2 border-b border-white/[0.06] pb-3.5"
        >
          {directive.journey.map((stage, idx) => {
            const isDone = stage.status === 'done';
            const isActive = stage.status === 'active';
            const label =
              stage.id === 'unlock' && activeCourseId === 'ieee754'
                ? stage.label.replace(`L${lesson.id + 1}`, `L${displayLessonNum + 1}`)
                : stage.label;
            return (
              <li key={stage.id} className="min-w-0">
                <button
                  type="button"
                  data-testid={`journey-stage-${stage.id}`}
                  onClick={() => handleJourneyStageClick(stage.id)}
                  className="group w-full text-left space-y-1 py-0.5 rounded transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                >
                  <div
                    className="h-[2px] w-full rounded-full transition-colors"
                    style={{
                      backgroundColor: isDone
                        ? '#10B981'
                        : isActive
                          ? activeCourse.accentColor
                          : 'rgba(255,255,255,0.1)',
                    }}
                  />
                  <div className="flex items-center justify-between gap-1 text-xs min-w-0 pt-0.5">
                    <span
                      className={`truncate ${
                        isDone
                          ? 'text-emerald-300 font-medium'
                          : isActive
                            ? 'text-white font-semibold'
                            : 'text-[#8B92A0] group-hover:text-[#D1D5DB]'
                      }`}
                    >
                      {idx + 1}. {label}
                    </span>
                    {isDone && (
                      <Check className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#7C8494] truncate">
                    {stage.detail || (isDone ? 'Done' : isActive ? 'Active' : 'Locked')}
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {/* 2. Quiet Concept Briefing Disclosure */}
      <GuidedConceptBriefing
        lesson={lesson}
        defaultCollapsed={true}
        justLoadedKey={justLoadedKey}
        onLoadStarterClick={onLoadStarterClick}
        onPrefetchCode={onPrefetchCode}
        onOpenFullGlossary={onOpenFullGlossary}
      />

      {/* 3. Guided Practice Steps — Clean Full-Width Vertical Accordion (Zero Truncation, Zero Duplicate Card) */}
      <section aria-labelledby="mini-tasks-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="mini-tasks-heading" className="text-sm font-semibold text-[#F5F7FA]">
            Practice Steps
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#8B92A0]">
            {completedInLesson}/{lesson.miniTasks.length} verified
            {staleInLessonCount > 0 ? ` · ${staleInLessonCount} needs re-check` : ''}
          </span>
        </div>

        <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
          {lesson.miniTasks.map((task) => {
            const isStale = staleTaskIds.includes(task.id);
            const isDone = !isStale && completedTaskIds.includes(task.id);
            const isLoaded = activeTaskId === task.id;
            const isSelected = focusedTask.id === task.id;
            const evidence = masteryStats.taskMastery?.[task.id];
            const hintStage = hintStageByTaskId[task.id] ?? 0;
            const attempts = taskAttemptsById[task.id] ?? 0;
            const conceptualNudge = buildTaskConceptualNudge(task, lesson);

            return (
              <div
                key={task.id}
                data-testid={`task-card-${task.id}`}
                data-stale={isStale ? 'true' : 'false'}
                className={`transition-colors ${
                  isSelected ? 'bg-white/[0.025]' : 'hover:bg-white/[0.015]'
                }`}
              >
                {/* Step Header Row — Always Full-Width & Never Truncated */}
                <div
                  onClick={() => {
                    setSelectedStepId(task.id);
                    if (activeTaskId !== task.id) {
                      onLoadTaskClick(task);
                    }
                  }}
                  className="py-3 px-2.5 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isStale ? (
                      <Lock className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                    ) : isDone && evidence && evidence.independence !== 'manual' ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : isSelected ? (
                      <Play
                        className="w-3.5 h-3.5 fill-current shrink-0"
                        style={{ color: activeCourse.accentColor }}
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle className="w-4 h-4 text-[#4B5262] shrink-0" aria-hidden="true" />
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11.5px] text-[#8B92A0]">
                        <span
                          className="font-mono font-medium"
                          style={isSelected ? { color: activeCourse.accentColor } : undefined}
                        >
                          0{task.stepNumber}
                        </span>
                        <span aria-hidden="true" className="text-white/20">
                          ·
                        </span>
                        <span>{task.level}</span>
                        {isLoaded && !isDone && (
                          <>
                            <span aria-hidden="true" className="text-white/20">
                              ·
                            </span>
                            <span className="text-emerald-400 font-medium">In Editor</span>
                          </>
                        )}
                        {isDone && (
                          <>
                            <span aria-hidden="true" className="text-white/20">
                              ·
                            </span>
                            <span className="text-emerald-400">Verified</span>
                          </>
                        )}
                      </div>
                      <h3
                        className={`text-[14px] leading-snug mt-0.5 ${
                          isSelected
                            ? 'font-semibold text-[#F5F7FA]'
                            : 'font-medium text-[#CBD1DC]'
                        }`}
                      >
                        {task.title}
                      </h3>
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
                    className={`px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                      justLoadedKey === task.id
                        ? 'text-emerald-300 bg-emerald-500/10'
                        : isStale
                          ? 'text-amber-200 bg-amber-500/15 hover:bg-amber-500/25'
                          : isDone
                            ? 'text-[#9BA3B0] hover:text-white hover:bg-white/[0.06]'
                            : isLoaded
                              ? 'text-[#DCE1EB] bg-white/[0.06]'
                              : 'text-[#CBD1DC] hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {justLoadedKey === task.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Loaded</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {isStale
                            ? 'Load v3 Step'
                            : isDone
                              ? 'Practice Fresh'
                              : isLoaded
                                ? 'Ready'
                                : 'Load'}
                        </span>
                        {!isLoaded && (
                          <ArrowRight
                            className="w-3 h-3"
                            style={{ color: activeCourse.accentColor }}
                            aria-hidden="true"
                          />
                        )}
                      </>
                    )}
                  </button>
                </div>

                {/* Inline Expanded Instructions for the Active Step */}
                {isSelected && (
                  <div
                    data-testid="active-step-guide-bubble"
                    className="pl-9 pr-3 pb-4 pt-1 space-y-3"
                  >
                    <p className="text-[13.5px] leading-relaxed text-[#D4D9E2]">
                      <InlineFormattedText text={task.goal} />
                    </p>

                    <div className="text-xs text-[#9BA3B0] leading-relaxed">
                      <span className="text-[#7C8494]">Verifier check: </span>
                      <span className="text-[#E5E7EB]">
                        <InlineFormattedText text={task.expectedCue} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                      <button
                        type="button"
                        onClick={() => toggleNudge(task.id)}
                        aria-expanded={hintStage > 0}
                        className="text-xs text-[#9BA3B0] hover:text-white transition-colors inline-flex items-center gap-1"
                      >
                        <span>{hintStage > 0 ? 'Hide nudge' : 'Need a nudge?'}</span>
                        {hintStage > 0 ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>

                      {completedInLesson === lesson.miniTasks.length && !gateStatus?.gatePassed && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartLessonMasteryPredict?.(
                              lesson.id,
                              gateStatus?.nextTargetMicroSkillId
                            )
                          }
                          style={{ backgroundColor: activeCourse.accentColor }}
                          className="px-3 py-1.5 text-xs font-semibold text-white rounded-md inline-flex items-center gap-1.5 hover:brightness-110 transition-all"
                        >
                          <span>Continue to Predict Output</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {hintStage >= 1 && (
                      <div className="p-3 rounded-md bg-[#0E1117] border border-white/[0.08] space-y-2 text-xs leading-relaxed text-[#D0D5DF]">
                        <div>
                          <span className="font-semibold text-sky-300">Conceptual nudge: </span>
                          {conceptualNudge}
                        </div>

                        {hintStage === 1 ? (
                          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                            {attempts >= 1 ? (
                              <button
                                type="button"
                                onClick={() => revealSyntaxHint(task.id)}
                                style={{ color: activeCourse.accentColor }}
                                className="text-xs font-medium hover:brightness-125"
                              >
                                Reveal syntax hint →
                              </button>
                            ) : (
                              <>
                                <span className="text-[11px] text-[#8B92A0]">
                                  Run once with rustc to unlock syntax hint
                                </span>
                                <button
                                  type="button"
                                  onClick={() => revealSyntaxHint(task.id)}
                                  className="text-[11px] text-[#9CA3AF] hover:text-white underline underline-offset-2"
                                >
                                  Reveal anyway
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <div className="pt-2 border-t border-white/[0.07]">
                            <span
                              className="font-semibold"
                              style={{ color: activeCourse.accentColor }}
                            >
                              Syntax hint:{' '}
                            </span>
                            {task.hint}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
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

import { lazy, memo, Suspense, useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronRight, Cpu } from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { useCourseHubState } from '../../context/courseHubContext';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
import type { NextBestAction } from '../../utils/guideMasteryDirective';
import type { ActiveTopicMode } from '../../utils/topicFocusMode';
import type {
  LessonMasteryGateStatus,
  LessonSpec,
  MasteryStats,
  MiniTask,
} from '../../types/workbench';
import { GuidedConceptBriefing } from './GuidedConceptBriefing';
import { RustLessonBridgeBanner } from './RustLessonBridgeBanner';
import { GuidedPracticeStepCard } from './GuidedPracticeStepCard';
import { LessonMasteryGateCard } from './LessonMasteryGateCard';
import { ConceptSequenceBridgeCard } from '../math/conceptEngine/ConceptSequenceBridgeCard';
import { getConceptSequenceForRustLesson } from '../../data/courses/conceptSequenceRegistry';

const LazyIeee754BitLab = lazy(() =>
  import('../visualizers/Ieee754BitLab').then((m) => ({ default: m.Ieee754BitLab }))
);
const LazyRustBitwiseLab = lazy(() =>
  import('../visualizers/RustBitwiseLab').then((m) => ({ default: m.RustBitwiseLab }))
);

interface LessonGuideTabProps {
  lesson: LessonSpec;
  topicMode?: ActiveTopicMode;
  onStartPractice?: () => void;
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
  onLoadPracticeCode?: (code: string, title: string) => void;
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
  topicMode = 'problem',
  onStartPractice,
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
  onLoadPracticeCode,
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
  const isIeeeBitLesson = lesson.id >= 11 && lesson.id <= 14;
  const isRustBitLesson = lesson.id === 6 || lesson.id === 9 || lesson.id === 10;
  const [showBitLab, setShowBitLab] = useState<boolean>(true);

  useEffect(() => {
    setShowBitLab(true);
  }, [lesson.id]);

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

  const handleLessonStarterClick = () => {
    onLoadStarterClick();
    onStartPractice?.();
  };

  const handleLessonPracticeCode = (code: string, title: string) => {
    if (onLoadPracticeCode) {
      onLoadPracticeCode(code, title);
    } else {
      onLoadStarterClick();
    }
    onStartPractice?.();
  };

  if (topicMode === 'lesson') {
    const rustConceptSeq = getConceptSequenceForRustLesson(lesson.id);
    return (
      <div data-testid="rust-lesson-stage" className="space-y-6">
        {/* 0. Declarative Visual-First Concept Sequence (all 14 Rust topics) */}
        {rustConceptSeq && (
          <div data-testid="rust-visual-concept-stage">
            <ConceptSequenceBridgeCard
              key={rustConceptSeq.moduleId}
              sequence={rustConceptSeq}
            />
          </div>
        )}

        {/* 1. Concept Briefing (expanded cleanly by default in Lesson state) */}
        <GuidedConceptBriefing
          lesson={lesson}
          masteryStats={masteryStats}
          defaultCollapsed={false}
          justLoadedKey={justLoadedKey}
          onLoadStarterClick={handleLessonStarterClick}
          onLoadPracticeCode={handleLessonPracticeCode}
          onPrefetchCode={onPrefetchCode}
          onOpenFullGlossary={onOpenFullGlossary}
        />

        {/* 2. Targeted Bridge Banner for Steep Track III Jumps (L11 Mini-Float & L14 2-Part Roadmap) */}
        <RustLessonBridgeBanner lessonId={lesson.id} />

        {/* 3. Interactive Bit-Level Visual Lab (IEEE 754 L11-14 & Rust L6/L9-10) */}
        {(isIeeeBitLesson || isRustBitLesson) && (
          <section aria-label="Interactive Bit Lab" className="space-y-2">
            <button
              type="button"
              data-testid="toggle-interactive-bit-lab"
              onClick={() => setShowBitLab((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.07] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                <span>
                  {isIeeeBitLesson
                    ? 'Interactive IEEE 754 Bit-Flipper Lab'
                    : 'Interactive Rust Bitwise & Cast Lab'}
                </span>
              </span>
              {showBitLab ? (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              )}
            </button>

            {showBitLab && (
              <Suspense
                fallback={
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-black/20 p-4 text-xs font-mono text-[var(--text-muted)]">
                    Loading interactive bit lab…
                  </div>
                }
              >
                {isIeeeBitLesson ? (
                  <LazyIeee754BitLab
                    key={`ieee-${lesson.id}`}
                    initialPresetId={
                      lesson.id === 11
                        ? 'six'
                        : lesson.id === 13
                          ? 'min-sub'
                          : lesson.id === 14
                            ? 'qnan'
                            : 'point-one'
                    }
                  />
                ) : (
                  <LazyRustBitwiseLab
                    key={`rust-bit-${lesson.id}`}
                    initialMode={lesson.id === 6 ? 'cast' : 'bitwise'}
                    castOnly={lesson.id === 6}
                  />
                )}
              </Suspense>
            )}
          </section>
        )}

        {/* 4. Clean Bottom CTA Bar to enter Practice Steps */}
        <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs text-[var(--text-muted)]">
            Ready to verify this concept with live{' '}
            <code className="font-mono text-[var(--text-secondary)]">rustc</code> steps?
          </p>
          <button
            type="button"
            data-testid="rust-start-practice-btn"
            onClick={() => onStartPractice?.()}
            style={{ backgroundColor: 'var(--course-accent)', color: '#FFFFFF' }}
            className="tactile-primary min-h-10 px-4 py-2 rounded-lg text-sm font-semibold hover:brightness-110 inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all shrink-0"
          >
            <span>Start Practice Steps</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Sleek Unboxed 4-Stage Progress Strip */}
      {directive && (
        <ol
          aria-label="Lesson mastery journey"
          className="grid grid-cols-4 gap-2 border-b border-[var(--border-subtle)] pb-3.5"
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
                            : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                      }`}
                    >
                      {idx + 1}. {label}
                    </span>
                    {isDone && (
                      <Check className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] truncate">
                    {stage.detail || (isDone ? 'Done' : isActive ? 'Active' : 'Locked')}
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {/* 2. Guided Practice Steps — Clean Full-Width Vertical Accordion */}
      <section aria-labelledby="mini-tasks-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="mini-tasks-heading" className="text-[15px] font-semibold text-[var(--text-primary)]">
            Practice Steps
          </h2>
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            {completedInLesson}/{lesson.miniTasks.length} verified
            {staleInLessonCount > 0 ? ` · ${staleInLessonCount} needs re-check` : ''}
          </span>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {lesson.miniTasks.map((task) => {
            const isStale = staleTaskIds.includes(task.id);
            const isDone = !isStale && completedTaskIds.includes(task.id);
            const isLoaded = activeTaskId === task.id;
            const isSelected = focusedTask.id === task.id;

            return (
              <GuidedPracticeStepCard
                key={task.id}
                task={task}
                lesson={lesson}
                accentColor={activeCourse.accentColor}
                isStale={isStale}
                isDone={isDone}
                isLoaded={isLoaded}
                isSelected={isSelected}
                isJustLoaded={justLoadedKey === task.id}
                evidence={masteryStats.taskMastery?.[task.id]}
                hintStage={hintStageByTaskId[task.id] ?? 0}
                attempts={taskAttemptsById[task.id] ?? 0}
                showContinueToPredictCta={
                  completedInLesson === lesson.miniTasks.length && !gateStatus?.gatePassed
                }
                onSelectAndLoadStep={(step, forceLoad) => {
                  setSelectedStepId(step.id);
                  if (forceLoad || activeTaskId !== step.id) {
                    onLoadTaskClick(step);
                  }
                }}
                onPrefetchCode={onPrefetchCode}
                onToggleNudge={toggleNudge}
                onRevealSyntaxHint={revealSyntaxHint}
                onContinueToPredict={() =>
                  onStartLessonMasteryPredict?.(lesson.id, gateStatus?.nextTargetMicroSkillId)
                }
              />
            );
          })}
        </div>
      </section>

      {/* 3. Mandatory Mastery Gate Milestone */}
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

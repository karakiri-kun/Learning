import { memo } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Play } from 'lucide-react';
import { GUIDED_STAGE_LESSONS, type GuidedStageLessonSpec } from '../../data/courses/probability/cramLessonsData';
import type { ProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';

interface ProbabilityCramStageBodyProps {
  summary: ProbabilityCramReadiness['stages'][number];
  budgetMinutes?: number;
  activeItemId?: string;
  completedProblemSet: ReadonlySet<string>;
  passedTrapSet: ReadonlySet<string>;
  masteryTierByItemId?: Readonly<Record<string, 'assisted' | 'verified'>>;
  completedGuidedStageSet: ReadonlySet<string>;
  guidedLessons?: Readonly<Record<string, GuidedStageLessonSpec>>;
  firstGlobalUnsolvedTrap: { moduleId: string; trapId: string } | null;
  onStartGuidedLesson: (stageId: string) => void;
  onLaunchItem: (moduleId: string, itemId: string, kind: 'problem' | 'trap') => void;
  onStartStageTimer: (stageNumber: number, title: string, durationMinutes: number, firstModuleId: string) => void;
  onOpenMock: () => void;
  onOpenTree: () => void;
}

export const ProbabilityCramStageBody = memo(function ProbabilityCramStageBody({
  summary,
  budgetMinutes,
  activeItemId,
  completedProblemSet,
  passedTrapSet,
  masteryTierByItemId,
  completedGuidedStageSet,
  guidedLessons = GUIDED_STAGE_LESSONS,
  firstGlobalUnsolvedTrap,
  onStartGuidedLesson,
  onLaunchItem,
  onStartStageTimer,
  onOpenMock,
  onOpenTree,
}: ProbabilityCramStageBodyProps) {
  const { stage } = summary;
  const firstUnsolvedTrapId = stage.examTrapIds.find((id) => !passedTrapSet.has(id));
  const trapModuleId = firstUnsolvedTrapId
    ? firstUnsolvedTrapId.replace(/-t\d+$/, '')
    : stage.moduleIds[0];

  return (
    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
      <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
        <MathInlineText text={stage.mentalModel} />
      </p>

      <div className="px-4 py-3 rounded-xl bg-[var(--surface-panel)] overflow-x-auto">
        <MathFormula formulaId={stage.keyFormulaId} expression={stage.keyFormulaFallback} />
      </div>

      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
        {stage.anchors.map((anchor) => {
          const done =
            anchor.kind === 'trap'
              ? passedTrapSet.has(anchor.itemId)
              : completedProblemSet.has(anchor.itemId);
          const isActiveAnchor = activeItemId === anchor.itemId;
          return (
            <button
              key={anchor.itemId}
              type="button"
              onClick={() => onLaunchItem(anchor.moduleId, anchor.itemId, anchor.kind)}
              className={`w-full text-left py-2 px-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                isActiveAnchor ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
              }`}
            >
              <span className="text-[var(--text-primary)] font-medium truncate">{anchor.label}</span>
              {done ? (
                masteryTierByItemId?.[anchor.itemId] === 'assisted' ? (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10.5px] font-mono shrink-0">
                    Needs Solo Retry
                  </span>
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                )
              ) : (
                <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {guidedLessons[stage.id] && (
            <button
              type="button"
              onClick={() => onStartGuidedLesson(stage.id)}
              className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.12] rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              <span>{completedGuidedStageSet.has(stage.id) ? 'Review Guided Lesson' : 'Guided Lesson'}</span>
            </button>
          )}
          {stage.stageNumber === 5 ? (
            <>
              <button
                type="button"
                onClick={onOpenMock}
                className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.12] rounded-md whitespace-nowrap"
              >
                Open Mock Exam
              </button>
              <button
                type="button"
                onClick={onOpenTree}
                className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] rounded-md whitespace-nowrap"
              >
                Open Formula Finder
              </button>
              {firstGlobalUnsolvedTrap && (
                <button
                  type="button"
                  onClick={() => onLaunchItem(firstGlobalUnsolvedTrap.moduleId, firstGlobalUnsolvedTrap.trapId, 'trap')}
                  className="text-xs font-medium text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Blitz Next Exam Trap</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </>
          ) : firstUnsolvedTrapId ? (
            <button
              type="button"
              onClick={() => onLaunchItem(trapModuleId, firstUnsolvedTrapId, 'trap')}
              className="text-xs font-medium text-amber-300 hover:text-amber-200 inline-flex items-center gap-1"
            >
              <span>Blitz Stage {stage.stageNumber} Exam Trap</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          data-testid={`cram-start-timer-${stage.id}`}
          onClick={() =>
            onStartStageTimer(
              stage.stageNumber,
              stage.title,
              budgetMinutes ?? stage.durationMinutes,
              stage.moduleIds[0] ?? 'prob-m1'
            )
          }
          className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-[var(--border-subtle)] rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Play className="w-3 h-3 fill-current" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
          <span>Start Timer ({budgetMinutes ?? stage.durationMinutes}m)</span>
        </button>
      </div>
    </div>
  );
});

import { memo, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronRight, Flame, GitBranch, Play, Timer } from 'lucide-react';
import { usePlannerState } from '../../context/WorkbenchContext';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index';
import type { MathCourseProgress } from '../../types/course';
import { computeProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';
import { ProbabilityCramDecisionTree } from './ProbabilityCramDecisionTree';
import { ProbabilityCramMockExam } from './ProbabilityCramMockExam';

type CramSubView = 'spine' | 'tree' | 'mock';

interface ProbabilityCramStudioProps {
  progress: MathCourseProgress;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
  onMarkProblemPassed: (problemId: string) => void;
  onMarkTrapPassed: (trapId: string) => void;
  onRecordAttempt: (itemId: string) => void;
}

export const ProbabilityCramStudio = memo(function ProbabilityCramStudio({
  progress,
  onSelectProblem,
  onSelectTrap,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onRecordAttempt,
}: ProbabilityCramStudioProps) {
  const { onStartFocusBlock } = usePlannerState();
  const [subView, setSubView] = useState<CramSubView>('spine');
  const [expandedStageId, setExpandedStageId] = useState<string>('cram-s1');

  const readiness = useMemo(() => computeProbabilityCramReadiness(progress), [progress]);
  const completedProblemSet = useMemo(
    () => new Set(progress.completedProblemIds),
    [progress.completedProblemIds]
  );
  const passedTrapSet = useMemo(() => new Set(progress.passedTrapIds), [progress.passedTrapIds]);

  const firstGlobalUnsolvedTrap = useMemo(() => {
    for (const mod of PROBABILITY_MODULES) {
      for (const trap of mod.traps) {
        if (!passedTrapSet.has(trap.id)) {
          return { moduleId: mod.id, trapId: trap.id };
        }
      }
    }
    return null;
  }, [passedTrapSet]);

  const handleLaunchItem = (moduleId: string, itemId: string, kind: 'problem' | 'trap') => {
    if (kind === 'trap') {
      onSelectTrap(moduleId, itemId);
    } else {
      onSelectProblem(moduleId, itemId);
    }
  };

  const handleStartStageTimer = (
    stageNumber: number,
    title: string,
    durationMinutes: number,
    firstModuleId: string
  ) => {
    const parsedModNum = Number(firstModuleId.replace(/^prob-m/, ''));
    onStartFocusBlock({
      courseId: 'probability',
      lessonId: Number.isFinite(parsedModNum) && parsedModNum > 0 ? parsedModNum : stageNumber,
      title: `1-Day Cram Stage ${stageNumber}: ${title}`,
      durationMinutes,
    });
  };

  return (
    <div data-testid="probability-cram-studio" className="max-w-3xl mx-auto space-y-5">
      {/* Header & Single Primary Action */}
      <header className="space-y-3 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
              <span className="font-medium" style={{ color: 'var(--course-accent)' }}>
                1-Day Survival Protocol
              </span>
              <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
              <span className="tabular-nums">8h Triage across M1–M10</span>
              <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
              <span className="tabular-nums text-[var(--text-primary)]">
                {readiness.overallReadinessPct}% ready
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Probability &amp; Stochastics in One Day
            </h2>
          </div>

          {readiness.nextTarget && (
            <button
              type="button"
              data-testid="cram-next-roi-btn"
              onClick={() =>
                handleLaunchItem(
                  readiness.nextTarget!.moduleId,
                  readiness.nextTarget!.itemId,
                  readiness.nextTarget!.kind
                )
              }
              style={{ backgroundColor: 'var(--course-accent)' }}
              className="px-3.5 py-2 text-xs font-semibold text-[#0B0D11] hover:brightness-110 rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
            >
              <span>Next Anchor: {readiness.nextTarget.label}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Clean Unboxed Readiness Strip */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)] font-mono tabular-nums">
            <span>
              Anchors {readiness.totalAnchorsDone}/{readiness.totalAnchors} · Exam Traps{' '}
              {readiness.totalTrapsDone}/{readiness.totalTraps}
            </span>
            <span>{readiness.overallReadinessPct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${readiness.overallReadinessPct}%`,
                backgroundColor: 'var(--course-accent)',
              }}
            />
          </div>
        </div>

        {/* Segmented Sub-View Switch */}
        <div
          role="tablist"
          aria-label="1-Day Cram tools"
          className="grid grid-cols-3 gap-1 p-1 rounded-[5px] bg-[var(--surface-panel)] border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'spine'}
            data-testid="cram-subtab-spine"
            onClick={() => setSubView('spine')}
            className={`py-1.5 px-2.5 text-xs font-medium rounded-[4px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              subView === 'spine'
                ? 'bg-white/[0.1] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>5-Stage Spine</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'tree'}
            data-testid="cram-subtab-tree"
            onClick={() => setSubView('tree')}
            className={`py-1.5 px-2.5 text-xs font-medium rounded-[4px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              subView === 'tree'
                ? 'bg-white/[0.1] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Decision Tree</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'mock'}
            data-testid="cram-subtab-mock"
            onClick={() => setSubView('mock')}
            className={`py-1.5 px-2.5 text-xs font-medium rounded-[4px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              subView === 'mock'
                ? 'bg-white/[0.1] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Mock Exam</span>
          </button>
        </div>
      </header>

      {/* Active Cram Sub-View */}
      {subView === 'spine' && (
        <div className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
          {readiness.stages.map(({ stage, anchorsDone, anchorsTotal, trapsDone, trapsTotal, completedPct }) => {
            const isOpen = expandedStageId === stage.id;
            const firstUnsolvedTrapId = stage.examTrapIds.find((id) => !passedTrapSet.has(id));
            const trapModuleId = firstUnsolvedTrapId
              ? firstUnsolvedTrapId.replace(/-t\d+$/, '')
              : stage.moduleIds[0];

            return (
              <section key={stage.id} className="py-3.5 space-y-3">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  data-testid={`cram-stage-toggle-${stage.id}`}
                  onClick={() => setExpandedStageId(isOpen ? '' : stage.id)}
                  className="w-full text-left flex items-start justify-between gap-3 group"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
                        <span style={{ color: 'var(--course-accent)' }}>
                          0{stage.stageNumber}. {stage.timeWindow}
                        </span>
                        <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
                        <span className="tabular-nums">{anchorsDone}/{anchorsTotal} anchors</span>
                        {trapsTotal > 0 && (
                          <>
                            <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
                            <span className="tabular-nums">{trapsDone}/{trapsTotal} traps</span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                        {stage.title}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                    {completedPct}%
                  </span>
                </button>

                {isOpen && (
                  <div className="pl-6 space-y-3">
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      <MathInlineText text={stage.mentalModel} />
                    </p>

                    <div className="px-3 py-2 rounded-[4px] bg-white/[0.025] border border-[var(--border-subtle)] overflow-x-auto">
                      <MathFormula
                        formulaId={stage.keyFormulaId}
                        expression={stage.keyFormulaFallback}
                      />
                    </div>

                    <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                      {stage.anchors.map((anchor) => {
                        const done =
                          anchor.kind === 'trap'
                            ? passedTrapSet.has(anchor.itemId)
                            : completedProblemSet.has(anchor.itemId);
                        return (
                          <button
                            key={anchor.itemId}
                            type="button"
                            onClick={() => handleLaunchItem(anchor.moduleId, anchor.itemId, anchor.kind)}
                            className="w-full text-left py-2 px-2 hover:bg-white/[0.04] flex items-center justify-between gap-2 text-xs transition-colors"
                          >
                            <span className="text-[var(--text-primary)] font-medium truncate">
                              {anchor.label}
                            </span>
                            {done ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ArrowRight
                                className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        {stage.stageNumber === 5 ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setSubView('mock')}
                              style={{ backgroundColor: 'var(--course-accent)' }}
                              className="px-3 py-1.5 text-xs font-semibold text-[#0B0D11] hover:brightness-110 rounded-[4px] whitespace-nowrap"
                            >
                              Start No-Hints Mock Exam
                            </button>
                            <button
                              type="button"
                              onClick={() => setSubView('tree')}
                              className="px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.1] rounded-[4px] whitespace-nowrap"
                            >
                              Open Decision Tree
                            </button>
                            {firstGlobalUnsolvedTrap && (
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectTrap(
                                    firstGlobalUnsolvedTrap.moduleId,
                                    firstGlobalUnsolvedTrap.trapId
                                  )
                                }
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
                            onClick={() => onSelectTrap(trapModuleId, firstUnsolvedTrapId)}
                            className="text-xs font-medium text-amber-300 hover:text-amber-200 inline-flex items-center gap-1"
                          >
                            <span>Blitz next Stage {stage.stageNumber} Exam Trap</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        data-testid={`cram-start-timer-${stage.id}`}
                        onClick={() =>
                          handleStartStageTimer(
                            stage.stageNumber,
                            stage.title,
                            stage.durationMinutes,
                            stage.moduleIds[0] ?? 'prob-m1'
                          )
                        }
                        className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-white/[0.04] hover:bg-white/[0.08] border border-[var(--border-subtle)] rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Play className="w-3 h-3 fill-current" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                        <span>Start Stage Timer ({stage.durationMinutes}m)</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {subView === 'tree' && <ProbabilityCramDecisionTree onLaunchItem={handleLaunchItem} />}

      {subView === 'mock' && (
        <ProbabilityCramMockExam
          progress={progress}
          onMarkProblemPassed={onMarkProblemPassed}
          onMarkTrapPassed={onMarkTrapPassed}
          onRecordAttempt={onRecordAttempt}
          onLaunchRemediation={handleLaunchItem}
        />
      )}
    </div>
  );
});

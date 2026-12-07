import { memo, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronRight, Flame, GitBranch, Timer } from 'lucide-react';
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
  const [subView, setSubView] = useState<CramSubView>('spine');
  const [expandedStageId, setExpandedStageId] = useState<string>('cram-s1');

  const readiness = useMemo(() => computeProbabilityCramReadiness(progress), [progress]);
  const completedProblemSet = useMemo(
    () => new Set(progress.completedProblemIds),
    [progress.completedProblemIds]
  );
  const passedTrapSet = useMemo(() => new Set(progress.passedTrapIds), [progress.passedTrapIds]);

  const handleLaunchItem = (moduleId: string, itemId: string, kind: 'problem' | 'trap') => {
    if (kind === 'trap') {
      onSelectTrap(moduleId, itemId);
    } else {
      onSelectProblem(moduleId, itemId);
    }
  };

  return (
    <div data-testid="probability-cram-studio" className="max-w-3xl mx-auto space-y-5">
      {/* Header & Single Primary Action */}
      <header className="space-y-3 pb-4 border-b border-white/[0.07]">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#98A1B3] flex items-center gap-1.5 flex-wrap">
              <span className="font-medium" style={{ color: 'var(--course-accent)' }}>
                1-Day Survival Protocol
              </span>
              <span aria-hidden="true" className="text-[#4B5263]">·</span>
              <span className="tabular-nums">8h Triage across M1–M10</span>
              <span aria-hidden="true" className="text-[#4B5263]">·</span>
              <span className="tabular-nums text-[#E5E7EB]">
                {readiness.overallReadinessPct}% ready
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[#F5F7FA] tracking-tight">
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
          <div className="flex items-center justify-between text-xs text-[#9BA3B0] font-mono tabular-nums">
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
          className="grid grid-cols-3 gap-1 p-1 rounded-[5px] bg-[#111318] border border-white/[0.07]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'spine'}
            data-testid="cram-subtab-spine"
            onClick={() => setSubView('spine')}
            className={`py-1.5 px-2.5 text-xs font-medium rounded-[4px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              subView === 'spine'
                ? 'bg-white/[0.1] text-white'
                : 'text-[#9BA3B0] hover:text-[#ECEEF2]'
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
                ? 'bg-white/[0.1] text-white'
                : 'text-[#9BA3B0] hover:text-[#ECEEF2]'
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
                ? 'bg-white/[0.1] text-white'
                : 'text-[#9BA3B0] hover:text-[#ECEEF2]'
            }`}
          >
            <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Mock Exam</span>
          </button>
        </div>
      </header>

      {/* Active Cram Sub-View */}
      {subView === 'spine' && (
        <div className="divide-y divide-white/[0.07] border-b border-white/[0.07]">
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
                  onClick={() => setExpandedStageId(isOpen ? '' : stage.id)}
                  className="w-full text-left flex items-start justify-between gap-3 group"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-[#9BA3B0] mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#9BA3B0] mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-[#98A1B3] flex items-center gap-1.5 flex-wrap">
                        <span style={{ color: 'var(--course-accent)' }}>
                          0{stage.stageNumber}. {stage.timeWindow}
                        </span>
                        <span aria-hidden="true" className="text-[#4B5263]">·</span>
                        <span className="tabular-nums">{anchorsDone}/{anchorsTotal} anchors</span>
                        {trapsTotal > 0 && (
                          <>
                            <span aria-hidden="true" className="text-[#4B5263]">·</span>
                            <span className="tabular-nums">{trapsDone}/{trapsTotal} traps</span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-[#F5F7FA] group-hover:text-white mt-0.5">
                        {stage.title}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#9BA3B0] shrink-0">
                    {completedPct}%
                  </span>
                </button>

                {isOpen && (
                  <div className="pl-6 space-y-3">
                    <p className="text-xs text-[#C4C9D4] leading-relaxed">
                      <MathInlineText text={stage.mentalModel} />
                    </p>

                    <div className="px-3 py-2 rounded-[4px] bg-white/[0.025] border border-white/[0.07] overflow-x-auto">
                      <MathFormula
                        formulaId={stage.keyFormulaId}
                        expression={stage.keyFormulaFallback}
                      />
                    </div>

                    <div className="divide-y divide-white/[0.05] border-y border-white/[0.06]">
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
                            <span className="text-[#E5E7EB] font-medium truncate">
                              {anchor.label}
                            </span>
                            {done ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ArrowRight
                                className="w-3.5 h-3.5 text-[#6B7280] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {stage.stageNumber === 5 ? (
                      <div className="flex items-center gap-2 pt-0.5 flex-wrap">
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
                          className="px-3 py-1.5 text-xs font-medium text-[#E5E7EB] bg-white/[0.06] hover:bg-white/[0.1] rounded-[4px] whitespace-nowrap"
                        >
                          Open Decision Tree
                        </button>
                      </div>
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

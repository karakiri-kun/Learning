import { memo, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, GitBranch, RotateCcw, Zap } from 'lucide-react';
import {
  PROBABILITY_DECISION_TREE,
  PROBABILITY_DECISION_TREE_ROOT_ID,
  type DecisionTreeBranch,
  type DecisionTreeNode,
} from '../../data/courses/probability/cramData';
import type { DistributionBlitzItem } from '../../data/courses/probability/cramLessonsData';
import { getDecisionTreeNode } from '../../utils/math/probabilityCramEngine';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';
import type { CourseId } from '../../types/course';
import { ProbabilityDistributionBlitz } from './ProbabilityDistributionBlitz';

interface ProbabilityCramDecisionTreeProps {
  courseId?: CourseId;
  decisionTree?: Readonly<Record<string, DecisionTreeNode>>;
  decisionTreeRootId?: string;
  blitzItems?: readonly DistributionBlitzItem[];
  blitzTitle?: string;
  blitzDescription?: string;
  isActive?: boolean;
  onBlitzActiveChange?: (active: boolean) => void;
  onLaunchItem: (moduleId: string, itemId: string, kind: 'problem' | 'trap') => void;
}

export const ProbabilityCramDecisionTree = memo(function ProbabilityCramDecisionTree({
  courseId = 'probability',
  decisionTree = PROBABILITY_DECISION_TREE,
  decisionTreeRootId = PROBABILITY_DECISION_TREE_ROOT_ID,
  blitzItems,
  blitzTitle,
  blitzDescription,
  isActive = true,
  onBlitzActiveChange,
  onLaunchItem,
}: ProbabilityCramDecisionTreeProps) {
  const [mode, setMode] = useState<'tree' | 'blitz'>('tree');
  const [blitzPlaying, setBlitzPlaying] = useState(false);
  const [trail, setTrail] = useState<Array<{ nodeId: string; chosenLabel?: string }>>([
    { nodeId: decisionTreeRootId },
  ]);

  const currentEntry = trail[trail.length - 1];
  const node = getDecisionTreeNode(currentEntry.nodeId, decisionTree, decisionTreeRootId);

  const handleChooseBranch = (branch: DecisionTreeBranch) => {
    setTrail((prev) => [...prev, { nodeId: branch.nextNodeId, chosenLabel: branch.label }]);
  };

  const handleBack = () => {
    setTrail((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const handleReset = () => {
    setTrail([{ nodeId: decisionTreeRootId }]);
  };

  useEffect(() => {
    if (!isActive || mode !== 'tree') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Backspace' && trail.length > 1) {
        e.preventDefault();
        handleBack();
        return;
      }
      if (node.kind === 'question') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < node.branches.length) {
          handleChooseBranch(node.branches[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, mode, node, trail.length]);

  return (
    <div data-testid="cram-decision-tree" className="space-y-4">
      {!blitzPlaying && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)]">
            <button
              type="button"
              data-testid="decision-mode-tree"
              onClick={() => setMode('tree')}
              className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                mode === 'tree' ? 'bg-white/[0.1] text-white' : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Diagnostic Tree</span>
            </button>
            <button
              type="button"
              data-testid="decision-mode-blitz"
              onClick={() => setMode('blitz')}
              className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                mode === 'blitz' ? 'bg-white/[0.1] text-white' : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>60s Recognition Blitz</span>
            </button>
          </div>
        </div>
      )}

      {mode === 'blitz' ? (
        <ProbabilityDistributionBlitz
          courseId={courseId}
          items={blitzItems}
          title={blitzTitle}
          description={blitzDescription}
          isActive={isActive && mode === 'blitz'}
          onActivePhaseChange={(active) => {
            setBlitzPlaying(active);
            onBlitzActiveChange?.(active);
          }}
        />
      ) : (
        <>
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
        <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 min-w-0 truncate">
          <span className="font-mono text-[11px]" style={{ color: 'var(--course-accent)' }}>
            Step {trail.length}
          </span>
          <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
          <span className="truncate">
            {node.kind === 'leaf' ? 'Matched Tool' : 'Distribution & Theorem Diagnostic'}
          </span>
        </div>

        {trail.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleBack}
              className="px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-white/[0.04] hover:bg-white/[0.08] rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-white/[0.03] hover:bg-white/[0.07] rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Start Over</span>
            </button>
          </div>
        )}
      </div>

      {/* Breadcrumb Choices */}
      {trail.length > 1 && (
        <div className="text-[11.5px] text-[var(--text-muted)] flex flex-wrap items-center gap-1.5">
          {trail.slice(1).map((step, idx) => (
            <span key={`${step.nodeId}-${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">/</span>}
              <span className="text-[var(--text-secondary)]">{step.chosenLabel}</span>
            </span>
          ))}
        </div>
      )}

      {node.kind === 'question' ? (
        <div className="space-y-3">
          <div>
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
              <MathInlineText text={node.prompt} />
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              <MathInlineText text={node.helper} />
            </p>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {node.branches.map((branch) => (
              <button
                key={branch.nextNodeId}
                type="button"
                data-testid={`tree-branch-${branch.nextNodeId}`}
                onClick={() => handleChooseBranch(branch)}
                className="w-full text-left py-3 px-3 hover:bg-white/[0.04] transition-colors flex items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--text-primary)] leading-snug">
                    <MathInlineText text={branch.label} />
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">
                    <MathInlineText text={branch.hint} />
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div data-testid={`tree-leaf-${node.id}`} className="space-y-4">
          <div className="space-y-1">
            <div className="text-[11.5px] font-mono text-[var(--text-muted)]">{node.category}</div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{node.name}</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Exam cue words:{' '}
              <span className="text-[var(--text-secondary)]">{node.cueWords.join(' · ')}</span>
            </p>
          </div>

          <div className="p-3.5 rounded-md bg-white/[0.03] border border-[var(--border-subtle)] space-y-1.5">
            <div className="text-[11px] font-mono text-[var(--text-muted)]">Core Formula</div>
            <div className="text-sm text-[var(--text-primary)] overflow-x-auto">
              <MathFormula formulaId={node.formulaId} expression={node.formulaFallback} displayMode />
            </div>
          </div>

          <div className="p-3 rounded-md bg-amber-500/[0.07] border border-amber-500/25 space-y-1">
            <div className="text-[11px] font-mono text-amber-300">Watch Out — #1 Exam Trap</div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              <MathInlineText text={node.trapWarning} />
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-white/[0.04] hover:bg-white/[0.08] rounded-[4px] whitespace-nowrap shrink-0 transition-colors"
            >
              Diagnose Another Problem
            </button>
            <button
              type="button"
              data-testid="tree-launch-practice-btn"
              onClick={() =>
                onLaunchItem(node.practiceModuleId, node.practiceItemId, node.practiceKind)
              }
              style={{ backgroundColor: 'var(--course-accent)' }}
              className="px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:brightness-110 rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
            >
              <span>{node.practiceLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
});

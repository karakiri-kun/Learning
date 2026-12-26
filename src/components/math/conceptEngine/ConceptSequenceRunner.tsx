import { lazy, memo, Suspense, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { AssemblyPipelinePrimitive } from './AssemblyPipelinePrimitive';
import { BitPartitionStrip } from './BitPartitionStrip';
import { DecisionFlowPrimitive } from './DecisionFlowPrimitive';
import { OutcomeGridLab } from './OutcomeGridLab';
import { SwitchBarBuilder } from './SwitchBarBuilder';
import { SymbolOverlayReveal } from './SymbolOverlayReveal';
import { TransformPlotPrimitive } from './TransformPlotPrimitive';
import { ZoneNumberLine } from './ZoneNumberLine';
import type { ConceptStageSpec } from './types';

const PoleZeroStepLab = lazy(() => import('../../visualizers/PoleZeroStepLab'));
const EigenSvdCanvasLab = lazy(() => import('../../visualizers/EigenSvdCanvasLab'));
const CpuPipelineCacheLab = lazy(() => import('../../visualizers/CpuPipelineCacheLab'));
const GermanDeclensionMatrixLab = lazy(() => import('../../visualizers/GermanDeclensionMatrixLab'));

function LabFallback() {
  return (
    <div className="rounded-xl bg-surface-elevated border border-subtle p-6 text-center text-xs font-mono text-ink-muted">
      Loading interactive lab…
    </div>
  );
}

interface ConceptSequenceRunnerProps {
  stages: readonly ConceptStageSpec[];
  activeIdx: number;
  onChangeIdx: (idx: number) => void;
  onStageInteracted?: (stageId: string) => void;
  /** Hide the built-in discovery/aha + Prev/Next footer when hosted inside MathFoundationsStage. */
  hideFooterBar?: boolean;
}

export const ConceptSequenceRunner = memo(function ConceptSequenceRunner({
  stages,
  activeIdx,
  onChangeIdx,
  onStageInteracted,
  hideFooterBar = false,
}: ConceptSequenceRunnerProps) {
  const [interactedIds, setInteractedIds] = useState<Set<string>>(() => new Set());

  const safeIdx = Math.min(Math.max(0, activeIdx), Math.max(0, stages.length - 1));
  const stage = stages[safeIdx];
  if (!stage) return null;

  const isInteracted = interactedIds.has(stage.id);
  const hasPrev = safeIdx > 0;
  const hasNext = safeIdx + 1 < stages.length;

  const handleInteract = () => {
    setInteractedIds((prev) => {
      if (prev.has(stage.id)) return prev;
      const next = new Set(prev);
      next.add(stage.id);
      return next;
    });
    onStageInteracted?.(stage.id);
  };

  return (
    <div data-testid="concept-sequence-runner" className="space-y-4">
      {/* Stage Stepper Pills */}
      <div
        role="tablist"
        aria-label="Visual concept stages"
        className="flex flex-wrap gap-1.5 pb-3 border-b border-subtle"
      >
        {stages.map((item, idx) => {
          const active = idx === safeIdx;
          const done = interactedIds.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`concept-stage-pill-${item.id}`}
              onClick={() => onChangeIdx(idx)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-mono font-medium inline-flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-sky-500/20 border-sky-400/70 text-ink-primary'
                  : done
                    ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/20'
                    : 'bg-surface-elevated border-subtle text-ink-secondary hover:bg-surface-interactive hover:text-ink-primary'
              }`}
            >
              {done && !active && <Check className="w-3 h-3 text-emerald-300" aria-hidden="true" />}
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Single Active Stage Headline & Plain-English Subtitle */}
      <div className="space-y-1">
        <h3
          data-testid="concept-stage-headline"
          className="text-base sm:text-lg font-semibold text-ink-primary tracking-tight"
        >
          {stage.headline}
        </h3>
        <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
          {stage.subtitle}
        </p>
      </div>

      {/* Declarative Visual Primitive */}
      <div key={stage.id}>
        {stage.visual.kind === 'bit-partition' && (
          <BitPartitionStrip spec={stage.visual} onInteract={handleInteract} />
        )}
        {stage.visual.kind === 'zone-number-line' && (
          <ZoneNumberLine spec={stage.visual} onInteract={handleInteract} />
        )}
        {stage.visual.kind === 'switch-bar' && (
          <SwitchBarBuilder spec={stage.visual} onInteract={handleInteract} />
        )}
        {stage.visual.kind === 'decision-flow' && (
          <DecisionFlowPrimitive spec={stage.visual} onInteract={handleInteract} />
        )}
        {stage.visual.kind === 'symbol-overlay' && (
          <SymbolOverlayReveal spec={stage.visual} onInteract={handleInteract} />
        )}
        {stage.visual.kind === 'outcome-grid' && (
          <OutcomeGridLab spec={stage.visual} onInteract={handleInteract} />
        )}
        {stage.visual.kind === 'transform-plot' && (
          <TransformPlotPrimitive spec={stage.visual} onInteract={handleInteract} />
        )}
        {stage.visual.kind === 'assembly-pipeline' && (
          <AssemblyPipelinePrimitive spec={stage.visual} onInteract={handleInteract} />
        )}
        {stage.visual.kind === 'pole-zero-step' && (
          <Suspense fallback={<LabFallback />}>
            <PoleZeroStepLab spec={stage.visual} onInteract={handleInteract} />
          </Suspense>
        )}
        {stage.visual.kind === 'eigen-svd-canvas' && (
          <Suspense fallback={<LabFallback />}>
            <EigenSvdCanvasLab spec={stage.visual} onInteract={handleInteract} />
          </Suspense>
        )}
        {stage.visual.kind === 'cpu-pipeline-cache' && (
          <Suspense fallback={<LabFallback />}>
            <CpuPipelineCacheLab spec={stage.visual} onInteract={handleInteract} />
          </Suspense>
        )}
        {stage.visual.kind === 'german-declension-matrix' && (
          <Suspense fallback={<LabFallback />}>
            <GermanDeclensionMatrixLab spec={stage.visual} onInteract={handleInteract} />
          </Suspense>
        )}
      </div>

      {/* Calm Discovery Prompt / Aha + Right-Pinned Navigation */}
      {!hideFooterBar && (
        <div className="rounded-xl bg-surface-elevated border border-subtle px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 flex-1 min-w-0">
            {isInteracted ? (
              <Check className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span
              data-testid="concept-stage-guidance"
              className={`text-xs sm:text-[13px] leading-relaxed ${
                isInteracted ? 'text-emerald-100' : 'text-ink-secondary'
              }`}
            >
              {isInteracted ? stage.ahaText : stage.prompt}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              disabled={!hasPrev}
              data-testid="concept-stage-prev-btn"
              onClick={() => onChangeIdx(safeIdx - 1)}
              className="px-2.5 py-1.5 rounded-lg border border-strong bg-surface-elevated hover:bg-surface-interactive disabled:opacity-35 disabled:cursor-not-allowed text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={!hasNext}
              data-testid="concept-stage-next-btn"
              onClick={() => onChangeIdx(safeIdx + 1)}
              className="px-3 py-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold text-ink-primary inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <span>Next Stage</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

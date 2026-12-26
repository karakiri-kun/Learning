import { memo, useCallback, useState } from 'react';
import { ArrowRight, Check, RotateCcw, Sparkles, X } from 'lucide-react';
import type { ScheduledStudyBlock, StudyPlanConfig } from '../../types/workbench.ts';
import {
  buildTelemetryOptimizationPlan,
  type TelemetryOptimizationPlan,
  type TelemetryProposalKind,
} from '../../utils/planner/plannerTelemetryOptimizer.ts';

export interface PlannerTelemetryOptimizerCardProps {
  blocks: readonly ScheduledStudyBlock[];
  config: StudyPlanConfig;
  todayKey: string;
  onApplyBlocks: (
    nextBlocks: ScheduledStudyBlock[],
    title?: string,
    message?: string
  ) => void;
}

const BADGE_META: Record<
  TelemetryProposalKind,
  { label: string; className: string }
> = {
  promote: {
    label: 'Promote',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  'insert-recovery': {
    label: 'Insert Recovery',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  'defer-mastered': {
    label: 'Defer Mastered',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
};

export const PlannerTelemetryOptimizerCard = memo(
  function PlannerTelemetryOptimizerCard({
    blocks,
    config,
    todayKey,
    onApplyBlocks,
  }: PlannerTelemetryOptimizerCardProps) {
    const [preview, setPreview] = useState<TelemetryOptimizationPlan | null>(null);
    const [undoSnapshot, setUndoSnapshot] = useState<{
      blocks: ScheduledStudyBlock[];
      appliedCount: number;
    } | null>(null);

    const handleCompute = useCallback(() => {
      const plan = buildTelemetryOptimizationPlan({
        blocks,
        todayKey,
        dailyMinutes: config.dailyMinutes,
        studyDays: config.studyDays,
        preferredStartTime: config.preferredStartTime,
      });
      setPreview(plan);
    }, [blocks, config.dailyMinutes, config.preferredStartTime, config.studyDays, todayKey]);

    const handleApply = useCallback(() => {
      if (!preview || !preview.hasChanges) return;
      const previousBlocks = blocks.map((b) => ({ ...b }));
      onApplyBlocks(
        preview.updatedBlocks,
        'Telemetry autopilot applied',
        preview.summary
      );
      setUndoSnapshot({
        blocks: previousBlocks,
        appliedCount: preview.proposals.length,
      });
      setPreview(null);
    }, [blocks, onApplyBlocks, preview]);

    const handleUndo = useCallback(() => {
      if (!undoSnapshot) return;
      onApplyBlocks(
        undoSnapshot.blocks,
        'Telemetry adjustments undone',
        'Restored your previous 7-day study schedule.'
      );
      setUndoSnapshot(null);
    }, [onApplyBlocks, undoSnapshot]);

    const handleDismiss = useCallback(() => {
      setPreview(null);
    }, []);

    return (
      <div
        data-testid="planner-telemetry-optimizer"
        className="rounded-md border border-subtle bg-surface-elevated/60 px-3 py-2 space-y-2"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-ink-primary truncate">
              Telemetry Autopilot
            </span>
            <span className="text-[11px] text-ink-muted hidden sm:inline truncate">
              · FSRS + Timed Exam sync
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {undoSnapshot && (
              <button
                type="button"
                data-testid="planner-telemetry-undo-btn"
                onClick={handleUndo}
                className="px-2 py-1 rounded text-[11px] font-medium border border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 transition-colors inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Undo ({undoSnapshot.appliedCount})</span>
              </button>
            )}
            <button
              type="button"
              data-testid="planner-telemetry-optimize-btn"
              onClick={handleCompute}
              className="px-2.5 py-1 rounded text-[11px] font-semibold bg-surface-interactive hover:bg-white/[0.12] text-ink-primary border border-subtle transition-colors inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>Optimize from Telemetry</span>
            </button>
          </div>
        </div>

        {preview && (
          <div
            data-testid="planner-telemetry-preview"
            className="pt-2 border-t border-subtle space-y-2"
          >
            <p className="text-xs text-ink-secondary">{preview.summary}</p>

            {preview.hasChanges && (
              <ul className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                {preview.proposals.map((prop) => {
                  const badge = BADGE_META[prop.kind];
                  return (
                    <li
                      key={prop.id}
                      className="rounded border border-subtle bg-surface-canvas/70 px-2.5 py-1.5 text-[11px] space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[11px] font-semibold shrink-0 ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="font-medium text-ink-primary truncate">
                            {prop.title}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-ink-muted inline-flex items-center gap-1 shrink-0">
                          <span>{prop.fromDate ?? 'New'}</span>
                          <ArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
                          <span className="text-ink-primary">{prop.toDate}</span>
                          <span>· {prop.durationMinutes}m</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-muted">{prop.reason}</p>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                data-testid="planner-telemetry-dismiss-btn"
                onClick={handleDismiss}
                className="px-2.5 py-1 rounded text-[11px] font-medium text-ink-secondary hover:text-ink-primary hover:bg-white/[0.06] transition-colors inline-flex items-center gap-1"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>Dismiss</span>
              </button>
              {preview.hasChanges && (
                <button
                  type="button"
                  data-testid="planner-telemetry-apply-btn"
                  onClick={handleApply}
                  className="px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors inline-flex items-center gap-1"
                >
                  <Check className="w-3 h-3" aria-hidden="true" />
                  <span>Apply Adjustments</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);

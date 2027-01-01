import { ArrowRight, CheckSquare, Square, Trash2 } from 'lucide-react';
import { auditDossierOutputQuality } from '../../utils/ai/aiCapabilityMetrics';
import type {
  ChessDossierRecord,
  DossierFreshnessResult,
} from '../../utils/chess/chessDossierStore';
import {
  resolveDrillPracticeAction,
  type ChessOpeningPracticeTarget,
} from '../../utils/chess/chessOpeningPractice';
import { evaluateBudgetCalibration } from '../../utils/chess/chessTimeEstimate';
import { InlineFormattedText } from '../InlineFormattedText';
import { Button } from '../ui/Button';

export interface ChessDossierModalFooterProps {
  activeDossier: ChessDossierRecord | null;
  primaryPlayer: string | null;
  completedDrillCount: number;
  practiceTargets: readonly ChessOpeningPracticeTarget[];
  freshness?: DossierFreshnessResult | null;
  calendarSummary?: {
    readonly totalEvents: number;
    readonly completedEvents: number;
    readonly scheduledMinutes: number;
    readonly completedMinutes: number;
    readonly remainingEvents: number;
  } | null;
  onClearRemainingCalendar?: () => void;
  onToggleDrill: (drillId: string) => void;
  onPracticeOpening?: (target: ChessOpeningPracticeTarget) => void;
  onOpenPuzzles?: () => void;
}

export function ChessDossierModalFooter({
  activeDossier,
  completedDrillCount,
  practiceTargets,
  freshness,
  calendarSummary,
  onClearRemainingCalendar,
  onToggleDrill,
  onPracticeOpening,
  onOpenPuzzles,
}: ChessDossierModalFooterProps) {
  if (!activeDossier || activeDossier.drills.length === 0) {
    return null;
  }

  const calibration = evaluateBudgetCalibration(activeDossier.drills, activeDossier.weeklyHours);
  const quality = auditDossierOutputQuality(
    activeDossier.markdown,
    activeDossier.weeklyHours,
    activeDossier.drills
  );
  const estimatedHours = (calibration.totalEstimatedMinutes / 60).toFixed(1);
  const remainingMinutes = Math.max(
    0,
    calibration.budgetMinutes - calibration.totalEstimatedMinutes
  );
  const remainingHours = (remainingMinutes / 60).toFixed(1);

  return (
    <div className="border-t border-subtle pt-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-ink-primary">Weekly Drill Tracker</span>
        <div className="flex items-center gap-2 font-mono text-[11px] text-ink-muted">
          {calendarSummary && calendarSummary.totalEvents > 0 && (
            <span className="rounded bg-surface-panel px-1.5 py-0.5 text-ink-secondary">
              Spent: {calendarSummary.completedMinutes}m / {calendarSummary.scheduledMinutes}m scheduled
            </span>
          )}
          <span>
            {completedDrillCount}/{activeDossier.drills.length} done
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-ink-muted">
        <span className="rounded bg-surface-panel px-1.5 py-0.5 text-ink-secondary">
          {calibration.totalEstimatedMinutes > 0 &&
          calibration.totalEstimatedMinutes < calibration.budgetMinutes
            ? `~${estimatedHours}h/wk drills + ${remainingHours}h/wk play/rest (${activeDossier.weeklyHours}h/wk ceiling)`
            : calibration.totalEstimatedMinutes > 0
              ? `Estimated load: ~${estimatedHours}h/wk of ${activeDossier.weeklyHours}h ceiling`
              : `Budget ceiling: ${activeDossier.weeklyHours}h/wk (uncalibrated)`}
        </span>
        <span className="rounded bg-surface-panel px-1.5 py-0.5 text-ink-secondary">
          Grounding check: {quality.structureScorePct}%
          {quality.groundingFlags.length > 0 ? ` · ${quality.groundingFlags.length} flag${quality.groundingFlags.length === 1 ? '' : 's'}` : ''}
        </span>
      </div>
      {freshness?.isStale && freshness.label && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-subtle bg-surface-elevated px-2.5 py-2 text-xs text-ink-secondary">
          <span>{freshness.label}</span>
          {calendarSummary && calendarSummary.remainingEvents > 0 && onClearRemainingCalendar && (
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 self-end sm:self-center"
              onClick={onClearRemainingCalendar}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Remaining Calendar</span>
            </Button>
          )}
        </div>
      )}
      <ul className="space-y-1.5">
        {activeDossier.drills.map((drill) => {
          const action = resolveDrillPracticeAction(drill, practiceTargets);
          return (
            <li
              key={drill.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-subtle bg-surface-canvas/40 px-2.5 py-2 text-xs"
            >
              <button
                type="button"
                onClick={() => onToggleDrill(drill.id)}
                className="flex items-start gap-2 text-left min-w-0 cursor-pointer"
              >
                {drill.completed ? (
                  <CheckSquare className="w-4 h-4 text-tone-ok shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Square className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span className="min-w-0">
                  <span
                    className={`font-semibold block ${
                      drill.completed ? 'line-through text-ink-muted' : 'text-ink-primary'
                    }`}
                  >
                    <InlineFormattedText text={drill.title} />
                  </span>
                  {drill.detail && (
                    <span className="text-[11px] text-ink-secondary leading-relaxed block">
                      <InlineFormattedText text={drill.detail} />
                    </span>
                  )}
                </span>
              </button>
              {action?.kind === 'opening' && onPracticeOpening && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 self-end sm:self-center"
                  onClick={() => onPracticeOpening(action.target)}
                >
                  <span>Practice on Board</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              )}
              {action?.kind === 'puzzles' && onOpenPuzzles && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 self-end sm:self-center"
                  onClick={onOpenPuzzles}
                >
                  <span>Open Puzzles</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

import { TrendingUp } from 'lucide-react';
import { memo } from 'react';
import type { ChessGoalPredictionResult } from '../../utils/chess/chessGoalPrediction';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface ChessGoalPredictionCardProps {
  prediction: ChessGoalPredictionResult;
}

const CONFIDENCE_STYLES: Record<ChessGoalPredictionResult['confidence'], string> = {
  high: 'bg-tone-ok/15 text-tone-ok border-tone-ok/30',
  medium: 'bg-surface-elevated text-ink-secondary border-subtle',
  low: 'bg-tone-warn/15 text-tone-warn border-tone-warn/30',
};

const CONFIDENCE_LABELS: Record<ChessGoalPredictionResult['confidence'], string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
};

function formatStratum(stratum: string | null): string {
  if (!stratum) return 'Rated';
  return stratum.charAt(0).toUpperCase() + stratum.slice(1);
}

export const ChessGoalPredictionCard = memo(function ChessGoalPredictionCard({
  prediction,
}: ChessGoalPredictionCardProps) {
  const {
    predictable,
    alreadyMet,
    reason,
    stratum,
    sampleGames,
    currentRating,
    targetRating,
    ratingGap,
    driftPerGame,
    volatilityPerGame,
    gamesPerWeek,
    horizonWeeks,
    probabilityPct,
    estimatedWeeks,
    confidence,
    excludedGapJumps,
  } = prediction;

  const probTone =
    probabilityPct === null
      ? 'text-ink-primary'
      : probabilityPct >= 60
        ? 'text-tone-ok'
        : probabilityPct >= 30
          ? 'text-ink-primary'
          : 'text-tone-warn';

  return (
    <SurfaceCard className="p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
            Goal Attainment Forecast ({horizonWeeks}-Week)
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {stratum !== null && (
            <span className="inline-flex items-center rounded border border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-secondary tabular-nums">
              {formatStratum(stratum)} · n={sampleGames}
            </span>
          )}
          {predictable && (
            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${CONFIDENCE_STYLES[confidence]}`}
            >
              {CONFIDENCE_LABELS[confidence]}
            </span>
          )}
        </div>
      </div>

      {!predictable ? (
        <p className="text-xs text-ink-muted leading-relaxed">{reason}</p>
      ) : alreadyMet ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-tone-ok/30 bg-tone-ok/10 px-3 py-2">
          <span className="text-sm font-semibold text-tone-ok tabular-nums">
            100% — Target rating reached
          </span>
          {currentRating !== null && targetRating !== null && (
            <span className="text-xs text-ink-secondary font-mono tabular-nums">
              {currentRating} ≥ {targetRating}
            </span>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className={`text-2xl font-semibold tabular-nums ${probTone}`}>
                {probabilityPct}%
              </span>
              <span className="text-xs text-ink-secondary">
                {currentRating} → {targetRating}{' '}
                <span className="font-mono tabular-nums text-ink-muted">
                  (+{ratingGap} Elo)
                </span>
              </span>
            </div>
            <span className="text-xs text-ink-secondary">
              {estimatedWeeks !== null
                ? `~${estimatedWeeks} ${estimatedWeeks === 1 ? 'week' : 'weeks'} at current pace`
                : 'Current trend is flat/negative — tighten top leaks to turn drift positive'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-subtle pt-2 text-[11px] text-ink-muted font-mono tabular-nums">
            <span>
              Drift: {driftPerGame !== null && driftPerGame > 0 ? `+${driftPerGame}` : driftPerGame} Elo/game
            </span>
            <span>Volatility: ±{volatilityPerGame}</span>
            <span>Pace: ~{gamesPerWeek} games/wk</span>
            {excludedGapJumps > 0 && (
              <span className="text-tone-warn">
                Excluded {excludedGapJumps} gap {excludedGapJumps === 1 ? 'jump' : 'jumps'}
              </span>
            )}
          </div>
        </div>
      )}
    </SurfaceCard>
  );
});

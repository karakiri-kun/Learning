import { memo } from 'react';
import type { MathConfidenceRating, MathMasteryTier } from '../../types/course';
import { playTactileCue } from '../../utils/audioChime';

interface MathMasteryConfidenceBarProps {
  itemId: string;
  itemTitle?: string;
  tier: MathMasteryTier;
  confidenceRating?: MathConfidenceRating;
  onSoloRetry: () => void;
  onSetConfidence?: (itemId: string, rating: MathConfidenceRating) => void;
  onAskCoach?: (prompt: string) => void;
}

export const MathMasteryConfidenceBar = memo(function MathMasteryConfidenceBar({
  itemId,
  itemTitle,
  tier,
  confidenceRating,
  onSoloRetry,
  onSetConfidence,
  onAskCoach,
}: MathMasteryConfidenceBarProps) {
  const needsIntuitionCheck = confidenceRating === 'guessed' || confidenceRating === 'shaky';

  return (
    <div
      data-testid="math-mastery-confidence-bar"
      className="pt-2 mt-1 border-t border-white/10 space-y-2 text-xs"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
      {tier === 'assisted' ? (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-medium">
            Solved with Help — Needs Solo Retry
          </span>
          <button
            type="button"
            data-testid="math-solo-retry-btn"
            onClick={onSoloRetry}
            className="px-2 py-0.5 rounded bg-white/[0.1] hover:bg-white/[0.18] text-white font-medium transition-colors"
          >
            Retry Cold (No Hints)
          </button>
        </div>
      ) : (
        <span className="text-emerald-300 font-medium">Verified Mastery ✓</span>
      )}

      {onSetConfidence && (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-[var(--text-muted)]">Confidence:</span>
          {(['guessed', 'shaky', 'solid'] as const).map((rating, idx) => (
            <button
              key={rating}
              type="button"
              data-testid={`math-confidence-${rating}`}
              onClick={() => {
                playTactileCue('confidence');
                onSetConfidence(itemId, rating);
              }}
              className={`px-2 py-0.5 rounded capitalize text-[11px] inline-flex items-center gap-1 transition-colors ${
                confidenceRating === rating
                  ? 'bg-white/20 text-white font-semibold'
                  : 'bg-white/[0.06] text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              <kbd className="hidden sm:inline text-[10px] font-mono opacity-65">{idx + 1}</kbd>
              <span>{rating}</span>
            </button>
          ))}
        </div>
      )}
      </div>

      {needsIntuitionCheck && (
        <div
          data-testid="math-intuition-check-offer"
          className="flex items-center justify-between gap-2 flex-wrap rounded-md bg-white/[0.05] px-2.5 py-1.5 text-[11.5px] text-[var(--text-secondary)]"
        >
          <span>Queued for Intraday Recall · Want a 20-second plain-English intuition check?</span>
          {onAskCoach && (
            <button
              type="button"
              data-testid="math-intuition-check-btn"
              onClick={() =>
                onAskCoach(
                  `I just solved "${itemTitle ?? itemId}" but felt ${confidenceRating}. Give me a 20-second plain-English intuition check of why this formula/model applies and the #1 exam trap to watch out for.`
                )
              }
              className="px-2 py-0.5 rounded bg-white/[0.1] hover:bg-white/[0.18] text-white font-medium whitespace-nowrap"
            >
              Open Intuition Check →
            </button>
          )}
        </div>
      )}
    </div>
  );
});

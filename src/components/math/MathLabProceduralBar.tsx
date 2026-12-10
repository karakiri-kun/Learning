import { memo, useState } from 'react';
import { BookOpen, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import type { ProceduralConceptFamily } from '../../utils/math/cramGenerators';
import { MathInlineText } from './MathInlineText';

interface MathLabProceduralBarProps {
  readonly kind: 'problem' | 'trap';
  readonly family: ProceduralConceptFamily;
  readonly isProceduralActive: boolean;
  readonly variationCount: number;
  readonly activeSeed: number | null;
  readonly bktMasteryPct: number;
  readonly isMastered: boolean;
  readonly onGenerateVariation: () => void;
  readonly onResetToAnchor: () => void;
}

export const MathLabProceduralBar = memo(function MathLabProceduralBar({
  kind,
  family,
  isProceduralActive,
  variationCount,
  activeSeed,
  bktMasteryPct,
  isMastered,
  onGenerateVariation,
  onResetToAnchor,
}: MathLabProceduralBarProps) {
  const [showBrief, setShowBrief] = useState(false);

  return (
    <div
      data-testid="math-lab-procedural-bar"
      className="rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] px-3.5 py-2.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
        <div className="flex items-center gap-2 min-w-0 flex-wrap font-mono">
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              isProceduralActive ? 'text-emerald-300' : 'text-sky-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isProceduralActive
                ? `Fresh ${kind === 'trap' ? 'Trap' : 'Problem'} Variation #${variationCount}`
                : `${family.shortTag} · Live Variation Engine`}
            </span>
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span
            data-testid="math-lab-bkt-readout"
            className={`tabular-nums ${
              isMastered ? 'text-emerald-300 font-semibold' : 'text-[var(--text-secondary)]'
            }`}
          >
            BKT {isMastered ? '✓ ' : ''}{bktMasteryPct}%
          </span>
          {isProceduralActive && activeSeed !== null && (
            <>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span className="text-[var(--text-muted)] tabular-nums">#{activeSeed % 10000}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            data-testid="lab-concept-brief-toggle"
            aria-expanded={showBrief}
            onClick={() => setShowBrief((v) => !v)}
            className="px-2 py-1 rounded text-xs font-medium text-sky-300 hover:text-sky-200 hover:bg-white/[0.05] inline-flex items-center gap-1 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showBrief ? 'Hide Formula Guide' : 'Formula Guide'}</span>
          </button>

          {isProceduralActive && (
            <button
              type="button"
              data-testid="lab-reset-anchor-btn"
              onClick={onResetToAnchor}
              className="px-2 py-1 rounded text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Original Anchor</span>
            </button>
          )}

          <button
            type="button"
            data-testid="lab-fresh-variation-btn"
            onClick={onGenerateVariation}
            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>{isProceduralActive ? 'Another Variation' : 'Fresh Variation'}</span>
          </button>
        </div>
      </div>

      {showBrief && (
        <div
          data-testid="lab-inline-concept-brief"
          className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1.5 text-xs leading-relaxed"
        >
          <p className="text-[var(--text-primary)]">
            <MathInlineText text={family.lesson.plainEnglish} />
          </p>
          <div className="font-mono text-sky-200">
            <MathInlineText text={family.lesson.formula} />
          </div>
          <p className="text-amber-200/90">
            <strong className="font-semibold">Trap: </strong>
            <MathInlineText text={family.lesson.examTrap} />
          </p>
        </div>
      )}
    </div>
  );
});

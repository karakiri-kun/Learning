import { memo, useEffect, useMemo, useState } from 'react';
import { BookOpen, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import {
  createInitialConceptBkt,
  type ConceptBktRecord,
} from '../../utils/math/cramBktMastery';
import type { ProceduralConceptFamily } from '../../utils/math/cramGenerators';
import { buildDynamicConceptBrief } from '../../utils/math/dynamicTeachingEngine';
import { useLanguage } from '../../hooks/useLanguage';
import { MathInlineText } from './MathInlineText';

interface MathLabProceduralBarProps {
  readonly kind: 'problem' | 'trap';
  readonly family: ProceduralConceptFamily;
  readonly isProceduralActive: boolean;
  readonly variationCount: number;
  readonly activeSeed: number | null;
  readonly bktMasteryPct: number;
  readonly isMastered: boolean;
  readonly bktRecord?: ConceptBktRecord;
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
  bktRecord,
  onGenerateVariation,
  onResetToAnchor,
}: MathLabProceduralBarProps) {
  const { t, pick } = useLanguage();
  const [showBrief, setShowBrief] = useState(false);
  const [exampleNonce, setExampleNonce] = useState(() => (Date.now() % 9000) + 37);

  useEffect(() => {
    setExampleNonce((n) => ((n * 23 + 7) % 9000) + 19);
  }, [family.conceptId]);

  const effectiveRecord = useMemo<ConceptBktRecord>(
    () =>
      bktRecord ?? {
        ...createInitialConceptBkt(family.conceptId, family.stageId),
        pMastery: Math.max(0.05, Math.min(0.99, bktMasteryPct / 100)),
      },
    [bktMasteryPct, bktRecord, family.conceptId, family.stageId]
  );

  const brief = useMemo(
    () =>
      showBrief
        ? buildDynamicConceptBrief({
            family,
            bktRecord: effectiveRecord,
            reason: 'review',
            seed: exampleNonce,
            avoidSeed: activeSeed,
          })
        : null,
    [activeSeed, effectiveRecord, exampleNonce, family, showBrief]
  );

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
                ? pick(
                    `New Numbers #${variationCount}`,
                    `Angka Baru #${variationCount}`
                  )
                : `${family.shortTag} · ${pick('Live Variation Engine', 'Mesin Variasi Langsung')}`}
            </span>
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span
            data-testid="math-lab-bkt-readout"
            className={`tabular-nums ${
              isMastered ? 'text-emerald-300 font-semibold' : 'text-[var(--text-secondary)]'
            }`}
          >
            {t('math.mastery')} {isMastered ? '✓ ' : ''}{bktMasteryPct}%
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
            <span>{showBrief ? pick('Hide Formula Guide', 'Tutup Panduan Rumus') : pick('Formula Guide', 'Panduan Rumus')}</span>
          </button>

          {isProceduralActive && (
            <button
              type="button"
              data-testid="lab-reset-anchor-btn"
              onClick={onResetToAnchor}
              className="px-2 py-1 rounded text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{t('math.original')}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="lab-fresh-variation-btn"
            onClick={onGenerateVariation}
            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>{t('math.newNumbers')}</span>
          </button>
        </div>
      </div>

      {showBrief && brief && (
        <div
          data-testid="lab-inline-concept-brief"
          className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5 text-xs leading-relaxed"
        >
          <p className="text-sky-200/95">
            <strong className="font-semibold text-sky-300">{brief.statusLabel}: </strong>
            <MathInlineText text={brief.adaptiveCoachNote} />
          </p>
          <div className="font-mono text-white bg-black/25 rounded px-2.5 py-1.5 overflow-x-auto">
            <MathInlineText text={brief.formula} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {brief.symbolGlossary.map((item) => (
              <div key={item.symbol} className="pl-2 border-l border-white/[0.14] min-w-0">
                <span className="font-mono font-semibold text-emerald-200">{item.symbol}</span>
                <span className="text-[var(--text-muted)]"> — </span>
                <span className="text-[var(--text-secondary)]">
                  <MathInlineText text={item.meaning} />
                </span>
              </div>
            ))}
          </div>
          <div className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                Live Parallel Example (Different Numbers)
              </span>
              <button
                type="button"
                data-testid="lab-brief-fresh-example-btn"
                onClick={() => setExampleNonce((n) => n + 1)}
                className="text-[11px] font-medium text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>New Example</span>
              </button>
            </div>
            <p data-testid="lab-brief-example-prompt" className="text-[var(--text-primary)]">
              <MathInlineText text={brief.liveExample.prompt} />
            </p>
            <div className="text-[var(--text-secondary)]">
              <MathInlineText text={brief.liveExample.steps[0] ?? brief.liveExample.why} />
              {' · '}
              <span className="font-mono text-emerald-300">
                Result: <MathInlineText text={brief.liveExample.canonicalAnswer} />
              </span>
            </div>
          </div>
          <p className="text-amber-200/90">
            <strong className="font-semibold">Trap: </strong>
            <MathInlineText text={brief.trapSpotlight.examTrap} />
          </p>
        </div>
      )}
    </div>
  );
});

import { memo, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Flame, RefreshCw } from 'lucide-react';
import {
  createInitialConceptBkt,
  isConceptMastered,
  type CramBktStore,
  type StageBktStats,
} from '../../utils/math/cramBktMastery';
import type { ProceduralConceptFamily } from '../../utils/math/cramGenerators';
import {
  buildDynamicConceptBrief,
  getBktOrderedStageConcepts,
} from '../../utils/math/dynamicTeachingEngine';
import { useLanguage } from '../../hooks/useLanguage';
import { MathInlineText } from './MathInlineText';

interface CramBktStageHeaderProps {
  readonly stageId: string;
  readonly stageNumber: number;
  readonly families: readonly ProceduralConceptFamily[];
  readonly bktStore: CramBktStore;
  readonly stats: StageBktStats;
  readonly activeConceptId: string | null;
  readonly activeWeakLabels: readonly string[];
  readonly showAllConceptsGuide: boolean;
  readonly onToggleAllConceptsGuide: () => void;
  readonly onSelectConceptBrief: (conceptId: string) => void;
  readonly onDrillConcept: (conceptId: string) => void;
}

export const CramBktStageHeader = memo(function CramBktStageHeader({
  stageId,
  stageNumber,
  families,
  bktStore,
  stats,
  activeConceptId,
  activeWeakLabels,
  showAllConceptsGuide,
  onToggleAllConceptsGuide,
  onSelectConceptBrief,
  onDrillConcept,
}: CramBktStageHeaderProps) {
  const { t, pick } = useLanguage();
  const [playbookNonce, setPlaybookNonce] = useState(() => (Date.now() % 9000) + 41);

  const playbookEntries = useMemo(() => {
    if (!showAllConceptsGuide) return [];
    return getBktOrderedStageConcepts(stageId, bktStore).map((entry, idx) => ({
      ...entry,
      brief: buildDynamicConceptBrief({
        family: entry.family,
        bktRecord: entry.record,
        reason: 'review',
        seed: playbookNonce + idx * 13,
      }),
    }));
  }, [bktStore, playbookNonce, showAllConceptsGuide, stageId]);

  return (
    <>
      <div className="space-y-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Flame className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{pick(`Stage ${stageNumber} Teach-First Adaptive Engine`, `Mesin Adaptif Tahap ${stageNumber}`)}</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--text-secondary)] flex-wrap">
            <span className="text-emerald-300 font-semibold">
              {pick('Mastered', 'Dikuasai')} {stats.masteredConcepts}/{stats.totalConcepts}
            </span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span>{t('math.mastery')} {stats.avgMasteryPct}%</span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span>
              {stats.totalVariationsAttempted}{' '}
              {pick(stats.totalVariationsAttempted === 1 ? 'variation solved' : 'variations solved', 'variasi selesai')}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {pick(
              'Every concept is taught in plain English first, then drilled with on-site procedural variations that escalate to cold numeric proofs until Bayesian mastery hits 90%.',
              'Setiap konsep dijelaskan secara ringkas terlebih dulu, lalu dilatih dengan variasi angka baru yang meningkat hingga penguasaan mencapai 90%.'
            )}
          </p>
          <button
            type="button"
            data-testid="cram-all-concepts-toggle"
            aria-expanded={showAllConceptsGuide}
            onClick={onToggleAllConceptsGuide}
            className="text-xs font-medium text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{pick(`Study All ${families.length} Concepts First`, `Pelajari Semua ${families.length} Konsep Dulu`)}</span>
            {showAllConceptsGuide ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        <div
          data-testid="cram-bkt-concept-strip"
          className={`grid grid-cols-1 gap-2 pt-0.5 ${
            families.length <= 1
              ? ''
              : families.length === 2
                ? 'sm:grid-cols-2'
                : families.length % 3 === 0
                  ? 'sm:grid-cols-3'
                  : families.length === 5
                    ? 'sm:grid-cols-2 lg:grid-cols-5'
                    : 'sm:grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {families.map((fam) => {
            const rec =
              bktStore.byConceptId[fam.conceptId] ??
              createInitialConceptBkt(fam.conceptId, stageId);
            const pPct = Math.round(rec.pMastery * 100);
            const mastered = isConceptMastered(rec);
            const isCurrent = activeConceptId === fam.conceptId;
            return (
              <button
                key={fam.conceptId}
                type="button"
                onClick={() => onSelectConceptBrief(fam.conceptId)}
                className={`text-left rounded-md px-2.5 py-2 border transition-colors min-w-0 ${
                  isCurrent
                    ? 'bg-white/[0.08] border-white/[0.22]'
                    : 'bg-white/[0.02] border-[var(--border-subtle)] hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[11.5px]">
                  <span className="font-medium text-[var(--text-primary)] truncate">
                    {fam.shortTag}
                  </span>
                  <span
                    className={`font-mono tabular-nums shrink-0 ${
                      mastered ? 'text-emerald-300 font-semibold' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {mastered ? '✓ ' : ''}
                    {pPct}%
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden mt-1.5">
                  <div
                    className={`h-full transition-all duration-300 ${
                      mastered ? 'bg-emerald-400' : 'bg-sky-400/80'
                    }`}
                    style={{ width: `${pPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {activeWeakLabels.length > 0 && (
          <div
            data-testid="cram-drill-calibration-strip"
            className="flex items-baseline justify-between gap-2 flex-wrap pt-1 text-xs text-amber-200/95"
          >
            <span className="min-w-0">
              <strong className="font-semibold text-amber-300">Live calibration:</strong>{' '}
              Targeting {activeWeakLabels.join(', ')}
            </span>
            <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
              Synced to Recall Gate &amp; Mock Exam
            </span>
          </div>
        )}
      </div>

      {showAllConceptsGuide && (
        <div
          data-testid="cram-all-concepts-playbook"
          className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-mono uppercase tracking-wider text-sky-300">
              Stage {stageNumber} Live Concept Playbook ({families.length} Topics · Needs Practice First)
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="playbook-refresh-examples-btn"
                onClick={() => setPlaybookNonce((n) => n + 1)}
                className="text-xs font-medium text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Refresh Examples</span>
              </button>
              <button
                type="button"
                onClick={onToggleAllConceptsGuide}
                className="text-xs text-[var(--text-muted)] hover:text-white"
              >
                Close
              </button>
            </div>
          </div>
          <div className="space-y-3 divide-y divide-[var(--border-subtle)]">
            {playbookEntries.map(({ family: fam, masteryPct, mastered, brief }) => (
              <div key={fam.conceptId} className="pt-3 first:pt-0 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-white">{fam.title}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        mastered ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {brief.statusLabel} · {masteryPct}% Mastery
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDrillConcept(fam.conceptId)}
                    className="text-xs text-emerald-300 hover:text-emerald-200 font-medium"
                  >
                    Drill Fresh Variation →
                  </button>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  <MathInlineText text={brief.plainEnglish} />
                </p>
                <div className="text-xs font-mono text-sky-200">
                  <MathInlineText text={brief.formula} />
                </div>
                <p
                  data-testid={`playbook-live-example-${fam.conceptId}`}
                  className="text-xs text-[var(--text-muted)] leading-relaxed"
                >
                  <strong className="text-emerald-300 font-medium">Live Example: </strong>
                  <MathInlineText text={brief.liveExample.prompt} />
                  {' → '}
                  <span className="font-mono text-emerald-200">
                    <MathInlineText text={brief.liveExample.canonicalAnswer} />
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
});

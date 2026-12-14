import { memo, useEffect, useMemo, useState } from 'react';
import { RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import type { GuidedStageLessonSpec } from '../../data/courses/probability/cramLessonsData';
import { loadCramBktStore } from '../../utils/math/cramBktMastery';
import {
  buildDynamicConceptBrief,
  getBktOrderedStageConcepts,
} from '../../utils/math/dynamicTeachingEngine';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';

interface CramFormulaDecoderStepProps {
  readonly lesson: GuidedStageLessonSpec;
}

export const CramFormulaDecoderStep = memo(function CramFormulaDecoderStep({
  lesson,
}: CramFormulaDecoderStepProps) {
  const [bktStore, setBktStore] = useState(() => loadCramBktStore());
  const [activeTokenIdx, setActiveTokenIdx] = useState(0);
  const [selectedConceptId, setSelectedConceptId] = useState<string | null>(null);
  const [exampleNonce, setExampleNonce] = useState(() => (Date.now() % 9000) + 23);

  useEffect(() => {
    setBktStore(loadCramBktStore());
    setActiveTokenIdx(0);
    setSelectedConceptId(null);
    setExampleNonce((n) => ((n * 19 + 11) % 9000) + 17);
  }, [lesson.stageId]);

  const orderedConcepts = useMemo(
    () => getBktOrderedStageConcepts(lesson.stageId, bktStore),
    [lesson.stageId, bktStore]
  );

  const activeConceptEntry = useMemo(() => {
    if (orderedConcepts.length === 0) return null;
    if (selectedConceptId) {
      return orderedConcepts.find((c) => c.family.conceptId === selectedConceptId) ?? orderedConcepts[0];
    }
    return orderedConcepts[0];
  }, [orderedConcepts, selectedConceptId]);

  const liveBrief = useMemo(() => {
    if (!activeConceptEntry) return null;
    return buildDynamicConceptBrief({
      family: activeConceptEntry.family,
      bktRecord: activeConceptEntry.record,
      reason: 'review',
      seed: exampleNonce,
    });
  }, [activeConceptEntry, exampleNonce]);

  const activeToken = lesson.decoderTokens[activeTokenIdx] ?? lesson.decoderTokens[0];

  return (
    <div data-testid="cram-formula-decoder-step" className="rounded-xl bg-[var(--surface-elevated)] p-5 space-y-5">
      {/* Core Stage Formula + Clickable Symbol Decoder */}
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="text-xs font-mono uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Interactive Formula Decoder — Click Any Symbol</span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Tap each symbol to decode its plain-English role, then switch concepts below to inspect every stage formula with live numbers.
          </p>
        </div>

        <div className="px-4 py-3 rounded-lg bg-[var(--surface-panel)] text-base overflow-x-auto">
          <MathFormula formulaId={lesson.formulaId} expression={lesson.formulaFallback} displayMode />
        </div>

        <div className="flex flex-wrap gap-2">
          {lesson.decoderTokens.map((tok, idx) => (
            <button
              key={tok.symbol}
              type="button"
              onClick={() => setActiveTokenIdx(idx)}
              className={`px-3 py-1.5 rounded-md font-mono text-xs border transition-all ${
                activeTokenIdx === idx
                  ? 'bg-white/[0.12] border-[var(--course-accent)] text-white'
                  : 'bg-white/[0.03] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.07]'
              }`}
            >
              <MathInlineText text={tok.symbol} />
            </button>
          ))}
        </div>

        {activeToken && (
          <div key={activeToken.symbol} className="animate-pop rounded-lg bg-[var(--surface-panel)] p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/[0.08] text-white">
                <MathInlineText text={activeToken.symbol} />
              </span>
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                <MathInlineText text={activeToken.label} />
              </span>
            </div>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              <MathInlineText text={activeToken.meaning} />
            </p>
            <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Exam Trap:</strong> <MathInlineText text={activeToken.examTrap} />
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Live Multi-Concept Formula & Plug-In Walkthrough */}
      {orderedConcepts.length > 0 && liveBrief && activeConceptEntry && (
        <div
          data-testid="decoder-live-walkthrough"
          className="pt-4 border-t border-[var(--border-subtle)] space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-300">
              All Stage {lesson.stageNumber} Concepts · Live Plug-In Numbers
            </div>
            <button
              type="button"
              data-testid="decoder-fresh-numbers-btn"
              onClick={() => setExampleNonce((n) => n + 1)}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Fresh Numbers</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {orderedConcepts.map((entry) => {
              const isSelected = entry.family.conceptId === activeConceptEntry.family.conceptId;
              return (
                <button
                  key={entry.family.conceptId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedConceptId(entry.family.conceptId)}
                  className={`px-2.5 py-1 rounded-md text-xs border inline-flex items-center gap-1.5 transition-colors ${
                    isSelected
                      ? 'bg-white/[0.12] border-[var(--course-accent)] text-white font-medium'
                      : 'bg-white/[0.03] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.07]'
                  }`}
                >
                  <span>{entry.family.shortTag}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      entry.mastered ? 'text-emerald-300' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {entry.masteryPct}%
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <span className="text-sm font-semibold text-white">{activeConceptEntry.family.title}</span>
              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                {liveBrief.statusLabel} · Mastery {liveBrief.masteryPct}%
              </span>
            </div>

            <p className="text-xs text-sky-200/90 leading-relaxed">
              <MathInlineText text={liveBrief.adaptiveCoachNote} />
            </p>

            <div className="font-mono text-[13px] text-white bg-black/25 rounded-md px-3 py-2 overflow-x-auto">
              <MathInlineText text={liveBrief.formula} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {liveBrief.symbolGlossary.map((item) => (
                <div key={item.symbol} className="pl-2.5 border-l border-white/[0.14] space-y-0.5 min-w-0">
                  <div className="font-mono text-xs font-semibold text-emerald-200">{item.symbol}</div>
                  <div className="text-xs text-[var(--text-secondary)] leading-snug">
                    <MathInlineText text={item.meaning} />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2 text-xs">
              <div className="font-mono uppercase tracking-wider text-[11px] text-emerald-300">
                Live Worked Plug-In
              </div>
              <p data-testid="decoder-live-example-prompt" className="text-[var(--text-primary)] leading-relaxed">
                <MathInlineText text={liveBrief.liveExample.prompt} />
              </p>
              <ol className="list-decimal pl-5 space-y-1 text-[var(--text-secondary)]">
                {liveBrief.liveExample.steps.map((step, i) => (
                  <li key={i} className="leading-relaxed">
                    <MathInlineText text={step} />
                  </li>
                ))}
              </ol>
              <div className="font-mono text-emerald-300">
                Result: <MathInlineText text={liveBrief.liveExample.canonicalAnswer} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

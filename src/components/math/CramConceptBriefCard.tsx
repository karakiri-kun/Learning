import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  createInitialConceptBkt,
  type ConceptBktRecord,
} from '../../utils/math/cramBktMastery';
import type { ProceduralConceptFamily } from '../../utils/math/cramGenerators';
import { buildDynamicConceptBrief } from '../../utils/math/dynamicTeachingEngine';
import { MathInlineText } from './MathInlineText';

interface CramConceptBriefCardProps {
  family: ProceduralConceptFamily;
  reason: 'first-intro' | 'struggle-remediation' | 'review';
  pMasteryPct: number;
  bktRecord?: ConceptBktRecord;
  recentMisconception?: string | null;
  onReadyToDrill: () => void;
}

export const CramConceptBriefCard = memo(function CramConceptBriefCard({
  family,
  reason,
  pMasteryPct,
  bktRecord,
  recentMisconception,
  onReadyToDrill,
}: CramConceptBriefCardProps) {
  const [exampleNonce, setExampleNonce] = useState(() => (Date.now() % 9000) + 11);

  useEffect(() => {
    setExampleNonce((n) => ((n * 17 + 13) % 9000) + 11);
  }, [family.conceptId]);

  const effectiveRecord = useMemo<ConceptBktRecord>(
    () =>
      bktRecord ?? {
        ...createInitialConceptBkt(family.conceptId, family.stageId),
        pMastery: Math.max(0.05, Math.min(0.99, pMasteryPct / 100)),
      },
    [bktRecord, family.conceptId, family.stageId, pMasteryPct]
  );

  const brief = useMemo(
    () =>
      buildDynamicConceptBrief({
        family,
        bktRecord: effectiveRecord,
        reason,
        seed: exampleNonce,
        recentMisconception,
      }),
    [effectiveRecord, exampleNonce, family, reason, recentMisconception]
  );

  const isRemediation = brief.mode === 'remediation';

  return (
    <div
      data-testid="cram-concept-brief-card"
      className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden"
    >
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div
          className={`text-xs font-mono font-medium inline-flex items-center gap-1.5 ${
            isRemediation ? 'text-amber-300' : 'text-emerald-300'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{brief.statusLabel} · Live Concept Brief</span>
        </div>
        <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
          BKT {brief.masteryPct}% · #{brief.liveExample.seed % 10000}
        </span>
      </div>

      <div className="space-y-2">
        <h4 className="text-base font-semibold text-white">{family.title}</h4>
        <p
          data-testid="brief-adaptive-coach-note"
          className={`text-xs leading-relaxed rounded-md px-3 py-2 border ${
            isRemediation
              ? 'bg-amber-500/10 border-amber-500/25 text-amber-100'
              : 'bg-sky-500/10 border-sky-500/25 text-sky-100'
          }`}
        >
          <MathInlineText text={brief.adaptiveCoachNote} />
        </p>
        <p className="text-[14px] text-[var(--text-primary)] leading-relaxed">
          <MathInlineText text={brief.plainEnglish} />
        </p>
      </div>

      {/* Formula + Plain-English Symbol Glossary */}
      <div className="rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-3.5 space-y-3 min-w-0">
        <div className="space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
            Exact Formula &amp; Variable Definitions
          </div>
          <div className="font-mono text-[13.5px] text-white break-words">
            <MathInlineText text={brief.formula} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
          {brief.symbolGlossary.map((item) => (
            <div
              key={item.symbol}
              className="space-y-0.5 pl-2.5 border-l border-white/[0.14] min-w-0"
            >
              <div className="font-mono text-xs font-semibold text-emerald-200 break-words">
                {item.symbol}
              </div>
              <div className="text-xs text-[var(--text-secondary)] leading-snug">
                <MathInlineText text={item.meaning} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Parameterized Worked Example */}
      <div className="rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-3.5 space-y-2.5 text-[13px] leading-relaxed">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
            Live Worked Example (Tier {brief.liveExample.tier})
          </span>
          <button
            type="button"
            data-testid="brief-fresh-example-btn"
            onClick={() => setExampleNonce((n) => n + 1)}
            className="px-2 py-0.5 rounded text-xs font-medium text-emerald-300 hover:text-emerald-200 hover:bg-white/[0.06] inline-flex items-center gap-1 transition-colors"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Fresh Example</span>
          </button>
        </div>

        <p data-testid="brief-live-example-prompt" className="text-[var(--text-primary)] font-medium">
          <MathInlineText text={brief.liveExample.prompt} />
        </p>

        <ol
          data-testid="brief-live-example-steps"
          className="list-decimal pl-5 space-y-1 text-xs text-[var(--text-secondary)]"
        >
          {brief.liveExample.steps.map((step, idx) => (
            <li key={idx}>
              <MathInlineText text={step} />
            </li>
          ))}
        </ol>

        <div className="text-xs font-mono text-emerald-300 pt-1 border-t border-[var(--border-subtle)]">
          Result: <MathInlineText text={brief.liveExample.canonicalAnswer} />
        </div>
      </div>

      {/* Live Distractor Trap Spotlight */}
      <div
        data-testid="brief-trap-spotlight"
        className="rounded-md bg-amber-500/10 border border-amber-500/25 p-3 text-xs text-amber-100 flex items-start gap-2 leading-relaxed"
      >
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <div>
            <strong className="font-semibold text-amber-200">Live Distractor Trap: </strong>
            <MathInlineText text={brief.trapSpotlight.diagnosticBug} />
          </div>
          <div className="text-amber-200/80">
            <strong className="font-semibold text-amber-200">Rule of Thumb: </strong>
            <MathInlineText text={brief.trapSpotlight.examTrap} />
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          data-testid="cram-concept-brief-continue-btn"
          onClick={onReadyToDrill}
          style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
          className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5"
        >
          <span>Got It — Generate Fresh Problem</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});

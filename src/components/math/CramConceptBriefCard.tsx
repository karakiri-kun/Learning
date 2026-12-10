import { memo } from 'react';
import { ArrowRight, BookOpen, ShieldAlert } from 'lucide-react';
import type { ProceduralConceptFamily } from '../../utils/math/cramGenerators';
import { MathInlineText } from './MathInlineText';

interface CramConceptBriefCardProps {
  family: ProceduralConceptFamily;
  reason: 'first-intro' | 'struggle-remediation' | 'review';
  pMasteryPct: number;
  onReadyToDrill: () => void;
}

export const CramConceptBriefCard = memo(function CramConceptBriefCard({
  family,
  reason,
  pMasteryPct,
  onReadyToDrill,
}: CramConceptBriefCardProps) {
  const { lesson } = family;

  const kicker =
    reason === 'struggle-remediation'
      ? 'Quick Reset · Missed 2 in a Row — Review Before Fresh Variation'
      : reason === 'first-intro'
        ? 'Teach First · 20-Second Concept Guide Before Your First Rep'
        : 'Concept Refresher · Plain-English Guide';

  return (
    <div
      data-testid="cram-concept-brief-card"
      className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden"
    >
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div
          className={`text-xs font-mono font-medium inline-flex items-center gap-1.5 ${
            reason === 'struggle-remediation' ? 'text-amber-300' : 'text-emerald-300'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{kicker}</span>
        </div>
        <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
          Current mastery {pMasteryPct}%
        </span>
      </div>

      <div className="space-y-2">
        <h4 className="text-base font-semibold text-white">{family.title}</h4>
        <p className="text-[14px] text-[var(--text-primary)] leading-relaxed">
          <MathInlineText text={lesson.plainEnglish} />
        </p>
      </div>

      {/* Formula + Plain-English Symbol Glossary */}
      <div className="rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-3.5 space-y-3 min-w-0">
        <div className="space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
            Exact Formula &amp; Variable Definitions
          </div>
          <div className="font-mono text-[13.5px] text-white break-words">
            <MathInlineText text={lesson.formula} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
          {lesson.symbolGlossary.map((item) => (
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

      {/* Concrete Worked Mini-Example */}
      <div className="space-y-1 text-[13px] leading-relaxed">
        <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
          Concrete Example With Numbers
        </div>
        <p className="text-[var(--text-secondary)]">
          <MathInlineText text={lesson.workedExample} />
        </p>
      </div>

      {/* #1 Exam Trap */}
      <div className="rounded-md bg-amber-500/10 border border-amber-500/25 p-3 text-xs text-amber-100 flex items-start gap-2 leading-relaxed">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <span className="min-w-0">
          <strong className="font-semibold text-amber-200">Watch out for this trap: </strong>
          <MathInlineText text={lesson.examTrap} />
        </span>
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

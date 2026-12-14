import { memo } from 'react';
import { BookOpen } from 'lucide-react';
import { getConceptFamilyById } from '../../utils/math/cramGenerators';
import { MathInlineText } from './MathInlineText';

interface CramPredictConceptMicroCardProps {
  readonly conceptId: string | null | undefined;
}

/**
 * 10-second ConceptBrief micro-card shown immediately BEFORE Step 1's BKT-scored Predict MCQ.
 * Strictly follows Plain English → Concrete Numbers → Exact Formula + Full Symbol Legend
 * so learners never hit raw symbols before intuition.
 */
export const CramPredictConceptMicroCard = memo(function CramPredictConceptMicroCard({
  conceptId,
}: CramPredictConceptMicroCardProps) {
  const family = conceptId ? getConceptFamilyById(conceptId) : undefined;
  if (!family) return null;

  return (
    <div
      data-testid="cram-predict-concept-microcard"
      className="rounded-lg border border-sky-400/25 bg-sky-500/[0.05] px-3.5 py-3 space-y-2 text-xs"
    >
      <div className="font-mono text-[10.5px] uppercase tracking-wider text-sky-300 font-semibold inline-flex items-center gap-1.5">
        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
        <span>10-Second Concept Brief · {family.title}</span>
      </div>

      {/* 1. Plain English First */}
      <p className="text-[var(--text-primary)] leading-relaxed">
        <MathInlineText text={family.lesson.plainEnglish} />
      </p>

      {/* 2. Concrete Numerical Anchor */}
      {family.lesson.workedExample && (
        <p className="text-[11.5px] text-emerald-200/90 bg-emerald-500/[0.07] border border-emerald-400/20 rounded-md px-2.5 py-1.5 leading-relaxed">
          <strong className="font-mono text-[10.5px] uppercase tracking-wider text-emerald-300 mr-1.5">
            Example:
          </strong>
          <MathInlineText text={family.lesson.workedExample} />
        </p>
      )}

      {/* 3. Exact Formula + Full Symbol Glossary (no truncation) */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <span className="font-mono text-[11px] text-amber-200/95 bg-black/25 px-2 py-0.5 rounded border border-white/[0.08]">
          <MathInlineText text={family.lesson.formula} />
        </span>
      </div>
      {family.lesson.symbolGlossary.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
          {family.lesson.symbolGlossary.map((g) => (
            <span key={g.symbol}>
              <strong className="font-mono text-white">{g.symbol}</strong>: {g.meaning}
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

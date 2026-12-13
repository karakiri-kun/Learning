import { memo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { MathModuleSpec } from '../../types/course';
import { getMathTopicIntuition } from '../../utils/math/mathTopicIntuition';
import { stripDirectionalVisualCue } from './mathLessonFlow';
import { MathInlineText } from './MathInlineText';

type PrimerLens = 'example' | 'idea' | 'symbols';

interface MathTopicPrimerCardProps {
  module: MathModuleSpec;
  defaultOpen?: boolean;
}

/**
 * Focused 3-lens concept drawer inside Problem Lab: renders one lens at a time
 * (Worked Example, Core Idea, or Key Symbols) so learners never face a dense block.
 */
export const MathTopicPrimerCard = memo(function MathTopicPrimerCard({
  module,
}: MathTopicPrimerCardProps) {
  const [lens, setLens] = useState<PrimerLens>('example');
  const intuition = getMathTopicIntuition(module);

  return (
    <section
      data-testid="math-topic-primer-card"
      aria-label={`Concept helper for ${module.shortTitle}`}
      className="space-y-4 pt-1"
    >
      <div
        role="tablist"
        aria-label="Concept lens"
        className="flex items-center gap-4 border-b border-[var(--border-subtle)] pb-2 text-xs"
      >
        {(
          [
            { id: 'example', label: 'Worked Example' },
            { id: 'idea', label: 'Core Idea' },
            { id: 'symbols', label: 'Key Symbols' },
          ] as const
        ).map((tab) => {
          const isSelected = lens === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`primer-lens-${tab.id}`}
              onClick={() => setLens(tab.id)}
              style={isSelected ? { color: 'var(--course-accent)' } : undefined}
              className={`font-medium transition-colors whitespace-nowrap ${
                isSelected
                  ? 'font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {lens === 'example' && (
        <div
          data-testid="primer-pane-example"
          className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5 space-y-1.5"
        >
          <div className="text-xs sm:text-[13px] font-mono text-[var(--text-primary)] leading-relaxed">
            <MathInlineText text={intuition.workedRecipe.example} />
          </div>
          <div className="text-xs sm:text-[13px] font-mono font-semibold text-emerald-300">
            ⇒ <MathInlineText text={intuition.workedRecipe.result} />
          </div>
        </div>
      )}

      {lens === 'idea' && (
        <div data-testid="primer-pane-idea" className="space-y-3">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            <MathInlineText text={intuition.coreIdea} />
          </p>
          <p className="flex items-start gap-1.5 text-xs text-[var(--text-muted)]">
            <Sparkles
              className="w-3.5 h-3.5 shrink-0 mt-0.5"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span>
              <MathInlineText text={stripDirectionalVisualCue(intuition.visualPrompt)} />
            </span>
          </p>
        </div>
      )}

      {lens === 'symbols' && (
        <dl data-testid="primer-pane-symbols" className="space-y-2.5">
          {intuition.variables.map((v) => (
            <div key={v.symbol} className="text-xs leading-relaxed">
              <dt
                className="font-mono font-semibold inline mr-1.5"
                style={{ color: 'var(--course-accent)' }}
              >
                {v.symbol}
              </dt>
              <dd className="text-[var(--text-secondary)] inline">
                — <MathInlineText text={v.meaning} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
});

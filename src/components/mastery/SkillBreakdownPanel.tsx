import { memo } from 'react';
import { Code2 } from 'lucide-react';
import type { DrillSkillFocus } from '../../types/workbench';
import type { SKILL_FOCUS_META } from '../../data/masteryBank';
import type { computeSkillMasteryScore } from '../../utils/masteryEngine';

export interface SkillBreakdownItem {
  skill: Exclude<DrillSkillFocus, 'auto'>;
  meta: (typeof SKILL_FOCUS_META)[Exclude<DrillSkillFocus, 'auto'>];
  score: ReturnType<typeof computeSkillMasteryScore>;
}

interface SkillBreakdownPanelProps {
  items: SkillBreakdownItem[];
  onProveSkillInDrill: (skill: Exclude<DrillSkillFocus, 'auto'>) => void;
}

export const SkillBreakdownPanel = memo(function SkillBreakdownPanel({
  items,
  onProveSkillInDrill,
}: SkillBreakdownPanelProps) {
  if (items.length === 0) return null;

  return (
    <div
      aria-label="Skill Mastery Breakdown"
      className="p-3 rounded-md bg-surface-panel border border-subtle space-y-2"
    >
      <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-2">
        {items.map(({ skill, meta, score }) => {
          const barColor = score.isStaleReviewDue
            ? 'bg-amber-400'
            : score.effectivePct >= 90
              ? 'bg-emerald-400'
              : score.effectivePct >= 80
                ? 'bg-sky-300'
                : 'bg-[var(--course-accent)]';
          const statusNote = score.isStaleReviewDue
            ? 'Spaced review due'
            : score.cappedByMcOnly
              ? 'Pass 1 coding drill to reach >85%'
              : score.cappedByLowBreadth
                ? `Pass ${3 - score.distinctItemsPassed} more distinct check${3 - score.distinctItemsPassed === 1 ? '' : 's'}`
                : `${score.distinctItemsPassed} verified checks`;

          return (
            <div
              key={skill}
              className="p-2.5 rounded bg-surface-canvas border border-subtle space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-ink-primary truncate">{meta.shortLabel}</span>
                <span className="font-mono text-[11px] tabular-nums text-ink-primary shrink-0">
                  {score.effectivePct}%
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-surface-overlay overflow-hidden">
                <div className={`h-full transition-all ${barColor}`} style={{ width: `${score.effectivePct}%` }} />
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                <span className="truncate">{statusNote}</span>
                {score.cappedByMcOnly && (
                  <button
                    type="button"
                    onClick={() => onProveSkillInDrill(skill)}
                    className="text-[var(--course-accent)] hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Code2 className="w-3 h-3" aria-hidden="true" />
                    <span>Prove in Drill</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

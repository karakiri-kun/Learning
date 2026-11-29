import { Fragment, memo } from 'react';
import { ArrowRight, RotateCcw, Sparkles, X } from 'lucide-react';
import type {
  CurriculumUpgradeRecommendation,
  CurriculumUpgradeReport,
} from '../../types/workbench';

interface CurriculumUpgradeBannerProps {
  report: CurriculumUpgradeReport;
  onApplyRecommendation: (recommendation: CurriculumUpgradeRecommendation) => void;
  onDismiss: () => void;
}

function getKindBadge(kind: CurriculumUpgradeRecommendation['kind']): {
  label: string;
  className: string;
} {
  if (kind === 'redo-step') {
    return {
      label: 'Upgraded Step',
      className: 'bg-[#E05A2B]/15 text-[#F38C63] border-[#E05A2B]/35',
    };
  }
  if (kind === 'new-lesson') {
    return {
      label: 'New Lesson',
      className: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    };
  }
  return {
    label: 'New Concept',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  };
}

function renderInlineCodeText(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[11px] text-[#E6EAF2] bg-[#1F232C] border border-[#2C313E] px-1 py-0.5 rounded"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export const CurriculumUpgradeBanner = memo(function CurriculumUpgradeBanner({
  report,
  onApplyRecommendation,
  onDismiss,
}: CurriculumUpgradeBannerProps) {
  return (
    <section
      data-testid="curriculum-upgrade-banner"
      aria-label={report.headline}
      className="rounded-md bg-[#1B1E26] border border-[#E05A2B]/40 p-3.5 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#F38C63]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{report.headline}</span>
          </div>
          <p className="text-xs leading-relaxed text-[#B4BAC6]">
            {renderInlineCodeText(report.summary)}
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss curriculum upgrade notice"
          title="Dismiss"
          className="p-1 rounded-[4px] text-[#8B92A0] hover:text-white hover:bg-[#262A34] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {report.recommendations.length > 0 && (
        <ul className="space-y-2">
          {report.recommendations.map((rec) => {
            const badge = getKindBadge(rec.kind);
            const isRedo = rec.kind === 'redo-step';
            return (
              <li
                key={rec.id}
                className="rounded bg-[#14161B] border border-[#262A34] p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-xs font-semibold text-[#F3F4F6]">{rec.title}</span>
                  </div>
                  <p className="text-[11.5px] leading-relaxed text-[#9CA3AF]">
                    {renderInlineCodeText(rec.reason)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onApplyRecommendation(rec)}
                  className="px-2.5 py-1.5 text-[11.5px] font-semibold rounded-[4px] bg-[#242832] hover:bg-[#E05A2B] text-[#F3F4F6] hover:text-white border border-[#323846] hover:border-[#E05A2B] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  {isRedo ? (
                    <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>{rec.actionLabel}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
});

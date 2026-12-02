import { memo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Compass,
  Crosshair,
  HelpCircle,
  Loader2,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useActiveGuideState } from '../../context/activeGuideSlice';
import { pingGuideTarget } from '../../utils/guideSpotlight';
import type { GuideTone } from '../../utils/interactiveGuideEngine';

interface LiveGuideMissionCardProps {
  onOpenWalkthrough?: () => void;
}

function getToneIcon(tone: GuideTone) {
  switch (tone) {
    case 'running':
      return <Loader2 className="w-4 h-4 text-[#E05A2B] animate-spin shrink-0" aria-hidden="true" />;
    case 'compiler-error':
      return <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />;
    case 'check-fix':
      return <Wrench className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'celebrate':
    case 'complete':
      return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'mastery':
      return <BookOpenCheck className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />;
    case 'welcome':
      return <Sparkles className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />;
    default:
      return <Compass className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />;
  }
}

/**
 * Persistent Live Step-by-Step Guide Mission Card rendered inside the unified
 * Guide & AI Mentor drawer. Ensures the user always sees their 4-stage lesson
 * journey, current directive, spatial target locator, and 1-click next action
 * right inside the Guide & Mentor panel.
 */
export const LiveGuideMissionCard = memo(function LiveGuideMissionCard({
  onOpenWalkthrough,
}: LiveGuideMissionCardProps) {
  const { directive, isRunningRust, executeAction } = useActiveGuideState();
  const isRunAction = directive.primaryAction.kind === 'run-code';

  return (
    <section
      aria-label="Live step-by-step guide mission"
      data-testid="mentor-live-guide-card"
      className="p-3.5 rounded-md bg-[#1B1E26] border border-[#E05A2B]/45 space-y-3 min-w-0 overflow-hidden"
    >
      {/* Header Row: Stage Eyebrow + Where? + Interactive Tour */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          {getToneIcon(directive.tone)}
          <span className="text-[11px] font-mono font-semibold text-[#F38C63] truncate">
            {directive.stageLabel}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => pingGuideTarget(directive.highlightTarget, 1800)}
            title="Highlight where to look next on the screen"
            className="px-2 py-1 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#232733] hover:bg-[#2C3140] border border-[#323847] rounded-[4px] inline-flex items-center gap-1 transition-colors"
          >
            <Crosshair className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            <span>Where?</span>
          </button>
          {onOpenWalkthrough && (
            <button
              type="button"
              onClick={onOpenWalkthrough}
              title="Open 6-step interactive Workbench Tour"
              className="px-2 py-1 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#232733] hover:bg-[#2C3140] border border-[#323847] rounded-[4px] inline-flex items-center gap-1 transition-colors"
            >
              <HelpCircle className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
              <span>Tour</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Stage Lesson Journey Progress Rail */}
      <ol
        aria-label="Lesson mastery journey"
        className="grid grid-cols-4 gap-1.5 pt-0.5"
      >
        {directive.journey.map((stage) => {
          const isDone = stage.status === 'done';
          const isActive = stage.status === 'active';
          return (
            <li
              key={stage.id}
              className={`px-2 py-1.5 rounded-[4px] border text-[10.5px] font-mono flex flex-col justify-between gap-0.5 min-w-0 ${
                isDone
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                  : isActive
                    ? 'bg-[#262120] border-[#E05A2B]/65 text-white font-semibold'
                    : 'bg-[#15171D] border-[#262A34] text-[#7D8594]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="truncate">{stage.label}</span>
                {isDone && <Check className="w-2.5 h-2.5 shrink-0 text-emerald-400" aria-hidden="true" />}
              </div>
              <span className="text-[10px] opacity-85 truncate">
                {stage.detail || (isDone ? 'Done' : isActive ? 'Now' : 'Locked')}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Direct Second-Person Guide Copy */}
      <div className="space-y-1">
        <p className="text-[12.5px] font-semibold text-[#F5F7FA] leading-snug break-words">
          {directive.headline}
        </p>
        <p className="text-[11.5px] text-[#A6AEBC] leading-relaxed break-words">
          {directive.detail}
        </p>
      </div>

      {/* Primary Action CTA + Optional Secondary Action */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          disabled={isRunningRust}
          onClick={() => executeAction(directive.primaryAction)}
          className="flex-1 min-w-[140px] px-3 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-60 rounded-[4px] inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
        >
          {isRunAction ? (
            isRunningRust ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
            )
          ) : (
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{directive.primaryAction.label}</span>
        </button>

        {directive.secondaryAction &&
          directive.secondaryAction.kind !== 'open-mentor' && (
            <button
              type="button"
              onClick={() => executeAction(directive.secondaryAction!)}
              className="px-2.5 py-2 text-xs font-medium text-[#D4D9E2] hover:text-white bg-[#232732] hover:bg-[#2C3140] border border-[#343A48] rounded-[4px] transition-colors"
            >
              {directive.secondaryAction.label}
            </button>
          )}
      </div>
    </section>
  );
});

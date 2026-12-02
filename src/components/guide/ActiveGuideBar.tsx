import { memo, useEffect, useRef } from 'react';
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
  X,
} from 'lucide-react';
import { useActiveGuideState } from '../../context/activeGuideSlice';
import type { GuideTone } from '../../utils/interactiveGuideEngine';
import { pingGuideTarget } from '../../utils/guideSpotlight';

interface ActiveGuideBarProps {
  isVisible: boolean;
  isMentorOpen?: boolean;
  onToggleMentor?: () => void;
  onHide: () => void;
  onOpenWalkthrough: () => void;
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

export const ActiveGuideBar = memo(function ActiveGuideBar({
  isVisible,
  isMentorOpen = false,
  onToggleMentor,
  onHide,
  onOpenWalkthrough,
}: ActiveGuideBarProps) {
  const { directive, isRunningRust, executeAction } = useActiveGuideState();
  const prevDirectiveIdRef = useRef<string | null>(null);

  // When the learner advances to a new directive, fire a brief single-shot directional
  // highlight on the target pane/button so their eyes naturally follow the workflow.
  useEffect(() => {
    const prevId = prevDirectiveIdRef.current;
    prevDirectiveIdRef.current = directive.id;
    if (prevId !== null && prevId !== directive.id && directive.tone !== 'running') {
      pingGuideTarget(directive.highlightTarget, 1500);
    }
  }, [directive.id, directive.highlightTarget, directive.tone]);

  if (!isVisible) return null;

  const isRunAction = directive.primaryAction.kind === 'run-code';

  return (
    <section
      aria-label="Live Interactive Guide"
      data-testid="active-guide-bar"
      data-guide-target="guide-bar"
      className="shrink-0 bg-[#17191F] border-b border-[#262A33] px-3 sm:px-4 lg:px-5 py-1.5 sm:py-2"
    >
      <div className="flex items-center justify-between gap-3 min-w-0">
        {/* Left & Center: Conversational Live Guidance + 4-Stage Lesson Journey */}
        <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
          <div className="mt-0.5 sm:mt-0">{getToneIcon(directive.tone)}</div>

          <div className="min-w-0 flex-1">
            {/* Compact metadata + 4-stage lesson journey (desktop/tablet) */}
            <div className="hidden sm:flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] leading-tight mb-0.5">
              <span className="font-mono font-semibold text-[#E5E7EB] whitespace-nowrap">
                {directive.stageLabel}
              </span>
              <span aria-hidden="true" className="text-[#4B5263]">
                ·
              </span>
              <ol
                aria-label="Lesson mastery journey"
                className="flex items-center gap-1.5 font-mono text-[10.5px] whitespace-nowrap"
              >
                {directive.journey.map((stage, idx) => (
                  <li key={stage.id} className="flex items-center gap-1">
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-[#4B5263]">
                        →
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 ${
                        stage.status === 'done'
                          ? 'text-emerald-400'
                          : stage.status === 'active'
                            ? 'text-[#F3F4F6] font-semibold'
                            : 'text-[#737B8C]'
                      }`}
                    >
                      {stage.status === 'done' && (
                        <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{stage.label}</span>
                      {stage.detail && <span className="text-[10px] opacity-80">{stage.detail}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Active direct second-person coaching copy */}
            <div className="flex items-baseline gap-2 min-w-0">
              <p
                data-testid="active-guide-headline"
                className="text-[12.5px] sm:text-[13px] font-medium text-[#F3F4F6] truncate sm:shrink-0 leading-snug"
              >
                {directive.headline}
              </p>
              <span className="hidden lg:inline text-xs text-[#9CA3AF] truncate min-w-0">
                — {directive.detail}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Clear Primary Next Action + Secondary + Walkthrough + Dismiss */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {directive.secondaryAction && (
            <button
              type="button"
              onClick={() => executeAction(directive.secondaryAction!)}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#CBD1DC] hover:text-white bg-[#20232B] hover:bg-[#292D37] border border-[#2F3440] rounded-[4px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
            >
              <span>{directive.secondaryAction.label}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="active-guide-primary-btn"
            disabled={isRunningRust}
            onClick={() => executeAction(directive.primaryAction)}
            className="tactile-surface inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-60 rounded-[4px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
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

          <button
            type="button"
            data-testid="guide-locate-btn"
            onClick={() => pingGuideTarget(directive.highlightTarget, 1800)}
            title="Highlight where to look next on the screen"
            aria-label="Highlight next target area on screen"
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#AEB5C2] hover:text-white hover:bg-[#242832] rounded-[4px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">Where?</span>
          </button>

          <button
            type="button"
            data-testid="open-walkthrough-btn"
            onClick={onOpenWalkthrough}
            title="Open the interactive 6-step Workbench Tour"
            aria-label="Open interactive workbench walkthrough"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#AEB5C2] hover:text-white hover:bg-[#242832] rounded-[4px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Tour</span>
          </button>

          {onToggleMentor && (
            <button
              type="button"
              data-testid="guide-bar-mentor-btn"
              onClick={onToggleMentor}
              aria-expanded={isMentorOpen}
              title={
                isMentorOpen
                  ? 'Hide docked Guide & AI Mentor drawer'
                  : 'Open docked Guide & AI Mentor drawer for deeper coaching and Q&A'
              }
              className={`hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-[4px] border whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B] ${
                isMentorOpen
                  ? 'bg-[#282221] text-white border-[#E05A2B]/65'
                  : 'bg-[#20232B] hover:bg-[#292D37] text-[#CBD1DC] hover:text-white border-[#2F3440]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span>{isMentorOpen ? 'Mentor Open' : 'Ask Mentor'}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="hide-guide-bar-btn"
            onClick={onHide}
            title="Collapse top guide strip (always accessible inside Guide & Mentor)"
            aria-label="Hide live guide bar"
            className="p-1.5 text-[#7F8796] hover:text-[#ECEEF2] hover:bg-[#242832] rounded-[4px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
});

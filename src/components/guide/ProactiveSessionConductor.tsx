import { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Loader2,
  Lock,
  MessageSquare,
  Pause,
  Play,
  Sparkles,
  Timer,
  Wrench,
} from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { pingGuideTarget } from '../../utils/guideSpotlight';
import { formatSecondsClock } from '../../utils/studyPlannerEngine';
import type { GuideTone } from '../../utils/interactiveGuideEngine';
import type { LessonSpec, MiniTask } from '../../types/workbench';
import { UnifiedGuideChatSection } from './UnifiedGuideChatSection';

interface ProactiveSessionConductorProps {
  lesson: LessonSpec;
  activeStep: MiniTask | null;
}

function getToneIcon(tone: GuideTone) {
  switch (tone) {
    case 'running':
      return <Loader2 className="w-3.5 h-3.5 text-[#E05A2B] animate-spin shrink-0" aria-hidden="true" />;
    case 'compiler-error':
      return <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />;
    case 'check-fix':
      return <Wrench className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'celebrate':
    case 'complete':
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'mastery':
      return <BookOpenCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />;
    case 'welcome':
      return <Sparkles className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />;
    default:
      return <Compass className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />;
  }
}

/**
 * Always-on Proactive Session Conductor pinned at the top of the left rail.
 * Unifies Study Plan + Live Guide into one continuous "Do This Next" directive
 * with a single dominant primary action and an inline expandable Guide chat drawer
 * reachable from any view (Today, Study Plan, Roadmap, or Reference).
 */
export const ProactiveSessionConductor = memo(function ProactiveSessionConductor({
  lesson,
  activeStep,
}: ProactiveSessionConductorProps) {
  const hasStore = useHasWorkbenchStore();
  const [isChatOpen, setIsChatOpen] = useState(false);

  useEffect(() => {
    const onFocusGuide = () => {
      setIsChatOpen(true);
    };
    window.addEventListener('rbw:focus-unified-guide', onFocusGuide);
    return () => window.removeEventListener('rbw:focus-unified-guide', onFocusGuide);
  }, []);

  if (!hasStore) return null;

  const { directive, leftPaneTab, isRunningRust, planSummary, executeAction } =
    useActiveGuideState();

  const isRunAction = directive.primaryAction.kind === 'run-code';
  const isLaunchBlockAction = directive.primaryAction.kind === 'launch-next-block';
  const isPlanSetupFocused = leftPaneTab === 'plan' && !planSummary.isConfigured;

  const showQuietPlanStrip =
    planSummary.isConfigured &&
    planSummary.timerPhase === 'idle' &&
    Boolean(planSummary.nextTodayBlock) &&
    !isLaunchBlockAction;

  return (
    <section
      aria-label="Proactive Guide and Session Conductor"
      data-testid="proactive-session-conductor"
      data-guide-target="guide-bar"
      className="shrink-0 bg-[#191C24] border-b border-[#2B303D]"
    >
      <div className="px-3.5 py-2.5 space-y-2">
        {/* Row 1: Proactive Guide Context + Live Timer + Inline Ask Guide Toggle */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
            {getToneIcon(directive.tone)}
            <span className="font-semibold text-[#F3F4F6] whitespace-nowrap">Your Guide</span>
            <span aria-hidden="true" className="text-[#4B5263]">
              ·
            </span>
            <span className="font-mono text-[#E8916E] truncate">{directive.stageLabel}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {planSummary.timerPhase !== 'idle' && (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#261D1A] border border-[#E05A2B]/45 text-[11px] font-mono tabular-nums text-[#F8D0C0]">
                {planSummary.enforcementMode === 'strict' &&
                planSummary.timerPhase === 'focus' &&
                planSummary.timerIsRunning ? (
                  <Lock className="w-2.5 h-2.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
                ) : (
                  <Timer className="w-2.5 h-2.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
                )}
                <span>{formatSecondsClock(planSummary.timerRemainingSeconds)}</span>
                <button
                  type="button"
                  onClick={
                    planSummary.timerIsRunning
                      ? planSummary.onPauseTimer
                      : planSummary.onResumeTimer
                  }
                  aria-label={planSummary.timerIsRunning ? 'Pause sprint' : 'Resume sprint'}
                  className="p-0.5 rounded hover:bg-white/10 text-[#F3F4F6]"
                >
                  {planSummary.timerIsRunning ? (
                    <Pause className="w-2.5 h-2.5" aria-hidden="true" />
                  ) : (
                    <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => pingGuideTarget(directive.highlightTarget, 1600)}
              aria-label="Highlight next target"
              title="Highlight where to look or click next"
              className="p-1 text-[#9CA3AF] hover:text-white hover:bg-[#252A36] rounded-[4px] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="conductor-ask-guide-btn"
              aria-expanded={isChatOpen}
              onClick={() => setIsChatOpen((open) => !open)}
              title="Ask Your Rust Guide a question without leaving this view (Ctrl+Shift+M)"
              className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border inline-flex items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                isChatOpen
                  ? 'bg-[#28201E] text-white border-[#E05A2B]/65'
                  : 'bg-[#20242E] hover:bg-[#292E3B] text-[#DCE1EB] border-[#313746]'
              }`}
            >
              <MessageSquare className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span>Ask Guide</span>
              {isChatOpen ? (
                <ChevronUp className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Row 2: Crisp Proactive Directive */}
        <div className="space-y-0.5">
          <p className="text-[12.5px] font-semibold text-[#F5F7FA] leading-snug">
            {directive.headline}
          </p>
          <p className="text-[11.5px] text-[#A8B0BF] leading-snug line-clamp-2">
            {directive.detail}
          </p>
        </div>

        {/* Row 3: Single Dominant Primary CTA + Quiet Secondary Option */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            data-testid="conductor-primary-cta"
            disabled={isRunningRust && isRunAction}
            onClick={() => {
              executeAction(directive.primaryAction);
              pingGuideTarget(directive.highlightTarget, 1400);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] disabled:opacity-60 ${
              isPlanSetupFocused
                ? 'bg-[#232732] hover:bg-[#2E3442] text-[#F3F4F6] border border-[#353C4C]'
                : 'bg-[#E05A2B] hover:bg-[#EB6A3D] text-white'
            }`}
          >
            {isRunAction ? (
              isRunningRust ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
              )
            ) : isLaunchBlockAction ? (
              <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
            ) : (
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{directive.primaryAction.label}</span>
          </button>

          {directive.secondaryAction && (
            <button
              type="button"
              data-testid="conductor-secondary-cta"
              onClick={() => executeAction(directive.secondaryAction!)}
              className="px-2.5 py-1.5 text-xs font-medium text-[#D1D5DB] hover:text-white bg-[#20242E] hover:bg-[#292E3B] border border-[#303645] rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              {directive.secondaryAction.kind === 'open-plan' && (
                <CalendarClock className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              )}
              <span>{directive.secondaryAction.label}</span>
            </button>
          )}
        </div>

        {/* Quiet Active-Plan Context Strip when schedule is configured & timer idle */}
        {showQuietPlanStrip && planSummary.nextTodayBlock && (
          <div className="pt-1.5 border-t border-[#252A36] flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[#9BA3B0] truncate font-mono tabular-nums">
              Today&apos;s Plan: {planSummary.todayCompletedBlocks}/{planSummary.todayTotalBlocks}{' '}
              blocks · Next: {planSummary.nextTodayBlock.title} (
              {planSummary.nextTodayBlock.durationMinutes}m)
            </span>
            <button
              type="button"
              onClick={planSummary.onLaunchNextBlock}
              className="text-[#F38C63] hover:text-white font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              Start block →
            </button>
          </div>
        )}
      </div>

      {/* Inline Expandable Conversational Guide Drawer (available on every view!) */}
      {isChatOpen && (
        <div
          data-testid="conductor-inline-chat"
          className="border-t border-[#2A303E] bg-[#14171E] max-h-[380px] overflow-y-auto"
        >
          <UnifiedGuideChatSection
            lesson={lesson}
            activeStep={activeStep}
            compact
            onClose={() => setIsChatOpen(false)}
          />
        </div>
      )}
    </section>
  );
});

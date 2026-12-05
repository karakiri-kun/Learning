import { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Info,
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
import { useCourseHubState } from '../../context/courseHubContext';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
import { buildCalmGuidePresentation } from '../../utils/guideCalmCopy';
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
 * Calm, uncluttered Session Conductor pinned at the top of the left rail.
 * Shows one concise next-step headline + crisp action by default, while tucking
 * full micro-skill metrics, stage counts, and scheduled block info into an
 * on-demand Details drawer and inline Ask Guide chat.
 */
export const ProactiveSessionConductor = memo(function ProactiveSessionConductor({
  lesson,
  activeStep,
}: ProactiveSessionConductorProps) {
  const hasStore = useHasWorkbenchStore();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  useEffect(() => {
    const onFocusGuide = () => {
      setIsDetailsOpen(false);
      setIsChatOpen(true);
    };
    window.addEventListener('rbw:focus-unified-guide', onFocusGuide);
    return () => window.removeEventListener('rbw:focus-unified-guide', onFocusGuide);
  }, []);

  if (!hasStore) return null;

  const { activeCourseId } = useCourseHubState();
  const { directive, leftPaneTab, isRunningRust, planSummary, executeAction } =
    useActiveGuideState();

  const calm = buildCalmGuidePresentation({
    directive,
    leftPaneTab,
    lesson,
    planSummary,
  });
  const displayLessonNum = getCourseDisplayLessonNumber(lesson.id, activeCourseId);
  const contextLabel =
    activeCourseId === 'ieee754'
      ? calm.contextLabel.replace(`Lesson ${lesson.id}`, `Lesson ${displayLessonNum}`)
      : calm.contextLabel;

  const isRunAction = calm.primaryAction.kind === 'run-code';
  const isLaunchBlockAction = calm.primaryAction.kind === 'launch-next-block';
  const isBackToLessonAction = calm.primaryAction.kind === 'open-lesson-tab';

  return (
    <section
      aria-label="Proactive Guide and Session Conductor"
      data-testid="proactive-session-conductor"
      data-guide-target="guide-bar"
      className="shrink-0 bg-[#171A21] border-b border-[#262B36]"
    >
      <div className="px-3.5 py-2.5 space-y-2">
        {/* Row 1: Quiet Context Breadcrumb + Compact Utilities */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
            {getToneIcon(directive.tone)}
            <span className="font-semibold text-[#F3F4F6] whitespace-nowrap">Guide</span>
            <span aria-hidden="true" className="text-[#4B5263]">
              ·
            </span>
            <span className="font-mono text-[#E8916E] truncate">{contextLabel}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {planSummary.timerPhase !== 'idle' ? (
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
            ) : planSummary.isConfigured && leftPaneTab !== 'plan' ? (
              <button
                type="button"
                onClick={() => executeAction({ kind: 'open-plan', label: 'Study Plan' })}
                title="Open your Daily Study Plan"
                className="px-1.5 py-0.5 rounded-[4px] text-[11px] font-mono tabular-nums text-[#AEB6C4] hover:text-white hover:bg-[#222632] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <CalendarClock className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
                <span>
                  {planSummary.todayCompletedBlocks}/{planSummary.todayTotalBlocks}
                </span>
              </button>
            ) : null}

            <button
              type="button"
              data-testid="conductor-details-toggle"
              aria-expanded={isDetailsOpen}
              onClick={() => {
                setIsDetailsOpen((open) => !open);
                setIsChatOpen(false);
              }}
              title="Show progress breakdown and target details"
              className={`px-1.5 py-0.5 text-[11px] font-medium rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                isDetailsOpen
                  ? 'bg-[#242936] text-white'
                  : 'text-[#9BA3B0] hover:text-[#ECEEF2] hover:bg-[#222632]'
              }`}
            >
              <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="hidden @[360px]:inline">Details</span>
            </button>

            <button
              type="button"
              data-testid="conductor-ask-guide-btn"
              aria-expanded={isChatOpen}
              onClick={() => {
                setIsChatOpen((open) => !open);
                setIsDetailsOpen(false);
              }}
              title="Ask Your Rust Guide a question (Ctrl+Shift+M)"
              className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] border inline-flex items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                isChatOpen
                  ? 'bg-[#28201E] text-white border-[#E05A2B]/65'
                  : 'bg-[#1F232C] hover:bg-[#282D39] text-[#DCE1EB] border-[#2E3442]'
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

        {/* Row 2: Uncrushed Full-Width Headline + Clean Compact Action Bar */}
        <div className="flex flex-col gap-2 @[640px]:flex-row @[640px]:items-center @[640px]:justify-between">
          <p className="text-[13px] font-medium text-[#F5F7FA] leading-snug min-w-0">
            {calm.headline}
          </p>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="conductor-primary-cta"
              disabled={isRunningRust && isRunAction}
              onClick={() => {
                executeAction(calm.primaryAction);
                pingGuideTarget(directive.highlightTarget, 1400);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] disabled:opacity-60 ${
                isBackToLessonAction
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
              ) : isBackToLessonAction ? (
                <ArrowLeft className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{calm.primaryAction.label}</span>
            </button>

            {calm.secondaryAction && (
              <button
                type="button"
                data-testid="conductor-secondary-cta"
                onClick={() => executeAction(calm.secondaryAction!)}
                className="px-2.5 py-1.5 text-xs font-medium text-[#C4CAD6] hover:text-white bg-[#1E222B] hover:bg-[#272C38] border border-[#2D3340] rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <span>{calm.secondaryAction.label}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* On-Demand Progressive Disclosure Drawer: Detailed Breakdown & Target Spotlight */}
      {isDetailsOpen && (
        <div
          data-testid="conductor-details-drawer"
          className="px-3.5 py-2.5 border-t border-[#262B36] bg-[#13161C] space-y-2 text-xs"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-mono text-[11px] text-[#AEB6C4]">{calm.stageSummary}</span>
            <button
              type="button"
              onClick={() => pingGuideTarget(directive.highlightTarget, 1600)}
              className="text-[11px] font-medium text-[#E8916E] hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <Crosshair className="w-3 h-3" aria-hidden="true" />
              <span>Highlight target</span>
            </button>
          </div>
          {calm.detailText && (
            <p className="text-[11.5px] text-[#C4CAD6] leading-relaxed">{calm.detailText}</p>
          )}
          {calm.blockSummary && (
            <p className="text-[11px] text-[#8B92A0] border-t border-[#222631] pt-1.5">
              <span className="text-[#CBD1DC] font-medium">Next planned block: </span>
              {calm.blockSummary}
            </p>
          )}
        </div>
      )}

      {/* Inline Expandable Conversational Guide Drawer */}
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

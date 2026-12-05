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
import type { GuideAction, GuideTone } from '../../utils/interactiveGuideEngine';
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
 * Connected Session & Plan Conductor pinned at the top of the left rail.
 * Adapts to the active tab (Today's Lesson, Study Plan, 14-Lesson Roadmap, Mastery Checks, or Reference)
 * so the learner always knows:
 *   1. Where they are in the 14-lesson journey & today's study plan
 *   2. What is currently loaded in the right-hand Rust editor
 *   3. What single action to take next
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

  // Derive view-aware context when the user navigates to Plan, Roadmap (Courses), or Mastery Checks
  let effectiveStageLabel = directive.stageLabel;
  let effectiveHeadline = directive.headline;
  let effectiveDetail = directive.detail;
  let effectivePrimary: GuideAction = directive.primaryAction;
  let effectiveSecondary: GuideAction | undefined = directive.secondaryAction;

  const stepsStage = directive.journey.find((s) => s.id === 'guided');
  const predictStage = directive.journey.find((s) => s.id === 'predict');
  const drillStage = directive.journey.find((s) => s.id === 'drill');

  if (leftPaneTab === 'plan') {
    if (!planSummary.isConfigured) {
      effectiveStageLabel = `Daily Study Plan · Optional Setup`;
      effectiveHeadline = `Pick 1-click Fast-Track (120m/day) or your custom pace below — or return to Lesson ${lesson.id}.`;
      effectiveDetail = `Your schedule maps out all 14 lessons into daily focus blocks that check off automatically as you verify each step and Mastery Gate.`;
      effectivePrimary = { kind: 'open-lesson-tab', label: `Back to Lesson ${lesson.id}` };
      effectiveSecondary = undefined;
    } else if (planSummary.nextTodayBlock) {
      effectiveStageLabel = `Today's Block (${planSummary.todayCompletedBlocks}/${planSummary.todayTotalBlocks} verified) · ${planSummary.nextTodayBlock.title}`;
      effectiveHeadline = directive.headline;
      effectiveDetail = `${planSummary.nextTodayBlock.title} (${planSummary.nextTodayBlock.durationMinutes}m): ${planSummary.nextTodayBlock.subtitle}`;
      effectivePrimary = directive.primaryAction;
      effectiveSecondary = { kind: 'open-lesson-tab', label: `Back to Lesson ${lesson.id}` };
    }
  } else if (leftPaneTab === 'courses') {
    effectiveStageLabel = `14-Lesson Roadmap · Active: Lesson ${lesson.id}`;
    effectiveHeadline = `Currently on Lesson ${lesson.id}: "${lesson.title}" (Steps ${stepsStage?.detail ?? '0/3'} · Predict ${predictStage?.detail ?? '0/2'} · Drill ${drillStage?.detail ?? '0/1'}).`;
    effectiveDetail = `Lessons unlock sequentially—finish Lesson ${lesson.id}'s steps and mastery checks to unlock Lesson ${lesson.id + 1}.`;
    effectivePrimary = { kind: 'open-lesson-tab', label: `Resume Lesson ${lesson.id}` };
    effectiveSecondary = { kind: 'open-predict', label: `Open Mastery Checks`, lessonId: lesson.id };
  } else if (leftPaneTab === 'mastery') {
    effectiveStageLabel = `Lesson ${lesson.id} Mastery Checks · Predict ${predictStage?.detail ?? '0/2'} · Drill ${drillStage?.detail ?? '0/1'}`;
    effectiveHeadline = `Complete 2 Predict Output checks and 1 Coding Drill for Lesson ${lesson.id} to unlock Lesson ${lesson.id + 1}.`;
    effectiveDetail = `Use the Predict Output or Coding Drill tabs below—or run a 7-Round Exam across all formats.`;
    effectivePrimary = { kind: 'open-lesson-tab', label: `Back to Lesson ${lesson.id}` };
    effectiveSecondary = undefined;
  }

  const isRunAction = effectivePrimary.kind === 'run-code';
  const isLaunchBlockAction = effectivePrimary.kind === 'launch-next-block';
  const isBackToLessonAction = effectivePrimary.kind === 'open-lesson-tab';

  return (
    <section
      aria-label="Proactive Guide and Session Conductor"
      data-testid="proactive-session-conductor"
      data-guide-target="guide-bar"
      className="shrink-0 bg-[#181B23] border-b border-[#2A2F3C]"
    >
      <div className="px-3.5 py-2 space-y-1.5">
        {/* Row 1: Unified Journey Breadcrumb + Study Plan Pill + Ask Guide */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
            {getToneIcon(directive.tone)}
            <span className="font-semibold text-[#F3F4F6] whitespace-nowrap">Guide</span>
            <span aria-hidden="true" className="text-[#4B5263]">
              ·
            </span>
            <span className="font-mono text-[#E8916E] truncate">{effectiveStageLabel}</span>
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
                title="Open your Daily Study Plan & Focus Timer"
                className="px-1.5 py-0.5 rounded-[4px] bg-[#1E222D] hover:bg-[#272C3A] border border-[#2F3545] text-[10.5px] font-mono tabular-nums text-[#C4CAD6] hover:text-white inline-flex items-center gap-1 transition-colors"
              >
                <CalendarClock className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
                <span>
                  Plan {planSummary.todayCompletedBlocks}/{planSummary.todayTotalBlocks}
                </span>
              </button>
            ) : !planSummary.isConfigured && leftPaneTab !== 'plan' ? (
              <button
                type="button"
                onClick={() => executeAction({ kind: 'open-plan', label: 'Set Study Pace' })}
                title="Optional: set a daily study pace & focus timer"
                className="px-1.5 py-0.5 rounded-[4px] bg-[#1E222D] hover:bg-[#272C3A] border border-[#2F3545] text-[10.5px] text-[#AEB6C4] hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <CalendarClock className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
                <span className="hidden @[380px]:inline">Set daily pace</span>
              </button>
            ) : null}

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
              className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] border inline-flex items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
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

        {/* Row 2: Connected Directive + Single Next-Step Action on One Compact Row */}
        <div className="flex items-center justify-between gap-2.5 pt-0.5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#F5F7FA] leading-snug">
              {effectiveHeadline}
            </p>
            <p className="text-[11px] text-[#9BA3B0] leading-snug line-clamp-1 mt-0.5">
              {effectiveDetail}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="conductor-primary-cta"
              disabled={isRunningRust && isRunAction}
              onClick={() => {
                executeAction(effectivePrimary);
                pingGuideTarget(directive.highlightTarget, 1400);
              }}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] disabled:opacity-60 ${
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
              <span>{effectivePrimary.label}</span>
            </button>

            {effectiveSecondary && (
              <button
                type="button"
                data-testid="conductor-secondary-cta"
                onClick={() => executeAction(effectiveSecondary!)}
                className="hidden @[440px]:inline-flex px-2 py-1.5 text-xs font-medium text-[#D1D5DB] hover:text-white bg-[#20242E] hover:bg-[#292E3B] border border-[#303645] rounded-[4px] items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <span>{effectiveSecondary.label}</span>
              </button>
            )}
          </div>
        </div>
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

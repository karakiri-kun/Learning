import { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Info,
  Loader2,
  MessageSquare,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { useCourseHubState } from '../../context/courseHubContext';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
import { buildCalmGuidePresentation } from '../../utils/guideCalmCopy';
import { pingGuideTarget } from '../../utils/guideSpotlight';
import type { GuideTone } from '../../utils/interactiveGuideEngine';
import type { LessonSpec, MiniTask } from '../../types/workbench';
import { UnifiedGuideChatSection } from './UnifiedGuideChatSection';

interface ProactiveSessionConductorProps {
  lesson: LessonSpec;
  activeStep: MiniTask | null;
}

function getToneIcon(tone: GuideTone, accentColor: string) {
  switch (tone) {
    case 'running':
      return (
        <Loader2
          className="w-3.5 h-3.5 animate-spin shrink-0"
          style={{ color: accentColor }}
          aria-hidden="true"
        />
      );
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
      return (
        <Sparkles
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: accentColor }}
          aria-hidden="true"
        />
      );
    default:
      return (
        <Compass
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: accentColor }}
          aria-hidden="true"
        />
      );
  }
}

/**
 * Unified, slim 1-row full-width Proactive Guide bar for Rust and IEEE 754 code-lab courses.
 * Matches AppCourseConductor's exact geometry and restraint so every course shares one shell.
 */
export const ProactiveSessionConductor = memo(function ProactiveSessionConductor({
  lesson,
  activeStep,
}: ProactiveSessionConductorProps) {
  const hasStore = useHasWorkbenchStore();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [chatPrefill, setChatPrefill] = useState<{ text: string; seq: number } | null>(null);

  useEffect(() => {
    const onFocusGuide = (event: Event) => {
      const detail = (event as CustomEvent<{ prefill?: string } | undefined>).detail;
      if (detail?.prefill) {
        setChatPrefill({ text: detail.prefill, seq: Date.now() });
      }
      setIsDetailsOpen(false);
      setIsChatOpen(true);
    };
    window.addEventListener('rbw:focus-unified-guide', onFocusGuide);
    return () => window.removeEventListener('rbw:focus-unified-guide', onFocusGuide);
  }, []);

  if (!hasStore) return null;

  const { activeCourseId, activeCourse } = useCourseHubState();
  const { directive, leftPaneTab, planSummary, executeAction } =
    useActiveGuideState();

  const rawCalm = buildCalmGuidePresentation({
    directive,
    leftPaneTab,
    lesson,
    planSummary,
  });
  const normalizeIeeeCopy = (text: string): string =>
    activeCourseId === 'ieee754'
      ? text.replace(/\bLesson\s+(1[1-4])\b/g, (_m, n) => `Lesson ${getCourseDisplayLessonNumber(Number(n), 'ieee754')}`)
          .replace(/\bL(1[1-4])\b/g, (_m, n) => `L${getCourseDisplayLessonNumber(Number(n), 'ieee754')}`)
      : text;

  const calm = activeCourseId === 'ieee754'
    ? {
        ...rawCalm,
        contextLabel: normalizeIeeeCopy(rawCalm.contextLabel),
        headline: normalizeIeeeCopy(rawCalm.headline),
        detailText: normalizeIeeeCopy(rawCalm.detailText),
        primaryAction: {
          ...rawCalm.primaryAction,
          label: normalizeIeeeCopy(rawCalm.primaryAction.label),
        },
        secondaryAction: rawCalm.secondaryAction
          ? {
              ...rawCalm.secondaryAction,
              label: normalizeIeeeCopy(rawCalm.secondaryAction.label),
            }
          : undefined,
      }
    : rawCalm;
  const contextLabel = calm.contextLabel;

  const isRunAction = calm.primaryAction.kind === 'run-code';
  const isLaunchBlockAction = calm.primaryAction.kind === 'launch-next-block';
  const isBackToLessonAction = calm.primaryAction.kind === 'open-lesson-tab';

  // Keep strictly ONE dominant accent CTA on screen: when the editor already displays
  // the primary "Run with rustc" button, keep the Guide's action calm and unobtrusive.
  const useAccentFill = !isRunAction && !isBackToLessonAction;

  return (
    <section
      aria-label="Proactive Guide and Session Conductor"
      data-testid="proactive-session-conductor"
      data-guide-target="guide-bar"
      className="shrink-0 bg-[#13161D] border-b border-white/[0.07]"
    >
      <div
        className="h-[2px] w-full"
        style={{
          background: `linear-gradient(90deg, ${activeCourse.accentColor}, transparent 65%)`,
        }}
        aria-hidden="true"
      />

      <div className="min-h-[42px] px-4 lg:px-5 py-1.5 flex items-center justify-between gap-3 flex-wrap lg:flex-nowrap">
        {/* Left: Quiet Context + Crisp 1-Line Next Step */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 shrink-0 text-xs">
            {getToneIcon(directive.tone, activeCourse.accentColor)}
            <span className="font-semibold text-[#F5F7FA] whitespace-nowrap">Guide</span>
            <span aria-hidden="true" className="text-white/20">
              ·
            </span>
            <span className="text-[#9BA3B0] whitespace-nowrap hidden sm:inline">
              {contextLabel}
            </span>
          </div>

          <span aria-hidden="true" className="text-white/15 hidden sm:inline shrink-0">
            /
          </span>

          <p className="text-xs sm:text-[13px] text-[#DCE1EB] truncate min-w-0">{calm.headline}</p>
        </div>

        {/* Right: Non-Redundant Contextual Action + Quiet Details + Unified Ask Coach */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!isRunAction && (
            <button
              type="button"
              data-testid="conductor-primary-cta"
              onClick={() => {
                executeAction(calm.primaryAction);
                pingGuideTarget(directive.highlightTarget, 1400);
              }}
              style={useAccentFill ? { backgroundColor: activeCourse.accentColor } : undefined}
              className={`px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                useAccentFill
                  ? 'text-white font-semibold hover:brightness-110'
                  : 'text-[#DCE1EB] hover:text-white bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08]'
              }`}
            >
              {isLaunchBlockAction ? (
                <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
              ) : isBackToLessonAction ? (
                <ArrowLeft
                  className="w-3 h-3 shrink-0"
                  style={{ color: activeCourse.accentColor }}
                  aria-hidden="true"
                />
              ) : (
                <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>{calm.primaryAction.label}</span>
            </button>
          )}

          {calm.secondaryAction &&
            calm.secondaryAction.kind !== 'focus-editor' &&
            calm.secondaryAction.kind !== 'run-code' && (
              <button
                type="button"
                data-testid="conductor-secondary-cta"
                onClick={() => executeAction(calm.secondaryAction!)}
                className="hidden xl:inline-flex px-2 py-1 text-xs font-medium text-[#9BA3B0] hover:text-white hover:bg-white/[0.06] rounded-md items-center gap-1 whitespace-nowrap transition-colors"
              >
                <span>{calm.secondaryAction.label}</span>
              </button>
            )}

          <button
            type="button"
            data-testid="conductor-details-toggle"
            aria-expanded={isDetailsOpen}
            onClick={() => {
              setIsDetailsOpen((open) => !open);
              setIsChatOpen(false);
            }}
            title="Show progress breakdown and target details"
            className={`px-2 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
              isDetailsOpen
                ? 'bg-white/[0.09] text-white'
                : 'text-[#9BA3B0] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Details</span>
          </button>

          <button
            type="button"
            data-testid="conductor-ask-guide-btn"
            aria-expanded={isChatOpen}
            onClick={() => {
              setIsChatOpen((open) => !open);
              setIsDetailsOpen(false);
            }}
            title="Ask Coach a question (Ctrl+Shift+M)"
            className={`px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              isChatOpen
                ? 'bg-white/[0.1] text-white'
                : 'text-[#CBD1DC] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <MessageSquare
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: activeCourse.accentColor }}
              aria-hidden="true"
            />
            <span>Ask Coach</span>
            {isChatOpen ? (
              <ChevronUp className="w-3 h-3 shrink-0 text-[#8B92A0]" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3 shrink-0 text-[#8B92A0]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* On-Demand Progressive Disclosure Drawer: Detailed Breakdown & Target Spotlight */}
      {isDetailsOpen && (
        <div
          data-testid="conductor-details-drawer"
          className="px-4 lg:px-5 py-2.5 border-t border-white/[0.06] bg-[#101319] flex items-center justify-between gap-4 flex-wrap text-xs"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="text-[#9BA3B0]">{calm.stageSummary}</div>
            {calm.detailText && <p className="text-[#CBD1DC] leading-relaxed">{calm.detailText}</p>}
            {calm.blockSummary && (
              <p className="text-[11.5px] text-[#8B92A0]">
                <span className="text-[#CBD1DC] font-medium">Next planned block: </span>
                {calm.blockSummary}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => pingGuideTarget(directive.highlightTarget, 1600)}
            style={{ color: activeCourse.accentColor }}
            className="text-xs font-medium hover:brightness-125 inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Highlight target</span>
          </button>
        </div>
      )}

      {/* Inline Expandable Conversational Guide Drawer */}
      {isChatOpen && (
        <div
          data-testid="conductor-inline-chat"
          className="border-t border-white/[0.08] bg-[#101319] max-h-[380px] overflow-y-auto"
        >
          <UnifiedGuideChatSection
            lesson={lesson}
            activeStep={activeStep}
            compact
            prefillRequest={chatPrefill}
            onClose={() => setIsChatOpen(false)}
          />
        </div>
      )}
    </section>
  );
});

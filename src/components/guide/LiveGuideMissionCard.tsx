import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  HelpCircle,
  Loader2,
  MessageSquare,
  Play,
  Send,
  Sparkles,
  Square,
  Wrench,
} from 'lucide-react';
import { useActiveGuideState, useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { useMentorDrawerState, useMentorStream } from '../../context/WorkbenchContext';
import { pingGuideTarget } from '../../utils/guideSpotlight';
import type { GuideTone, LiveGuideDirective } from '../../utils/interactiveGuideEngine';
import { buildMentorQuickPrompts } from '../../utils/mentorEngine';
import { InlineFormattedText } from '../InlineFormattedText';

interface LiveGuideMissionCardProps {
  variant?: 'lesson' | 'drawer';
  onOpenWalkthrough?: () => void;
}

interface CompletedDirectiveCrumb {
  id: string;
  stageLabel: string;
  headline: string;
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
 * Inline "Ask Your Guide" coaching console embedded directly inside the Lesson Guide Card
 * so the learner can ask questions or click quick coaching nudges in-flow without opening a 4th panel.
 */
const InlineGuideAskConsole = memo(function InlineGuideAskConsole() {
  const {
    snapshot,
    nudge,
    messages,
    isLoading,
    error,
    onSendMessage,
    onCancel,
    onExecuteAction,
  } = useMentorDrawerState();
  const { mentorStreamingText: streamingText, mentorStatusText: statusText } = useMentorStream();
  const [question, setQuestion] = useState('');

  const quickPrompts = useMemo(() => buildMentorQuickPrompts(snapshot).slice(0, 3), [snapshot]);
  const latestAssistantMsg = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'mentor') return messages[i];
    }
    return null;
  }, [messages]);

  const handleSubmit = () => {
    const trimmed = question.trim();
    if (trimmed.length < 2 || isLoading) return;
    setQuestion('');
    onSendMessage(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      data-testid="inline-guide-ask-console"
      className="pt-2.5 mt-2.5 border-t border-[#2A2F3D] space-y-2.5"
    >
      {/* Quick coaching chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        {nudge && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onSendMessage(nudge.prompt)}
            className="px-2.5 py-1 text-[11px] font-medium text-[#F38C63] hover:text-white bg-[#261F1D] hover:bg-[#332723] border border-[#E05A2B]/45 rounded-[4px] inline-flex items-center gap-1 transition-colors"
          >
            <Compass className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[230px]">{nudge.headline}</span>
          </button>
        )}
        {quickPrompts.map((qp) => (
          <button
            key={qp.label}
            type="button"
            disabled={isLoading}
            onClick={() => onSendMessage(qp.prompt)}
            className="px-2.5 py-1 text-[11px] text-[#C4CBD8] hover:text-white bg-[#161920] hover:bg-[#222733] border border-[#2B313F] rounded-[4px] transition-colors"
          >
            {qp.label}
          </button>
        ))}
      </div>

      {/* Inline input row */}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask your Guide about this step or why Rust works this way..."
          aria-label="Ask your Rust Guide inline"
          className="flex-1 min-w-0 h-8 px-2.5 text-xs text-[#F3F4F6] placeholder-[#757E8F] bg-[#13151B] border border-[#2C3240] focus:border-[#E05A2B] rounded-[4px] focus:outline-none"
        />
        <button
          type="button"
          disabled={isLoading || question.trim().length < 2}
          onClick={handleSubmit}
          aria-label="Send question to your Guide"
          className="h-8 px-2.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:bg-[#262A34] disabled:text-[#6E7685] rounded-[4px] inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <Send className="w-3 h-3" aria-hidden="true" />
          <span>Ask</span>
        </button>
      </div>

      {/* Live streaming answer */}
      {isLoading && (
        <div className="p-2.5 rounded-[4px] bg-[#151820] border border-[#2B313F] space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#9BA3B0]">
            <span className="flex items-center gap-1.5 min-w-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span className="truncate">{statusText || 'Your Guide is thinking...'}</span>
            </span>
            <button
              type="button"
              onClick={onCancel}
              className="px-2 py-0.5 text-[10.5px] text-[#CFD4DF] hover:text-white bg-[#232732] border border-[#343A48] rounded-[4px] inline-flex items-center gap-1 shrink-0"
            >
              <Square className="w-2.5 h-2.5" aria-hidden="true" />
              <span>Stop</span>
            </button>
          </div>
          {streamingText && (
            <div className="text-xs text-[#D4D9E2] leading-relaxed whitespace-pre-wrap break-words">
              <InlineFormattedText text={streamingText} />
            </div>
          )}
        </div>
      )}

      {error && !isLoading && (
        <p className="text-[11.5px] text-rose-300 bg-rose-950/30 border border-rose-500/30 rounded-[4px] px-2.5 py-1.5">
          {error}
        </p>
      )}

      {/* Latest inline Guide response */}
      {!isLoading && latestAssistantMsg && (
        <div className="p-3 rounded-[4px] bg-[#151820] border border-[#2B313F] space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-[#F5F7FA]">
              {latestAssistantMsg.title || 'Guide Response'}
            </span>
            {latestAssistantMsg.specCitations && latestAssistantMsg.specCitations.length > 0 && (
              <span className="text-[10.5px] font-mono text-[#E8845F]">
                {latestAssistantMsg.specCitations.join(' · ')}
              </span>
            )}
          </div>
          <div className="text-xs text-[#D4D9E2] leading-relaxed space-y-1.5">
            {latestAssistantMsg.content.split(/\n{2,}/).map((para, idx) => (
              <p key={idx}>
                <InlineFormattedText text={para} />
              </p>
            ))}
          </div>
          {latestAssistantMsg.actions && latestAssistantMsg.actions.length > 0 && (
            <div className="pt-1.5 flex flex-wrap gap-1.5">
              {latestAssistantMsg.actions.map((act, idx) => (
                <button
                  key={`${latestAssistantMsg.id}-act-${idx}`}
                  type="button"
                  onClick={() => onExecuteAction(act)}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#F3F4F6] bg-[#202531] hover:bg-[#293040] border border-[#343C4F] rounded-[4px] inline-flex items-center gap-1 transition-colors"
                >
                  <span>{act.label}</span>
                  <ArrowUpRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

const LiveGuideMissionCardConnected = memo(function LiveGuideMissionCardConnected({
  variant = 'drawer',
  onOpenWalkthrough,
}: LiveGuideMissionCardProps) {
  const { directive, focalPane, isDesktop, isRunningRust, executeAction } = useActiveGuideState();
  const [recentCrumbs, setRecentCrumbs] = useState<CompletedDirectiveCrumb[]>([]);
  const [isAskOpen, setIsAskOpen] = useState<boolean>(false);
  const prevDirectiveRef = useRef<LiveGuideDirective | null>(null);

  useEffect(() => {
    const prev = prevDirectiveRef.current;
    if (prev && prev.id !== directive.id) {
      if (prev.tone !== 'running') {
        setRecentCrumbs((crumbs) => {
          const filtered = crumbs.filter((c) => c.id !== prev.id);
          return [
            ...filtered.slice(-1),
            {
              id: prev.id,
              stageLabel: prev.stageLabel,
              headline: prev.headline,
            },
          ];
        });
      }
      if (directive.tone !== 'running') {
        pingGuideTarget(directive.highlightTarget, 1600);
      }
    }
    prevDirectiveRef.current = directive;
  }, [directive]);

  const isRunAction = directive.primaryAction.kind === 'run-code';
  // When rendered inside the Lesson Pane on desktop and the Guide Baton has moved
  // into the Code Editor or Compiler Output, collapse into a calm baton-handoff strip
  // so there are never two competing Guide cards on screen at the same time.
  const isBatonInOtherPane =
    variant === 'lesson' && isDesktop && (focalPane === 'editor' || focalPane === 'output');

  return (
    <section
      aria-label="Live step-by-step guide mission"
      data-testid={variant === 'lesson' ? 'lesson-live-guide-card' : 'mentor-live-guide-card'}
      className="space-y-2.5 min-w-0 overflow-hidden"
    >
      {/* 4-Stage Lesson Journey Progress Rail */}
      <ol aria-label="Lesson mastery journey" className="grid grid-cols-4 gap-1.5">
        {directive.journey.map((stage) => {
          const isDone = stage.status === 'done';
          const isActive = stage.status === 'active';
          return (
            <li
              key={stage.id}
              className={`px-2 py-1.5 rounded-[4px] border text-[10.5px] font-mono flex flex-col justify-between gap-0.5 min-w-0 transition-colors ${
                isDone
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                  : isActive
                    ? 'bg-[#262120] border-[#E05A2B]/65 text-white font-semibold'
                    : 'bg-[#15171D] border-[#262A34] text-[#7D8594]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="truncate">{stage.label}</span>
                {isDone && (
                  <Check className="w-2.5 h-2.5 shrink-0 text-emerald-400" aria-hidden="true" />
                )}
              </div>
              <span className="text-[10px] opacity-85 truncate">
                {stage.detail || (isDone ? 'Done' : isActive ? 'Now' : 'Locked')}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Recent Completed Guide Step (Live Conversational Trail) */}
      {recentCrumbs.length > 0 && !isBatonInOtherPane && (
        <div
          aria-label="Recent guide steps"
          className="space-y-1 pl-2.5 border-l-2 border-emerald-500/35"
        >
          {recentCrumbs.map((crumb) => (
            <div
              key={crumb.id}
              className="flex items-start gap-1.5 text-[11px] text-[#8E96A6] leading-snug"
            >
              <CheckCircle2
                className="w-3.5 h-3.5 text-emerald-400/80 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="line-clamp-1">{crumb.headline}</span>
            </div>
          ))}
        </div>
      )}

      {/* Calm Baton Handoff Strip when Guide is actively coaching inside Editor or Output */}
      {isBatonInOtherPane ? (
        <div
          data-testid="guide-baton-handoff"
          className="px-3 py-2.5 rounded-md bg-[#181B22] border border-[#2B303D] space-y-1"
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex items-center justify-center w-5 h-5 rounded-full bg-[#2A201D] border border-[#E05A2B]/50 shrink-0">
                {getToneIcon(directive.tone)}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400 ring-1 ring-[#181B22]"
                />
              </span>
              <span className="text-xs font-medium text-[#E5E7EB] truncate">
                Your Guide is with you in the{' '}
                <strong className="text-[#F38C63] font-semibold">
                  {focalPane === 'editor' ? 'Code Editor' : 'Compiler Output'}
                </strong>{' '}
                →
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => pingGuideTarget(directive.highlightTarget, 1800)}
                className="px-2 py-1 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#232733] hover:bg-[#2C3140] border border-[#323847] rounded-[4px] inline-flex items-center gap-1 transition-colors"
              >
                <Crosshair className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>Spot</span>
              </button>
              <button
                type="button"
                aria-expanded={isAskOpen}
                onClick={() => setIsAskOpen((v) => !v)}
                className="px-2 py-1 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#232733] hover:bg-[#2C3140] border border-[#323847] rounded-[4px] inline-flex items-center gap-1 transition-colors"
              >
                <MessageSquare className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>Ask Guide</span>
              </button>
            </div>
          </div>

          {isAskOpen && <InlineGuideAskConsole />}
        </div>
      ) : (
        /* Full Active Conversational Guide Message Bubble */
        <div
          key={directive.id}
          className="p-3.5 rounded-md bg-[#1C1F28] border border-[#E05A2B]/55 space-y-2.5 animate-pop"
        >
          {/* Top Row: Live Guide Persona Badge + Spatial Locator + Inline Ask Toggle */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex items-center justify-center w-6 h-6 rounded-full bg-[#2A201D] border border-[#E05A2B]/50 shrink-0">
                {getToneIcon(directive.tone)}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#1C1F28]"
                />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#F3F4F6] leading-none">
                  Your Guide
                </div>
                <div className="text-[10.5px] font-mono text-[#F38C63] truncate mt-0.5">
                  {directive.stageLabel}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => pingGuideTarget(directive.highlightTarget, 1800)}
                title="Highlight where to click or look on the workbench"
                className="px-2 py-1 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#232733] hover:bg-[#2C3140] border border-[#323847] rounded-[4px] inline-flex items-center gap-1 transition-colors"
              >
                <Crosshair className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>Show me where</span>
              </button>
              {variant === 'lesson' && (
                <button
                  type="button"
                  aria-expanded={isAskOpen}
                  onClick={() => setIsAskOpen((v) => !v)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border inline-flex items-center gap-1 transition-colors ${
                    isAskOpen
                      ? 'bg-[#2C2320] text-white border-[#E05A2B]/65'
                      : 'text-[#CBD1DC] hover:text-white bg-[#232733] hover:bg-[#2C3140] border-[#323847]'
                  }`}
                >
                  <MessageSquare className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                  <span>Ask Guide</span>
                  {isAskOpen ? (
                    <ChevronUp className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3 h-3" aria-hidden="true" />
                  )}
                </button>
              )}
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

          {/* Direct Second-Person Conversational Copy */}
          <div className="space-y-1">
            <p className="text-[13px] font-semibold text-[#F5F7FA] leading-snug break-words">
              {directive.headline}
            </p>
            <p className="text-xs text-[#B4BCCB] leading-relaxed break-words">
              {directive.detail}
            </p>
          </div>

          {/* Primary Action CTA + Secondary Action */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={isRunningRust}
              onClick={() => {
                executeAction(directive.primaryAction);
                pingGuideTarget(directive.highlightTarget, 1400);
              }}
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

          {variant === 'lesson' && isAskOpen && <InlineGuideAskConsole />}
        </div>
      )}
    </section>
  );
});

export const LiveGuideMissionCard = memo(function LiveGuideMissionCard(
  props: LiveGuideMissionCardProps
) {
  const hasStore = useHasWorkbenchStore();
  if (!hasStore) return null;
  return <LiveGuideMissionCardConnected {...props} />;
});

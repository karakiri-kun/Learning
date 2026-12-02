import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Compass,
  Loader2,
  PanelTop,
  RefreshCw,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { SKILL_FOCUS_META } from '../data/masteryBank';
import { buildMentorQuickPrompts, type MentorAction } from '../utils/mentorEngine';
import { useMentorDrawerState, useMentorStream } from '../context/WorkbenchContext';
import { InlineFormattedText } from './InlineFormattedText';
import { LiveGuideMissionCard } from './guide/LiveGuideMissionCard';

interface MasteryMentorDrawerProps {
  isGuideStripVisible?: boolean;
  onToggleGuideStrip?: () => void;
  onOpenWalkthrough?: () => void;
}

export const MasteryMentorDrawer = memo(function MasteryMentorDrawer({
  isGuideStripVisible = true,
  onToggleGuideStrip,
  onOpenWalkthrough,
}: MasteryMentorDrawerProps) {
  const {
    isOpen,
    onClose,
    snapshot,
    nudge,
    messages,
    isLoading,
    error,
    lastFailedPrompt,
    onSendMessage,
    onCancel,
    onClearHistory,
    onRetry,
    onExecuteAction,
  } = useMentorDrawerState();
  const { mentorStreamingText: streamingText, mentorStatusText: statusText } = useMentorStream();
  const [input, setInput] = useState<string>('');
  const [executedActionKey, setExecutedActionKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const actionTimerRef = useRef<number | null>(null);

  const quickPrompts = useMemo(() => buildMentorQuickPrompts(snapshot), [snapshot]);

  const weakestLabel =
    snapshot.weakSkills.length > 0
      ? SKILL_FOCUS_META[snapshot.weakSkills[0]].shortLabel
      : null;

  useEffect(() => {
    if (!isOpen) return;
    const isDockedDesktop =
      typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches;
    if (isDockedDesktop) return;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      cancelAnimationFrame(frame);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [isOpen, messages.length, isLoading, streamingText]);

  useEffect(() => {
    return () => {
      if (actionTimerRef.current !== null) {
        window.clearTimeout(actionTimerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (trimmed.length < 2 || isLoading) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleTriggerAction = (action: MentorAction, key: string) => {
    onExecuteAction(action);
    setExecutedActionKey(key);
    if (actionTimerRef.current !== null) {
      window.clearTimeout(actionTimerRef.current);
    }
    actionTimerRef.current = window.setTimeout(() => {
      setExecutedActionKey(null);
    }, 1800);
    if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches) {
      onClose();
    }
  };

  return (
    <aside
      aria-label="Interactive Rust Guide"
      className="fixed top-12 right-0 bottom-0 z-40 w-[390px] max-w-[94vw] lg:static lg:top-auto lg:right-auto lg:bottom-auto lg:z-auto lg:w-full lg:max-w-none lg:h-full bg-[#15171B] border-l lg:border-l-0 border-[#2A2D34] shadow-2xl lg:shadow-none flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#2A2D34] bg-[#181A20] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
              />
              <h2 className="text-[14px] font-semibold text-[#F3F4F6] tracking-tight truncate">
                Your Rust Guide
              </h2>
            </div>
            <p className="text-[11px] text-[#8B92A0] truncate mt-0.5">
              Live step-by-step coach · Watching Lesson {snapshot.activeLessonId} in real time
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {onToggleGuideStrip && (
              <button
                type="button"
                onClick={onToggleGuideStrip}
                aria-pressed={isGuideStripVisible}
                title={
                  isGuideStripVisible
                    ? 'Hide compact top Guide strip when drawer is closed'
                    : 'Show compact top Guide strip when drawer is closed'
                }
                className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border inline-flex items-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                  isGuideStripVisible
                    ? 'bg-[#232732] text-[#ECEEF2] border-[#363C4B]'
                    : 'bg-[#1D2027] text-[#8B92A0] hover:text-white border-[#2B2F3A]'
                }`}
              >
                <PanelTop className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>Top bar</span>
              </button>
            )}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                aria-label="Clear guide conversation"
                title="Clear conversation history"
                className="p-1.5 text-[#8B92A0] hover:text-[#ECEEF2] hover:bg-[#23262F] rounded-[4px] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Minimize Guide drawer"
              title="Minimize to top Guide bar"
              className="p-1.5 text-[#8B92A0] hover:text-[#ECEEF2] hover:bg-[#23262F] rounded-[4px] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Clean Unboxed Live Progress Readout (Zero Pill Clutter) */}
        <div
          aria-label="Live learner progress telemetry"
          className="mt-2.5 pt-2 border-t border-[#23262E] flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono tabular-nums text-[#9BA3B0]"
        >
          <span>
            Lesson {snapshot.activeLessonId}/{snapshot.totalLessons}
          </span>
          <span aria-hidden="true" className="text-[#4B5260]">
            ·
          </span>
          <span>
            Tasks {snapshot.completedTaskCount}/{snapshot.totalTaskCount}
          </span>
          <span aria-hidden="true" className="text-[#4B5260]">
            ·
          </span>
          <span>
            Predict {snapshot.predictAccuracyPct !== null ? `${snapshot.predictAccuracyPct}%` : '—'}
          </span>
          {snapshot.solvedDrillCount > 0 && (
            <>
              <span aria-hidden="true" className="text-[#4B5260]">
                ·
              </span>
              <span>Drills {snapshot.solvedDrillCount}</span>
            </>
          )}
          {weakestLabel && (
            <>
              <span aria-hidden="true" className="text-[#4B5260]">
                ·
              </span>
              <span className="text-[#E8845F]">Focus: {weakestLabel}</span>
            </>
          )}
        </div>
      </div>

      {/* Scrollable Live Step-by-Step Guide + Coaching Transcript */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3.5 space-y-3.5">
        {/* Persistent Live Step-by-Step Guide Mission Card */}
        <LiveGuideMissionCard onOpenWalkthrough={onOpenWalkthrough} />

        {/* Proactive High-Signal Mastery Signal */}
        {nudge && (
          <section
            aria-label="Active mastery signal"
            className="p-3 rounded-md bg-[#1B1E25] border border-[#2D323D] space-y-2 min-w-0 overflow-hidden"
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-[#F3F4F6] leading-snug break-words">
                  {nudge.headline}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#9BA3B0] leading-relaxed break-words">
                  {nudge.detail}
                </p>
              </div>
              <Compass className="w-4 h-4 text-[#E05A2B] shrink-0 mt-0.5" aria-hidden="true" />
            </div>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onSendMessage(nudge.prompt)}
              className="w-full px-3 py-1.5 text-xs font-medium text-[#F5F7FA] bg-[#242832] hover:bg-[#2E3340] border border-[#363C4A] rounded-[4px] disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              <span>Walk me through this</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            </button>
          </section>
        )}

        {/* Quick Deep-Dive Prompts when no chat transcript is open yet */}
        {messages.length === 0 && !isLoading && (
          <div className="space-y-2 pt-1 border-t border-[#23262E]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#8B92A0]">
                Ask your Guide anything about this step:
              </p>
              <button
                type="button"
                onClick={() =>
                  onSendMessage(
                    'Assess my current progress, pinpoint my highest-leverage gap, and push me into my next concrete mastery challenge.'
                  )
                }
                className="text-[11px] font-semibold text-[#F38C63] hover:text-white inline-flex items-center gap-1 transition-colors"
              >
                <span>What next?</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1.5">
              {quickPrompts.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  onClick={() => onSendMessage(qp.prompt)}
                  className="w-full text-left px-3 py-2 text-xs text-[#D4D9E2] bg-[#1A1D24] hover:bg-[#222630] border border-[#292D37] rounded-[4px] transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  <span className="truncate">{qp.label}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#8B92A0] shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Conversation Transcript */}
        {messages.map((msg) =>
          msg.role === 'user' ? (
            <div key={msg.id} className="flex justify-end min-w-0">
              <div className="max-w-[88%] min-w-0 px-3 py-2 rounded-md bg-[#232732] border border-[#313746] text-xs text-[#F3F4F6] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                {msg.content}
              </div>
            </div>
          ) : (
            <article
              key={msg.id}
              className="p-3.5 rounded-md bg-[#191C22] border border-[#2A2E38] space-y-2.5 min-w-0 overflow-hidden"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 min-w-0">
                <h3 className="text-[13px] font-semibold text-[#F5F7FA] leading-snug break-words min-w-0">
                  {msg.title || 'Mastery Guidance'}
                </h3>
                {msg.specCitations && msg.specCitations.length > 0 && (
                  <span className="text-[11px] font-mono text-[#E8845F] break-words min-w-0 max-w-full">
                    {msg.specCitations.join(' · ')}
                  </span>
                )}
              </div>

              <div className="text-xs text-[#D4D9E2] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] space-y-2 min-w-0">
                {msg.content.split(/\n{2,}/).map((para, idx) => (
                  <p key={idx} className="min-w-0 break-words [overflow-wrap:anywhere]">
                    <InlineFormattedText text={para} />
                  </p>
                ))}
              </div>

              {/* Executable Workbench Actions */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="pt-2 border-t border-[#252933] space-y-1.5 min-w-0">
                  <p className="text-[11px] font-medium text-[#8B92A0]">Next moves</p>
                  <div className="space-y-1.5">
                    {msg.actions.map((action, idx) => {
                      const actionKey = `${msg.id}-act-${idx}`;
                      const wasTriggered = executedActionKey === actionKey;
                      return (
                        <button
                          key={actionKey}
                          type="button"
                          onClick={() => handleTriggerAction(action, actionKey)}
                          className="w-full text-left px-3 py-2 rounded-[4px] bg-[#20242D] hover:bg-[#282D38] border border-[#323847] hover:border-[#E05A2B]/60 transition-colors flex items-center justify-between gap-2 min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#F3F4F6] truncate">
                              {wasTriggered ? `${action.label} · Loaded` : action.label}
                            </div>
                            {action.reason && (
                              <div className="text-[11px] text-[#8B92A0] truncate">
                                {action.reason}
                              </div>
                            )}
                          </div>
                          <ArrowUpRight
                            className="w-3.5 h-3.5 text-[#E05A2B] shrink-0"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Follow-up Prompts */}
              {msg.followUpPrompts && msg.followUpPrompts.length > 0 && (
                <div className="pt-2 border-t border-[#252933] flex flex-wrap gap-1.5 min-w-0">
                  {msg.followUpPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isLoading}
                      onClick={() => onSendMessage(prompt)}
                      className="text-left px-2.5 py-1 text-[11px] text-[#B8C0CE] hover:text-white bg-[#15171C] hover:bg-[#222630] border border-[#2B303B] rounded-[4px] disabled:opacity-50 transition-colors min-w-0 max-w-full break-words focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </article>
          )
        )}

        {/* Live Streaming Response */}
        {isLoading && (
          <div className="p-3.5 rounded-md bg-[#191C22] border border-[#2A2E38] space-y-2 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#9BA3B0] min-w-0">
              <span className="flex items-center gap-1.5 min-w-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E05A2B] shrink-0" aria-hidden="true" />
                <span className="truncate">{statusText || 'Thinking through your progress...'}</span>
              </span>
              <button
                type="button"
                onClick={onCancel}
                className="px-2 py-0.5 text-[11px] text-[#CFD4DF] hover:text-white bg-[#232732] border border-[#343A48] rounded-[4px] flex items-center gap-1 shrink-0"
              >
                <Square className="w-2.5 h-2.5" aria-hidden="true" />
                <span>Stop</span>
              </button>
            </div>
            {streamingText && (
              <div className="text-xs text-[#D4D9E2] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] min-w-0">
                <InlineFormattedText text={streamingText} />
              </div>
            )}
          </div>
        )}

        {/* Honest Error Display with Retry */}
        {error && !isLoading && (
          <div
            role="alert"
            className="p-3 rounded-md bg-[#241719] border border-[#54292E] space-y-2 min-w-0 overflow-hidden"
          >
            <p className="text-xs text-[#F5B8BE] leading-relaxed break-words">{error}</p>
            {lastFailedPrompt && (
              <button
                type="button"
                onClick={onRetry}
                className="px-2.5 py-1 text-[11px] font-medium text-[#F5F7FA] bg-[#362024] hover:bg-[#46292E] border border-[#6A353C] rounded-[4px] inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        <div ref={transcriptEndRef} />
      </div>

      {/* Bottom Composer + Quick Context Row */}
      <div className="p-3 border-t border-[#2A2D34] bg-[#181A20] shrink-0 space-y-2">
        {messages.length > 0 && !isLoading && (
          <div className="flex flex-wrap items-center gap-1.5">
            {quickPrompts.map((qp) => (
              <button
                key={qp.label}
                type="button"
                onClick={() => onSendMessage(qp.prompt)}
                className="px-2.5 py-1 text-[11px] text-[#B8C0CE] hover:text-white bg-[#1D2028] hover:bg-[#262A35] border border-[#2D323E] rounded-[4px] transition-colors"
              >
                {qp.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Ask for guidance, an edge-case push, or a mastery check..."
            aria-label="Message your AI Rust Mentor"
            className="flex-1 resize-none px-3 py-2 text-xs text-[#F3F4F6] placeholder-[#6E7685] bg-[#111214] border border-[#2D313B] focus:border-[#E05A2B] rounded-[4px] focus:outline-none leading-relaxed"
          />
          <button
            type="button"
            disabled={isLoading || input.trim().length < 2}
            onClick={handleSubmit}
            aria-label="Send message to AI Mentor"
            className="h-[52px] px-3.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#C94D22] disabled:bg-[#2A2D35] disabled:text-[#6E7685] rounded-[4px] transition-colors flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
});

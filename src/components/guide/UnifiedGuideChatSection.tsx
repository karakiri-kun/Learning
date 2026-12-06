import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Compass,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useMentorDrawerState, useMentorStream } from '../../context/WorkbenchContext';
import type { LessonSpec, MiniTask } from '../../types/workbench';
import { buildMentorQuickPrompts, type MentorAction } from '../../utils/mentorEngine';
import { InlineFormattedText } from '../InlineFormattedText';

interface UnifiedGuideChatSectionProps {
  lesson: LessonSpec;
  activeStep: MiniTask | null;
  compact?: boolean;
  prefillRequest?: { text: string; seq: number } | null;
  onClose?: () => void;
}

/**
 * Unified Conversational Guide Stream & Prompt Composer embedded directly inside the
 * Guided Path so the lesson Guide and AI Mentor are one continuous conversational voice
 * (never a separate 4th panel on the right).
 */
export const UnifiedGuideChatSection = memo(function UnifiedGuideChatSection({
  lesson,
  activeStep,
  compact = false,
  prefillRequest = null,
  onClose,
}: UnifiedGuideChatSectionProps) {
  const {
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

  useEffect(() => {
    if (!prefillRequest?.text) return;
    setInput(prefillRequest.text);
    inputRef.current?.focus();
  }, [prefillRequest]);

  const quickPrompts = useMemo(() => buildMentorQuickPrompts(snapshot).slice(0, 3), [snapshot]);

  const stepWalkthroughPrompt = activeStep
    ? `Walk me through Lesson ${lesson.id} Step ${activeStep.stepNumber} ("${activeStep.title}") step by step without giving away the full answer prematurely.`
    : `Walk me through Lesson ${lesson.id} ("${lesson.title}") and tell me what to focus on first.`;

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
    window.setTimeout(() => {
      setExecutedActionKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  return (
    <section
      aria-label="Talk with Your Rust Guide"
      data-testid="unified-guide-chat-section"
      data-guide-target="mentor-btn"
      className={
        compact
          ? 'bg-[#14171E] overflow-hidden'
          : 'rounded-md bg-[#181B22] border border-[#2C3140] overflow-hidden'
      }
    >
      {/* Header */}
      <div className="px-3.5 py-2 bg-[#171A22] border-b border-[#252A36] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-[#F3F4F6] truncate">
              Talk with Your Guide
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              aria-label="Clear guide conversation"
              title="Clear conversation history"
              className="px-2 py-1 text-[11px] text-[#9CA3AF] hover:text-white hover:bg-[#252A36] rounded-[4px] inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Guide chat"
              title="Minimize Guide chat"
              className="p-1 text-[#9CA3AF] hover:text-white hover:bg-[#252A36] rounded-[4px] transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className={compact ? 'p-3 space-y-2.5' : 'p-3.5 space-y-3'}>
        {/* Proactive Mastery Signal Nudge */}
        {nudge && messages.length === 0 && (
          <div className="p-2.5 rounded-[4px] bg-[#1D202A] border border-[#303646] flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F3F4F6] truncate">
                {nudge.headline}
              </div>
              <p className="text-[11px] text-[#9BA3B0] line-clamp-1">{nudge.detail}</p>
            </div>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onSendMessage(nudge.prompt)}
              className="px-2.5 py-1 text-[11px] font-medium text-[#F5F7FA] bg-[#262B37] hover:bg-[#313847] border border-[#3B4254] rounded-[4px] whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors"
            >
              <span>Coach me</span>
              <ArrowUpRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Contextual 1-Click Coaching Prompts */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onSendMessage(stepWalkthroughPrompt)}
            className="px-2.5 py-1 text-[11px] font-medium text-[#F38C63] hover:text-white bg-[#261F1D] hover:bg-[#322723] border border-[#E05A2B]/45 rounded-[4px] inline-flex items-center gap-1 transition-colors"
          >
            <Compass className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
            <span>
              {activeStep
                ? `Walk me through Step ${activeStep.stepNumber}`
                : 'Walk me through this lesson'}
            </span>
          </button>
          {quickPrompts.map((qp) => (
            <button
              key={qp.label}
              type="button"
              disabled={isLoading}
              onClick={() => onSendMessage(qp.prompt)}
              className="px-2.5 py-1 text-[11px] text-[#C4CBD8] hover:text-white bg-[#14171E] hover:bg-[#222733] border border-[#2B313F] rounded-[4px] transition-colors"
            >
              {qp.label}
            </button>
          ))}
        </div>

        {/* Conversation Transcript */}
        {messages.length > 0 && (
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end min-w-0">
                  <div className="max-w-[88%] px-3 py-2 rounded-md bg-[#232732] border border-[#313746] text-xs text-[#F3F4F6] leading-relaxed whitespace-pre-wrap break-words">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <article
                  key={msg.id}
                  className="p-3 rounded-md bg-[#14171E] border border-[#292E3B] space-y-2 min-w-0"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#F5F7FA]">
                      {msg.title || 'Your Guide'}
                    </h3>
                    {msg.specCitations && msg.specCitations.length > 0 && (
                      <span className="text-[10.5px] font-mono text-[#E8845F]">
                        {msg.specCitations.join(' · ')}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-[#D4D9E2] leading-relaxed space-y-1.5">
                    {msg.content.split(/\n{2,}/).map((para, idx) => (
                      <p key={idx}>
                        <InlineFormattedText text={para} />
                      </p>
                    ))}
                  </div>

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="pt-1.5 border-t border-[#232834] flex flex-wrap gap-1.5">
                      {msg.actions.map((action, idx) => {
                        const actionKey = `${msg.id}-act-${idx}`;
                        const wasTriggered = executedActionKey === actionKey;
                        return (
                          <button
                            key={actionKey}
                            type="button"
                            onClick={() => handleTriggerAction(action, actionKey)}
                            className="px-2.5 py-1.5 rounded-[4px] bg-[#20242E] hover:bg-[#292E3B] border border-[#323847] hover:border-[#E05A2B]/60 text-xs font-medium text-[#F3F4F6] inline-flex items-center gap-1.5 transition-colors"
                          >
                            <span>{wasTriggered ? `${action.label} · Loaded` : action.label}</span>
                            <ArrowUpRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {msg.followUpPrompts && msg.followUpPrompts.length > 0 && (
                    <div className="pt-1.5 flex flex-wrap gap-1.5">
                      {msg.followUpPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={isLoading}
                          onClick={() => onSendMessage(prompt)}
                          className="px-2 py-1 text-[11px] text-[#B8C0CE] hover:text-white bg-[#181B22] hover:bg-[#232834] border border-[#2B303B] rounded-[4px] transition-colors"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              )
            )}
          </div>
        )}

        {/* Live Streaming Response */}
        {isLoading && (
          <div className="p-3 rounded-md bg-[#14171E] border border-[#292E3B] space-y-2">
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

        {/* Error Display */}
        {error && !isLoading && (
          <div
            role="alert"
            className="p-2.5 rounded-[4px] bg-[#241719] border border-[#54292E] flex items-center justify-between gap-2"
          >
            <p className="text-xs text-[#F5B8BE]">{error}</p>
            {lastFailedPrompt && (
              <button
                type="button"
                onClick={onRetry}
                className="px-2 py-1 text-[11px] font-medium text-[#F5F7FA] bg-[#362024] hover:bg-[#46292E] border border-[#6A353C] rounded-[4px] inline-flex items-center gap-1 shrink-0"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Always-Present Message Composer */}
        <div className="flex items-end gap-2 pt-1">
          <textarea
            id="unified-guide-composer-input"
            ref={inputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={
              activeStep
                ? `Ask your Guide about Step ${activeStep.stepNumber} ("${activeStep.title}") or paste a question...`
                : 'Ask your Guide for a walkthrough, a hint, or an edge-case challenge...'
            }
            aria-label="Ask your Rust Guide"
            className="flex-1 resize-none px-3 py-2 text-xs text-[#F3F4F6] placeholder-[#6E7685] bg-[#12141A] border border-[#2D323E] focus:border-[#E05A2B] rounded-[4px] focus:outline-none leading-relaxed"
          />
          <button
            type="button"
            disabled={isLoading || input.trim().length < 2}
            onClick={handleSubmit}
            aria-label="Send message to Guide"
            className="h-[52px] px-3.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:bg-[#252934] disabled:text-[#6E7685] rounded-[4px] transition-colors flex items-center justify-center gap-1.5 shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </div>
      </div>
    </section>
  );
});

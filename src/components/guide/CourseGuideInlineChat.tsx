import { memo, useState, type KeyboardEvent } from 'react';
import {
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
import { InlineFormattedText } from '../InlineFormattedText';

export interface CourseGuideQuickPrompt {
  label: string;
  prompt: string;
}

interface CourseGuideInlineChatProps {
  courseTitle: string;
  courseContextPrefix: string;
  quickPrompts: readonly CourseGuideQuickPrompt[];
  placeholder: string;
  onClose: () => void;
}

/**
 * Shared course-independent inline Guide chat drawer mounted inside AppCourseConductor.
 * Reuses the centralized Guide conversation stream while scoping prompts to the active course.
 */
export const CourseGuideInlineChat = memo(function CourseGuideInlineChat({
  courseTitle,
  courseContextPrefix,
  quickPrompts,
  placeholder,
  onClose,
}: CourseGuideInlineChatProps) {
  const {
    messages,
    isLoading,
    error,
    lastFailedPrompt,
    onSendMessage,
    onCancel,
    onClearHistory,
    onRetry,
  } = useMentorDrawerState();
  const { mentorStreamingText: streamingText, mentorStatusText: statusText } = useMentorStream();
  const [input, setInput] = useState('');

  const sendWithCourseContext = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed.length < 2 || isLoading) return;
    const contextualPrompt = trimmed.startsWith('[Course:')
      ? trimmed
      : `[Course: ${courseContextPrefix}] ${trimmed}`;
    onSendMessage(contextualPrompt);
  };

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (trimmed.length < 2 || isLoading) return;
    setInput('');
    sendWithCourseContext(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <section
      aria-label={`Talk with Your Guide about ${courseTitle}`}
      data-testid="course-conductor-inline-chat"
      className="border-t border-[#262B37] bg-[#14171E]"
    >
      <div className="px-4 py-2 bg-[#171A22] border-b border-[#252A36] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-[#F3F4F6] truncate">
            Talk with Your Guide · {courseTitle}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              aria-label="Clear guide conversation"
              className="px-2 py-1 text-[11px] text-[#9CA3AF] hover:text-white hover:bg-[#252A36] rounded-[4px] inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Guide chat"
            className="p-1 text-[#9CA3AF] hover:text-white hover:bg-[#252A36] rounded-[4px] transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="p-3.5 space-y-2.5 max-w-4xl">
        <div className="flex flex-wrap items-center gap-1.5">
          {quickPrompts.map((qp, idx) => (
            <button
              key={qp.label}
              type="button"
              disabled={isLoading}
              onClick={() => sendWithCourseContext(qp.prompt)}
              className={
                idx === 0
                  ? 'px-2.5 py-1 text-[11px] font-medium text-[#F38C63] hover:text-white bg-[#261F1D] hover:bg-[#322723] border border-[#E05A2B]/45 rounded-[4px] inline-flex items-center gap-1 transition-colors'
                  : 'px-2.5 py-1 text-[11px] text-[#C4CBD8] hover:text-white bg-[#181B22] hover:bg-[#222733] border border-[#2B313F] rounded-[4px] transition-colors'
              }
            >
              {idx === 0 && <Compass className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />}
              <span>{qp.label}</span>
            </button>
          ))}
        </div>

        {messages.length > 0 && (
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end min-w-0">
                  <div className="max-w-[85%] px-3 py-2 rounded-md bg-[#232732] border border-[#313746] text-xs text-[#F3F4F6] leading-relaxed whitespace-pre-wrap break-words">
                    {msg.content.replace(/^\[Course:[^\]]+\]\s*/i, '')}
                  </div>
                </div>
              ) : (
                <article
                  key={msg.id}
                  className="p-3 rounded-md bg-[#181B22] border border-[#292E3B] space-y-1.5 min-w-0"
                >
                  <h3 className="text-xs font-semibold text-[#F5F7FA]">
                    {msg.title || 'Your Guide'}
                  </h3>
                  <div className="text-xs text-[#D4D9E2] leading-relaxed space-y-1.5">
                    {msg.content.split(/\n{2,}/).map((para, idx) => (
                      <p key={idx}>
                        <InlineFormattedText text={para} />
                      </p>
                    ))}
                  </div>
                </article>
              )
            )}
          </div>
        )}

        {isLoading && (
          <div className="p-3 rounded-md bg-[#181B22] border border-[#292E3B] space-y-2">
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

        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label={`Ask your Guide about ${courseTitle}`}
            className="flex-1 resize-none px-3 py-2 text-xs text-[#F3F4F6] placeholder-[#6E7685] bg-[#12141A] border border-[#2D323E] focus:border-[#E05A2B] rounded-[4px] focus:outline-none leading-relaxed"
          />
          <button
            type="button"
            disabled={isLoading || input.trim().length < 2}
            onClick={handleSubmit}
            aria-label="Send message to Guide"
            className="h-[52px] px-3.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:bg-[#252934] disabled:text-[#6E7685] rounded-[4px] transition-colors flex items-center justify-center gap-1.5 shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </div>
      </div>
    </section>
  );
});

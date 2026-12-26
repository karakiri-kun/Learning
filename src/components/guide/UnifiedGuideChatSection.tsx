import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Compass,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  RefreshCw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { useMentorDrawerState, useMentorStream } from '../../context/WorkbenchContext';
import type { MentorImageAttachmentInput } from '../../hooks/useMasteryMentor';
import type { LessonSpec, MiniTask } from '../../types/workbench';
import { normalizeCourseScopedLessonCopy } from '../../utils/guideCalmCopy';
import { buildMentorQuickPrompts, type MentorAction } from '../../utils/mentorEngine';
import { GuideChatMessageText } from './GuideChatMessageText';
import { GuidePromptComposer } from './GuidePromptComposer';

export interface GuideChatQuickPrompt {
  label: string;
  prompt: string;
}

export interface UnifiedGuideChatSectionProps {
  lesson?: LessonSpec;
  activeStep?: MiniTask | null;
  courseTitle?: string;
  courseContextPrefix?: string;
  customQuickPrompts?: readonly GuideChatQuickPrompt[];
  placeholder?: string;
  sectionTestId?: string;
  compact?: boolean;
  hideHeader?: boolean;
  fillHeight?: boolean;
  prefillRequest?: { text: string; seq: number; autoSend?: boolean } | null;
  onClose?: () => void;
}

/**
 * Unified Conversational Guide Stream & Prompt Composer shared across Rust, IEEE 754,
 * Probability & Stochastics, Signals & Systems, and Linear Algebra.
 */
export const UnifiedGuideChatSection = memo(function UnifiedGuideChatSection({
  lesson,
  activeStep = null,
  courseTitle,
  courseContextPrefix,
  customQuickPrompts,
  placeholder,
  sectionTestId = 'unified-guide-chat-section',
  compact = false,
  hideHeader = false,
  fillHeight = false,
  prefillRequest = null,
  onClose,
}: UnifiedGuideChatSectionProps) {
  const { activeCourseId } = useCourseHubState();
  const {
    onActivateMentor,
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

  useEffect(() => {
    onActivateMentor();
  }, [onActivateMentor]);
  const { mentorStreamingText: streamingText, mentorStatusText: statusText } = useMentorStream();
  const [input, setInput] = useState<string>('');
  const [executedActionKey, setExecutedActionKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastHandledSeqRef = useRef<number>(0);

  const dispatchMessage = (
    rawText: string,
    attachment?: MentorImageAttachmentInput | null
  ) => {
    const trimmed = rawText.trim();
    if ((trimmed.length < 2 && !attachment) || isLoading) return;
    const effectiveText =
      trimmed.length >= 2
        ? trimmed
        : 'Please inspect this attached image step-by-step and guide me.';
    const payloadText =
      courseContextPrefix && !effectiveText.startsWith('[Course:')
        ? `[Course: ${courseContextPrefix}] ${effectiveText}`
        : effectiveText;
    onSendMessage(payloadText, attachment ? { attachment } : undefined);
  };

  useEffect(() => {
    if (!prefillRequest?.text || prefillRequest.seq === lastHandledSeqRef.current) return;
    lastHandledSeqRef.current = prefillRequest.seq;
    if (prefillRequest.autoSend && !isLoading) {
      setInput('');
      dispatchMessage(prefillRequest.text);
      return;
    }
    setInput(prefillRequest.text);
    inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillRequest]);

  const defaultQuickPrompts = useMemo(
    () =>
      (customQuickPrompts
        ? [...customQuickPrompts]
        : snapshot
          ? buildMentorQuickPrompts(snapshot).slice(0, 3)
          : []
      ).map(
        (qp) => ({
          ...qp,
          label: normalizeCourseScopedLessonCopy(qp.label, activeCourseId),
        })
      ),
    [activeCourseId, customQuickPrompts, snapshot]
  );

  const stepWalkthroughPrompt = lesson
    ? activeStep
      ? `Walk me through Lesson ${lesson.id} Step ${activeStep.stepNumber} ("${activeStep.title}") step by step without giving away the full answer prematurely.`
      : `Walk me through Lesson ${lesson.id} ("${lesson.title}") and tell me what to focus on first.`
    : null;

  const handleComposerSubmit = (attachment: MentorImageAttachmentInput | null) => {
    const trimmed = input.trim();
    if ((trimmed.length < 2 && !attachment) || isLoading) return;
    setInput('');
    dispatchMessage(trimmed, attachment);
  };

  const actionTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = transcriptRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, streamingText, isLoading]);

  useEffect(
    () => () => {
      if (actionTimerRef.current !== null) {
        window.clearTimeout(actionTimerRef.current);
      }
    },
    []
  );

  const handleTriggerAction = (action: MentorAction, key: string) => {
    onExecuteAction(action);
    setExecutedActionKey(key);
    if (actionTimerRef.current !== null) {
      window.clearTimeout(actionTimerRef.current);
    }
    actionTimerRef.current = window.setTimeout(() => {
      actionTimerRef.current = null;
      setExecutedActionKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const resolvedPlaceholder =
    placeholder ??
    (activeStep
      ? `Ask your Guide about Step ${activeStep.stepNumber} ("${activeStep.title}") or paste a question...`
      : 'Ask your Guide for a walkthrough, a hint, or an edge-case challenge...');

  return (
    <section
      aria-label={courseTitle ? `Talk with Your Guide about ${courseTitle}` : 'Talk with Your Rust Guide'}
      data-testid={sectionTestId}
      data-guide-target="mentor-btn"
      className={
        fillHeight
          ? 'h-full flex flex-col bg-surface-panel overflow-hidden'
          : compact
            ? 'bg-surface-panel overflow-hidden'
            : 'rounded-md bg-surface-elevated border border-strong overflow-hidden'
      }
    >
      {/* Header (omitted when rendered inside a parent drawer/rail that already owns the header) */}
      {!hideHeader && (
        <div className="px-3.5 py-2 bg-surface-elevated border-b border-subtle flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare
              className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-xs font-semibold text-ink-primary truncate">
              {courseTitle ? `Talk with Your Guide · ${courseTitle}` : 'Talk with Your Guide'}
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                aria-label="Clear guide conversation"
                title="Clear conversation history"
                className="px-2 py-1 text-[11px] text-ink-muted hover:text-white hover:bg-white/[0.06] rounded-[4px] inline-flex items-center gap-1 transition-colors"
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
                className="p-1 text-ink-muted hover:text-white hover:bg-white/[0.06] rounded-[4px] transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className={
          fillHeight
            ? 'flex-1 min-h-0 flex flex-col p-3 gap-2.5'
            : compact
              ? 'p-3 space-y-2.5'
              : 'p-3.5 space-y-3'
        }
      >
        {hideHeader && messages.length > 0 && (
          <div className="flex justify-end shrink-0 -mb-1">
            <button
              type="button"
              onClick={onClearHistory}
              aria-label="Clear guide conversation"
              className="px-2 py-0.5 text-[11px] text-ink-muted hover:text-white hover:bg-white/[0.06] rounded inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>Clear chat</span>
            </button>
          </div>
        )}
        {/* Proactive Mastery Signal Nudge (code-lab tracks) */}
        {!courseContextPrefix && nudge && messages.length === 0 && (
          <div className="p-2.5 rounded-[4px] bg-surface-interactive border border-strong flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink-primary truncate">
                {normalizeCourseScopedLessonCopy(nudge.headline, activeCourseId)}
              </div>
              <p className="text-xs text-ink-secondary line-clamp-1">
                {normalizeCourseScopedLessonCopy(nudge.detail, activeCourseId)}
              </p>
            </div>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => dispatchMessage(nudge.prompt)}
              className="min-h-8 px-2.5 py-1 text-xs font-medium text-ink-primary bg-surface-elevated hover:bg-white/[0.08] border border-strong rounded-[4px] whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors"
            >
              <span>Coach me</span>
              <ArrowUpRight className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Contextual 1-Click Coaching Prompts */}
        <div className="flex flex-wrap items-center gap-1.5">
          {stepWalkthroughPrompt && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => dispatchMessage(stepWalkthroughPrompt)}
              className="px-2.5 py-1 text-[11px] font-medium text-[var(--course-accent)] hover:text-white bg-[var(--course-accent)]/10 hover:bg-[var(--course-accent)]/20 border border-[var(--course-accent)]/40 rounded-[4px] inline-flex items-center gap-1 transition-colors"
            >
              <Compass
                className="w-3 h-3 text-[var(--course-accent)] shrink-0"
                aria-hidden="true"
              />
              <span>
                {activeStep
                  ? `Walk me through Step ${activeStep.stepNumber}`
                  : 'Walk me through this lesson'}
              </span>
            </button>
          )}
          {defaultQuickPrompts.map((qp, idx) => {
            const isLeadPrompt = !stepWalkthroughPrompt && idx === 0;
            return (
              <button
                key={qp.label}
                type="button"
                disabled={isLoading}
                onClick={() => dispatchMessage(qp.prompt)}
                className={
                  isLeadPrompt
                    ? 'px-2.5 py-1 rounded-[4px] text-[11px] font-medium text-ink-primary bg-surface-interactive hover:bg-white/[0.08] border border-strong inline-flex items-center gap-1 transition-colors'
                    : 'px-2.5 py-1 text-[11px] text-ink-secondary hover:text-white bg-surface-canvas hover:bg-surface-interactive border border-subtle rounded-[4px] transition-colors'
                }
              >
                {isLeadPrompt && (
                  <Compass
                    className="w-3 h-3 text-[var(--course-accent)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{qp.label}</span>
              </button>
            );
          })}
        </div>

        {/* Conversation Transcript */}
        {messages.length > 0 ? (
          <div
            ref={transcriptRef}
            className={
              fillHeight
                ? 'flex-1 min-h-0 space-y-2.5 overflow-y-auto pr-1'
                : 'space-y-2.5 max-h-[380px] overflow-y-auto pr-1'
            }
          >
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end min-w-0">
                  <div className="max-w-[88%] px-3 py-2 rounded-md bg-surface-interactive border border-strong text-xs text-ink-primary leading-relaxed whitespace-pre-wrap break-words space-y-1.5">
                    {msg.transientImageDataUrl && (
                      <img
                        src={msg.transientImageDataUrl}
                        alt={msg.attachment?.label ?? 'Attached image'}
                        className="max-h-36 max-w-full rounded-[3px] border border-subtle object-contain"
                      />
                    )}
                    {msg.attachment && (
                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-canvas border border-subtle text-[11px] text-ink-secondary">
                        <ImageIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span className="truncate max-w-[180px]">{msg.attachment.label}</span>
                        {msg.attachment.width && msg.attachment.height && (
                          <span className="text-ink-muted">
                            ({msg.attachment.width}×{msg.attachment.height})
                          </span>
                        )}
                      </div>
                    )}
                    <div>{msg.content.replace(/^\[Course:[^\]]+\]\s*/, '')}</div>
                  </div>
                </div>
              ) : (
                <article
                  key={msg.id}
                  className="p-3 rounded-md bg-surface-canvas border border-subtle space-y-2 min-w-0"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold text-ink-primary">
                      {msg.title || 'Your Guide'}
                    </h3>
                    {msg.specCitations && msg.specCitations.length > 0 && (
                      <span className="text-[11px] font-mono text-[var(--course-accent)]">
                        {msg.specCitations.join(' · ')}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-ink-secondary leading-relaxed space-y-1.5">
                    {msg.content.split(/\n{2,}/).map((para, idx) => (
                      <p key={idx}>
                        <GuideChatMessageText text={para} />
                      </p>
                    ))}
                  </div>

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="pt-1.5 border-t border-subtle flex flex-wrap gap-1.5">
                      {msg.actions.map((action, idx) => {
                        const actionKey = `${msg.id}-act-${idx}`;
                        const wasTriggered = executedActionKey === actionKey;
                        return (
                          <button
                            key={actionKey}
                            type="button"
                            onClick={() => handleTriggerAction(action, actionKey)}
                            className="px-2.5 py-1.5 rounded-[4px] bg-surface-interactive hover:bg-white/[0.08] border border-strong hover:border-[var(--course-accent)]/60 text-xs font-medium text-ink-primary inline-flex items-center gap-1.5 transition-colors"
                          >
                            <span>{wasTriggered ? `${action.label} · Loaded` : action.label}</span>
                            <ArrowUpRight
                              className="w-3 h-3 text-[var(--course-accent)]"
                              aria-hidden="true"
                            />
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
                          onClick={() => dispatchMessage(prompt)}
                          className="px-2 py-1 text-[11px] text-ink-secondary hover:text-white bg-surface-elevated hover:bg-surface-interactive border border-subtle rounded-[4px] transition-colors"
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
        ) : fillHeight ? (
          <div className="flex-1 min-h-0 flex items-end pb-1">
            <p className="text-[11px] text-ink-muted leading-relaxed">
              Ask anything about what is on your screen — the lesson stays live beside you.
            </p>
          </div>
        ) : null}

        {/* Live Streaming Response */}
        {isLoading && (
          <div
            aria-live="polite"
            aria-atomic="false"
            className="p-3 rounded-md bg-surface-canvas border border-subtle space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
              <span className="flex items-center gap-1.5 min-w-0">
                <Loader2
                  className="w-3.5 h-3.5 animate-spin text-[var(--course-accent)] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{statusText || 'Your Guide is thinking...'}</span>
              </span>
              <button
                type="button"
                onClick={onCancel}
                className="px-2 py-0.5 text-[11px] text-ink-secondary hover:text-white bg-surface-interactive border border-strong rounded-[4px] inline-flex items-center gap-1 shrink-0"
              >
                <Square className="w-2.5 h-2.5" aria-hidden="true" />
                <span>Stop</span>
              </button>
            </div>
            {streamingText && (
              <div className="text-xs text-ink-secondary leading-relaxed whitespace-pre-wrap break-words">
                <GuideChatMessageText text={streamingText} />
              </div>
            )}
          </div>
        )}

        {/* Error Display */}
        {error && !isLoading && (
          <div
            role="alert"
            className="p-2.5 rounded-[4px] bg-rose-950/40 border border-rose-500/35 flex items-center justify-between gap-2"
          >
            <p className="text-xs text-rose-200">{error}</p>
            {lastFailedPrompt && (
              <button
                type="button"
                onClick={onRetry}
                className="px-2 py-1 text-[11px] font-medium text-ink-primary bg-rose-950/60 hover:bg-rose-900/50 border border-rose-500/45 rounded-[4px] inline-flex items-center gap-1 shrink-0"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Always-Present Message Composer with Local Vision Attachment */}
        <GuidePromptComposer
          input={input}
          onInputChange={setInput}
          inputRef={inputRef}
          placeholder={resolvedPlaceholder}
          ariaLabel={courseTitle ? `Ask your ${courseTitle} Guide` : 'Ask your Rust Guide'}
          isLoading={isLoading}
          onSubmit={handleComposerSubmit}
        />
      </div>
    </section>
  );
});

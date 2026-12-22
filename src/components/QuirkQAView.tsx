import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  ArrowRight,
  Loader2,
  MessageSquarePlus,
  Sparkles,
  Square,
  Trash2,
  User,
} from 'lucide-react';
import { getRankedLessonQuirks } from '../data/rustQuirks';
import { getCourseDisplayLessonNumber } from '../hooks/progress/courseLessonScope';
import { useCourseHubState } from '../context/courseHubContext';
import { useLanguage } from '../hooks/useLanguage';
import { useQuirkPaneState, useQuirkStream } from '../context/WorkbenchContext';
import { isContextDependentQuirk } from '../utils/specGuard';
import { cleanStreamingPreview } from '../utils/sseParser';
import { InlineFormattedText } from './InlineFormattedText';
import { QuirkThreadCard, type QuirkThread } from './quirk/QuirkThreadCard';
import { QuirkComposer } from './quirk/QuirkComposer';
import type { QuirkQAItem } from '../types/workbench';

export const QuirkQAView = memo(function QuirkQAView() {
  const { activeCourseId } = useCourseHubState();
  const { t } = useLanguage();
  const {
    lesson,
    errorCountsByLesson,
    isQuirkLoading,
    pendingQuirkQuestion,
    quirkError,
    quirkHistory,
    allQuirkHistory,
    prefillRequest,
    onAskQuirk,
    onClearQuirkHistory,
    onCancelQuirk,
    onEscalateToMentor,
  } = useQuirkPaneState();
  const { quirkStreamingText, quirkStatusText } = useQuirkStream();
  const displayLessonNumber = getCourseDisplayLessonNumber(lesson.id, activeCourseId);
  const isIeeeCourse = activeCourseId === 'ieee754';
  const liveStreamBody = useMemo(
    () => (quirkStreamingText ? cleanStreamingPreview(quirkStreamingText) : ''),
    [quirkStreamingText]
  );
  const [quirkInput, setQuirkInput] = useState<string>('');
  const [showStarterQuirks, setShowStarterQuirks] = useState<boolean>(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [historyScope, setHistoryScope] = useState<'lesson' | 'all'>('lesson');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const starterQuirks = useMemo(
    () => getRankedLessonQuirks(lesson.id, errorCountsByLesson?.[lesson.id]),
    [lesson.id, errorCountsByLesson]
  );
  const hasOtherLessonHistory = (allQuirkHistory?.length ?? 0) > quirkHistory.length;
  const visibleHistory =
    historyScope === 'all' && allQuirkHistory ? allQuirkHistory : quirkHistory;
  const attachesLiveContext =
    quirkInput.trim().length >= 2 && isContextDependentQuirk(quirkInput);

  // Group Q&A turns by threadId in chronological order for natural chat flow
  const threads = useMemo<QuirkThread[]>(() => {
    const map = new Map<string, QuirkQAItem[]>();
    for (const item of visibleHistory) {
      const tid = item.threadId || item.id;
      const list = map.get(tid);
      if (list) list.push(item);
      else map.set(tid, [item]);
    }
    return [...map.entries()]
      .map(([threadId, turns]) => ({
        threadId,
        turns,
        startedAt: turns[0]?.createdAt ?? 0,
        lastUpdatedAt: turns[turns.length - 1]?.createdAt ?? 0,
      }))
      .sort((a, b) => a.startedAt - b.startedAt);
  }, [visibleHistory]);

  // Default to continuing the latest thread unless the user clicked "+ New Topic"
  const activeThread = useMemo(() => {
    if (activeThreadId === '__new__') return null;
    if (activeThreadId) {
      return threads.find((t) => t.threadId === activeThreadId) ?? null;
    }
    return threads.length > 0 ? threads[threads.length - 1] : null;
  }, [activeThreadId, threads]);

  useEffect(() => {
    setShowStarterQuirks(false);
    setActiveThreadId(null);
  }, [lesson.id]);

  useEffect(() => {
    if (visibleHistory.length === 0) {
      setActiveThreadId(null);
    }
  }, [visibleHistory.length]);

  // Apply contextual prefill (e.g. from "Ask why?" in Compiler Output) as a fresh topic and focus input
  useEffect(() => {
    if (!prefillRequest) return;
    if (prefillRequest.text) {
      setQuirkInput(prefillRequest.text);
      setActiveThreadId('__new__');
    }
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [prefillRequest]);

  // Auto-scroll chat transcript to bottom on new message or streaming token
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [isQuirkLoading, liveStreamBody, visibleHistory.length]);

  const dispatchQuestion = (questionText: string, targetThread?: QuirkThread | null) => {
    const trimmed = questionText.trim();
    if (trimmed.length < 2 || isQuirkLoading) return;

    const threadToUse = targetThread !== undefined ? targetThread : activeThread;
    const nextThreadId =
      threadToUse?.threadId ?? `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const threadHistory = threadToUse
      ? threadToUse.turns.slice(-6).map((t) => ({ question: t.question, answer: t.answer }))
      : [];

    setActiveThreadId(nextThreadId);
    setQuirkInput('');
    setShowStarterQuirks(false);
    onAskQuirk(trimmed, { threadId: nextThreadId, threadHistory });
  };

  const submitQuirk = () => {
    dispatchQuestion(quirkInput);
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitQuirk();
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--surface-panel)]">
      {/* Top Chat Sub-Header */}
      <div className="px-4 py-2.5 border-b border-white/[0.07] bg-[var(--surface-panel)] shrink-0">
        <div className="w-full max-w-3xl mx-auto space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-semibold text-ink-primary flex items-center gap-1.5 whitespace-nowrap">
              <span>{isIeeeCourse ? t('rust.ieeeSpecQaTitle') : t('rust.specQaTitle')}</span>
              <span aria-hidden="true" className="text-ink-muted">
                ·
              </span>
              <span
                className="font-mono text-[11px]"
                style={{ color: 'var(--course-accent)' }}
              >
                {lesson.sections.join(', ')}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {(hasOtherLessonHistory || historyScope === 'all') && (
                <button
                  type="button"
                  aria-pressed={historyScope === 'all'}
                  onClick={() =>
                    setHistoryScope((prev) => (prev === 'lesson' ? 'all' : 'lesson'))
                  }
                  title={
                    historyScope === 'all'
                      ? `Showing all ${allQuirkHistory?.length ?? 0} chats across lessons`
                      : `Show all ${allQuirkHistory?.length ?? 0} chats across lessons`
                  }
                  className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                    historyScope === 'all'
                      ? 'bg-white/[0.08] text-white'
                      : 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {historyScope === 'all'
                    ? `All (${allQuirkHistory?.length ?? 0})`
                    : `L${displayLessonNumber} (${quirkHistory.length}) · All (${allQuirkHistory?.length ?? 0})`}
                </button>
              )}
              {threads.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveThreadId('__new__');
                    requestAnimationFrame(() => inputRef.current?.focus());
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                    activeThreadId === '__new__'
                      ? 'bg-white/[0.08] text-white'
                      : 'text-ink-secondary hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <MessageSquarePlus
                    className="w-3 h-3"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span>New Topic</span>
                </button>
              )}
              {visibleHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => onClearQuirkHistory(historyScope)}
                  aria-label="Clear Q&A chat history"
                  title={
                    historyScope === 'all'
                      ? 'Clear chat history across all lessons'
                      : 'Clear chat history for this lesson'
                  }
                  className="px-2 py-1 text-[11px] text-[var(--text-muted)] hover:text-ink-primary hover:bg-white/[0.05] rounded flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {isIeeeCourse
              ? 'IEEE Std 754-2019 floating-point & bit-level lookup · Synced with your Guide'
              : 'Quick Reference §8, §10 & IEEE 754-2019 rule lookup · Synced with your Guide'}
          </p>
        </div>
      </div>

      {/* Scrollable Chat Transcript */}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 min-h-0"
        aria-label={isIeeeCourse ? 'IEEE 754 Spec Chat Transcript' : 'Rust Quirk Chat Transcript'}
      >
        <div className="w-full max-w-3xl mx-auto space-y-5">
          {/* Welcome / Empty Chat State */}
          {threads.length === 0 && !isQuirkLoading && (
            <div className="space-y-4">
              <div className="pb-4 border-b border-white/[0.07] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                  <Sparkles
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span>
                    {isIeeeCourse
                      ? 'Fast Spec Q&A (IEEE Std 754-2019 Clauses 3–7)'
                      : 'Fast Spec Q&A (Rust Reference Ch. 8 & 10 · IEEE 754-2019)'}
                  </span>
                </div>
                <p className="text-[12.5px] leading-relaxed text-ink-secondary">
                  {isIeeeCourse ? (
                    <>
                      Ask quick conceptual questions about IEEE 754 binary formats, rounding modes,
                      subnormals, signed zero, or NaN payloads. Questions stay synced with your{' '}
                      <strong className="text-ink-primary">Proactive Guide</strong>.
                    </>
                  ) : (
                    <>
                      Use <strong className="text-ink-primary">Quirks</strong> for quick conceptual
                      &ldquo;why does Rust do this?&rdquo; lookups on{' '}
                      <code className="font-mono text-sky-300">rustc</code> and IEEE 754 rules.
                      Every question stays synced with your{' '}
                      <strong className="text-ink-primary">Proactive Guide</strong>.
                    </>
                  )}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  Common Lesson {displayLessonNumber} ({lesson.shortLabel}) questions:
                </div>
                <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                  {starterQuirks.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isQuirkLoading}
                      onClick={() => dispatchQuestion(q, null)}
                      className="w-full py-2.5 px-1 text-left text-[12.5px] text-ink-secondary hover:text-white hover:bg-white/[0.02] disabled:opacity-50 flex items-center justify-between gap-3 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                    >
                      <span className="leading-snug">{q}</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 shrink-0 opacity-75"
                        style={{ color: 'var(--course-accent)' }}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Chronological Chat Threads & Messages */}
          {threads.map((thread, threadIdx) => (
            <QuirkThreadCard
              key={thread.threadId}
              thread={thread}
              showTopicDivider={threadIdx > 0}
              isCurrentThread={activeThread?.threadId === thread.threadId}
              lesson={lesson}
              historyScope={historyScope}
              isQuirkLoading={isQuirkLoading}
              onRetryQuestion={(question) => dispatchQuestion(question, null)}
              onFollowUpClick={(targetThread, suggestion) =>
                dispatchQuestion(suggestion, targetThread)
              }
              onEscalateToMentor={onEscalateToMentor}
            />
          ))}

          {/* Pending User Message + Live Streaming Assistant Bubble */}
          {isQuirkLoading && (
            <div className="space-y-2.5">
              {pendingQuirkQuestion && (
                <div className="flex items-start justify-end gap-2 pl-6">
                  <div className="px-3 py-2 rounded-md bg-white/[0.06] border border-white/[0.08] text-xs leading-relaxed text-ink-primary max-w-full break-words">
                    {pendingQuirkQuestion}
                  </div>
                  <div className="w-6 h-6 rounded bg-white/[0.06] flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 pr-2">
                <div
                  className="w-6 h-6 rounded flex items-center justify-center shrink-0 mt-0.5"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--course-accent) 16%, transparent)',
                  }}
                >
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                </div>

                <article
                  aria-label="Streaming Spec Answer"
                  className="flex-1 min-w-0 p-3.5 rounded-md bg-surface-panel border border-white/[0.09] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-mono"
                      style={{ color: 'var(--course-accent)' }}
                    >
                      {quirkStatusText ||
                        (isIeeeCourse
                          ? `Checking IEEE Std 754-2019 (${lesson.sections.join(', ')})...`
                          : `Checking The Rust Reference (${lesson.sections.join(', ')})...`)}
                    </span>
                    {onCancelQuirk && (
                      <button
                        type="button"
                        onClick={onCancelQuirk}
                        className="px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-white hover:bg-white/[0.06] rounded flex items-center gap-1 shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                      >
                        <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                        <span>Stop</span>
                      </button>
                    )}
                  </div>
                  {liveStreamBody && (
                    <p className="text-[13px] leading-relaxed text-ink-secondary whitespace-pre-line">
                      <InlineFormattedText text={liveStreamBody} />
                    </p>
                  )}
                </article>
              </div>
            </div>
          )}

          {quirkError && (
            <div
              role="alert"
              className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed"
            >
              {quirkError}
            </div>
          )}

          <div ref={transcriptEndRef} />
        </div>
      </div>

      <QuirkComposer
        inputRef={inputRef}
        quirkInput={quirkInput}
        setQuirkInput={setQuirkInput}
        hasThreads={threads.length > 0}
        activeThread={activeThread}
        showStarterQuirks={showStarterQuirks}
        setShowStarterQuirks={setShowStarterQuirks}
        starterQuirks={starterQuirks}
        attachesLiveContext={attachesLiveContext}
        isQuirkLoading={isQuirkLoading}
        onStarterQuirkClick={(q) => dispatchQuestion(q, null)}
        onInputKeyDown={handleInputKeyDown}
        onSubmit={submitQuirk}
      />
    </div>
  );
});

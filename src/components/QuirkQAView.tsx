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
import { LESSON_QUIRK_PROMPTS } from '../data/rustQuirks';
import { useQuirkPaneState, useQuirkStream } from '../context/WorkbenchContext';
import { isContextDependentQuirk } from '../utils/specGuard';
import { cleanStreamingPreview } from '../utils/sseParser';
import { InlineFormattedText } from './InlineFormattedText';
import { QuirkThreadCard, type QuirkThread } from './quirk/QuirkThreadCard';
import { QuirkComposer } from './quirk/QuirkComposer';
import type { QuirkQAItem } from '../types/workbench';

export const QuirkQAView = memo(function QuirkQAView() {
  const {
    lesson,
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

  const starterQuirks = LESSON_QUIRK_PROMPTS[lesson.id] ?? LESSON_QUIRK_PROMPTS[1];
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
    <div className="h-full flex flex-col min-h-0 bg-[#16181D]">
      {/* Top Chat Sub-Header */}
      <div className="px-4 py-2.5 border-b border-[#24272E] bg-[#16181D] shrink-0">
        <div className="w-full max-w-3xl mx-auto space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-semibold text-[#F5F7FA] flex items-center gap-1.5 whitespace-nowrap">
              <span>Quirk &amp; Spec Chat</span>
              <span aria-hidden="true" className="text-[#525866]">
                ·
              </span>
              <span className="font-mono text-[11px] text-[#E05A2B]">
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
                  className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                    historyScope === 'all'
                      ? 'bg-[#262932] text-white border-[#E05A2B]/60'
                      : 'bg-[#111214] text-[#9CA3AF] hover:text-white border-[#282C35]'
                  }`}
                >
                  {historyScope === 'all'
                    ? `All (${allQuirkHistory?.length ?? 0})`
                    : `L${lesson.id} (${quirkHistory.length}) · All (${allQuirkHistory?.length ?? 0})`}
                </button>
              )}
              {threads.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveThreadId('__new__');
                    requestAnimationFrame(() => inputRef.current?.focus());
                  }}
                  className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                    activeThreadId === '__new__'
                      ? 'bg-[#262932] text-white border-[#E05A2B]/60'
                      : 'bg-[#111214] text-[#CBD1DC] hover:text-white border-[#282C35]'
                  }`}
                >
                  <MessageSquarePlus className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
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
                  className="px-2 py-1 text-[11px] text-[#8B92A0] hover:text-[#ECEEF2] bg-[#111214] hover:bg-[#1E2129] border border-[#282C35] rounded-[4px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <p className="text-[11px] text-[#8B92A0] truncate">
            Quick Reference §8, §10 &amp; IEEE 754-2019 rule lookup · Synced with your AI Mentor
          </p>
        </div>
      </div>

      {/* Scrollable Chat Transcript */}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 min-h-0"
        aria-label="Rust Quirk Chat Transcript"
      >
        <div className="w-full max-w-3xl mx-auto space-y-4">
          {/* Welcome / Empty Chat State */}
          {threads.length === 0 && !isQuirkLoading && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-md bg-[#1B1E25] border border-[#2A2E38] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F7FA]">
                  <Sparkles className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
                  <span>Fast Spec Q&amp;A (Rust Reference Ch. 8 &amp; 10 · IEEE 754-2019)</span>
                </div>
                <p className="text-xs leading-relaxed text-[#B4BAC6]">
                  Use <strong className="text-[#ECEEF2]">Quirks</strong> for quick conceptual
                  &ldquo;why does Rust do this?&rdquo; lookups on{' '}
                  <code className="font-mono text-[#7DD3FC]">rustc</code> and IEEE 754 rules. Every
                  question you ask here is shared with your{' '}
                  <strong className="text-[#ECEEF2]">AI Mentor</strong> (top right,{' '}
                  <code className="font-mono text-[#F3C69F]">Ctrl+Shift+M</code>) so your study
                  coach can turn it into targeted practice.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-[#8B92A0]">
                  Common Lesson {lesson.id} ({lesson.shortLabel}) quirks:
                </div>
                <div className="flex flex-col gap-1.5">
                  {starterQuirks.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isQuirkLoading}
                      onClick={() => dispatchQuestion(q, null)}
                      className="tactile-surface w-full px-3 py-2.5 text-left text-xs text-[#CFD4DF] hover:text-white bg-[#1A1C22] hover:bg-[#222631] disabled:opacity-50 border border-[#292D36] rounded-md flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                    >
                      <span className="leading-snug">{q}</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 text-[#E05A2B] shrink-0"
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
                  <div className="px-3 py-2 rounded-md bg-[#222632] border border-[#323846] text-xs leading-relaxed text-[#F3F4F6] max-w-full break-words">
                    {pendingQuirkQuestion}
                  </div>
                  <div className="w-6 h-6 rounded-[4px] bg-[#262932] border border-[#343946] flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5 text-[#CBD1DC]" aria-hidden="true" />
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 pr-2">
                <div className="w-6 h-6 rounded-[4px] bg-[#E05A2B]/15 border border-[#E05A2B]/40 flex items-center justify-center shrink-0 mt-0.5">
                  <Loader2 className="w-3.5 h-3.5 text-[#E05A2B] animate-spin" aria-hidden="true" />
                </div>

                <article
                  aria-label="Streaming Rust Quirk Answer"
                  className="flex-1 min-w-0 p-3.5 rounded-md bg-[#131518] border border-[#E05A2B]/40 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#E05A2B]">
                      {quirkStatusText ||
                        `Checking The Rust Reference (${lesson.sections.join(', ')})...`}
                    </span>
                    {onCancelQuirk && (
                      <button
                        type="button"
                        onClick={onCancelQuirk}
                        className="px-2 py-0.5 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#1E2129] hover:bg-[#2A2F3D] border border-[#303542] rounded-[4px] flex items-center gap-1 shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                      >
                        <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                        <span>Stop</span>
                      </button>
                    )}
                  </div>
                  {liveStreamBody && (
                    <p className="text-[13px] leading-relaxed text-[#CFD4DF] whitespace-pre-line">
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

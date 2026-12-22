import type { KeyboardEvent, RefObject } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Loader2,
  Send,
} from 'lucide-react';
import type { QuirkThread } from './QuirkThreadCard';

interface QuirkComposerProps {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  quirkInput: string;
  setQuirkInput: (value: string) => void;
  hasThreads: boolean;
  activeThread: QuirkThread | null;
  showStarterQuirks: boolean;
  setShowStarterQuirks: (updater: (prev: boolean) => boolean) => void;
  starterQuirks: readonly string[];
  attachesLiveContext: boolean;
  isQuirkLoading: boolean;
  onStarterQuirkClick: (question: string) => void;
  onInputKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  onSubmit: () => void;
}

export function QuirkComposer({
  inputRef,
  quirkInput,
  setQuirkInput,
  hasThreads,
  activeThread,
  showStarterQuirks,
  setShowStarterQuirks,
  starterQuirks,
  attachesLiveContext,
  isQuirkLoading,
  onStarterQuirkClick,
  onInputKeyDown,
  onSubmit,
}: QuirkComposerProps) {
  return (
    <div className="border-t border-subtle bg-surface-panel p-3 shrink-0">
      <div className="w-full max-w-3xl mx-auto space-y-2">
        {/* Optional Starter Prompt Drawer when history already exists */}
        {hasThreads && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0 text-ink-muted">
                <CornerDownRight
                  className="w-3 h-3 text-[var(--course-accent)] shrink-0"
                  aria-hidden="true"
                />
                {activeThread ? (
                  <span className="truncate">
                    Replying to:{' '}
                    <span className="text-ink-secondary">{activeThread.turns[0]?.question}</span>
                  </span>
                ) : (
                  <span className="text-[var(--course-accent)] font-mono">Starting new topic</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowStarterQuirks((prev) => !prev)}
                className="text-[11px] font-mono text-ink-muted hover:text-ink-primary flex items-center gap-1 shrink-0"
              >
                <span>Prompts</span>
                {showStarterQuirks ? (
                  <ChevronDown className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                )}
              </button>
            </div>

            {showStarterQuirks && (
              <div className="grid grid-cols-1 gap-1 pt-1 max-h-36 overflow-y-auto">
                {starterQuirks.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isQuirkLoading}
                    onClick={() => onStarterQuirkClick(q)}
                    className="w-full px-2.5 py-1.5 text-left text-xs text-ink-secondary hover:text-white bg-surface-elevated hover:bg-surface-overlay border border-subtle rounded-[4px] flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{q}</span>
                    <ArrowRight
                      className="w-3 h-3 text-[var(--course-accent)] shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {attachesLiveContext && (
          <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1.5">
            <span className="text-emerald-400">Context attached:</span>
            <span>live src/main.rs &amp; latest rustc diagnostic</span>
          </div>
        )}

        <div role="search" aria-label="Ask a Rust Quirk" className="flex items-end gap-2">
          <label htmlFor="rust-quirk-question" className="sr-only">
            Ask a Rust Quirk question
          </label>
          <textarea
            ref={inputRef}
            id="rust-quirk-question"
            rows={2}
            value={quirkInput}
            onChange={(e) => setQuirkInput(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder={
              activeThread
                ? 'Ask a follow-up question... (Enter to send, Shift+Enter for new line)'
                : 'Ask about any Rust quirk, syntax rule, or compiler behavior... (Enter to send)'
            }
            maxLength={500}
            disabled={isQuirkLoading}
            className="flex-1 min-w-0 px-3 py-2 text-xs leading-relaxed text-ink-primary placeholder-ink-muted bg-surface-canvas border border-strong focus:border-[var(--course-accent)] rounded-md outline-none transition-colors resize-none"
          />
          <button
            type="button"
            onClick={onSubmit}
            disabled={isQuirkLoading || quirkInput.trim().length < 2}
            className="tactile-primary px-3.5 py-2.5 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 active:brightness-95 disabled:opacity-50 rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            {isQuirkLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Send</span>
          </button>
        </div>
      </div>
    </div>
  );
}

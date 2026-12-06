import { ArrowRight, Bot, Compass, RefreshCw, User } from 'lucide-react';
import { InlineFormattedText } from '../InlineFormattedText';
import type { LessonSpec, QuirkQAItem } from '../../types/workbench';

export interface QuirkThread {
  threadId: string;
  turns: QuirkQAItem[];
  startedAt: number;
  lastUpdatedAt: number;
}

interface QuirkThreadCardProps {
  thread: QuirkThread;
  showTopicDivider: boolean;
  isCurrentThread: boolean;
  lesson: LessonSpec;
  historyScope: 'lesson' | 'all';
  isQuirkLoading: boolean;
  onRetryQuestion: (question: string) => void;
  onFollowUpClick: (thread: QuirkThread, suggestion: string) => void;
  onEscalateToMentor?: (prompt: string) => void;
}

export function QuirkThreadCard({
  thread,
  showTopicDivider,
  isCurrentThread,
  lesson,
  historyScope,
  isQuirkLoading,
  onRetryQuestion,
  onFollowUpClick,
  onEscalateToMentor,
}: QuirkThreadCardProps) {
  const latestTurn = thread.turns[thread.turns.length - 1];
  const suggestions = latestTurn?.followUpSuggestions ?? [];

  return (
    <div className="space-y-3">
      {showTopicDivider && (
        <div className="flex items-center gap-2 py-1">
          <div className="h-px flex-1 bg-[#24272E]" />
          <span className="text-[11px] font-mono text-[var(--text-muted)]">New Topic</span>
          <div className="h-px flex-1 bg-[#24272E]" />
        </div>
      )}

      {thread.turns.map((item) => (
        <div key={item.id} className="space-y-2.5">
          {/* User Message Bubble */}
          <div className="flex items-start justify-end gap-2 pl-6">
            <div className="px-3 py-2 rounded-md bg-[#222632] border border-[#323846] text-xs leading-relaxed text-[#F3F4F6] max-w-full break-words">
              {item.question}
            </div>
            <div className="w-6 h-6 rounded-[4px] bg-[#262932] border border-[#343946] flex items-center justify-center shrink-0 mt-0.5">
              <User className="w-3.5 h-3.5 text-[#CBD1DC]" aria-hidden="true" />
            </div>
          </div>

          {/* Coach Response Bubble */}
          <div className="flex items-start gap-2 pr-2">
            <div className="w-6 h-6 rounded-[4px] bg-[var(--course-accent)]/15 border border-[var(--course-accent)]/40 flex items-center justify-center shrink-0 mt-0.5">
              <Bot className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
            </div>

            <article
              aria-label="Coach Quirk Answer"
              className={`flex-1 min-w-0 overflow-hidden p-3.5 rounded-md bg-[#131518] border space-y-2.5 ${
                isCurrentThread ? 'border-[#2E3442]' : 'border-[#252933]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-mono text-[var(--course-accent)] break-words min-w-0">
                    {item.lessonId && (historyScope === 'all' || item.lessonId !== lesson.id)
                      ? `Lesson ${item.lessonId} · `
                      : ''}
                    {item.fallback
                      ? `Offline Guide · ${item.specCitations.join(' · ')}`
                      : `Ref ${
                          item.specCitations.join(' · ') || lesson.sections.join(' · ')
                        }${item.compilerVerified ? ' · rustc verified' : ''}`}
                  </span>
                  {item.fallback && (
                    <button
                      type="button"
                      disabled={isQuirkLoading}
                      onClick={() => onRetryQuestion(item.question)}
                      className="px-2 py-0.5 text-[11px] font-medium text-[#ECEEF2] hover:text-white bg-[#232732] hover:bg-[#2E3342] disabled:opacity-50 border border-[#343A4B] rounded-[4px] flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                    >
                      <RefreshCw className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                      <span>Retry with AI</span>
                    </button>
                  )}
                </div>
                <h3 className="text-[13.5px] font-semibold text-[#F5F7FA] leading-snug break-words">
                  <InlineFormattedText text={item.title} />
                </h3>
              </div>

              <p className="text-[13px] leading-relaxed text-[#CFD4DF] whitespace-pre-line break-words">
                <InlineFormattedText text={item.answer} />
              </p>

              {item.hints.length > 0 && (
                <div className="pt-2 border-t border-[#242832] space-y-1">
                  <div className="text-[11px] font-medium text-[#9CA3AF]">
                    Key Takeaways &amp; Quick Experiments
                  </div>
                  <ul className="space-y-1 text-xs leading-relaxed text-[#B8BECB]">
                    {item.hints.map((tip, tipIdx) => (
                      <li key={tipIdx} className="flex items-start gap-2">
                        <span className="font-mono text-[var(--course-accent)] tabular-nums shrink-0">
                          {tipIdx + 1}.
                        </span>
                        <span className="break-words min-w-0">
                          <InlineFormattedText text={tip} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {onEscalateToMentor && (
                <div className="pt-2 border-t border-[#222630] flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onEscalateToMentor(
                        `Turn this Rust quirk ("${item.title}") into a concrete mastery challenge or experiment in my editor.`
                      )
                    }
                    className="px-2.5 py-1 text-[11px] font-medium text-[#D4D9E2] hover:text-white bg-[#1B1F28] hover:bg-[#242936] border border-[#2E3442] rounded-[4px] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                  >
                    <Compass className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                    <span>Practice this in AI Mentor</span>
                  </button>
                </div>
              )}
            </article>
          </div>
        </div>
      ))}

      {/* Follow-up suggestions for the latest turn in this thread */}
      {suggestions.length > 0 && !isQuirkLoading && (
        <div className="pl-8 space-y-1.5">
          <div className="text-[11px] font-mono text-[var(--text-muted)]">Suggested follow-ups:</div>
          <div className="flex flex-col gap-1.5">
            {suggestions.map((sug, sIdx) => (
              <button
                key={sIdx}
                type="button"
                onClick={() => onFollowUpClick(thread, sug)}
                className="tactile-surface w-full px-2.5 py-1.5 text-left text-xs text-[#CBD1DC] hover:text-white bg-[#1A1D24] hover:bg-[#232732] border border-[#2A2F3B] rounded-[4px] flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
              >
                <span className="leading-snug">{sug}</span>
                <ArrowRight className="w-3 h-3 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

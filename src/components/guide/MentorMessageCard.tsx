import { memo } from 'react';
import { ArrowUpRight, BookmarkCheck, BookmarkPlus, CheckCircle2 } from 'lucide-react';
import type { MentorAction, MentorMessage } from '../../utils/mentorEngine';
import { GuideChatMessageText } from './GuideChatMessageText';

export interface MentorMessageCardProps {
  readonly msg: MentorMessage;
  readonly isLoading: boolean;
  readonly executedActionKey: string | null;
  readonly isSavedMemory: boolean;
  readonly onTriggerAction: (action: MentorAction, key: string) => void;
  readonly onDispatchFollowUp: (prompt: string) => void;
  readonly onRememberInsight: (msg: MentorMessage) => void;
}

export const MentorMessageCard = memo(function MentorMessageCard({
  msg,
  isLoading,
  executedActionKey,
  isSavedMemory,
  onTriggerAction,
  onDispatchFollowUp,
  onRememberInsight,
}: MentorMessageCardProps) {
  return (
    <article className="p-3 rounded-md bg-surface-canvas border border-subtle space-y-2 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold text-ink-primary">{msg.title || 'Your Guide'}</h3>
        {msg.specCitations && msg.specCitations.length > 0 && (
          <span className="text-[11px] font-mono text-[var(--course-accent)]">
            {msg.specCitations.join(' · ')}
          </span>
        )}
      </div>

      {msg.toolBadges && msg.toolBadges.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="mentor-tool-badges">
          {msg.toolBadges.map((badge) => (
            <span
              key={badge}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950/50 border border-emerald-500/40 text-[11px] font-medium text-emerald-200"
            >
              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{badge}</span>
            </span>
          ))}
        </div>
      )}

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
            const confirmedText =
              action.kind === 'schedule-review-block'
                ? `${action.label} · Scheduled`
                : `${action.label} · Loaded`;
            return (
              <button
                key={actionKey}
                type="button"
                onClick={() => onTriggerAction(action, actionKey)}
                className="px-2.5 py-1.5 rounded-[4px] bg-surface-interactive hover:bg-white/[0.08] border border-strong hover:border-[var(--course-accent)]/60 text-xs font-medium text-ink-primary inline-flex items-center gap-1.5 transition-colors"
              >
                <span>{wasTriggered ? confirmedText : action.label}</span>
                <ArrowUpRight className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}

      <div className="pt-1 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap gap-1.5">
          {msg.followUpPrompts &&
            msg.followUpPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isLoading}
                onClick={() => onDispatchFollowUp(prompt)}
                className="px-2 py-1 text-[11px] text-ink-secondary hover:text-white bg-surface-elevated hover:bg-surface-interactive border border-subtle rounded-[4px] transition-colors"
              >
                {prompt}
              </button>
            ))}
        </div>
        <button
          type="button"
          onClick={() => onRememberInsight(msg)}
          disabled={isSavedMemory}
          className="px-2 py-0.5 text-[11px] text-ink-muted hover:text-white disabled:text-emerald-300 bg-surface-elevated hover:bg-surface-interactive border border-subtle rounded-[4px] inline-flex items-center gap-1 transition-colors"
        >
          {isSavedMemory ? (
            <>
              <BookmarkCheck className="w-3 h-3 text-emerald-400" aria-hidden="true" />
              <span>Remembered</span>
            </>
          ) : (
            <>
              <BookmarkPlus className="w-3 h-3" aria-hidden="true" />
              <span>Remember this insight</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
});

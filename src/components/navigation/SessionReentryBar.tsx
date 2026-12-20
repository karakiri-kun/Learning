import { memo } from 'react';
import { Play } from 'lucide-react';
import {
  formatAwayDuration,
  type FocusDriftReason,
  type SessionReentryPrompt,
} from '../../hooks/useSessionFocusGuard';

interface SessionReentryBarProps {
  prompt: SessionReentryPrompt;
  onResume: (reason?: FocusDriftReason) => void;
}

const DRIFT_CHIPS: readonly { id: FocusDriftReason; label: string }[] = [
  { id: 'quick-break', label: 'Quick break' },
  { id: 'got-distracted', label: 'Got distracted' },
  { id: 'looking-up-notes', label: 'Looking up notes' },
];

export const SessionReentryBar = memo(function SessionReentryBar({
  prompt,
  onResume,
}: SessionReentryBarProps) {
  return (
    <div
      role="status"
      data-testid="session-reentry-bar"
      className="px-4 py-2.5 bg-[var(--surface-elevated)] border-b border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs shrink-0"
    >
      <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
        <span className="font-medium text-[var(--text-primary)]">
          Welcome back <span className="font-mono text-amber-300">(away {formatAwayDuration(prompt.awaySeconds)})</span>
        </span>
        <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
        <span className="text-[var(--text-secondary)]">Resume where you left off?</span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap shrink-0 self-end sm:self-center">
        {DRIFT_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            data-testid={`reentry-chip-${chip.id}`}
            onClick={() => onResume(chip.id)}
            className="px-2 py-1 rounded-md text-[11px] text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] transition-colors"
          >
            {chip.label}
          </button>
        ))}
        <button
          type="button"
          data-testid="reentry-resume-btn"
          onClick={() => onResume()}
          style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
          className="px-3 py-1 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1 transition-all"
        >
          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
          <span>Resume</span>
        </button>
      </div>
    </div>
  );
});

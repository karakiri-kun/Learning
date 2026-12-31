import { memo, useCallback, useState } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import { useModalFocusTrap } from '../../hooks/useModalFocusTrap';
import type { LockInGuardViolation } from '../../types/workbench';
import { ModalDialog } from '../ui/ModalDialog';

interface StrictLockInModalProps {
  mode: 'violation' | 'abandon' | null;
  violation: LockInGuardViolation | null;
  activeBlockTitle: string | null;
  onStayFocused: () => void;
  onConfirmBreakLockIn: (reason: string) => void;
}

const QUICK_EXIT_REASONS = [
  'Urgent interruption outside study',
  'Switching plan priority intentionally',
  'Need a break earlier than planned',
] as const;

export const StrictLockInModal = memo(function StrictLockInModal({
  mode,
  violation,
  activeBlockTitle,
  onStayFocused,
  onConfirmBreakLockIn,
}: StrictLockInModalProps) {
  const [reason, setReason] = useState<string>('');
  const [showBreakForm, setShowBreakForm] = useState<boolean>(mode === 'abandon');

  const handleDismissToFocus = useCallback(() => {
    setShowBreakForm(false);
    setReason('');
    onStayFocused();
  }, [onStayFocused]);

  const dialogRef = useModalFocusTrap<HTMLDivElement>(Boolean(mode), handleDismissToFocus);

  const showingExitForm = mode === 'abandon' || showBreakForm;

  return (
    <ModalDialog
      isOpen={Boolean(mode)}
      testId="strict-lockin-modal"
      backdropClassName="z-50 bg-black/70 flex items-center justify-center p-4"
      bare
      dismissOnBackdropClick={false}
      dismissOnEscape={false}
      onClose={handleDismissToFocus}
    >
      <div
        ref={dialogRef}
        aria-labelledby="strict-lockin-title"
        className="w-full max-w-md rounded-md bg-surface-panel border border-strong shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {mode === 'violation' ? (
              <Lock
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <h2 id="strict-lockin-title" className="text-sm font-semibold text-ink-primary">
                {mode === 'violation'
                  ? `Strict Lock-In Active`
                  : `End Focus Block Early?`}
              </h2>
              <p className="text-xs text-ink-muted mt-1.5 leading-relaxed">
                {mode === 'violation' && violation
                  ? violation.reason
                  : `You are currently committed to "${activeBlockTitle ?? 'your active focus block'}". Logging a brief reason keeps your adherence history honest.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismissToFocus}
            aria-label="Return to focus block"
            className="min-h-9 min-w-9 inline-flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-surface-elevated p-1.5 rounded-md transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {showingExitForm ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reason.trim()) return;
              const submitted = reason.trim();
              setReason('');
              setShowBreakForm(false);
              onConfirmBreakLockIn(submitted);
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <label htmlFor="lockin-exit-reason" className="text-xs font-medium text-ink-secondary block">
                Why are you ending this focus block early?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EXIT_REASONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReason(preset)}
                    className="px-2 py-1 text-xs text-ink-secondary hover:text-ink-primary bg-surface-overlay border border-strong rounded"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id="lockin-exit-reason"
                data-testid="lockin-exit-reason-input"
                type="text"
                required
                placeholder="Type a short accountability note..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 text-xs text-ink-primary bg-surface-canvas border border-strong rounded focus:outline-none focus:border-[var(--course-accent)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDismissToFocus}
                className="tactile-primary px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded whitespace-nowrap"
              >
                Stay Locked In
              </button>
              <button
                type="submit"
                data-testid="confirm-end-lockin-btn"
                disabled={!reason.trim()}
                className="px-3 py-1.5 text-xs font-medium text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 border border-rose-500/40 rounded whitespace-nowrap"
              >
                End Block &amp; Log Reason
              </button>
            </div>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              data-testid="request-break-lockin-btn"
              onClick={() => setShowBreakForm(true)}
              className="text-xs text-ink-muted hover:text-rose-300"
            >
              Break lock-in early...
            </button>
            <button
              type="button"
              data-testid="stay-focused-btn"
              onClick={onStayFocused}
              className="tactile-primary px-4 py-1.5 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded whitespace-nowrap"
            >
              Return to Focus Block
            </button>
          </div>
        )}
      </div>
    </ModalDialog>
  );
});

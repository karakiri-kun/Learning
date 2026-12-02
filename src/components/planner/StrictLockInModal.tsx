import { memo, useEffect, useState } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import type { LockInGuardViolation } from '../../types/workbench';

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

  useEffect(() => {
    if (!mode) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowBreakForm(false);
        setReason('');
        onStayFocused();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onStayFocused]);

  if (!mode) return null;

  const showingExitForm = mode === 'abandon' || showBreakForm;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="strict-lockin-title"
      data-testid="strict-lockin-modal"
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-md bg-[#16181D] border border-[#323746] shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {mode === 'violation' ? (
              <Lock className="w-4 h-4 text-[#E05A2B] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <h2 id="strict-lockin-title" className="text-sm font-semibold text-[#F5F7FA]">
                {mode === 'violation'
                  ? `Strict Lock-In Active`
                  : `End Focus Block Early?`}
              </h2>
              <p className="text-xs text-[#B4BAC6] mt-1 leading-relaxed">
                {mode === 'violation' && violation
                  ? violation.reason
                  : `You are currently committed to "${activeBlockTitle ?? 'your active focus block'}". Logging a brief reason keeps your adherence history honest.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowBreakForm(false);
              setReason('');
              onStayFocused();
            }}
            aria-label="Return to focus block"
            className="text-[#8B92A0] hover:text-white p-1 rounded"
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
              <label htmlFor="lockin-exit-reason" className="text-xs font-medium text-[#C4C9D4] block">
                Why are you ending this focus block early?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EXIT_REASONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReason(preset)}
                    className="px-2 py-1 text-[11px] text-[#C4C9D4] hover:text-white bg-[#1E222B] border border-[#2E3442] rounded-[4px]"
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
                className="w-full px-3 py-2 text-xs text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px] focus:outline-none focus:border-[#E05A2B]"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowBreakForm(false);
                  setReason('');
                  onStayFocused();
                }}
                className="tactile-primary px-3.5 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] whitespace-nowrap"
              >
                Stay Locked In
              </button>
              <button
                type="submit"
                data-testid="confirm-end-lockin-btn"
                disabled={!reason.trim()}
                className="px-3 py-1.5 text-xs font-medium text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 border border-rose-500/40 rounded-[4px] whitespace-nowrap"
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
              className="text-xs text-[#8B92A0] hover:text-rose-300"
            >
              Break lock-in early...
            </button>
            <button
              type="button"
              data-testid="stay-focused-btn"
              onClick={onStayFocused}
              className="tactile-primary px-4 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] whitespace-nowrap"
            >
              Return to Focus Block
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

import { X } from 'lucide-react';
import { memo, useEffect } from 'react';

export type StatusNoticeTone = 'ok' | 'error' | 'info';

export interface StatusNoticeProps {
  message: string;
  tone: StatusNoticeTone;
  onDismiss: () => void;
  autoDismissMs?: number | null;
  className?: string;
}

const DEFAULT_TRANSIENT_AUTO_DISMISS_MS = 4000;

const TONE_CLASSES: Record<StatusNoticeTone, string> = {
  ok: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  error: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  info: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
};

export const StatusNotice = memo(function StatusNotice({
  message,
  tone,
  onDismiss,
  autoDismissMs,
  className = '',
}: StatusNoticeProps) {
  const isError = tone === 'error';
  const effectiveAutoDismissMs =
    autoDismissMs === undefined
      ? isError
        ? null
        : DEFAULT_TRANSIENT_AUTO_DISMISS_MS
      : autoDismissMs;

  useEffect(() => {
    if (!effectiveAutoDismissMs || effectiveAutoDismissMs <= 0) return;
    const timerId = window.setTimeout(() => {
      onDismiss();
    }, effectiveAutoDismissMs);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [message, effectiveAutoDismissMs, onDismiss]);

  return (
    <div
      data-feedback-surface={isError ? 'persistent-error' : 'transient'}
      role={isError ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${TONE_CLASSES[tone]} ${className}`.trim()}
    >
      <span className="min-w-0 flex-1 break-words">{message}</span>
      <button
        type="button"
        aria-label="Dismiss notice"
        onClick={onDismiss}
        className="shrink-0 rounded p-0.5 opacity-70 transition-opacity hover:opacity-100 focus:opacity-100 focus:outline-none cursor-pointer"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
});

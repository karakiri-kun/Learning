import { memo } from 'react';
import { X } from 'lucide-react';
import type { NotificationAction, PlannerNotification } from '../../types/workbench';

interface NotificationToastStackProps {
  toasts: PlannerNotification[];
  onDismiss: (id: string) => void;
  onTriggerAction: (action: NotificationAction, toastId: string) => void;
}

export const NotificationToastStack = memo(function NotificationToastStack({
  toasts,
  onDismiss,
  onTriggerAction,
}: NotificationToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      data-testid="notification-toast-stack"
      className="fixed bottom-14 right-4 z-50 flex flex-col gap-2 w-[330px] max-w-[calc(100vw-32px)] pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          data-testid="planner-toast"
          className={`pointer-events-auto p-3 rounded-md bg-[var(--surface-elevated)] border shadow-xl space-y-1.5 ${
            toast.severity === 'urgent'
              ? 'border-rose-500/55'
              : toast.severity === 'warning'
                ? 'border-amber-500/50'
                : toast.severity === 'success'
                  ? 'border-emerald-500/45'
                  : 'border-[var(--border-strong)]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-[var(--text-primary)]">{toast.title}</div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-[var(--text-muted)] hover:text-white p-0.5 rounded shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="text-[11.5px] leading-snug text-[var(--text-secondary)]">{toast.message}</p>
          {toast.action && (
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => onTriggerAction(toast.action!, toast.id)}
                className="text-xs font-semibold text-[var(--course-accent)] hover:brightness-110"
              >
                {toast.action.label} →
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
});

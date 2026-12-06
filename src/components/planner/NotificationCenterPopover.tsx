import { memo, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCheck,
  Trash2,
} from 'lucide-react';
import { isNotificationsMuted } from '../../utils/notificationEngine';
import type {
  NotificationAction,
  NotificationPreferences,
  PlannerNotification,
} from '../../types/workbench';

interface NotificationCenterPopoverProps {
  notifications: PlannerNotification[];
  unreadCount: number;
  prefs: NotificationPreferences;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onToggleMute1h: () => void;
  onTriggerAction: (action: NotificationAction) => void;
  onOpenPlannerSettings: () => void;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const NotificationCenterPopover = memo(function NotificationCenterPopover({
  notifications,
  unreadCount,
  prefs,
  onMarkRead,
  onMarkAllRead,
  onClearAll,
  onToggleMute1h,
  onTriggerAction,
  onOpenPlannerSettings,
}: NotificationCenterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const muted = isNotificationsMuted(prefs, Date.now());

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="notification-center-btn"
        aria-expanded={isOpen}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        title={muted ? 'Notifications muted — click to open center' : 'Study Notifications & Alerts'}
        onClick={() => setIsOpen((v) => !v)}
        className={`min-h-9 min-w-9 p-2 text-xs font-medium rounded-md flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)] ${
          isOpen
            ? 'bg-white/[0.09] text-white'
            : 'text-[#98A1B3] hover:text-white hover:bg-white/[0.06]'
        }`}
      >
        {muted ? (
          <BellOff className="w-3.5 h-3.5 text-[#98A1B3]" aria-hidden="true" />
        ) : (
          <Bell
            className="w-3.5 h-3.5"
            style={unreadCount > 0 || isOpen ? { color: 'var(--course-accent)' } : undefined}
            aria-hidden="true"
          />
        )}
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-count"
            className="font-mono tabular-nums text-[11px] font-semibold"
            style={{ color: 'var(--course-accent)' }}
          >
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notification Center"
          data-testid="notification-center-popover"
          className="fixed right-3 top-14 z-50 w-[340px] max-w-[calc(100vw-24px)] rounded-md bg-[#16181D] border border-[#2E3340] shadow-2xl overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-[#242832] flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#F3F4F6]">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMute1h}
                title={muted ? 'Unmute notifications' : 'Snooze non-urgent alerts for 1 hour'}
                className={`min-h-7 px-2.5 py-1 text-xs rounded-[4px] border transition-colors ${
                  muted
                    ? 'text-amber-300 bg-amber-500/15 border-amber-500/40'
                    : 'text-[#9CA3AF] hover:text-white bg-[#1D2028] border-[#2C313E]'
                }`}
              >
                {muted ? 'Unmute' : 'Mute 1h'}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  aria-label="Mark all notifications read"
                  title="Mark all read"
                  className="min-h-7 min-w-7 p-1.5 inline-flex items-center justify-center text-[#9CA3AF] hover:text-white rounded"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  aria-label="Clear notification history"
                  title="Clear all"
                  className="min-h-7 min-w-7 p-1.5 inline-flex items-center justify-center text-[#9CA3AF] hover:text-rose-300 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[340px] overflow-y-auto divide-y divide-[#222630]">
            {notifications.length === 0 ? (
              <div className="p-4 text-xs text-[#98A1B3] text-center space-y-2">
                <p>No alerts yet. Schedule a mastery plan or start a focus block to receive pacing reminders.</p>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenPlannerSettings();
                  }}
                  style={{ color: 'var(--course-accent)' }}
                  className="text-xs font-medium hover:brightness-125"
                >
                  Open Mastery Planner →
                </button>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`px-3.5 py-2.5 space-y-1 transition-colors ${
                    item.read ? 'bg-[#16181D] opacity-75' : 'bg-[#1B1F27] hover:bg-[#20242E]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onMarkRead(item.id)}
                    className="w-full text-left space-y-1 rounded focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#98A1B3]">
                      <span
                        className={
                          item.severity === 'urgent'
                            ? 'text-rose-300 font-semibold'
                            : item.severity === 'warning'
                              ? 'text-amber-300 font-semibold'
                              : item.severity === 'success'
                                ? 'text-emerald-400 font-semibold'
                                : 'text-sky-300 font-semibold'
                        }
                      >
                        {item.severity === 'urgent'
                          ? 'Action Required'
                          : item.severity === 'warning'
                            ? 'Pacing Alert'
                            : item.severity === 'success'
                              ? 'Completed'
                              : 'Notice'}
                      </span>
                      <span className="font-mono tabular-nums">{formatRelativeTime(item.createdAt)}</span>
                    </div>
                    <div className="text-xs font-semibold text-[#F3F4F6]">{item.title}</div>
                    <p className="text-xs leading-snug text-[#CBD1DC]">{item.message}</p>
                  </button>
                  {item.action && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onMarkRead(item.id);
                          setIsOpen(false);
                          onTriggerAction(item.action!);
                        }}
                        style={{ color: 'var(--course-accent)' }}
                        className="text-xs font-medium hover:brightness-125"
                      >
                        {item.action.label} →
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
});

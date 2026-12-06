import { Bell } from 'lucide-react';
import type { NotificationPreferences } from '../../types/workbench';

interface NotificationPrefsSectionProps {
  notificationPrefs: NotificationPreferences;
  browserPermission: NotificationPermission | 'unsupported';
  onUpdateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;
  onRequestBrowserPermission: () => Promise<NotificationPermission | 'unsupported'>;
  onSendTestNotification: () => void;
}

export function NotificationPrefsSection({
  notificationPrefs,
  browserPermission,
  onUpdateNotificationPrefs,
  onRequestBrowserPermission,
  onSendTestNotification,
}: NotificationPrefsSectionProps) {
  return (
    <section className="space-y-3.5 p-4 rounded-md bg-[#1A1C22] border border-[#2A2E38]">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[var(--course-accent)]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#F3F4F6]">
            02. Built-in Notification System
          </h3>
        </div>
        <button
          type="button"
          data-testid="send-test-notification-btn"
          onClick={onSendTestNotification}
          className="tactile-surface px-2.5 py-1 text-xs font-medium text-[#ECEEF2] bg-[#252932] hover:bg-[#303542] border border-[#363B47] rounded-[4px] whitespace-nowrap shrink-0"
        >
          Send Test Alert
        </button>
      </div>

      <div className="space-y-2.5 text-xs">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-[#C4C9D4]">In-app live toast alerts &amp; action banners</span>
          <input
            type="checkbox"
            checked={notificationPrefs.inAppToasts}
            onChange={(e) => onUpdateNotificationPrefs({ inAppToasts: e.target.checked })}
            className="accent-[var(--course-accent)] w-4 h-4"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-[#C4C9D4]">Subtle Web Audio chimes on block milestones</span>
          <input
            type="checkbox"
            checked={notificationPrefs.soundChimes}
            onChange={(e) => onUpdateNotificationPrefs({ soundChimes: e.target.checked })}
            className="accent-[var(--course-accent)] w-4 h-4"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-[#C4C9D4]">Live countdown timer in browser tab title</span>
          <input
            type="checkbox"
            checked={notificationPrefs.tabTitleTimer}
            onChange={(e) => onUpdateNotificationPrefs({ tabTitleTimer: e.target.checked })}
            className="accent-[var(--course-accent)] w-4 h-4"
          />
        </label>

        <div className="flex items-center justify-between gap-3">
          <span className="text-[#C4C9D4]">
            Browser desktop notifications ({browserPermission})
          </span>
          {browserPermission === 'granted' ? (
            <input
              type="checkbox"
              checked={notificationPrefs.browserNotifications}
              onChange={(e) =>
                onUpdateNotificationPrefs({ browserNotifications: e.target.checked })
              }
              className="accent-[var(--course-accent)] w-4 h-4"
            />
          ) : browserPermission === 'unsupported' ? (
            <span className="text-[11px] text-[#7B8291]">Not supported here</span>
          ) : (
            <button
              type="button"
              onClick={() => void onRequestBrowserPermission()}
              className="px-2.5 py-1 text-xs font-medium text-[#ECEEF2] bg-[#252932] hover:bg-[#303542] border border-[#363B47] rounded-[4px] whitespace-nowrap shrink-0"
            >
              Enable Desktop Alerts
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <label htmlFor="idle-reminder-mins" className="text-[#C4C9D4]">
            Idle focus check-in after (min, 0 = off)
          </label>
          <input
            id="idle-reminder-mins"
            type="number"
            min={0}
            max={30}
            value={notificationPrefs.idleReminderMinutes}
            onChange={(e) =>
              onUpdateNotificationPrefs({
                idleReminderMinutes: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
              })
            }
            className="w-20 px-2 py-1 text-xs font-mono tabular-nums text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px]"
          />
        </div>

        <div className="pt-2 border-t border-[#262A34] space-y-2">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-[#C4C9D4]">Quiet hours (suppress audio &amp; desktop popups)</span>
            <input
              type="checkbox"
              checked={notificationPrefs.quietHoursEnabled}
              onChange={(e) =>
                onUpdateNotificationPrefs({ quietHoursEnabled: e.target.checked })
              }
              className="accent-[var(--course-accent)] w-4 h-4"
            />
          </label>
          {notificationPrefs.quietHoursEnabled && (
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <span>From</span>
              <input
                type="time"
                value={notificationPrefs.quietHoursStart}
                onChange={(e) =>
                  onUpdateNotificationPrefs({ quietHoursStart: e.target.value || '22:30' })
                }
                className="px-2 py-1 font-mono tabular-nums text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px]"
              />
              <span>to</span>
              <input
                type="time"
                value={notificationPrefs.quietHoursEnd}
                onChange={(e) =>
                  onUpdateNotificationPrefs({ quietHoursEnd: e.target.value || '07:30' })
                }
                className="px-2 py-1 font-mono tabular-nums text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px]"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

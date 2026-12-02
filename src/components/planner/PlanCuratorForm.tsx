import { useEffect, useState } from 'react';
import { Bell, CalendarCheck2, Shield, Sparkles, Zap } from 'lucide-react';
import type {
  EnforcementMode,
  NotificationPreferences,
  StudyPacePreset,
  StudyPlanConfig,
} from '../../types/workbench';

interface PlanCuratorFormProps {
  config: StudyPlanConfig;
  notificationPrefs: NotificationPreferences;
  browserPermission: NotificationPermission | 'unsupported';
  todayKey: string;
  onApplyMaxVelocityAutopilot: () => void;
  onSavePlan: (nextConfig: StudyPlanConfig) => void;
  onUpdateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;
  onRequestBrowserPermission: () => Promise<NotificationPermission | 'unsupported'>;
  onSendTestNotification: () => void;
}

const DAY_BUTTONS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 0, label: 'Sun' },
] as const;

const PACE_PRESETS: Array<{
  id: StudyPacePreset;
  label: string;
  dailyMinutes: number;
  focusBlockMinutes: number;
  note: string;
}> = [
  { id: 'steady', label: 'Steady · 30m/day', dailyMinutes: 30, focusBlockMinutes: 20, note: 'Sustainable' },
  { id: 'accelerated', label: 'Fast · 60m/day', dailyMinutes: 60, focusBlockMinutes: 25, note: 'Recommended' },
  { id: 'intensive', label: 'Sprint · 90m/day', dailyMinutes: 90, focusBlockMinutes: 30, note: 'Shortest time' },
];

const ENFORCEMENT_OPTIONS: Array<{
  mode: EnforcementMode;
  title: string;
  desc: string;
}> = [
  {
    mode: 'guided',
    title: 'Guided',
    desc: 'Gentle schedule reminders and pacing nudges. Free navigation at any time.',
  },
  {
    mode: 'firm',
    title: 'Firm',
    desc: 'Active focus-window nudges, overdue alerts, and structured session logging.',
  },
  {
    mode: 'strict',
    title: 'Strict Lock-In',
    desc: 'Blocks switching to off-plan lessons or catalog/quirk detours while a focus block runs; requires logging a reason to end early.',
  },
];

export function PlanCuratorForm({
  config,
  notificationPrefs,
  browserPermission,
  todayKey,
  onApplyMaxVelocityAutopilot,
  onSavePlan,
  onUpdateNotificationPrefs,
  onRequestBrowserPermission,
  onSendTestNotification,
}: PlanCuratorFormProps) {
  const [draft, setDraft] = useState<StudyPlanConfig>(config);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const toggleDay = (day: number) => {
    setDraft((prev) => {
      const exists = prev.studyDays.includes(day);
      if (exists && prev.studyDays.length === 1) return prev; // Keep at least 1 study day
      const next = exists
        ? prev.studyDays.filter((d) => d !== day)
        : [...prev.studyDays, day].sort((a, b) => a - b);
      return { ...prev, studyDays: next };
    });
  };

  return (
    <div className="space-y-5">
      {/* One-Click Zero-Config Autopilot Banner */}
      <section className="p-3.5 rounded-md bg-[#201A18] border border-[#E05A2B]/45 flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F7FA]">
            <Zap className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
            <span>Maximum Mastery Autopilot (Pre-Applied)</span>
          </div>
          <p className="text-[11.5px] text-[#C4C9D4]">
            120m/day · 7 days/week · 30m sprints / 5m breaks · Strict Lock-In · 1d/3d/7d spaced
            reviews · 23:00–07:00 quiet hours.
          </p>
        </div>
        <button
          type="button"
          data-testid="apply-max-autopilot-setup-btn"
          onClick={onApplyMaxVelocityAutopilot}
          className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Apply Max Plan Now</span>
        </button>
      </section>

      {/* Section 1: Schedule & Velocity */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSavePlan(draft);
        }}
        className="space-y-4 p-4 rounded-md bg-[#1A1C22] border border-[#2A2E38]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-[#E05A2B]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F3F4F6]">
              01. Curate Your Mastery Schedule
            </h3>
          </div>
          <span className="text-[11px] text-[#8B92A0]">Auto-calculates shortest viable path</span>
        </div>

        {/* Goal Mode Toggle */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#C4C9D4] block">Planning Mode</label>
          <div className="grid grid-cols-2 gap-1.5 bg-[#111214] p-1 rounded-[4px] border border-[#262A34]">
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, goalMode: 'daily-budget' }))}
              className={`py-1.5 px-2.5 text-xs font-medium rounded-[3px] whitespace-nowrap transition-colors ${
                draft.goalMode === 'daily-budget'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Daily Time Budget
            </button>
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, goalMode: 'target-date' }))}
              className={`py-1.5 px-2.5 text-xs font-medium rounded-[3px] whitespace-nowrap transition-colors ${
                draft.goalMode === 'target-date'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Target Finish Date
            </button>
          </div>
        </div>

        {/* Pace Presets or Target Date */}
        {draft.goalMode === 'daily-budget' ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 @[420px]:grid-cols-3 gap-2">
              {PACE_PRESETS.map((preset) => {
                const selected =
                  draft.pacePreset === preset.id && draft.dailyMinutes === preset.dailyMinutes;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        pacePreset: preset.id,
                        dailyMinutes: preset.dailyMinutes,
                        focusBlockMinutes: preset.focusBlockMinutes,
                      }))
                    }
                    className={`p-2.5 text-left rounded-[4px] border transition-colors ${
                      selected
                        ? 'bg-[#262120] border-[#E05A2B]/70 text-white'
                        : 'bg-[#131518] border-[#262A34] text-[#C4C9D4] hover:border-[#383E4C]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{preset.label}</div>
                    <div className="text-[11px] text-[#8B92A0] mt-0.5">{preset.note}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label htmlFor="daily-mins-input" className="text-xs text-[#C4C9D4]">
                Custom daily budget (minutes)
              </label>
              <input
                id="daily-mins-input"
                type="number"
                min={15}
                max={240}
                step={5}
                value={draft.dailyMinutes}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    pacePreset: 'custom',
                    dailyMinutes: Math.max(15, Math.min(240, Number(e.target.value) || 30)),
                  }))
                }
                className="w-24 px-2.5 py-1 text-xs font-mono tabular-nums text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px] focus:outline-none focus:border-[#E05A2B]"
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="target-finish-date" className="text-xs text-[#C4C9D4]">
              Target Mastery Date (auto-computes required daily pace)
            </label>
            <input
              id="target-finish-date"
              type="date"
              min={todayKey}
              value={draft.targetFinishDate ?? todayKey}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  targetFinishDate: e.target.value || todayKey,
                }))
              }
              className="px-2.5 py-1 text-xs font-mono tabular-nums text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px] focus:outline-none focus:border-[#E05A2B]"
            />
          </div>
        )}

        {/* Study Days Selector */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-[#C4C9D4] block">Available Study Days</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {DAY_BUTTONS.map(({ day, label }) => {
              const active = draft.studyDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDay(day)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-[4px] border whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#262932] text-white border-[#E05A2B]/65'
                      : 'bg-[#131518] text-[#8B92A0] border-[#262A34] hover:text-[#ECEEF2]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preferred Start Time & Block/Break Lengths */}
        <div className="grid grid-cols-1 @[420px]:grid-cols-3 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs text-[#9CA3AF]">Daily Start Time</span>
            <input
              type="time"
              value={draft.preferredStartTime}
              onChange={(e) =>
                setDraft((p) => ({ ...p, preferredStartTime: e.target.value || '19:00' }))
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs text-[#9CA3AF]">Focus Block (min)</span>
            <input
              type="number"
              min={15}
              max={90}
              step={5}
              value={draft.focusBlockMinutes}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  focusBlockMinutes: Math.max(15, Math.min(90, Number(e.target.value) || 25)),
                }))
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs text-[#9CA3AF]">Break (min)</span>
            <input
              type="number"
              min={3}
              max={20}
              step={1}
              value={draft.breakMinutes}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  breakMinutes: Math.max(3, Math.min(20, Number(e.target.value) || 5)),
                }))
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F3F4F6] bg-[#111214] border border-[#2D323E] rounded-[4px]"
            />
          </label>
        </div>

        {/* Accountability / Enforcement Mode */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#C4C9D4]">
            <Shield className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span>Enforcement Level</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {ENFORCEMENT_OPTIONS.map((opt) => {
              const selected = draft.enforcementMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  data-testid={`enforcement-mode-${opt.mode}`}
                  aria-pressed={selected}
                  onClick={() => setDraft((p) => ({ ...p, enforcementMode: opt.mode }))}
                  className={`p-2.5 text-left rounded-[4px] border transition-colors ${
                    selected
                      ? 'bg-[#262120] border-[#E05A2B]/70'
                      : 'bg-[#131518] border-[#262A34] hover:border-[#383E4C]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#F3F4F6]">{opt.title}</div>
                  <div className="text-[11.5px] text-[#9CA3AF] mt-0.5 leading-snug">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Spaced Repetition Toggle */}
        <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
          <span className="text-xs text-[#C4C9D4]">
            Auto-schedule 1d / 3d / 7d spaced-repetition reviews for weak skills
          </span>
          <input
            type="checkbox"
            checked={draft.includeSpacedReviews}
            onChange={(e) => setDraft((p) => ({ ...p, includeSpacedReviews: e.target.checked }))}
            className="accent-[#E05A2B] w-4 h-4 shrink-0"
          />
        </label>

        <div className="pt-1 flex items-center justify-end gap-2">
          <button
            type="submit"
            data-testid="build-mastery-schedule-btn"
            className="tactile-primary px-4 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Build Mastery Schedule</span>
          </button>
        </div>
      </form>

      {/* Section 2: Built-In Notification Channels */}
      <section className="space-y-3.5 p-4 rounded-md bg-[#1A1C22] border border-[#2A2E38]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#E05A2B]" aria-hidden="true" />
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
              className="accent-[#E05A2B] w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-[#C4C9D4]">Subtle Web Audio chimes on block milestones</span>
            <input
              type="checkbox"
              checked={notificationPrefs.soundChimes}
              onChange={(e) => onUpdateNotificationPrefs({ soundChimes: e.target.checked })}
              className="accent-[#E05A2B] w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-[#C4C9D4]">Live countdown timer in browser tab title</span>
            <input
              type="checkbox"
              checked={notificationPrefs.tabTitleTimer}
              onChange={(e) => onUpdateNotificationPrefs({ tabTitleTimer: e.target.checked })}
              className="accent-[#E05A2B] w-4 h-4"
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
                className="accent-[#E05A2B] w-4 h-4"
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
                className="accent-[#E05A2B] w-4 h-4"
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
    </div>
  );
}

import { useEffect, useState } from 'react';
import { CalendarCheck2, Shield, Sparkles, Zap } from 'lucide-react';
import type {
  EnforcementMode,
  NotificationPreferences,
  StudyPacePreset,
  StudyPlanConfig,
} from '../../types/workbench';
import { MAX_DAILY_STUDY_MINUTES } from '../../utils/planner/plannerDateAndDefaults';
import { NotificationPrefsSection } from './NotificationPrefsSection';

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
  { id: 'intensive', label: 'Sprint · 90m/day', dailyMinutes: 90, focusBlockMinutes: 30, note: 'Shortest multi-day' },
  { id: 'custom', label: '1-Day Cram · 8h', dailyMinutes: 480, focusBlockMinutes: 90, note: '1-Day Plan' },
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
      <section className="p-3.5 rounded-md bg-surface-elevated border border-[var(--course-accent)]/45 flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
            <Zap className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
            <span>1-Click Maximum Mastery Autopilot</span>
          </div>
          <p className="text-xs text-ink-secondary">
            120m/day · 7 days/week · 30m sprints / 5m breaks · Strict Lock-In · 1d/3d/7d spaced
            reviews · 23:00–07:00 quiet hours.
          </p>
        </div>
        <button
          type="button"
          data-testid="apply-max-autopilot-setup-btn"
          onClick={onApplyMaxVelocityAutopilot}
          className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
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
        className="space-y-4 p-4 rounded-md bg-surface-panel border border-subtle"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-[var(--course-accent)]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink-primary">
              01. Curate Your Mastery Schedule
            </h3>
          </div>
          <span className="text-[11px] text-ink-muted">Auto-calculates shortest viable path</span>
        </div>

        {/* Goal Mode Toggle */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-ink-secondary block">Planning Mode</label>
          <div className="grid grid-cols-2 gap-1.5 bg-surface-canvas p-1 rounded-[4px] border border-subtle">
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, goalMode: 'daily-budget' }))}
              className={`py-1.5 px-2.5 text-xs font-medium rounded-[3px] whitespace-nowrap transition-colors ${
                draft.goalMode === 'daily-budget'
                  ? 'bg-surface-interactive text-ink-primary'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Daily Time Budget
            </button>
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, goalMode: 'target-date' }))}
              className={`py-1.5 px-2.5 text-xs font-medium rounded-[3px] whitespace-nowrap transition-colors ${
                draft.goalMode === 'target-date'
                  ? 'bg-surface-interactive text-ink-primary'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Target Finish Date
            </button>
          </div>
        </div>

        {/* Pace Presets or Target Date */}
        {draft.goalMode === 'daily-budget' ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              {PACE_PRESETS.map((preset) => {
                const selected =
                  draft.pacePreset === preset.id && draft.dailyMinutes === preset.dailyMinutes;
                return (
                  <button
                    key={preset.label}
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
                        ? 'bg-surface-overlay border-[var(--course-accent)]/70 text-ink-primary'
                        : 'bg-surface-elevated border-subtle text-ink-secondary hover:border-strong'
                    }`}
                  >
                    <div className="text-xs font-semibold">{preset.label}</div>
                    <div className="text-[11px] text-ink-muted mt-0.5">{preset.note}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label htmlFor="daily-mins-input" className="text-xs text-ink-secondary">
                Custom daily budget (minutes, up to 10h cram)
              </label>
              <input
                id="daily-mins-input"
                type="number"
                min={15}
                max={MAX_DAILY_STUDY_MINUTES}
                step={5}
                value={draft.dailyMinutes}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    pacePreset: 'custom',
                    dailyMinutes: Math.max(15, Math.min(MAX_DAILY_STUDY_MINUTES, Number(e.target.value) || 30)),
                  }))
                }
                className="w-24 px-2.5 py-1 text-xs font-mono tabular-nums text-ink-primary bg-surface-canvas border border-strong rounded-[4px] focus:outline-none focus:border-[var(--course-accent)]"
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="target-finish-date" className="text-xs text-ink-secondary">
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
              className="px-2.5 py-1 text-xs font-mono tabular-nums text-ink-primary bg-surface-canvas border border-strong rounded-[4px] focus:outline-none focus:border-[var(--course-accent)]"
            />
          </div>
        )}

        {/* Study Days Selector */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-ink-secondary block">Available Study Days</span>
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
                      ? 'bg-surface-interactive text-ink-primary border-[var(--course-accent)]/65'
                      : 'bg-surface-elevated text-ink-muted border-subtle hover:text-ink-primary'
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
            <span className="text-xs text-ink-muted">Daily Start Time</span>
            <input
              type="time"
              value={draft.preferredStartTime}
              onChange={(e) =>
                setDraft((p) => ({ ...p, preferredStartTime: e.target.value || '19:00' }))
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary bg-surface-canvas border border-strong rounded-[4px]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs text-ink-muted">Focus Block (min)</span>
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
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary bg-surface-canvas border border-strong rounded-[4px]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs text-ink-muted">Break (min)</span>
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
              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary bg-surface-canvas border border-strong rounded-[4px]"
            />
          </label>
        </div>

        {/* Accountability / Enforcement Mode */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
            <Shield className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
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
                      ? 'bg-surface-overlay border-[var(--course-accent)]/70'
                      : 'bg-surface-elevated border-subtle hover:border-strong'
                  }`}
                >
                  <div className="text-xs font-semibold text-ink-primary">{opt.title}</div>
                  <div className="text-xs text-ink-muted mt-0.5 leading-snug">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Spaced Repetition Toggle */}
        <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
          <span className="text-xs text-ink-secondary">
            Auto-schedule 1d / 3d / 7d spaced-repetition reviews for weak skills
          </span>
          <input
            type="checkbox"
            checked={draft.includeSpacedReviews}
            onChange={(e) => setDraft((p) => ({ ...p, includeSpacedReviews: e.target.checked }))}
            className="accent-[var(--course-accent)] w-4 h-4 shrink-0"
          />
        </label>

        <div className="pt-1 flex items-center justify-end gap-2">
          <button
            type="submit"
            data-testid="build-mastery-schedule-btn"
            className="tactile-primary px-4 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Build Mastery Schedule</span>
          </button>
        </div>
      </form>

      {/* Section 2: Built-In Notification Channels */}
      <NotificationPrefsSection
        notificationPrefs={notificationPrefs}
        browserPermission={browserPermission}
        onUpdateNotificationPrefs={onUpdateNotificationPrefs}
        onRequestBrowserPermission={onRequestBrowserPermission}
        onSendTestNotification={onSendTestNotification}
      />
    </div>
  );
}

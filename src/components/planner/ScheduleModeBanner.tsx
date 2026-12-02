import { CalendarClock, Zap } from 'lucide-react';
import type { StudyPlanConfig } from '../../types/workbench';

interface ScheduleModeBannerProps {
  isConfigured: boolean;
  config: StudyPlanConfig;
  onApplyMaxVelocityAutopilot: () => void;
  onOpenSetup: () => void;
  onStartQuickSprint: (minutes: number) => void;
}

export function ScheduleModeBanner({
  isConfigured,
  config,
  onApplyMaxVelocityAutopilot,
  onOpenSetup,
  onStartQuickSprint,
}: ScheduleModeBannerProps) {
  const isFastTrackAutopilot =
    isConfigured &&
    config.dailyMinutes === 120 &&
    config.studyDays.length === 7 &&
    config.enforcementMode === 'strict';

  const enforcementLabel =
    config.enforcementMode === 'strict'
      ? 'Strict Lock-In (blocks tab switching during timer)'
      : config.enforcementMode === 'firm'
        ? 'Firm Nudges'
        : 'Gentle Reminders';

  if (!isConfigured) {
    return (
      <section
        data-testid="planner-onboarding-card"
        className="p-4 rounded-md bg-[#1A1C22] border border-[#2D323E] space-y-3.5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F5F7FA]">
              How do you want to schedule your 14 Rust lessons?
            </h2>
            <p className="text-xs leading-relaxed text-[#B4BAC6]">
              Both options build a step-by-step calendar of Guided Tasks, Mastery Gates, and
              1d/3d/7d Spaced Reviews. Pick the <strong>1-click fast-track preset</strong> or{' '}
              <strong>set your own days and hours</strong>:
            </p>
          </div>
          <CalendarClock className="w-5 h-5 text-[#E05A2B] shrink-0 mt-0.5" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 @[540px]:grid-cols-2 gap-3">
          {/* Option 1: Fast-Track Autopilot Preset */}
          <div className="p-3.5 rounded-md bg-[#16181E] border border-[#E05A2B]/40 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
                  <span>Option 1: Fast-Track Autopilot</span>
                </span>
                <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[#E05A2B]/20 text-[#F38C63] border border-[#E05A2B]/35 rounded">
                  1-Click Preset
                </span>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[#B4BAC6]">
                Best if you want an instant, high-commitment bootcamp schedule with zero setup:
              </p>
              <ul className="text-[11px] text-[#D1D5DB] space-y-1 pl-3.5 list-disc">
                <li>
                  <strong>120 min/day · 7 days/week</strong> (four 30m sprints + 5m breaks)
                </li>
                <li>
                  <strong>Strict Lock-In ON:</strong> keeps you on the active lesson tab while the
                  focus timer is counting down
                </li>
                <li>
                  <strong>Auto-schedules</strong> all 14 lessons + 1d/3d/7d spaced reviews
                </li>
              </ul>
            </div>
            <button
              type="button"
              data-testid="enable-max-autopilot-btn"
              onClick={onApplyMaxVelocityAutopilot}
              className="tactile-primary w-full px-3 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Start Fast-Track Autopilot (120m/day)</span>
            </button>
          </div>

          {/* Option 2: Custom Study Schedule */}
          <div className="p-3.5 rounded-md bg-[#16181E] border border-[#2D3342] flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                  <span>Option 2: Custom Schedule</span>
                </span>
                <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[#222630] text-[#D1D5DB] border border-[#343A48] rounded">
                  Your Pace
                </span>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[#B4BAC6]">
                Best if you study part-time, want weekends off, or prefer gentle reminders:
              </p>
              <ul className="text-[11px] text-[#D1D5DB] space-y-1 pl-3.5 list-disc">
                <li>
                  <strong>Pick your daily time:</strong> 30m, 45m, 60m, 90m, or custom minutes
                </li>
                <li>
                  <strong>Pick your study days:</strong> e.g. Mon–Fri only or specific days
                </li>
                <li>
                  <strong>Pick focus rules:</strong> Gentle Reminders, Firm Nudges, or Strict
                  Lock-In
                </li>
              </ul>
            </div>
            <button
              type="button"
              data-testid="planner-open-setup-btn"
              onClick={onOpenSetup}
              className="tactile-surface w-full px-3 py-2 text-xs font-semibold text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              <span>Customize Days, Hours &amp; Rules →</span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-[#262A34] flex items-center justify-between gap-2 flex-wrap text-xs text-[#9CA3AF]">
          <span>Don&apos;t want a multi-day calendar right now?</span>
          <button
            type="button"
            onClick={() => onStartQuickSprint(25)}
            className="font-medium text-[#ECEEF2] hover:text-white underline underline-offset-4"
          >
            Just start a single 25m focus timer →
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="active-schedule-mode-banner"
      className="p-3 rounded-md bg-[#161920] border border-[#2A2F3D] flex items-center justify-between gap-3 flex-wrap"
    >
      <div className="space-y-0.5 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
            Active Plan Mode:
          </span>
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-[#232733] text-white border border-[#343A4A]">
            {isFastTrackAutopilot ? '⚡ Fast-Track Autopilot Preset' : 'Custom Study Schedule'}
          </span>
        </div>
        <p className="text-xs text-[#B4BAC6]">
          {config.dailyMinutes}m/day · {config.studyDays.length} days/week ·{' '}
          {config.focusBlockMinutes}m sprints · {enforcementLabel}
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <button
          type="button"
          onClick={onOpenSetup}
          className="px-2.5 py-1 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] whitespace-nowrap"
        >
          Edit Days &amp; Rules
        </button>
        <button
          type="button"
          data-testid="autopilot-max-pace-btn"
          onClick={onApplyMaxVelocityAutopilot}
          title="Reset schedule to the 1-click Fast-Track Autopilot preset (120m/day, 7 days/week, Strict Lock-In)"
          className="px-2.5 py-1 text-xs font-medium text-[#F38C63] hover:text-white bg-[#261E1C] hover:bg-[#332420] border border-[#E05A2B]/40 rounded-[4px] flex items-center gap-1 whitespace-nowrap"
        >
          <Zap className="w-3 h-3" aria-hidden="true" />
          <span>
            {isFastTrackAutopilot ? 'Re-Pack Autopilot' : 'Switch to Fast-Track Autopilot'}
          </span>
        </button>
      </div>
    </section>
  );
}

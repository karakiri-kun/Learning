import { CalendarClock, Zap } from 'lucide-react';
import type { StudyPlanConfig } from '../../types/workbench';

interface ScheduleModeBannerProps {
  isConfigured: boolean;
  config: StudyPlanConfig;
  onboardingQuestion?: string;
  autopilotCoverageBullet?: string;
  onApplyMaxVelocityAutopilot: () => void;
  onOpenSetup: () => void;
  onStartQuickSprint: (minutes: number) => void;
}

export function ScheduleModeBanner({
  isConfigured,
  config,
  onboardingQuestion = 'How do you want to schedule your 14 Rust lessons?',
  autopilotCoverageBullet = 'all 14 lessons + 1d/3d/7d spaced reviews',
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
      <section data-testid="planner-onboarding-card" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-[15px] font-semibold text-[#F5F7FA] tracking-tight">
            {onboardingQuestion}
          </h2>
          <p className="text-xs text-[#9BA3B0]">
            Pick a 1-click preset or customize your study days, daily minutes, and focus rules.
          </p>
        </div>

        <div className="grid grid-cols-1 @[520px]:grid-cols-2 gap-3">
          {/* Option 1: Fast-Track Autopilot Preset */}
          <div className="p-4 rounded-md bg-[#161922] border border-white/[0.09] flex flex-col justify-between gap-4 min-w-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-white flex items-center gap-1.5">
                  <Zap
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span>Fast-Track Autopilot</span>
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">1-click</span>
              </div>
              <p className="text-xs leading-relaxed text-[#A5AEBD]">
                <strong className="text-[#ECEEF2]">120m/day · 7d/wk</strong> · Strict Lock-In ·
                Auto-schedules {autopilotCoverageBullet}.
              </p>
            </div>
            <button
              type="button"
              data-testid="enable-max-autopilot-btn"
              onClick={onApplyMaxVelocityAutopilot}
              style={{
                backgroundColor: 'color-mix(in srgb, var(--course-accent) 82%, #0B0D11)',
              }}
              className="w-full px-3 py-2 text-xs font-semibold text-white hover:brightness-110 active:brightness-95 rounded flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--course-accent)]"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Start Fast-Track (120m/day)</span>
            </button>
          </div>

          {/* Option 2: Custom Study Schedule */}
          <div className="p-4 rounded-md bg-[var(--surface-elevated)] border border-white/[0.07] flex flex-col justify-between gap-4 min-w-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-white flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                  <span>Custom Schedule</span>
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">Your pace</span>
              </div>
              <p className="text-xs leading-relaxed text-[#A5AEBD]">
                Choose your daily minutes, study days (e.g. Mon–Fri), and Gentle, Firm, or Strict
                focus rules.
              </p>
            </div>
            <button
              type="button"
              data-testid="planner-open-setup-btn"
              onClick={onOpenSetup}
              className="w-full px-3 py-2 text-xs font-medium text-[#ECEEF2] bg-white/[0.06] hover:bg-white/[0.11] rounded flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              <span>Customize Days &amp; Hours →</span>
            </button>
          </div>
        </div>

        <div className="pt-1 flex items-center justify-between gap-2 flex-wrap text-xs text-[var(--text-muted)]">
          <span>No calendar needed right now?</span>
          <button
            type="button"
            onClick={() => onStartQuickSprint(25)}
            className="font-medium text-[#CFD4DF] hover:text-white underline underline-offset-4 transition-colors"
          >
            Start a single 25m focus timer →
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="active-schedule-mode-banner"
      className="px-3.5 py-2.5 rounded-md bg-[#161922] border border-white/[0.08] flex items-center justify-between gap-3 flex-wrap"
    >
      <div className="min-w-0 space-y-0.5">
        <div className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5">
          {isFastTrackAutopilot && (
            <Zap
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
          )}
          <span>{isFastTrackAutopilot ? 'Fast-Track Plan' : 'Custom Study Plan'}</span>
        </div>
        <p className="text-[11.5px] text-[#9BA3B0]">
          {config.dailyMinutes}m/day · {config.studyDays.length}d/wk ·{' '}
          {config.focusBlockMinutes}m focus blocks ·{' '}
          {config.enforcementMode === 'strict' ? 'Strict Lock-In' : enforcementLabel}
        </p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSetup}
          className="px-2.5 py-1 text-xs font-medium text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] rounded whitespace-nowrap transition-colors"
        >
          Edit
        </button>
        <button
          type="button"
          data-testid="autopilot-max-pace-btn"
          onClick={onApplyMaxVelocityAutopilot}
          title="Reset schedule to the 1-click Fast-Track Autopilot preset (120m/day, 7 days/week, Strict Lock-In)"
          style={{ color: 'var(--course-accent)' }}
          className="px-2.5 py-1 text-xs font-medium hover:bg-white/[0.06] rounded flex items-center gap-1 whitespace-nowrap transition-colors"
        >
          <Zap className="w-3 h-3" aria-hidden="true" />
          <span>{isFastTrackAutopilot ? 'Re-Pack' : 'Fast-Track'}</span>
        </button>
      </div>
    </section>
  );
}

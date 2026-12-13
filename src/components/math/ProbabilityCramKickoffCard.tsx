import { memo, useState } from 'react';
import { ArrowRight, Clock, Crosshair, RotateCcw } from 'lucide-react';
import {
  formatTimeInputValue,
  PACE_MODE_META,
  type CramPaceMode,
} from '../../hooks/math/useProbabilityCramSchedule';
import type { MathCourseProgress } from '../../types/course';
import type { MathCramPack } from '../../types/mathCramPack';
import type { StagePlacement } from '../../utils/math/cramDiagnosticEngine';
import { CramDiagnosticPretest, type CramDiagnosticCompletion } from './CramDiagnosticPretest';

interface ProbabilityCramKickoffCardProps {
  initialPaceMode?: CramPaceMode;
  initialTargetFinishMs?: number | null;
  pack?: MathCramPack;
  progress?: MathCourseProgress;
  onConfirm: (
    paceMode: CramPaceMode,
    customTargetFinishMs?: number | null,
    stagePlacements?: Partial<Record<number, StagePlacement>>,
    passedItems?: CramDiagnosticCompletion['passedItems']
  ) => void;
  onResetPlan?: () => void;
  onCancel?: () => void;
}

const PACE_ORDER: readonly CramPaceMode[] = ['full', 'compressed', 'emergency'];

export const ProbabilityCramKickoffCard = memo(function ProbabilityCramKickoffCard({
  initialPaceMode = 'full',
  initialTargetFinishMs = null,
  pack,
  progress,
  onConfirm,
  onResetPlan,
  onCancel,
}: ProbabilityCramKickoffCardProps) {
  const [selectedPace, setSelectedPace] = useState<CramPaceMode>(initialPaceMode);
  const [targetTimeStr, setTargetTimeStr] = useState<string>(() =>
    formatTimeInputValue(initialTargetFinishMs)
  );
  const [showDiagnostic, setShowDiagnostic] = useState(false);

  const computeCustomTargetMs = (): number | null => {
    if (!targetTimeStr) return null;
    const [hStr, mStr] = targetTimeStr.split(':');
    const hours = Number(hStr);
    const mins = Number(mStr);
    if (!Number.isFinite(hours) || !Number.isFinite(mins)) return null;
    const target = new Date();
    target.setHours(hours, mins, 0, 0);
    if (target.getTime() <= Date.now()) {
      target.setDate(target.getDate() + 1);
    }
    return target.getTime();
  };

  const handleStart = () => {
    onConfirm(selectedPace, computeCustomTargetMs());
  };

  if (showDiagnostic && pack && progress) {
    return (
      <section
        data-testid="cram-kickoff-card"
        aria-label="4-Minute Diagnostic Baseline"
        className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-6 space-y-4 shadow-lg"
      >
        <CramDiagnosticPretest
          pack={pack}
          progress={progress}
          paceMode={selectedPace}
          targetFinishMs={computeCustomTargetMs()}
          onBack={() => setShowDiagnostic(false)}
          onComplete={({ placements, passedItems }) => {
            onConfirm(selectedPace, computeCustomTargetMs(), placements, passedItems);
          }}
        />
      </section>
    );
  }

  return (
    <section
      data-testid="cram-kickoff-card"
      aria-label="10-Second 1-Day Cram Kickoff"
      className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-6 space-y-5 shadow-lg"
    >
      <div className="space-y-1">
        <div className="text-[11px] font-mono uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--course-accent)' }}>
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>10-Second Day Kickoff</span>
        </div>
        <h3 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
          How much time do you have today?
        </h3>
        <p className="text-xs text-[var(--text-muted)]">
          We’ll pace all 5 stages and trigger {selectedPace === 'emergency' ? 5 : selectedPace === 'compressed' ? 10 : 15}-minute consolidation breaks so you reach the Mock Exam on time.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {PACE_ORDER.map((mode) => {
          const meta = PACE_MODE_META[mode];
          const active = selectedPace === mode;
          return (
            <button
              key={mode}
              type="button"
              data-testid={`cram-pace-${mode}`}
              onClick={() => setSelectedPace(mode)}
              style={
                active
                  ? {
                      borderColor: 'var(--course-accent)',
                      backgroundColor: 'color-mix(in srgb, var(--course-accent) 14%, transparent)',
                    }
                  : undefined
              }
              className={`text-left p-3.5 rounded-lg border transition-colors space-y-1 ${
                active
                  ? 'text-[var(--text-primary)]'
                  : 'bg-[var(--surface-panel)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-white/25'
              }`}
            >
              <div className="text-sm font-semibold">{meta.label}</div>
              <div className="text-[11.5px] text-[var(--text-muted)] leading-snug">{meta.summary}</div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span>Target finish time (optional):</span>
          <input
            type="time"
            value={targetTimeStr}
            onChange={(e) => setTargetTimeStr(e.target.value)}
            className="px-2.5 py-1 rounded-md bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--course-accent)]"
          />
        </label>

        <div className="flex items-center gap-2 flex-wrap">
          {onResetPlan && (
            <button
              type="button"
              data-testid="cram-kickoff-reset-btn"
              onClick={onResetPlan}
              className="px-3 py-2 rounded-md text-xs text-rose-300/90 hover:text-rose-200 hover:bg-rose-500/10 inline-flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset Plan</span>
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-2 rounded-md text-xs text-[var(--text-muted)] hover:text-white"
            >
              Cancel
            </button>
          )}
          {pack && progress && (
            <button
              type="button"
              data-testid="cram-kickoff-diagnostic-btn"
              onClick={() => setShowDiagnostic(true)}
              className="px-3.5 py-2 rounded-md text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] border border-[var(--border-strong)] text-[var(--text-primary)] inline-flex items-center gap-1.5"
            >
              <Crosshair className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
              <span>4-Min Diagnostic</span>
            </button>
          )}
          <button
            type="button"
            data-testid="cram-kickoff-start-btn"
            onClick={handleStart}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5"
          >
            <span>Lock In Today’s Plan</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
});

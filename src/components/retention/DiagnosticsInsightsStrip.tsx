import { memo } from 'react';
import { Activity, EyeOff, TrendingUp } from 'lucide-react';
import type { MetacognitiveDiagnosticsSnapshot } from '../../utils/diagnostics/metacognitiveDiagnostics';

interface DiagnosticsInsightsStripProps {
  snapshot: MetacognitiveDiagnosticsSnapshot;
}

export const DiagnosticsInsightsStrip = memo(function DiagnosticsInsightsStrip({
  snapshot,
}: DiagnosticsInsightsStripProps) {
  const { errorTaxonomy, focusHealth, mockTrend } = snapshot;

  return (
    <div
      data-testid="metacognitive-diagnostics-strip"
      className="grid grid-cols-1 md:grid-cols-3 gap-3"
    >
      {/* 1. Error Taxonomy */}
      <div className="rounded-xl bg-black/25 border border-[var(--border-subtle)] p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
          <span className="inline-flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Why You Lose Points</span>
          </span>
          <span className="text-[10px] font-mono text-[var(--text-muted)]">
            {snapshot.totalFailedAttempts} logged
          </span>
        </div>
        {errorTaxonomy.length > 0 ? (
          <div className="space-y-1.5">
            {errorTaxonomy.slice(0, 3).map((item) => (
              <div key={item.code} className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[var(--text-secondary)] truncate">{item.label}</span>
                  <span className="text-amber-300 shrink-0">{item.sharePct}%</span>
                </div>
                <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400/80"
                    style={{ width: `${Math.max(8, item.sharePct)}%` }}
                  />
                </div>
              </div>
            ))}
            <p className="text-[10px] text-[var(--text-muted)] pt-0.5 leading-relaxed">
              Tip: {errorTaxonomy[0].tip}
            </p>
          </div>
        ) : (
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            No mistake patterns logged yet — future misses are automatically classified (Complement, Sign Flip, σ² vs σ, Unit Scale).
          </p>
        )}
      </div>

      {/* 2. Focus Drift 7-Day Health */}
      <div className="rounded-xl bg-black/25 border border-[var(--border-subtle)] p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
          <span className="inline-flex items-center gap-1.5">
            <EyeOff className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>7-Day Focus Health</span>
          </span>
          <span className="text-[10px] font-mono text-sky-300 tabular-nums">
            {focusHealth.driftCount7d} drifts · {focusHealth.totalAwayMinutes7d}m
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-[var(--text-muted)] flex-wrap">
          <span>Distracted: {focusHealth.byReason.distracted}</span>
          <span>·</span>
          <span>Notes: {focusHealth.byReason.notes}</span>
          <span>·</span>
          <span>Break: {focusHealth.byReason.quickBreak}</span>
        </div>
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          {focusHealth.coachingTip}
        </p>
      </div>

      {/* 3. Mock Exam Trend */}
      <div className="rounded-xl bg-black/25 border border-[var(--border-subtle)] p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
            <span>Mock Exam Trend</span>
          </span>
          <span className="text-[10px] font-mono text-[var(--text-muted)]">
            {mockTrend.totalRuns} run{mockTrend.totalRuns === 1 ? '' : 's'}
          </span>
        </div>
        {mockTrend.latestScorePct !== null ? (
          <div className="space-y-1.5">
            <div className="flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-lg font-bold text-emerald-300">
                {mockTrend.latestScorePct}%
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Best {mockTrend.bestScorePct}%
              </span>
              {mockTrend.deltaFromPrevPct !== null && (
                <span
                  className={`text-[11px] ${
                    mockTrend.deltaFromPrevPct >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {mockTrend.deltaFromPrevPct >= 0
                    ? `+${mockTrend.deltaFromPrevPct}%`
                    : `${mockTrend.deltaFromPrevPct}%`}
                </span>
              )}
            </div>
            <div className="flex items-end gap-1 h-7">
              {mockTrend.recentScores.map((score, i) => (
                <div
                  key={i}
                  title={`Mock #${i + 1}: ${score}%`}
                  className="flex-1 rounded-t bg-emerald-400/70"
                  style={{ height: `${Math.max(12, score)}%` }}
                />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            Complete a 6Q or 10Q 1-Day Cram Mock Exam to track score progression and weak modules over time.
          </p>
        )}
      </div>
    </div>
  );
});

import { memo, useCallback, useMemo, useState } from 'react';
import { Cloud, HardDrive, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import type { FsrsDeck } from '../../types/fsrs';
import {
  estimateLocalFsrsProfile,
  fetchCloudFsrsProfile,
  loadFsrsCalibrationProfile,
  MIN_CALIBRATION_REVIEWS,
  saveFsrsCalibrationProfile,
  type FsrsCalibrationProfile,
} from '../../utils/fsrs/fsrsCalibration';
import { computeRetrievability } from '../../utils/fsrs/fsrsEngine';

const TARGET_RETENTION_OPTIONS = [0.85, 0.9, 0.95] as const;
const CURVE_DAYS = 14;
const BASE_STABILITY_DAYS = 5;

function buildForgettingCurvePath(stabilityDays: number, width: number, height: number): string {
  const steps = 16;
  const padX = 6;
  const padY = 6;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const day = (CURVE_DAYS * i) / steps;
    const r = computeRetrievability(day, stabilityDays);
    const x = padX + (i / steps) * innerW;
    const y = padY + (1 - r) * innerH;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

export interface FsrsCalibrationCardProps {
  deck: FsrsDeck;
  initialProfile?: FsrsCalibrationProfile;
}

export const FsrsCalibrationCard = memo(function FsrsCalibrationCard({
  deck,
  initialProfile,
}: FsrsCalibrationCardProps) {
  const { pick } = useLanguage();
  const [profile, setProfile] = useState<FsrsCalibrationProfile>(() => {
    if (initialProfile) return initialProfile;
    const stored = loadFsrsCalibrationProfile();
    if (stored.source !== 'default' || stored.reviewCount > 0) return stored;
    return estimateLocalFsrsProfile(Object.values(deck), stored.targetRetention);
  });
  const [isRecalibrating, setIsRecalibrating] = useState(false);

  const handleRecalibrate = useCallback(
    async (targetRetention = profile.targetRetention) => {
      setIsRecalibrating(true);
      try {
        const next = await fetchCloudFsrsProfile({
          targetRetention,
          localCards: Object.values(deck),
        });
        setProfile(next);
      } finally {
        setIsRecalibrating(false);
      }
    },
    [deck, profile.targetRetention]
  );

  const handleSelectTarget = useCallback(
    (nextTarget: number) => {
      const estimated = estimateLocalFsrsProfile(Object.values(deck), nextTarget);
      const saved = saveFsrsCalibrationProfile({
        ...estimated,
        source: profile.source === 'cloud' ? 'cloud' : 'local',
      });
      setProfile(saved);
      void handleRecalibrate(nextTarget);
    },
    [deck, handleRecalibrate, profile.source]
  );

  const activeScale = profile.isCalibrated ? profile.fittedStabilityScale : 1.0;
  const targetPct = Math.round(profile.targetRetention * 100);
  const empiricalPct = Math.round(profile.empiricalPassRate * 100);

  const { baselinePath, personalPath, targetLineY } = useMemo(() => {
    const w = 180;
    const h = 56;
    const padY = 6;
    return {
      baselinePath: buildForgettingCurvePath(BASE_STABILITY_DAYS, w, h),
      personalPath: buildForgettingCurvePath(BASE_STABILITY_DAYS * activeScale, w, h),
      targetLineY: padY + (1 - profile.targetRetention) * (h - padY * 2),
    };
  }, [activeScale, profile.targetRetention]);

  const badgeLabel = !profile.isCalibrated
    ? pick(
        `Collecting data (< ${MIN_CALIBRATION_REVIEWS} reviews)`,
        `Mengumpulkan data (< ${MIN_CALIBRATION_REVIEWS} ulasan)`
      )
    : profile.source === 'cloud'
      ? pick('Cloud Fitted', 'Kalibrasi Cloud')
      : pick('Local Estimate', 'Estimasi Lokal');

  const badgeTone = !profile.isCalibrated
    ? 'bg-white/[0.06] text-ink-muted border-subtle'
    : profile.source === 'cloud'
      ? 'bg-sky-500/15 text-sky-200 border-sky-400/30'
      : 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30';

  return (
    <section
      data-testid="fsrs-calibration-card"
      className="rounded-xl bg-surface-panel border border-subtle p-3 space-y-2.5"
      aria-label={pick('Personalized FSRS-6 Calibration', 'Kalibrasi FSRS-6 Personal')}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs font-medium text-ink-primary">
          <SlidersHorizontal className="w-3.5 h-3.5 text-violet-300 shrink-0" aria-hidden="true" />
          <span>{pick('Memory Calibration', 'Kalibrasi Memori')}</span>
        </div>
        <span
          data-testid="fsrs-calibration-source-badge"
          className={`px-2 py-0.5 rounded-full text-[11px] font-mono border inline-flex items-center gap-1 ${badgeTone}`}
        >
          {profile.isCalibrated &&
            (profile.source === 'cloud' ? (
              <Cloud className="w-3 h-3" aria-hidden="true" />
            ) : (
              <HardDrive className="w-3 h-3" aria-hidden="true" />
            ))}
          <span>{badgeLabel}</span>
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-surface-elevated/70 border border-subtle px-2 py-1.5">
          <div className="text-[11px] text-ink-muted">{pick('Empirical', 'Empiris')}</div>
          <div
            data-testid="fsrs-calibration-empirical"
            className="text-xs font-mono font-semibold text-ink-primary tabular-nums"
          >
            {empiricalPct}% <span className="text-ink-muted font-normal">/ {targetPct}%</span>
          </div>
        </div>
        <div className="rounded-lg bg-surface-elevated/70 border border-subtle px-2 py-1.5">
          <div className="text-[11px] text-ink-muted">{pick('Stability', 'Stabilitas')}</div>
          <div
            data-testid="fsrs-calibration-scale"
            className="text-xs font-mono font-semibold text-violet-300 tabular-nums"
          >
            {activeScale.toFixed(2)}×
          </div>
        </div>
        <div className="rounded-lg bg-surface-elevated/70 border border-subtle px-2 py-1.5">
          <div className="text-[11px] text-ink-muted">{pick('Reviews', 'Ulasan')}</div>
          <div
            data-testid="fsrs-calibration-reviews"
            className="text-xs font-mono font-semibold text-ink-primary tabular-nums"
          >
            {profile.reviewCount}
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-black/20 border border-subtle px-2.5 py-2 space-y-1">
        <div className="flex items-center justify-between text-[11px] text-ink-muted">
          <span>{pick('Forgetting Curve (14d)', 'Kurva Lupa (14h)')}</span>
          <span className="inline-flex items-center gap-2 font-mono">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-3 border-t border-dashed border-slate-400" />
              1.0×
            </span>
            <span className="inline-flex items-center gap-1 text-violet-300">
              <span className="inline-block w-3 border-t-2 border-violet-400" />
              {activeScale.toFixed(2)}×
            </span>
          </span>
        </div>
        <svg
          data-testid="fsrs-calibration-curve-svg"
          viewBox="0 0 180 56"
          className="w-full h-14 overflow-visible"
          role="img"
          aria-label={pick(
            `Predicted versus personalized forgetting curve at ${activeScale.toFixed(2)}x stability`,
            `Perbandingan kurva lupa standar dan personal pada stabilitas ${activeScale.toFixed(2)}x`
          )}
        >
          <line
            x1="6"
            x2="174"
            y1={targetLineY.toFixed(1)}
            y2={targetLineY.toFixed(1)}
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeDasharray="2 2"
          />
          <path
            d={baselinePath}
            fill="none"
            stroke="currentColor"
            className="text-slate-400"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <path
            d={personalPath}
            fill="none"
            stroke="currentColor"
            className="text-violet-400"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
        <div
          className="inline-flex items-center gap-1"
          role="group"
          aria-label={pick('Target retention', 'Target retensi')}
        >
          <span className="text-[11px] text-ink-muted mr-1">{pick('Target', 'Target')}</span>
          {TARGET_RETENTION_OPTIONS.map((opt) => {
            const pct = Math.round(opt * 100);
            const active = Math.abs(profile.targetRetention - opt) < 0.005;
            return (
              <button
                key={pct}
                type="button"
                data-testid={`fsrs-target-retention-${pct}`}
                onClick={() => handleSelectTarget(opt)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums border transition-colors ${
                  active
                    ? 'bg-violet-500/20 text-violet-200 border-violet-400/45'
                    : 'bg-white/[0.04] text-ink-muted border-subtle hover:text-ink-primary'
                }`}
              >
                {pct}%
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="fsrs-recalibrate-btn"
          disabled={isRecalibrating}
          onClick={() => void handleRecalibrate(profile.targetRetention)}
          className="px-2.5 py-1 rounded-md text-[11px] font-medium text-ink-primary bg-white/[0.06] hover:bg-white/[0.12] border border-subtle inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
        >
          <RefreshCw
            className={`w-3 h-3 ${isRecalibrating ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{pick('Recalibrate Now', 'Kalibrasi Ulang')}</span>
        </button>
      </div>
    </section>
  );
});

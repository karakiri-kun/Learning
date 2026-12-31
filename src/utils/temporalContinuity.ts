/**
 * Universal Temporal Continuity & Missing-Data Gap Detector.
 * Audits timestamped observation series within each stratum for unrecorded
 * calendar time spans and impossible single-step metric discontinuities.
 */

export interface TemporalObservation {
  readonly timestampSec: number;
  readonly stratum: string;
  readonly metric?: number | null;
  readonly dateLabel?: string;
}

export interface TemporalGapEvent {
  readonly kind: 'metric-discontinuity' | 'time-span';
  readonly stratum: string;
  readonly fromDate: string;
  readonly toDate: string;
  readonly spanDays: number;
  readonly metricDelta: number | null;
}

export interface TemporalContinuityReport {
  readonly totalObservations: number;
  readonly isContinuous: boolean;
  readonly gaps: readonly TemporalGapEvent[];
  readonly summary: string | null;
}

export interface TemporalContinuityOptions {
  readonly maxSingleStepDelta?: number;
  readonly maxGapDays?: number;
  readonly metricUnit?: string;
}

function formatDateLabel(obs: TemporalObservation): string {
  if (obs.dateLabel && obs.dateLabel.trim()) return obs.dateLabel.trim();
  const d = new Date(obs.timestampSec * 1000);
  if (Number.isNaN(d.getTime())) return 'unknown date';
  return d.toISOString().slice(0, 10);
}

export function auditTemporalContinuity(
  observations: readonly TemporalObservation[],
  opts: TemporalContinuityOptions = {}
): TemporalContinuityReport {
  const maxSingleStepDelta = opts.maxSingleStepDelta ?? 45;
  const maxGapDays = opts.maxGapDays ?? 21;
  const metricUnit = opts.metricUnit ?? 'pts';

  const byStratum = new Map<string, TemporalObservation[]>();
  let totalObservations = 0;

  for (const obs of observations) {
    if (!Number.isFinite(obs.timestampSec) || obs.timestampSec <= 0) continue;
    totalObservations += 1;
    const key = (obs.stratum ?? '').trim().toLowerCase() || 'all';
    const list = byStratum.get(key);
    if (list) list.push(obs);
    else byStratum.set(key, [obs]);
  }

  const gaps: TemporalGapEvent[] = [];

  for (const [stratum, list] of byStratum.entries()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.timestampSec - b.timestampSec);
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const spanDays = Math.round((curr.timestampSec - prev.timestampSec) / 86400);
      const metricDelta =
        typeof prev.metric === 'number' &&
        Number.isFinite(prev.metric) &&
        typeof curr.metric === 'number' &&
        Number.isFinite(curr.metric)
          ? Math.round(curr.metric - prev.metric)
          : null;

      if (metricDelta !== null && Math.abs(metricDelta) >= maxSingleStepDelta) {
        gaps.push({
          kind: 'metric-discontinuity',
          stratum,
          fromDate: formatDateLabel(prev),
          toDate: formatDateLabel(curr),
          spanDays,
          metricDelta,
        });
      } else if (spanDays >= maxGapDays) {
        gaps.push({
          kind: 'time-span',
          stratum,
          fromDate: formatDateLabel(prev),
          toDate: formatDateLabel(curr),
          spanDays,
          metricDelta,
        });
      }
    }
  }

  gaps.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'metric-discontinuity' ? -1 : 1;
    if (a.kind === 'metric-discontinuity') {
      return Math.abs(b.metricDelta ?? 0) - Math.abs(a.metricDelta ?? 0);
    }
    return b.spanDays - a.spanDays;
  });

  if (gaps.length === 0) {
    return { totalObservations, isContinuous: true, gaps, summary: null };
  }

  const top = gaps[0];
  const summary =
    top.kind === 'metric-discontinuity'
      ? `Detected ${gaps.length} probable data gap${gaps.length === 1 ? '' : 's'} (e.g., ${top.fromDate} → ${top.toDate}, ${(top.metricDelta ?? 0) >= 0 ? '+' : ''}${top.metricDelta} ${metricUnit} jump in ${top.stratum}) — intermediate observations may be missing.`
      : `Detected ${gaps.length} unrecorded time gap${gaps.length === 1 ? '' : 's'} (e.g., ${top.spanDays} days between ${top.fromDate} and ${top.toDate} in ${top.stratum}) — pooled stats may span separate periods.`;

  return { totalObservations, isContinuous: false, gaps, summary };
}

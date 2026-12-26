import type { CompactFsrsCard } from '../../types/fsrs.ts';

export const FSRS_CALIBRATION_STORAGE_KEY = 'rbw.fsrsCalibration.v1';
export const MIN_STABILITY_SCALE = 0.65;
export const MAX_STABILITY_SCALE = 1.5;
export const MIN_CALIBRATION_REVIEWS = 8;

export type FsrsCalibrationSource = 'cloud' | 'local' | 'default';

export type FsrsCard =
  | CompactFsrsCard
  | { readonly reps: number; readonly lapses: number; readonly stability?: number; readonly st?: number };

export interface FsrsCalibrationProfile {
  readonly targetRetention: number;
  readonly empiricalPassRate: number;
  readonly fittedStabilityScale: number;
  readonly reviewCount: number;
  readonly isCalibrated: boolean;
  readonly source: FsrsCalibrationSource;
  readonly updatedAt: number;
}

interface CloudFsrsProfileRow {
  readonly target_retention?: number;
  readonly empirical_pass_rate?: number;
  readonly fitted_stability_scale?: number;
  readonly review_count?: number;
  readonly updated_at?: string;
}

type CalibrationListener = (profile: FsrsCalibrationProfile) => void;
const calibrationListeners = new Set<CalibrationListener>();

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round2 = (v: number) => Math.round(v * 100) / 100;
const round3 = (v: number) => Math.round(v * 1000) / 1000;
export const clampStabilityScale = (scale: number): number =>
  Number.isFinite(scale) ? round2(clamp(scale, MIN_STABILITY_SCALE, MAX_STABILITY_SCALE)) : 1.0;
const clampTargetRetention = (r: number) => (Number.isFinite(r) ? round2(clamp(r, 0.75, 0.97)) : 0.9);

function createDefaultProfile(targetRetention = 0.9): FsrsCalibrationProfile {
  const target = clampTargetRetention(targetRetention);
  return {
    targetRetention: target,
    empiricalPassRate: target,
    fittedStabilityScale: 1.0,
    reviewCount: 0,
    isCalibrated: false,
    source: 'default',
    updatedAt: 0,
  };
}

function readCardStats(card: FsrsCard): { reps: number; lapses: number; stability: number } {
  const rawReps = 'r' in card ? card.r : card.reps;
  const rawLapses = 'l' in card ? card.l : card.lapses;
  const rawStability = 's' in card ? card.s : (card.stability ?? 0);
  const reps = Number.isFinite(rawReps) ? Math.max(0, Math.floor(rawReps)) : 0;
  const lapses = Number.isFinite(rawLapses) ? Math.max(0, Math.min(reps, Math.floor(rawLapses))) : 0;
  const stability = Number.isFinite(rawStability) ? Math.max(0, rawStability) : 0;
  return { reps, lapses, stability };
}

/**
 * Offline/signed-out FSRS-6 calibration estimator from local card review history.
 * Returns `fittedStabilityScale = 1.0` (`isCalibrated = false`) until >= 8 reviews accumulate.
 */
export function estimateLocalFsrsProfile(
  cards: readonly FsrsCard[],
  targetRetention = 0.9
): FsrsCalibrationProfile {
  const target = clampTargetRetention(targetRetention);
  let totalReps = 0;
  let totalLapses = 0;
  let stabilityWeightedSum = 0;

  for (const card of cards) {
    if (card.st === 4) continue;
    const { reps, lapses, stability } = readCardStats(card);
    if (reps <= 0) continue;
    totalReps += reps;
    totalLapses += lapses;
    stabilityWeightedSum += stability * reps;
  }

  const isCalibrated = totalReps >= MIN_CALIBRATION_REVIEWS;
  const empiricalPassRate =
    totalReps > 0 ? round3(clamp((totalReps - totalLapses) / totalReps, 0, 1)) : target;

  let fittedStabilityScale = 1.0;
  if (isCalibrated) {
    const delta = empiricalPassRate - target;
    const avgStability = stabilityWeightedSum / totalReps;
    const stabilityBoost = delta > 0 && avgStability > 7 ? Math.min(0.15, (avgStability - 7) / 140) : 0;
    fittedStabilityScale = clampStabilityScale(1.0 + delta * 1.6 + stabilityBoost);
  }

  return {
    targetRetention: target,
    empiricalPassRate,
    fittedStabilityScale,
    reviewCount: totalReps,
    isCalibrated,
    source: 'local',
    updatedAt: Date.now(),
  };
}

function sanitizeProfile(raw: unknown): FsrsCalibrationProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const targetRetention = clampTargetRetention(Number(obj.targetRetention));
  const reviewCount =
    typeof obj.reviewCount === 'number' && Number.isFinite(obj.reviewCount)
      ? Math.max(0, Math.floor(obj.reviewCount))
      : 0;
  const isCalibrated = reviewCount >= MIN_CALIBRATION_REVIEWS;
  const empiricalPassRate =
    typeof obj.empiricalPassRate === 'number' && Number.isFinite(obj.empiricalPassRate)
      ? round3(clamp(obj.empiricalPassRate, 0, 1))
      : targetRetention;
  const source: FsrsCalibrationSource =
    obj.source === 'cloud' || obj.source === 'local' || obj.source === 'default' ? obj.source : 'default';
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt >= 0
      ? Math.round(obj.updatedAt)
      : 0;
  return {
    targetRetention,
    empiricalPassRate,
    fittedStabilityScale: isCalibrated ? clampStabilityScale(Number(obj.fittedStabilityScale)) : 1.0,
    reviewCount,
    isCalibrated,
    source,
    updatedAt,
  };
}

export function loadFsrsCalibrationProfile(): FsrsCalibrationProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(FSRS_CALIBRATION_STORAGE_KEY);
    return raw ? (sanitizeProfile(JSON.parse(raw)) ?? createDefaultProfile()) : createDefaultProfile();
  } catch {
    return createDefaultProfile();
  }
}

export function saveFsrsCalibrationProfile(profile: FsrsCalibrationProfile): FsrsCalibrationProfile {
  const clean = sanitizeProfile(profile) ?? createDefaultProfile(profile.targetRetention);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FSRS_CALIBRATION_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors
    }
  }
  for (const listener of calibrationListeners) listener(clean);
  return clean;
}

export function subscribeFsrsCalibration(listener: CalibrationListener): () => void {
  calibrationListeners.add(listener);
  return () => { calibrationListeners.delete(listener); };
}

/**
 * Calls `POST /rest/v1/rpc/compute_my_fsrs_profile` when signed in with a valid Supabase session
 * token (never sending the publishable key as Bearer), falling back to `estimateLocalFsrsProfile`.
 */
export async function fetchCloudFsrsProfile(options?: {
  readonly targetRetention?: number;
  readonly localCards?: readonly FsrsCard[];
  readonly fetchImpl?: typeof fetch;
}): Promise<FsrsCalibrationProfile> {
  const target = clampTargetRetention(options?.targetRetention ?? 0.9);
  const fetchFn = options?.fetchImpl ?? fetch;
  const fallback = async (): Promise<FsrsCalibrationProfile> => {
    const cards = options?.localCards ?? Object.values((await import('./fsrsStorage.ts')).loadFsrsDeckFromStorage());
    return saveFsrsCalibrationProfile(estimateLocalFsrsProfile(cards, target));
  };

  try {
    const { ensureFreshSupabaseSession, resolveSupabaseEnvConfig } = await import(
      '../storage/supabaseRestPrimitives.ts'
    );
    const cfg = resolveSupabaseEnvConfig();
    const session = cfg ? await ensureFreshSupabaseSession(120_000, fetchFn) : null;
    if (!cfg || !session?.accessToken) return fallback();

    const res = await fetchFn(`${cfg.url}/rest/v1/rpc/compute_my_fsrs_profile`, {
      method: 'POST',
      headers: { apikey: cfg.anonKey, Authorization: `Bearer ${session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_target_retention: target }),
    });
    if (!res.ok) return fallback();

    const payload = (await res.json()) as CloudFsrsProfileRow | CloudFsrsProfileRow[] | null;
    const row = Array.isArray(payload) ? payload[0] : payload;
    if (!row || typeof row !== 'object') return fallback();

    const reviewCount = Math.max(0, Math.floor(Number(row.review_count ?? 0)));
    const isCalibrated = reviewCount >= MIN_CALIBRATION_REVIEWS;
    return saveFsrsCalibrationProfile({
      targetRetention: clampTargetRetention(Number(row.target_retention ?? target)),
      empiricalPassRate: round3(clamp(Number(row.empirical_pass_rate ?? target), 0, 1)),
      fittedStabilityScale: isCalibrated ? clampStabilityScale(Number(row.fitted_stability_scale ?? 1.0)) : 1.0,
      reviewCount,
      isCalibrated,
      source: 'cloud',
      updatedAt: row.updated_at ? Date.parse(row.updated_at) || Date.now() : Date.now(),
    });
  } catch {
    return fallback();
  }
}

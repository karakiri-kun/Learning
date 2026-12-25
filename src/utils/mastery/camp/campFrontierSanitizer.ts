import { VALID_CAMP_NUANCE_ID_SET } from '../../../data/mastery/problemBankIndex.ts';
import {
  CAMP_FRONTIER_STORAGE_KEY,
  DEFAULT_CAMP_FRONTIER,
  type CampFrontierProgress,
} from './campTypes.ts';

/**
 * Pure sanitizer for persisted `CampFrontierProgress`.
 * Guarantees `provenNuances` and `shakyNuances` never overlap and only reference known nuance IDs.
 */
export function sanitizeCampFrontier(raw: unknown): CampFrontierProgress {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CAMP_FRONTIER };
  const obj = raw as Record<string, unknown>;

  const frontierDepth =
    typeof obj.frontierDepth === 'number' && Number.isFinite(obj.frontierDepth)
      ? Math.max(1, Math.min(99, Math.round(obj.frontierDepth)))
      : 1;
  const peakFrontierDepth =
    typeof obj.peakFrontierDepth === 'number' && Number.isFinite(obj.peakFrontierDepth)
      ? Math.max(frontierDepth, Math.min(99, Math.round(obj.peakFrontierDepth)))
      : frontierDepth;
  const sessionsCompleted =
    typeof obj.sessionsCompleted === 'number' && Number.isFinite(obj.sessionsCompleted)
      ? Math.max(0, Math.round(obj.sessionsCompleted))
      : 0;
  const totalRoundsPassed =
    typeof obj.totalRoundsPassed === 'number' && Number.isFinite(obj.totalRoundsPassed)
      ? Math.max(0, Math.round(obj.totalRoundsPassed))
      : 0;
  const totalRoundsAttempted =
    typeof obj.totalRoundsAttempted === 'number' && Number.isFinite(obj.totalRoundsAttempted)
      ? Math.max(totalRoundsPassed, Math.round(obj.totalRoundsAttempted))
      : totalRoundsPassed;

  const provenNuances = Array.isArray(obj.provenNuances)
    ? [
        ...new Set(
          obj.provenNuances.filter(
            (id): id is string => typeof id === 'string' && VALID_CAMP_NUANCE_ID_SET.has(id)
          )
        ),
      ]
    : [];
  const provenSet = new Set(provenNuances);

  const shakyNuances = Array.isArray(obj.shakyNuances)
    ? [
        ...new Set(
          obj.shakyNuances.filter(
            (id): id is string =>
              typeof id === 'string' && VALID_CAMP_NUANCE_ID_SET.has(id) && !provenSet.has(id)
          )
        ),
      ]
    : [];

  const recentComboSignatures = Array.isArray(obj.recentComboSignatures)
    ? obj.recentComboSignatures
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(-24)
    : [];

  return {
    frontierDepth,
    peakFrontierDepth,
    sessionsCompleted,
    totalRoundsPassed,
    totalRoundsAttempted,
    provenNuances,
    shakyNuances,
    recentComboSignatures,
  };
}

export function loadCampFrontier(): CampFrontierProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_CAMP_FRONTIER };
  try {
    const raw = window.localStorage.getItem(CAMP_FRONTIER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAMP_FRONTIER };
    return sanitizeCampFrontier(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CAMP_FRONTIER };
  }
}

export function persistCampFrontier(frontier: CampFrontierProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAMP_FRONTIER_STORAGE_KEY, JSON.stringify(frontier));
  } catch {
    // ignore storage quota errors
  }
}

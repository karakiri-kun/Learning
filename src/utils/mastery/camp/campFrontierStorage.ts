import {
  CAMP_NUANCE_BY_ID,
  CAMP_NUANCES,
} from '../../../data/mastery/campChallengeBank.ts';
import {
  CAMP_FRONTIER_STORAGE_KEY,
  DEFAULT_CAMP_FRONTIER,
  getDepthTitle,
  isActiveProofKind,
  type CampDebriefSummary,
  type CampFrontierProgress,
  type CampFrontierTransition,
  type CampSessionState,
} from './campTypes.ts';
import { selectPriorityNuance } from './campReadiness.ts';

/**
 * Pure sanitizer for persisted `CampFrontierProgress`.
 * Guarantees `provenNuances` and `shakyNuances` never overlap and only reference known nuance IDs.
 */
export function sanitizeCampFrontier(raw: unknown): CampFrontierProgress {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CAMP_FRONTIER };
  const obj = raw as Record<string, unknown>;
  const validNuanceIds = new Set(CAMP_NUANCES.map((n) => n.id));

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
            (id): id is string => typeof id === 'string' && validNuanceIds.has(id)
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
              typeof id === 'string' && validNuanceIds.has(id) && !provenSet.has(id)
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

/**
 * Applies a completed (or partial) Training Camp session to `CampFrontierProgress`.
 * - Active non-multiple-choice passes (`exact-recall`, `spot-fault`, `explain-why`, `bug-surgery`, `write-scratch`)
 *   prove a nuance and clear it from `shakyNuances`.
 * - A Verdict Blitz pass alone does NOT mark a nuance proven.
 * - Any miss revokes a nuance from `provenNuances` into `shakyNuances`.
 * - Passing >= 5/7 rounds advances `frontierDepth` by +1; scoring < 3/7 recalibrates down by -1 (min 1).
 */
export function applyCampSessionToFrontier(
  frontier: CampFrontierProgress,
  session: CampSessionState
): CampFrontierTransition {
  const provenSet = new Set(frontier.provenNuances);
  const shakySet = new Set(frontier.shakyNuances);
  const newlyProvenNuances: string[] = [];
  const newlyShakyNuances: string[] = [];

  for (const outcome of session.outcomes) {
    const nuanceId = outcome.nuanceId;
    if (!nuanceId || !CAMP_NUANCE_BY_ID[nuanceId]) continue;

    if (outcome.passed && !outcome.timedOut) {
      if (isActiveProofKind(outcome.kind)) {
        shakySet.delete(nuanceId);
        if (!provenSet.has(nuanceId)) {
          provenSet.add(nuanceId);
          newlyProvenNuances.push(nuanceId);
        }
      }
    } else if (!outcome.passed) {
      provenSet.delete(nuanceId);
      if (!shakySet.has(nuanceId)) {
        shakySet.add(nuanceId);
        newlyShakyNuances.push(nuanceId);
      } else if (!newlyShakyNuances.includes(nuanceId)) {
        newlyShakyNuances.push(nuanceId);
      }
    }
  }

  const passedCount = session.outcomes.filter((o) => o.passed).length;
  const totalCount = session.outcomes.length;
  const previousDepth = frontier.frontierDepth;

  let nextDepth = previousDepth;
  let delta: 'advanced' | 'held' | 'recalibrated' = 'held';

  if (totalCount >= session.totalRounds) {
    if (passedCount >= 5) {
      nextDepth = Math.min(99, previousDepth + 1);
      delta = 'advanced';
    } else if (passedCount < 3) {
      nextDepth = Math.max(1, previousDepth - 1);
      delta = nextDepth < previousDepth ? 'recalibrated' : 'held';
    }
  }

  const mergedSignatures = [
    ...frontier.recentComboSignatures,
    ...session.usedComboSignatures,
  ].filter(Boolean);
  const dedupedSignatures = [...new Set(mergedSignatures)].slice(-24);

  const nextFrontier: CampFrontierProgress = {
    frontierDepth: nextDepth,
    peakFrontierDepth: Math.max(frontier.peakFrontierDepth, nextDepth),
    sessionsCompleted:
      totalCount >= session.totalRounds
        ? frontier.sessionsCompleted + 1
        : frontier.sessionsCompleted,
    totalRoundsPassed: frontier.totalRoundsPassed + passedCount,
    totalRoundsAttempted: frontier.totalRoundsAttempted + totalCount,
    provenNuances: [...provenSet],
    shakyNuances: [...shakySet],
    recentComboSignatures: dedupedSignatures,
  };

  return {
    previousDepth,
    nextDepth,
    delta,
    newlyProvenNuances,
    newlyShakyNuances,
    nextFrontier,
  };
}

/**
 * Builds the post-session Examiner Debrief summary.
 */
export function buildCampDebrief(
  frontierBefore: CampFrontierProgress,
  session: CampSessionState
): CampDebriefSummary {
  const transition = applyCampSessionToFrontier(frontierBefore, session);
  const passedCount = session.outcomes.filter((o) => o.passed).length;
  const totalCount = session.outcomes.length;
  const accuracyPct = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
  const totalElapsedSec = session.outcomes.reduce((sum, o) => sum + o.elapsedSec, 0);
  const timedOutCount = session.outcomes.filter((o) => o.timedOut).length;

  let verdictHeadline: string;
  let verdictDetail: string;

  if (transition.delta === 'advanced') {
    verdictHeadline = `Frontier Advanced to ${getDepthTitle(transition.nextDepth)} (${passedCount}/${totalCount})`;
    verdictDetail =
      transition.newlyShakyNuances.length > 0
        ? `You pushed the frontier to Depth ${transition.nextDepth}, though the Examiner noted hesitation on ${transition.newlyShakyNuances
            .map((id) => CAMP_NUANCE_BY_ID[id]?.shortLabel ?? id)
            .join(', ')} and will re-test it next circuit.`
        : `Clean execution across formats. The next circuit at Depth ${transition.nextDepth} will synthesize deeper 3–4 concept collisions.`;
  } else if (transition.delta === 'recalibrated') {
    verdictHeadline = `Frontier Recalibrated to ${getDepthTitle(transition.nextDepth)} (${passedCount}/${totalCount})`;
    verdictDetail =
      'Multiple cracks were exposed under active recall or compiler synthesis. Review the exposed invariants below before launching the next circuit.';
  } else {
    verdictHeadline = `Frontier Held at ${getDepthTitle(transition.nextDepth)} (${passedCount}/${totalCount})`;
    verdictDetail =
      'You held the line on core concepts, but need 5/7 clean rounds to push into the next combinatorial depth.';
  }

  const nextPriorityNuance = selectPriorityNuance({
    frontier: transition.nextFrontier,
  });

  return {
    passedCount,
    totalCount,
    accuracyPct,
    totalElapsedSec,
    timedOutCount,
    transition,
    verdictHeadline,
    verdictDetail,
    nextPriorityNuance,
  };
}

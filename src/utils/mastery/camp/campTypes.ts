import type {
  CampExactRecallChallenge,
  CampInteractiveChallenge,
  CampInteractiveFormat,
  CampNuanceSpec,
} from '../../../data/mastery/campChallengeBank.ts';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
} from '../../../types/workbench.ts';

export type CampRoundKind =
  | 'verdict-blitz'
  | 'exact-recall'
  | 'bug-surgery'
  | 'spot-fault'
  | 'explain-why'
  | 'write-scratch';

export type CampRoundFormat = CampRoundKind;

export interface CampFrontierProgress {
  frontierDepth: number;
  peakFrontierDepth: number;
  sessionsCompleted: number;
  totalRoundsPassed: number;
  totalRoundsAttempted: number;
  provenNuances: string[];
  shakyNuances: string[];
  recentComboSignatures: string[];
}

export interface CampRoundOutcome {
  roundNumber: number;
  kind: CampRoundKind;
  nuanceId?: string;
  title: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  lessonIds: number[];
  difficulty: DrillDifficulty;
  passed: boolean;
  timedOut: boolean;
  elapsedSec: number;
  takeaway?: string;
}

export interface CampSessionState {
  totalRounds: number;
  currentRoundIndex: number;
  startingDepth: number;
  currentDepth: number;
  streak: number;
  outcomes: CampRoundOutcome[];
  usedChallengeIds: string[];
  usedTitles: string[];
  usedComboSignatures: string[];
  lockedNuanceId: string | null;
  unverifiedPassNuanceId: string | null;
}

export interface CampRoundPlan {
  roundNumber: number;
  totalRounds: number;
  kind: CampRoundKind;
  depth: number;
  durationSec: number;
  nuanceId: string;
  nuance: CampNuanceSpec;
  drillConfig: DrillConfig;
  pressureAngle: string;
  combinationSignature: string;
  examinerIntent: string;
  fallbackChallenge: CampInteractiveChallenge | null;
}

export interface CampFrontierTransition {
  previousDepth: number;
  nextDepth: number;
  delta: 'advanced' | 'held' | 'recalibrated';
  newlyProvenNuances: string[];
  newlyShakyNuances: string[];
  nextFrontier: CampFrontierProgress;
}

export interface CampDebriefSummary {
  passedCount: number;
  totalCount: number;
  accuracyPct: number;
  totalElapsedSec: number;
  timedOutCount: number;
  transition: CampFrontierTransition;
  verdictHeadline: string;
  verdictDetail: string;
  nextPriorityNuance: CampNuanceSpec;
}

export interface CampReadinessSummary {
  startingDepth: number;
  depthTitle: string;
  provenNuancesCount: number;
  totalNuancesCount: number;
  shakyNuancesCount: number;
  priorityNuance: CampNuanceSpec;
  prioritySkill: Exclude<DrillSkillFocus, 'auto'>;
  prioritySkillLabel: string;
  examinerOpeningWant: string;
  completedLessonCount: number;
}

export const CAMP_SESSION_ROUNDS = 7;

export const CAMP_FRONTIER_STORAGE_KEY = 'rbw.campFrontier.v1';

export const DEFAULT_CAMP_FRONTIER: CampFrontierProgress = {
  frontierDepth: 1,
  peakFrontierDepth: 1,
  sessionsCompleted: 0,
  totalRoundsPassed: 0,
  totalRoundsAttempted: 0,
  provenNuances: [],
  shakyNuances: [],
  recentComboSignatures: [],
};

export const ROUND_KIND_META: Readonly<
  Record<
    CampRoundKind,
    {
      shortLabel: string;
      badge: string;
      title: string;
      modalityHint: string;
      baseDurationSec: number;
      minDurationSec: number;
    }
  >
> = {
  'verdict-blitz': {
    shortLabel: 'Verdict Blitz',
    badge: 'Rapid Triage',
    title: 'Rapid Compiler Verdict',
    modalityHint: 'Call Compiles / Compile Error / Panic before the clock expires',
    baseDurationSec: 25,
    minDurationSec: 15,
  },
  'exact-recall': {
    shortLabel: 'Exact Stdout Trace',
    badge: 'Zero Choices',
    title: 'Zero-Choice Stdout Trace',
    modalityHint: 'Compute and type the exact stdout with zero multiple-choice options',
    baseDurationSec: 40,
    minDurationSec: 24,
  },
  'bug-surgery': {
    shortLabel: 'Live Bug Surgery',
    badge: 'rustc Repair',
    title: 'Live rustc Bug Surgery',
    modalityHint: 'Repair the broken snippet in the middle editor and verify with rustc',
    baseDurationSec: 115,
    minDurationSec: 90,
  },
  'spot-fault': {
    shortLabel: 'Spot the Fault Line',
    badge: 'Compiler Eye',
    title: 'Clickable Fault-Line Triage',
    modalityHint: 'Click the exact 1-based line where rustc rejects the snippet',
    baseDurationSec: 35,
    minDurationSec: 20,
  },
  'explain-why': {
    shortLabel: 'Defend the Invariant',
    badge: 'Socratic Probe',
    title: 'Socratic Invariant Defense',
    modalityHint: 'Articulate the exact Rust Reference mechanism in 1–2 sentences',
    baseDurationSec: 65,
    minDurationSec: 45,
  },
  'write-scratch': {
    shortLabel: 'Constraint Code',
    badge: 'Write From Scratch',
    title: 'Write From Scratch Under Spec Constraints',
    modalityHint: 'Author a complete fn main() in the editor satisfying all constraints',
    baseDurationSec: 135,
    minDurationSec: 110,
  },
};

export function isInteractiveCampKind(kind: CampRoundKind): kind is CampInteractiveFormat {
  return (
    kind === 'verdict-blitz' ||
    kind === 'exact-recall' ||
    kind === 'spot-fault' ||
    kind === 'explain-why'
  );
}

export function isCodingCampKind(
  kind: CampRoundKind
): kind is 'bug-surgery' | 'write-scratch' {
  return kind === 'bug-surgery' || kind === 'write-scratch';
}

export function isActiveProofKind(kind: CampRoundKind): boolean {
  return kind !== 'verdict-blitz';
}

export function getCampRoundLabel(kind: CampRoundKind) {
  return ROUND_KIND_META[kind];
}

export function getCampRoundDurationSec(kind: CampRoundKind, depth: number): number {
  const meta = ROUND_KIND_META[kind];
  const d = Math.max(1, depth);
  const trim = Math.floor((d - 1) * 2);
  return Math.max(meta.minDurationSec, meta.baseDurationSec - trim);
}

export function getDepthTitle(depth: number): string {
  const d = Math.max(1, depth);
  if (d <= 1) return `Foundation Edge · D${d}`;
  if (d <= 3) return `Rising Edge · D${d}`;
  if (d <= 5) return `Compound Edge · D${d}`;
  return `Deep Edge · D${d}`;
}

export function formatCampDifficultyBadge(difficulty: DrillDifficulty): string {
  switch (difficulty) {
    case 'standard':
      return 'Standard';
    case 'edge-case':
      return 'Edge Case';
    case 'spec-deep-dive':
      return 'Spec Deep-Dive';
  }
}

export function normalizeExactRecallValue(raw: string): string {
  return raw
    .trim()
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/,\s*/g, ', ')
    .replace(/\[\s+/g, '[')
    .replace(/\s+\]/g, ']')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/,\s*\)/g, ',)');
}

/**
 * Evaluates a learner's zero-choice `exact-recall` submission against expected stdout.
 * Supports both `(userRaw: string, expectedRaw: string, acceptableAnswers?: string[])`
 * and `(challenge: Pick<CampExactRecallChallenge, 'expectedStdout' | 'acceptableAnswers'>, userRaw: string)`.
 */
export function evaluateExactRecallAnswer(
  first: string | Pick<CampExactRecallChallenge, 'expectedStdout' | 'acceptableAnswers'>,
  second: string,
  third?: readonly string[]
): {
  passed: boolean;
  correct: boolean;
  normalizedUser: string;
  normalizedExpected: string;
} {
  const userRaw = typeof first === 'string' ? first : second;
  const expectedRaw = typeof first === 'string' ? second : first.expectedStdout;
  const extras =
    typeof first === 'string' ? third ?? [] : first.acceptableAnswers ?? [];

  const normalizedUser = normalizeExactRecallValue(userRaw);
  const normalizedExpected = normalizeExactRecallValue(expectedRaw);

  if (!normalizedUser) {
    return {
      passed: false,
      correct: false,
      normalizedUser,
      normalizedExpected,
    };
  }

  if (normalizedUser === normalizedExpected) {
    return {
      passed: true,
      correct: true,
      normalizedUser,
      normalizedExpected,
    };
  }

  for (const alt of extras) {
    if (normalizeExactRecallValue(alt) === normalizedUser) {
      return {
        passed: true,
        correct: true,
        normalizedUser,
        normalizedExpected,
      };
    }
  }

  return {
    passed: false,
    correct: false,
    normalizedUser,
    normalizedExpected,
  };
}

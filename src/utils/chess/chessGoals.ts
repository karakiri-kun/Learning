/**
 * Persisted Chess Training Goals & Dossier Markdown Export (`src/utils/chess/chessGoals.ts`).
 *
 * Keeps player training targets grounded and persisted locally so Gemma 4
 * coaching dossiers align recommendations to both verified telemetry and
 * explicit learner goals.
 */

export const CHESS_TRAINING_GOAL_STORAGE_KEY = 'rbw_chess_training_goal_v1';

export type ChessGoalFocus =
  | 'climb-rating'
  | 'fix-openings'
  | 'tactics-blunders'
  | 'endgame-conversion'
  | 'time-management'
  | 'tournament-prep';

export type ChessWeeklyHours = 2 | 5 | 10;

export interface ChessGoalFocusOption {
  readonly id: ChessGoalFocus;
  readonly label: string;
  readonly shortLabel: string;
}

export const CHESS_GOAL_FOCUS_OPTIONS: readonly ChessGoalFocusOption[] = [
  { id: 'climb-rating', label: 'Climb Rating', shortLabel: 'Climb Rating' },
  { id: 'fix-openings', label: 'Fix Openings', shortLabel: 'Fix Openings' },
  { id: 'tactics-blunders', label: 'Cut Tactics Blunders', shortLabel: 'Tactics' },
  { id: 'endgame-conversion', label: 'Convert Endgames', shortLabel: 'Endgames' },
  { id: 'time-management', label: 'Time Management', shortLabel: 'Clock' },
  { id: 'tournament-prep', label: 'Tournament Prep', shortLabel: 'Tournament' },
] as const;

export const CHESS_WEEKLY_HOUR_OPTIONS: readonly ChessWeeklyHours[] = [2, 5, 10] as const;

export interface ChessTrainingGoal {
  readonly focus: ChessGoalFocus;
  readonly targetRating: number | null;
  readonly weeklyHours: ChessWeeklyHours;
  readonly customNote: string;
}

export const DEFAULT_CHESS_TRAINING_GOAL: ChessTrainingGoal = {
  focus: 'climb-rating',
  targetRating: null,
  weeklyHours: 5,
  customNote: '',
};

const VALID_FOCUS = new Set<string>(CHESS_GOAL_FOCUS_OPTIONS.map((o) => o.id));
const VALID_HOURS = new Set<number>(CHESS_WEEKLY_HOUR_OPTIONS);

export const MIN_TARGET_RATING = 400;
export const MAX_TARGET_RATING = 3000;
export const MAX_GOAL_NOTE_LENGTH = 300;

export function resolveTargetRatingDraftCommit(draft: string): {
  targetRating: number | null;
  normalizedDraft: string;
} {
  const trimmed = draft.trim();
  if (trimmed === '') {
    return { targetRating: null, normalizedDraft: '' };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return { targetRating: null, normalizedDraft: '' };
  }
  const clamped = Math.min(MAX_TARGET_RATING, Math.max(MIN_TARGET_RATING, Math.round(parsed)));
  return { targetRating: clamped, normalizedDraft: String(clamped) };
}

export function resolveCustomNoteDraftCommit(draft: string): string {
  return draft.trim().slice(0, MAX_GOAL_NOTE_LENGTH);
}

export function sanitizeChessTrainingGoal(raw: unknown): ChessTrainingGoal {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_CHESS_TRAINING_GOAL;
  }
  const obj = raw as Record<string, unknown>;
  const focus =
    typeof obj.focus === 'string' && VALID_FOCUS.has(obj.focus)
      ? (obj.focus as ChessGoalFocus)
      : DEFAULT_CHESS_TRAINING_GOAL.focus;

  let targetRating: number | null = null;
  if (typeof obj.targetRating === 'number' && Number.isFinite(obj.targetRating)) {
    targetRating = Math.min(
      MAX_TARGET_RATING,
      Math.max(MIN_TARGET_RATING, Math.round(obj.targetRating))
    );
  }

  const weeklyHours =
    typeof obj.weeklyHours === 'number' && VALID_HOURS.has(obj.weeklyHours)
      ? (obj.weeklyHours as ChessWeeklyHours)
      : DEFAULT_CHESS_TRAINING_GOAL.weeklyHours;

  const customNote =
    typeof obj.customNote === 'string'
      ? obj.customNote.trim().slice(0, MAX_GOAL_NOTE_LENGTH)
      : '';

  return { focus, targetRating, weeklyHours, customNote };
}

export function loadChessTrainingGoal(): ChessTrainingGoal {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_CHESS_TRAINING_GOAL;
    const raw = localStorage.getItem(CHESS_TRAINING_GOAL_STORAGE_KEY);
    if (!raw) return DEFAULT_CHESS_TRAINING_GOAL;
    return sanitizeChessTrainingGoal(JSON.parse(raw));
  } catch {
    return DEFAULT_CHESS_TRAINING_GOAL;
  }
}

export function saveChessTrainingGoal(goal: ChessTrainingGoal): ChessTrainingGoal {
  const sanitized = sanitizeChessTrainingGoal(goal);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CHESS_TRAINING_GOAL_STORAGE_KEY, JSON.stringify(sanitized));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return sanitized;
}

export function getChessGoalFocusLabel(focus: ChessGoalFocus): string {
  return CHESS_GOAL_FOCUS_OPTIONS.find((o) => o.id === focus)?.label ?? 'Climb Rating';
}

export function formatChessGoalSummary(goal: ChessTrainingGoal): string {
  const parts: string[] = [getChessGoalFocusLabel(goal.focus)];
  if (goal.targetRating !== null) {
    parts.push(`Target ${goal.targetRating}`);
  }
  parts.push(`${goal.weeklyHours}h/wk`);
  return parts.join(' · ');
}

export interface DossierMetaEntry {
  readonly label: string;
  readonly value: string;
}

export function buildChessDossierMarkdown(input: {
  title: string;
  modelLabel: string;
  metadata?: readonly DossierMetaEntry[];
  body: string;
  generatedAt?: Date;
}): string {
  const dateStr = (input.generatedAt ?? new Date()).toISOString().slice(0, 10);
  const lines: string[] = [
    `# ${input.title}`,
    '',
    `- **Generated:** ${dateStr}`,
    `- **Model:** ${input.modelLabel}`,
  ];
  if (input.metadata && input.metadata.length > 0) {
    for (const entry of input.metadata) {
      lines.push(`- **${entry.label}:** ${entry.value}`);
    }
  }
  lines.push('', '---', '', input.body.trim(), '');
  return lines.join('\n');
}

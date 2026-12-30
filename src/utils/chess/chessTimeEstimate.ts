/**
 * Structured Time Estimate Parser & Budget Calibration (`src/utils/chess/chessTimeEstimate.ts`).
 * Pure TypeScript with zero DOM dependencies.
 */

export interface DrillTimeEstimate {
  readonly sessionMinutes: number;
  readonly sessionsPerWeek: number;
  readonly weeklyMinutes: number;
  readonly cadenceLabel: string;
}

export type BudgetCalibrationStatus =
  | 'uncalibrated'
  | 'under-calibrated'
  | 'calibrated'
  | 'over-budget';

export interface BudgetCalibrationReport {
  readonly totalEstimatedMinutes: number;
  readonly budgetMinutes: number;
  readonly utilizationPct: number;
  readonly status: BudgetCalibrationStatus;
}

function buildEstimate(sessionMinutes: number, sessionsPerWeek: number): DrillTimeEstimate {
  const safeSession = Math.max(1, Math.round(sessionMinutes));
  const safeFreq = Math.max(1, Math.round(sessionsPerWeek));
  return {
    sessionMinutes: safeSession,
    sessionsPerWeek: safeFreq,
    weeklyMinutes: safeSession * safeFreq,
    cadenceLabel: `${safeSession}m × ${safeFreq}/wk`,
  };
}

/**
 * Parses recurring drill cadence & duration from freeform coaching drill text.
 * Returns `null` when no recurring cadence is present.
 */
export function parseDrillTimeEstimate(text: string): DrillTimeEstimate | null {
  const source = text.trim();
  if (!source) return null;

  // Daily minutes (prefix or suffix): "15 min/day", "Daily · 20 min", "Daily: 15 minutes"
  const dailyPrefixMatch = source.match(
    /\bdaily\s*[-:·•–—,/]?\s*(\d+(?:\.\d+)?)\s*(?:min(?:ute)?s?|m)\b/i
  );
  if (dailyPrefixMatch) {
    const mins = Number(dailyPrefixMatch[1]);
    if (Number.isFinite(mins) && mins > 0) {
      return buildEstimate(mins, 7);
    }
  }
  const dailyMinMatch = source.match(
    /(\d+(?:\.\d+)?)\s*(?:min(?:ute)?s?|m)\s*(?:\/|\s+per\s+|\s+)?daily\b|(\d+(?:\.\d+)?)\s*(?:min(?:ute)?s?|m)\s*(?:\/|\s+per\s+)day\b/i
  );
  if (dailyMinMatch) {
    const mins = Number(dailyMinMatch[1] ?? dailyMinMatch[2]);
    if (Number.isFinite(mins) && mins > 0) {
      return buildEstimate(mins, 7);
    }
  }

  // Twice a week: "30 min twice a week"
  const twiceWeekMatch = source.match(
    /(\d+(?:\.\d+)?)\s*(?:min(?:ute)?s?|m)\s+twice\s+a\s+week\b/i
  );
  if (twiceWeekMatch) {
    const mins = Number(twiceWeekMatch[1]);
    if (Number.isFinite(mins) && mins > 0) {
      return buildEstimate(mins, 2);
    }
  }

  // Weekly frequency + minutes (freq first): "3x/week ... 25 min"
  const freqFirstMatch = source.match(
    /(\d+)\s*(?:x|times)\s*(?:\/|\s*per\s*)?(?:wk|week)\b.*?(\d+(?:\.\d+)?)\s*(?:min(?:ute)?s?|m)\b/i
  );
  if (freqFirstMatch) {
    const freq = Number(freqFirstMatch[1]);
    const mins = Number(freqFirstMatch[2]);
    if (Number.isFinite(freq) && freq > 0 && Number.isFinite(mins) && mins > 0) {
      return buildEstimate(mins, freq);
    }
  }

  // Weekly frequency + minutes (minutes first): "30 minutes, 3x per week"
  const minsFirstMatch = source.match(
    /(\d+(?:\.\d+)?)\s*(?:min(?:ute)?s?|m)[,\s]+(\d+)\s*(?:x|times)\s*(?:\/|\s*per\s*)?(?:wk|week)\b/i
  );
  if (minsFirstMatch) {
    const mins = Number(minsFirstMatch[1]);
    const freq = Number(minsFirstMatch[2]);
    if (Number.isFinite(freq) && freq > 0 && Number.isFinite(mins) && mins > 0) {
      return buildEstimate(mins, freq);
    }
  }

  // Weekly hours: "2h/wk", "1.5 hours per week"
  const weeklyHoursMatch = source.match(
    /(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)\s*(?:\/|\s*per\s*)?(?:wk|week)\b/i
  );
  if (weeklyHoursMatch) {
    const hours = Number(weeklyHoursMatch[1]);
    if (Number.isFinite(hours) && hours > 0) {
      const weeklyMinutes = Math.round(hours * 60);
      const sessionsPerWeek = Math.max(1, Math.min(5, Math.round(hours)));
      const sessionMinutes = Math.round(weeklyMinutes / sessionsPerWeek);
      return buildEstimate(sessionMinutes, sessionsPerWeek);
    }
  }

  // Daily puzzles: "10 puzzles/day", "5 puzzles daily"
  const dailyPuzzlesMatch = source.match(
    /(\d+)\s*puzzles?\s*(?:\/|\s*per\s*)?(?:day|daily)\b/i
  );
  if (dailyPuzzlesMatch) {
    const count = Number(dailyPuzzlesMatch[1]);
    if (Number.isFinite(count) && count > 0) {
      return buildEstimate(Math.max(5, Math.round(count * 1.5)), 7);
    }
  }

  return null;
}

/**
 * Evaluates whether the sum of parsed drill weekly minutes fits within the
 * learner's weekly study budget ceiling.
 */
export function evaluateBudgetCalibration(
  drills: readonly { readonly timeEstimate?: DrillTimeEstimate | null }[],
  weeklyHours: number
): BudgetCalibrationReport {
  const budgetMinutes = Math.max(60, Math.round(weeklyHours * 60));
  let totalEstimatedMinutes = 0;
  for (const drill of drills) {
    if (drill.timeEstimate && Number.isFinite(drill.timeEstimate.weeklyMinutes)) {
      totalEstimatedMinutes += Math.max(0, Math.round(drill.timeEstimate.weeklyMinutes));
    }
  }
  const utilizationPct = Math.round((totalEstimatedMinutes / budgetMinutes) * 100);
  let status: BudgetCalibrationStatus;
  if (totalEstimatedMinutes === 0) {
    status = 'uncalibrated';
  } else if (totalEstimatedMinutes > budgetMinutes * 1.1) {
    status = 'over-budget';
  } else if (totalEstimatedMinutes < Math.min(45, budgetMinutes * 0.15)) {
    status = 'under-calibrated';
  } else {
    status = 'calibrated';
  }
  return {
    totalEstimatedMinutes,
    budgetMinutes,
    utilizationPct,
    status,
  };
}

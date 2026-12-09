import type { StagePlacement } from './cramDiagnosticEngine.ts';

export type CramPaceMode = 'full' | 'compressed' | 'emergency';
export type CramAutoPauseReason = 'idle' | 'away' | null;

export const IDLE_AUTO_PAUSE_MS = 3 * 60_000;
export const MAX_SINGLE_SLICE_MS = 30 * 60_000;
export const CRAM_SCHEDULE_STORAGE_KEY = 'rbw_prob_cram_schedule_v1';

export interface CramScheduleState {
  cramSessionStartMs: number | null;
  targetFinishMs: number | null;
  paceMode: CramPaceMode;
  fastTrackEnabled: boolean;
  activeStageNumber: number | null;
  activeStageStartedAtMs: number | null;
  lastHeartbeatMs: number | null;
  autoPausedReason: CramAutoPauseReason;
  stageElapsedMs: Record<number, number>;
  completedBreaksAfterStage: number[];
  flowModeEnabled?: boolean;
  totalBreakMinutesTaken?: number;
  stagePlacements?: Partial<Record<number, StagePlacement>>;
}

export const PACE_MODE_META: Record<
  CramPaceMode,
  { label: string; hours: number; stageMinutes: Record<number, number>; summary: string }
> = {
  full: {
    label: 'Full Day (9h)',
    hours: 9,
    stageMinutes: { 1: 90, 2: 90, 3: 90, 4: 90, 5: 120 },
    summary: '8h active + 1h breaks · complete depth',
  },
  compressed: {
    label: 'Compressed (6h)',
    hours: 6,
    stageMinutes: { 1: 60, 2: 60, 3: 60, 4: 60, 5: 90 },
    summary: '5.5h active + 30m breaks · brisk pace',
  },
  emergency: {
    label: 'Emergency (4h)',
    hours: 4,
    stageMinutes: { 1: 40, 2: 40, 3: 40, 4: 40, 5: 60 },
    summary: 'High-yield core anchors + rapid mock',
  },
};

export const DEFAULT_SCHEDULE_STATE: CramScheduleState = {
  cramSessionStartMs: null,
  targetFinishMs: null,
  paceMode: 'full',
  fastTrackEnabled: false,
  activeStageNumber: null,
  activeStageStartedAtMs: null,
  lastHeartbeatMs: null,
  autoPausedReason: null,
  stageElapsedMs: {},
  completedBreaksAfterStage: [],
  flowModeEnabled: false,
  totalBreakMinutesTaken: 0,
};

/** Formats an epoch ms timestamp into an `<input type="time">` HH:MM string. */
export function formatTimeInputValue(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Reconciles a persisted running clock after tab close or laptop sleep.
 * Prevents +3h/+48h fake elapsed jumps by banking only up to `lastHeartbeatMs`
 * and auto-pausing with `autoPausedReason: 'away'`.
 */
export function reconcileStaleClockOnLoad(
  state: CramScheduleState,
  nowMs: number = Date.now()
): CramScheduleState {
  if (state.activeStageNumber === null || state.activeStageStartedAtMs === null) {
    return state;
  }
  const anchorMs = state.lastHeartbeatMs ?? state.activeStageStartedAtMs;
  const gapMs = Math.max(0, nowMs - anchorMs);
  if (gapMs <= IDLE_AUTO_PAUSE_MS) {
    return state;
  }
  const validDelta = Math.max(0, Math.min(MAX_SINGLE_SLICE_MS, anchorMs - state.activeStageStartedAtMs));
  return {
    ...state,
    activeStageStartedAtMs: null,
    lastHeartbeatMs: anchorMs,
    autoPausedReason: 'away',
    stageElapsedMs: {
      ...state.stageElapsedMs,
      [state.activeStageNumber]: (state.stageElapsedMs[state.activeStageNumber] ?? 0) + validDelta,
    },
  };
}

export function loadScheduleState(storageKey: string): CramScheduleState {
  if (typeof window === 'undefined') return DEFAULT_SCHEDULE_STATE;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_SCHEDULE_STATE;
    const parsed = JSON.parse(raw) as Partial<CramScheduleState>;
    const paceMode: CramPaceMode =
      parsed.paceMode === 'full' || parsed.paceMode === 'compressed' || parsed.paceMode === 'emergency'
        ? parsed.paceMode
        : 'full';
    const hydrated: CramScheduleState = {
      cramSessionStartMs: typeof parsed.cramSessionStartMs === 'number' ? parsed.cramSessionStartMs : null,
      targetFinishMs: typeof parsed.targetFinishMs === 'number' ? parsed.targetFinishMs : null,
      paceMode,
      fastTrackEnabled: Boolean(parsed.fastTrackEnabled),
      activeStageNumber: typeof parsed.activeStageNumber === 'number' ? parsed.activeStageNumber : null,
      activeStageStartedAtMs:
        typeof parsed.activeStageStartedAtMs === 'number' ? parsed.activeStageStartedAtMs : null,
      lastHeartbeatMs: typeof parsed.lastHeartbeatMs === 'number' ? parsed.lastHeartbeatMs : null,
      autoPausedReason:
        parsed.autoPausedReason === 'idle' || parsed.autoPausedReason === 'away'
          ? parsed.autoPausedReason
          : null,
      stageElapsedMs:
        parsed.stageElapsedMs && typeof parsed.stageElapsedMs === 'object' ? parsed.stageElapsedMs : {},
      completedBreaksAfterStage: Array.isArray(parsed.completedBreaksAfterStage)
        ? parsed.completedBreaksAfterStage.filter((n): n is number => typeof n === 'number')
        : [],
      flowModeEnabled: Boolean(parsed.flowModeEnabled),
      totalBreakMinutesTaken:
        typeof parsed.totalBreakMinutesTaken === 'number' && parsed.totalBreakMinutesTaken >= 0
          ? parsed.totalBreakMinutesTaken
          : 0,
      stagePlacements:
        parsed.stagePlacements && typeof parsed.stagePlacements === 'object'
          ? parsed.stagePlacements
          : undefined,
    };
    return reconcileStaleClockOnLoad(hydrated, Date.now());
  } catch {
    return DEFAULT_SCHEDULE_STATE;
  }
}

export function getAllocatedMinutesForStage(stageNumber: number, paceMode: CramPaceMode): number {
  return PACE_MODE_META[paceMode].stageMinutes[stageNumber] ?? 90;
}

export function computeStagePacing(
  stageNumber: number,
  elapsedMs: number,
  paceMode: CramPaceMode,
  allocatedMinutesOverride?: number
): {
  elapsedMinutes: number;
  allocatedMinutes: number;
  overrunMinutes: number;
  status: 'on-pace' | 'tight' | 'behind';
  label: string;
} {
  const allocatedMinutes =
    allocatedMinutesOverride ?? getAllocatedMinutesForStage(stageNumber, paceMode);
  const elapsedMinutes = Math.floor(Math.max(0, elapsedMs) / 60_000);
  const overrunMinutes = Math.max(0, elapsedMinutes - allocatedMinutes);
  const status: 'on-pace' | 'tight' | 'behind' =
    overrunMinutes > 15 ? 'behind' : elapsedMinutes >= allocatedMinutes * 0.85 ? 'tight' : 'on-pace';
  const suffix =
    status === 'behind' ? `${overrunMinutes}m behind` : status === 'tight' ? 'Tight Pace' : 'On Pace';
  return {
    elapsedMinutes,
    allocatedMinutes,
    overrunMinutes,
    status,
    label: `Stage ${stageNumber} · ${elapsedMinutes}m / ${allocatedMinutes}m · ${suffix}`,
  };
}

export function bankActiveSlice(
  prev: CramScheduleState,
  now: number,
  reason: CramAutoPauseReason
): CramScheduleState {
  if (prev.activeStageNumber === null || prev.activeStageStartedAtMs === null) {
    return prev;
  }
  const delta = Math.max(0, Math.min(MAX_SINGLE_SLICE_MS, now - prev.activeStageStartedAtMs));
  return {
    ...prev,
    activeStageStartedAtMs: null,
    lastHeartbeatMs: now,
    autoPausedReason: reason,
    stageElapsedMs: {
      ...prev.stageElapsedMs,
      [prev.activeStageNumber]: (prev.stageElapsedMs[prev.activeStageNumber] ?? 0) + delta,
    },
  };
}

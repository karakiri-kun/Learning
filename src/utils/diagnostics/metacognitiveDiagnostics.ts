import type { CloudProblemAttemptRecord } from '../cloudSyncMerge.ts';
import { readStoredRecentAttempts } from '../cloudSyncLocalStore.ts';
import { loadMockExamHistory, type MockExamRunRecord } from './mockExamHistory.ts';

export const FOCUS_DRIFT_LOG_KEY = 'rbw_focus_drift_log_v1';

export interface FocusDriftEntry {
  at: number;
  awaySeconds: number;
  reason?: 'quick-break' | 'got-distracted' | 'looking-up-notes';
}

export interface ErrorTaxonomyItem {
  code: string;
  label: string;
  count: number;
  sharePct: number;
  tip: string;
}

export interface FocusHealthSummary {
  driftCount7d: number;
  totalAwayMinutes7d: number;
  byReason: {
    distracted: number;
    notes: number;
    quickBreak: number;
    untagged: number;
  };
  coachingTip: string;
}

export interface MockTrendSummary {
  totalRuns: number;
  latestScorePct: number | null;
  bestScorePct: number | null;
  deltaFromPrevPct: number | null;
  recentScores: number[];
  topWeakModuleId: string | null;
}

export interface MetacognitiveDiagnosticsSnapshot {
  totalFailedAttempts: number;
  errorTaxonomy: ErrorTaxonomyItem[];
  focusHealth: FocusHealthSummary;
  mockTrend: MockTrendSummary;
}

const ERROR_CODE_META: Record<string, { label: string; tip: string }> = {
  complement: {
    label: 'Complement Trap (1 − P)',
    tip: 'Underline "at least" vs "none" before writing the formula.',
  },
  'var-vs-sd': {
    label: 'Variance vs. Std Dev (σ² ↔ σ)',
    tip: 'Always check whether the prompt asks for σ or σ² at the last step.',
  },
  'sign-flip': {
    label: 'Sign Flip (−x)',
    tip: 'Re-check minus signs, subtraction order, and covariance polarity.',
  },
  'unit-scale': {
    label: 'Decimal vs. Percent (×100)',
    tip: 'Verify 0–1 probability vs. 0–100% scale before submitting.',
  },
  'common-trap': {
    label: 'Known Exam Trap',
    tip: 'Review the module trap checklist before solving.',
  },
  'complex-part': {
    label: 'Complex / Phase Error',
    tip: 'Verify both real and imaginary signs (j vs −j, angle quadrant).',
  },
  'wrong-choice': {
    label: 'Concept / Trap Choice Miss',
    tip: 'Eliminate distractors by checking boundary conditions first.',
  },
  'numeric-miss': {
    label: 'Calculation / Setup Miss',
    tip: 'Double-check integral limits, parameters, and arithmetic in Scratchpad.',
  },
};

export function loadFocusDriftLog(): FocusDriftEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FOCUS_DRIFT_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is FocusDriftEntry =>
        Boolean(e && typeof e === 'object' && typeof e.at === 'number' && typeof e.awaySeconds === 'number')
    );
  } catch {
    return [];
  }
}

export function buildMetacognitiveDiagnostics(params?: {
  attempts?: readonly CloudProblemAttemptRecord[];
  driftLog?: readonly FocusDriftEntry[];
  mockHistory?: readonly MockExamRunRecord[];
  nowMs?: number;
}): MetacognitiveDiagnosticsSnapshot {
  const nowMs = params?.nowMs ?? Date.now();
  const attempts = params?.attempts ?? readStoredRecentAttempts();
  const driftLog = params?.driftLog ?? loadFocusDriftLog();
  const mockHistory = params?.mockHistory ?? loadMockExamHistory();

  // 1. Error Taxonomy from failed attempts
  const failedAttempts = attempts.filter((a) => !a.passed && a.errorCode);
  const codeCounts = new Map<string, number>();
  for (const att of failedAttempts) {
    const code = att.errorCode!;
    codeCounts.set(code, (codeCounts.get(code) ?? 0) + 1);
  }
  const totalFailed = failedAttempts.length;
  const errorTaxonomy: ErrorTaxonomyItem[] = Array.from(codeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([code, count]) => {
      const meta = ERROR_CODE_META[code] ?? {
        label: code,
        tip: 'Review the error pattern and re-verify cold.',
      };
      return {
        code,
        label: meta.label,
        count,
        sharePct: totalFailed > 0 ? Math.round((count / totalFailed) * 100) : 0,
        tip: meta.tip,
      };
    });

  // 2. Focus Drift 7-day Health
  const sevenDaysAgo = nowMs - 7 * 86_400_000;
  const recentDrifts = driftLog.filter((d) => d.at >= sevenDaysAgo);
  const byReason = { distracted: 0, notes: 0, quickBreak: 0, untagged: 0 };
  let totalAwaySec = 0;
  for (const d of recentDrifts) {
    totalAwaySec += Math.max(0, d.awaySeconds);
    if (d.reason === 'got-distracted') byReason.distracted += 1;
    else if (d.reason === 'looking-up-notes') byReason.notes += 1;
    else if (d.reason === 'quick-break') byReason.quickBreak += 1;
    else byReason.untagged += 1;
  }
  let coachingTip = 'Zero tab-switch drifts in the last 7 days — locked-in focus.';
  if (recentDrifts.length > 0) {
    if (byReason.notes >= byReason.distracted && byReason.notes > 0) {
      coachingTip =
        'Most drifts were "Looking up notes" — keep the Formulas drawer open inside the lab instead of leaving the tab.';
    } else if (byReason.distracted > 0) {
      coachingTip =
        'Try Fullscreen Focus mode + 15m sprints to cut mid-problem distractions.';
    } else {
      coachingTip = `${recentDrifts.length} brief away events logged in the past 7 days.`;
    }
  }

  // 3. Mock Exam Trend
  const sortedMocks = [...mockHistory].sort((a, b) => a.finishedAt - b.finishedAt);
  const latest = sortedMocks[sortedMocks.length - 1] ?? null;
  const prev = sortedMocks[sortedMocks.length - 2] ?? null;
  const weakModCounts = new Map<string, number>();
  for (const run of sortedMocks.slice(-5)) {
    for (const modId of run.weakModuleIds) {
      weakModCounts.set(modId, (weakModCounts.get(modId) ?? 0) + 1);
    }
  }
  const topWeakModuleId =
    Array.from(weakModCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  return {
    totalFailedAttempts: totalFailed,
    errorTaxonomy,
    focusHealth: {
      driftCount7d: recentDrifts.length,
      totalAwayMinutes7d: Math.round(totalAwaySec / 60),
      byReason,
      coachingTip,
    },
    mockTrend: {
      totalRuns: sortedMocks.length,
      latestScorePct: latest ? latest.scorePct : null,
      bestScorePct:
        sortedMocks.length > 0 ? Math.max(...sortedMocks.map((r) => r.scorePct)) : null,
      deltaFromPrevPct: latest && prev ? latest.scorePct - prev.scorePct : null,
      recentScores: sortedMocks.slice(-6).map((r) => r.scorePct),
      topWeakModuleId,
    },
  };
}

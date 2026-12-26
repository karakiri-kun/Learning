import { COURSE_CATALOG, getMathCourseTotalItems } from '../../data/courseSummaryCatalog.ts';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import type { ScheduledStudyBlock, StudySessionLog } from '../../types/planner.ts';
import { readStoredRecentAttempts } from '../cloudSyncLocalStore.ts';
import type { CloudProblemAttemptRecord } from '../cloudSyncMerge.ts';
import { computeRetrievability, MS_PER_DAY } from '../fsrs/fsrsEngine.ts';
import { loadFsrsDeckFromStorage } from '../fsrs/fsrsStorage.ts';
import { toLocalDateKey } from '../planner/plannerDateAndDefaults.ts';
import { FOCUS_DRIFT_LOG_KEY, type FocusDriftEntry } from './metacognitiveDiagnostics.ts';
import { loadMockExamHistory, type MockExamRunRecord } from './mockExamHistory.ts';

const PLANNER_KEY = 'rbw.studyPlanner.v1';
const TARGET_PCT = 85;
const DAYS = 30;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BUCKETS = [
  { id: 'morning', label: 'Morning 6–12' },
  { id: 'afternoon', label: 'Afternoon 12–18' },
  { id: 'evening', label: 'Evening 18–23' },
  { id: 'late-night', label: 'Late Night 23–6' },
] as const;

export interface ActivityHeatmapDay {
  dateKey: string; label: string; weekday: number; count: number; intensity: 0 | 1 | 2 | 3 | 4;
}
export interface CircadianBucket {
  id: 'morning' | 'afternoon' | 'evening' | 'late-night';
  label: string; attempts: number; avgScorePct: number | null; isPeak: boolean;
}
export interface CourseReadinessMetric {
  courseId: CourseId; title: string; shortTitle: string; courseCode: string; accentColor: string;
  completionPct: number; completedCount: number; totalCount: number;
  fsrsMeanRetrievabilityPct: number | null; fsrsTrackedCount: number;
  recentExamScorePct: number | null; examTrendDeltaPct: number | null;
  readinessPct: number; estimatedDaysToTarget: number | null;
  status: 'ready' | 'building' | 'needs-focus' | 'not-started';
}
export interface FocusDriftInsight {
  totalInterruptions30d: number; totalAwayMinutes30d: number;
  distractionCount30d: number; notesLookupCount30d: number; quickBreakCount30d: number;
  avgSessionAccuracyPct: number | null; lowDriftAccuracyPct: number | null; highDriftAccuracyPct: number | null;
  insight: string;
}
export interface MasteryObservatorySnapshot {
  generatedAtMs: number; overallReadinessPct: number; totalActiveDays30d: number; totalEvents30d: number;
  currentStreakDays: number; focusedMinutes30d: number; completedBlocks30d: number;
  fsrsOverallRetrievabilityPct: number | null; fsrsTotalTrackedCards: number;
  activityHeatmap30d: ActivityHeatmapDay[]; circadianBuckets: CircadianBucket[];
  courseReadiness: CourseReadinessMetric[]; focusDriftSummary: FocusDriftInsight;
}
export interface MasteryObservatoryInput {
  nowMs?: number; fsrsDeck?: FsrsDeck; mockExamHistory?: readonly MockExamRunRecord[];
  focusDriftLog?: readonly FocusDriftEntry[]; recentAttempts?: readonly CloudProblemAttemptRecord[];
  plannerBlocks?: readonly ScheduledStudyBlock[]; plannerSessionLogs?: readonly StudySessionLog[];
  completedLessons?: readonly number[]; mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  enrolledCourseIds?: readonly CourseId[];
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function resolveBucketIdx(ts: number): 0 | 1 | 2 | 3 {
  const h = new Date(ts).getHours();
  return h >= 6 && h < 12 ? 0 : h >= 12 && h < 18 ? 1 : h >= 18 && h < 23 ? 2 : 3;
}

function scaleIntensity(count: number, maxCount: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  const r = count / Math.max(4, maxCount);
  return r <= 0.25 ? 1 : r <= 0.5 ? 2 : r <= 0.75 ? 3 : 4;
}

export function buildMasteryObservatorySnapshot(input?: MasteryObservatoryInput): MasteryObservatorySnapshot {
  const nowMs = input?.nowMs ?? Date.now();
  const fsrsDeck = input?.fsrsDeck ?? loadFsrsDeckFromStorage();
  const mockExamHistory = input?.mockExamHistory ?? loadMockExamHistory();
  const rawDrifts = input?.focusDriftLog ?? readJson<unknown>(FOCUS_DRIFT_LOG_KEY, []);
  const focusDriftLog: FocusDriftEntry[] = Array.isArray(rawDrifts)
    ? rawDrifts.filter((e): e is FocusDriftEntry => Boolean(e && typeof e === 'object' && typeof e.at === 'number' && typeof e.awaySeconds === 'number'))
    : [];
  const recentAttempts = input?.recentAttempts ?? readStoredRecentAttempts();
  const plannerRaw =
    input?.plannerBlocks === undefined || input?.plannerSessionLogs === undefined
      ? readJson<{ blocks?: ScheduledStudyBlock[]; sessionLogs?: StudySessionLog[] }>(PLANNER_KEY, {})
      : {};
  const plannerBlocks = input?.plannerBlocks ?? (Array.isArray(plannerRaw?.blocks) ? plannerRaw.blocks : []);
  const plannerSessionLogs = input?.plannerSessionLogs ?? (Array.isArray(plannerRaw?.sessionLogs) ? plannerRaw.sessionLogs : []);
  const completedLessons = input?.completedLessons ?? [];
  const mathProgressByCourse = input?.mathProgressByCourse ?? {};

  // 1. 30-day Activity Heatmap
  const dayDates: Date[] = [];
  const countByDateKey = new Map<string, number>();
  const baseDate = new Date(nowMs);
  baseDate.setHours(12, 0, 0, 0);
  for (let offset = DAYS - 1; offset >= 0; offset -= 1) {
    const d = new Date(baseDate.getTime() - offset * MS_PER_DAY);
    dayDates.push(d);
    countByDateKey.set(toLocalDateKey(d), 0);
  }
  const addDay = (key: string, weight = 1) => {
    if (countByDateKey.has(key)) countByDateKey.set(key, (countByDateKey.get(key) ?? 0) + weight);
  };
  const winStart = nowMs - DAYS * MS_PER_DAY;
  for (const card of Object.values(fsrsDeck)) {
    if (card.last >= winStart && card.last <= nowMs) addDay(toLocalDateKey(new Date(card.last)));
  }
  for (const run of mockExamHistory) {
    if (run.finishedAt >= winStart && run.finishedAt <= nowMs) addDay(toLocalDateKey(new Date(run.finishedAt)), clamp(Math.ceil(run.total / 3), 1, 4));
  }
  for (const att of recentAttempts) {
    if (att.createdAtMs >= winStart && att.createdAtMs <= nowMs) addDay(toLocalDateKey(new Date(att.createdAtMs)));
  }
  let completedBlocks30d = 0;
  for (const b of plannerBlocks) {
    if (b.status !== 'completed') continue;
    const key = b.completedAt ? toLocalDateKey(new Date(b.completedAt)) : b.date;
    if (countByDateKey.has(key)) { completedBlocks30d += 1; addDay(key); }
  }
  let focusedSec30d = 0;
  for (const log of plannerSessionLogs) {
    const ts = log.endedAt || log.startedAt;
    if (ts >= winStart && ts <= nowMs) {
      focusedSec30d += Math.max(0, log.focusedSeconds);
      if (log.focusedSeconds >= 60) addDay(toLocalDateKey(new Date(ts)));
    }
  }
  const maxCount = Math.max(0, ...countByDateKey.values());
  const activityHeatmap30d: ActivityHeatmapDay[] = dayDates.map((d) => {
    const dateKey = toLocalDateKey(d);
    const count = countByDateKey.get(dateKey) ?? 0;
    return { dateKey, label: `${MONTHS[d.getMonth()]} ${d.getDate()}`, weekday: d.getDay(), count, intensity: scaleIntensity(count, maxCount) };
  });
  const totalActiveDays30d = activityHeatmap30d.filter((d) => d.count > 0).length;
  const totalEvents30d = activityHeatmap30d.reduce((s, d) => s + d.count, 0);
  let currentStreakDays = 0;
  for (let i = activityHeatmap30d.length - 1; i >= 0; i -= 1) {
    if (activityHeatmap30d[i].count > 0) currentStreakDays += 1;
    else if (i < activityHeatmap30d.length - 1) break;
  }

  // 2. Circadian Peak-Performance Buckets
  const bTotals = BUCKETS.map(() => ({ attempts: 0, scoreSum: 0 }));
  const scoredByDay = new Map<string, { scoreSum: number; count: number }>();
  const addScored = (ts: number, score: number) => {
    const clamped = clamp(score, 0, 100);
    const idx = resolveBucketIdx(ts);
    bTotals[idx].attempts += 1;
    bTotals[idx].scoreSum += clamped;
    const dk = toLocalDateKey(new Date(ts));
    const prev = scoredByDay.get(dk) ?? { scoreSum: 0, count: 0 };
    scoredByDay.set(dk, { scoreSum: prev.scoreSum + clamped, count: prev.count + 1 });
  };
  for (const run of mockExamHistory) addScored(run.finishedAt, run.scorePct);
  for (const att of recentAttempts) addScored(att.createdAtMs, att.passed ? 100 : 0);

  let peakIdx = -1;
  let peakAvg = -1;
  const circadianBuckets: CircadianBucket[] = BUCKETS.map((spec, idx) => {
    const { attempts, scoreSum } = bTotals[idx];
    const avgScorePct = attempts > 0 ? Math.round(scoreSum / attempts) : null;
    if (avgScorePct !== null && (avgScorePct > peakAvg || (avgScorePct === peakAvg && attempts > (bTotals[peakIdx]?.attempts ?? 0)))) {
      peakAvg = avgScorePct; peakIdx = idx;
    }
    return { ...spec, attempts, avgScorePct, isPeak: false };
  }).map((b, idx) => ({ ...b, isPeak: idx === peakIdx }));

  // 3. Per-Course Exam Readiness
  const fsrsByCourse = new Map<string, number[]>();
  const allR: number[] = [];
  for (const [key, card] of Object.entries(fsrsDeck)) {
    if (card.st === 4) continue;
    const r = computeRetrievability(Math.max(0, (nowMs - card.last) / MS_PER_DAY), card.s);
    allR.push(r);
    const cid = key.slice(0, key.indexOf(':'));
    fsrsByCourse.set(cid, [...(fsrsByCourse.get(cid) ?? []), r]);
  }
  const fsrsOverallRetrievabilityPct = allR.length > 0 ? Math.round((allR.reduce((a, b) => a + b, 0) / allR.length) * 100) : null;
  const dailyPace = Math.max(0.5, totalEvents30d / DAYS);

  const enrolledSet =
    input?.enrolledCourseIds && input.enrolledCourseIds.length > 0
      ? new Set<CourseId>(input.enrolledCourseIds)
      : null;
  const scopedCatalog = enrolledSet
    ? COURSE_CATALOG.filter((c) => enrolledSet.has(c.id))
    : COURSE_CATALOG;
  const readinessCatalog = scopedCatalog.length > 0 ? scopedCatalog : COURSE_CATALOG;

  const courseReadiness: CourseReadinessMetric[] = readinessCatalog.map((course) => {
    const totalCount = course.id === 'rust' ? (course.codeLessonIds?.length ?? 14) : getMathCourseTotalItems(course.id);
    const prog = course.id === 'rust' ? undefined : mathProgressByCourse[course.id];
    const completedCount =
      course.id === 'rust'
        ? Math.min(totalCount, new Set(completedLessons).size)
        : prog ? Math.min(totalCount, new Set(prog.completedProblemIds).size + new Set(prog.passedTrapIds).size) : 0;
    const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const cFsrs = fsrsByCourse.get(course.id) ?? [];
    const fsrsMeanRetrievabilityPct = cFsrs.length > 0 ? Math.round((cFsrs.reduce((a, b) => a + b, 0) / cFsrs.length) * 100) : null;
    const cMocks = mockExamHistory.filter((r) => r.courseId === course.id).sort((a, b) => a.finishedAt - b.finishedAt);
    const recentSlice = cMocks.slice(-3);
    const recentExamScorePct = recentSlice.length > 0 ? Math.round(recentSlice.reduce((s, r) => s + r.scorePct, 0) / recentSlice.length) : null;
    const examTrendDeltaPct = cMocks.length >= 2 ? cMocks[cMocks.length - 1].scorePct - cMocks[cMocks.length - 2].scorePct : null;

    let wSum = 0; let wTotal = 0;
    if (completedCount > 0 || fsrsMeanRetrievabilityPct !== null || recentExamScorePct !== null) {
      wSum += completionPct * 0.45; wTotal += 0.45;
      if (fsrsMeanRetrievabilityPct !== null) { wSum += fsrsMeanRetrievabilityPct * 0.3; wTotal += 0.3; }
      if (recentExamScorePct !== null) {
        const trendAdj = examTrendDeltaPct !== null ? clamp(examTrendDeltaPct * 0.15, -5, 5) : 0;
        wSum += clamp(recentExamScorePct + trendAdj, 0, 100) * 0.25; wTotal += 0.25;
      }
    }
    const readinessPct = wTotal > 0 ? Math.round(clamp(wSum / wTotal, 0, 100)) : 0;
    const remaining = Math.max(0, Math.ceil(totalCount * (TARGET_PCT / 100)) - completedCount);
    const estimatedDaysToTarget =
      readinessPct >= TARGET_PCT ? 0
        : readinessPct > 0 || totalEvents30d > 0
          ? remaining > 0 ? clamp(Math.ceil(remaining / dailyPace), 1, 90) : Math.max(1, Math.ceil((TARGET_PCT - readinessPct) / 5))
          : null;
    const status: CourseReadinessMetric['status'] =
      readinessPct === 0 ? 'not-started' : readinessPct >= 80 ? 'ready' : readinessPct >= 45 ? 'building' : 'needs-focus';

    return {
      courseId: course.id, title: course.title, shortTitle: course.shortTitle, courseCode: course.courseCode, accentColor: course.accentColor,
      completionPct, completedCount, totalCount, fsrsMeanRetrievabilityPct, fsrsTrackedCount: cFsrs.length,
      recentExamScorePct, examTrendDeltaPct, readinessPct, estimatedDaysToTarget, status,
    };
  });

  const activeCourses = courseReadiness.filter((c) => c.readinessPct > 0);
  const overallReadinessPct = activeCourses.length > 0 ? Math.round(activeCourses.reduce((s, c) => s + c.readinessPct, 0) / activeCourses.length) : 0;

  // 4. Focus-Drift vs Session Accuracy Summary
  const recentDrifts = focusDriftLog.filter((d) => d.at >= winStart && d.at <= nowMs);
  const driftByDay = new Map<string, number>();
  let totalAwaySec = 0; let distractionCount30d = 0; let notesLookupCount30d = 0; let quickBreakCount30d = 0;
  for (const d of recentDrifts) {
    totalAwaySec += Math.max(0, d.awaySeconds);
    if (d.reason === 'got-distracted') distractionCount30d += 1;
    else if (d.reason === 'looking-up-notes') notesLookupCount30d += 1;
    else if (d.reason === 'quick-break') quickBreakCount30d += 1;
    const dk = toLocalDateKey(new Date(d.at));
    driftByDay.set(dk, (driftByDay.get(dk) ?? 0) + 1);
  }
  let allSum = 0; let allCnt = 0; let lowSum = 0; let lowCnt = 0; let highSum = 0; let highCnt = 0;
  for (const [dk, st] of scoredByDay.entries()) {
    allSum += st.scoreSum; allCnt += st.count;
    if ((driftByDay.get(dk) ?? 0) === 0) { lowSum += st.scoreSum; lowCnt += st.count; }
    else { highSum += st.scoreSum; highCnt += st.count; }
  }
  const avgSessionAccuracyPct = allCnt > 0 ? Math.round(allSum / allCnt) : null;
  const lowDriftAccuracyPct = lowCnt > 0 ? Math.round(lowSum / lowCnt) : null;
  const highDriftAccuracyPct = highCnt > 0 ? Math.round(highSum / highCnt) : null;
  const insight =
    recentDrifts.length === 0 && avgSessionAccuracyPct !== null
      ? `Zero focus-drift interruptions over 30d with ${avgSessionAccuracyPct}% average session accuracy.`
      : lowDriftAccuracyPct !== null && highDriftAccuracyPct !== null
        ? lowDriftAccuracyPct - highDriftAccuracyPct >= 5
          ? `Uninterrupted days average ${lowDriftAccuracyPct}% accuracy vs. ${highDriftAccuracyPct}% on drift days (+${lowDriftAccuracyPct - highDriftAccuracyPct}% lift).`
          : `${recentDrifts.length} focus drifts logged (30d); accuracy stays resilient at ${highDriftAccuracyPct}% on drift days.`
        : recentDrifts.length > 0
          ? notesLookupCount30d >= distractionCount30d && notesLookupCount30d > 0
            ? `${recentDrifts.length} drifts (mostly note lookups) — keep the in-app Formulas drawer open.`
            : `${recentDrifts.length} focus-drift interruptions (${Math.round(totalAwaySec / 60)}m away) in the past 30 days.`
          : 'Complete a timed exam or practice set to unlock focus-to-accuracy correlations.';

  return {
    generatedAtMs: nowMs, overallReadinessPct, totalActiveDays30d, totalEvents30d, currentStreakDays,
    focusedMinutes30d: Math.round(focusedSec30d / 60), completedBlocks30d, fsrsOverallRetrievabilityPct,
    fsrsTotalTrackedCards: allR.length, activityHeatmap30d, circadianBuckets, courseReadiness,
    focusDriftSummary: {
      totalInterruptions30d: recentDrifts.length, totalAwayMinutes30d: Math.round(totalAwaySec / 60),
      distractionCount30d, notesLookupCount30d, quickBreakCount30d,
      avgSessionAccuracyPct, lowDriftAccuracyPct, highDriftAccuracyPct, insight,
    },
  };
}

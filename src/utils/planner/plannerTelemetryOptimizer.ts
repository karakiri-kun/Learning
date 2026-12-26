import { getCourseById } from '../../data/courseSummaryCatalog.ts';
import type { CourseId } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import type { ScheduledStudyBlock } from '../../types/workbench.ts';
import { loadMockExamHistory, type MockExamRunRecord } from '../diagnostics/mockExamHistory.ts';
import { computeRetrievability, MS_PER_DAY } from '../fsrs/fsrsEngine.ts';
import { parseFsrsCardKey } from '../fsrs/fsrsGradeMapper.ts';
import { loadFsrsDeckFromStorage } from '../fsrs/fsrsStorage.ts';
import { normalizeBlockCourseId } from './coursePlannerAdapter.ts';
import { addDaysToDateKey, addMinutesToTimeString, diffDaysBetweenKeys, findNextStudyDateKey } from './plannerDateAndDefaults.ts';

export type StudyBlock = ScheduledStudyBlock;
export type TelemetryProposalKind = 'promote' | 'insert-recovery' | 'defer-mastered';

export interface TelemetryProposal {
  id: string;
  kind: TelemetryProposalKind;
  courseId: CourseId;
  blockId: string;
  title: string;
  reason: string;
  fromDate: string | null;
  toDate: string;
  durationMinutes: number;
}

export interface TelemetryOptimizationInput {
  blocks: readonly ScheduledStudyBlock[];
  todayKey: string;
  dailyMinutes?: number;
  studyDays?: readonly number[];
  preferredStartTime?: string;
  fsrsDeck?: FsrsDeck;
  mockExamHistory?: readonly MockExamRunRecord[];
  nowMs?: number;
}

export interface TelemetryOptimizationPlan {
  proposals: TelemetryProposal[];
  updatedBlocks: ScheduledStudyBlock[];
  summary: string;
  hasChanges: boolean;
}

interface CourseSignal {
  courseId: CourseId;
  overdueCount: number;
  latestExamScorePct: number | null;
  weakModuleIds: string[];
  severity: number;
  reason: string;
}

const FSRS_SPIKE_MIN = 3;
const EXAM_WEAK_MAX = 75;
const MAX_RECOVERY_BLOCKS = 2;

function analyzeTelemetry(fsrsDeck: FsrsDeck, history: readonly MockExamRunRecord[], nowMs: number) {
  const fsrsMap = new Map<CourseId, { overdue: number; total: number; recallSum: number }>();
  for (const [key, card] of Object.entries(fsrsDeck)) {
    const parsed = parseFsrsCardKey(key);
    if (!parsed || card.st === 4) continue;
    const recall = computeRetrievability(Math.max(0, (nowMs - card.last) / MS_PER_DAY), card.s);
    const s = fsrsMap.get(parsed.courseId) ?? { overdue: 0, total: 0, recallSum: 0 };
    s.total += 1;
    s.recallSum += recall;
    if (card.due <= nowMs || recall < 0.72) s.overdue += 1;
    fsrsMap.set(parsed.courseId, s);
  }

  const latestExam = new Map<CourseId, MockExamRunRecord>();
  const weakMods = new Map<CourseId, Set<string>>();
  for (const run of history) {
    const prev = latestExam.get(run.courseId);
    if (!prev || run.finishedAt >= prev.finishedAt) latestExam.set(run.courseId, run);
    if (run.scorePct < EXAM_WEAK_MAX) {
      const set = weakMods.get(run.courseId) ?? new Set<string>();
      for (const id of run.weakModuleIds ?? []) set.add(id);
      weakMods.set(run.courseId, set);
    }
  }

  const struggling: CourseSignal[] = [];
  const mastered = new Set<CourseId>();
  const recallByCourse = new Map<CourseId, number>();

  for (const courseId of new Set<CourseId>([...fsrsMap.keys(), ...latestExam.keys()])) {
    const f = fsrsMap.get(courseId) ?? { overdue: 0, total: 0, recallSum: 0 };
    const avgRecall = f.total > 0 ? f.recallSum / f.total : 1;
    recallByCourse.set(courseId, avgRecall);
    const scorePct = latestExam.get(courseId)?.scorePct ?? null;
    const hasFsrsSpike = f.overdue >= FSRS_SPIKE_MIN;
    const hasWeakExam = scorePct !== null && scorePct < EXAM_WEAK_MAX;

    if (hasFsrsSpike || hasWeakExam) {
      const parts = [
        hasWeakExam ? `Recent exam ${scorePct}% (< ${EXAM_WEAK_MAX}%)` : '',
        hasFsrsSpike ? `${f.overdue} overdue FSRS cards` : '',
      ].filter(Boolean);
      struggling.push({
        courseId, overdueCount: f.overdue, latestExamScorePct: scorePct,
        weakModuleIds: Array.from(weakMods.get(courseId) ?? []),
        severity: (hasWeakExam ? (EXAM_WEAK_MAX - scorePct) * 2 : 0) + f.overdue * 10,
        reason: parts.join(' · '),
      });
    } else if ((f.total > 0 && avgRecall >= 0.88 && f.overdue === 0) || (scorePct !== null && scorePct >= 85)) {
      mastered.add(courseId);
    }
  }

  struggling.sort((a, b) => b.severity - a.severity || a.courseId.localeCompare(b.courseId));
  return { struggling, mastered, recallByCourse };
}

export function buildTelemetryOptimizationPlan(input: TelemetryOptimizationInput): TelemetryOptimizationPlan {
  const { todayKey } = input;
  const dailyMinutes = Math.max(20, input.dailyMinutes ?? 60);
  const studyDays = input.studyDays?.length ? input.studyDays : [0, 1, 2, 3, 4, 5, 6];
  const preferredStartTime = input.preferredStartTime || '19:00';
  const updatedBlocks: ScheduledStudyBlock[] = input.blocks.map((b) => ({ ...b }));
  const { struggling, mastered, recallByCourse } = analyzeTelemetry(
    input.fsrsDeck ?? loadFsrsDeckFromStorage(),
    input.mockExamHistory ?? loadMockExamHistory(),
    input.nowMs ?? Date.now()
  );

  if (struggling.length === 0) {
    return { proposals: [], updatedBlocks, summary: 'No telemetry issues detected — your 7-day schedule is already balanced.', hasChanges: false };
  }

  const day0 = findNextStudyDateKey(todayKey, studyDays);
  const day1 = findNextStudyDateKey(addDaysToDateKey(day0, 1), studyDays);
  const strugglingSet = new Set(struggling.map((s) => s.courseId));
  const proposals: TelemetryProposal[] = [];
  const touchedIds = new Set<string>();
  const touchedDates = new Set<string>();

  const minsOn = (d: string) => updatedBlocks.filter((b) => b.status !== 'completed' && b.date === d).reduce((s, b) => s + b.durationMinutes, 0);
  const pickNearDate = (dur: number) => {
    const m0 = minsOn(day0);
    const m1 = minsOn(day1);
    return m0 + dur <= dailyMinutes ? day0 : m1 + dur <= dailyMinutes ? day1 : m0 <= m1 ? day0 : day1;
  };

  // 1. Promote existing pending blocks in struggling courses toward Today/Tomorrow
  for (const target of struggling) {
    const pending = updatedBlocks.filter((b) => b.status !== 'completed' && normalizeBlockCourseId(b) === target.courseId);
    if (pending.some((b) => b.date === day0 || b.date === day1)) continue;
    const promotable = pending
      .filter((b) => diffDaysBetweenKeys(todayKey, b.date) >= 2)
      .sort((a, b) => (a.moduleId && target.weakModuleIds.includes(a.moduleId) ? 0 : 1) - (b.moduleId && target.weakModuleIds.includes(b.moduleId) ? 0 : 1) || a.date.localeCompare(b.date));
    if (promotable.length > 0) {
      const chosen = promotable[0];
      const fromDate = chosen.date;
      const toDate = pickNearDate(chosen.durationMinutes);
      chosen.date = toDate;
      touchedIds.add(chosen.id);
      touchedDates.add(fromDate);
      touchedDates.add(toDate);
      proposals.push({ id: `prop-promote-${chosen.id}`, kind: 'promote', courseId: target.courseId, blockId: chosen.id, title: chosen.title, reason: target.reason, fromDate, toDate, durationMinutes: chosen.durationMinutes });
    }
  }

  // 2. Insert up to 2 targeted 20-25 min recovery blocks for struggling courses lacking near blocks
  let inserted = 0;
  for (const target of struggling) {
    if (inserted >= MAX_RECOVERY_BLOCKS) break;
    const covered = updatedBlocks.some((b) => b.status !== 'completed' && normalizeBlockCourseId(b) === target.courseId && (b.date === day0 || b.date === day1 || b.id.startsWith(`telemetry-recovery-${target.courseId}-`)));
    if (covered) continue;

    const durationMinutes = target.overdueCount >= 5 || (target.latestExamScorePct !== null && target.latestExamScorePct < 60) ? 25 : 20;
    const toDate = pickNearDate(durationMinutes);
    const primaryMod = target.weakModuleIds[0];
    const modMatch = primaryMod ? /-m(\d+)$/i.exec(primaryMod) : null;
    const blockId = `telemetry-recovery-${target.courseId}-${toDate}`;
    const recoveryBlock: ScheduledStudyBlock = {
      id: blockId, courseId: target.courseId, ...(primaryMod ? { moduleId: primaryMod } : {}),
      date: toDate, startTime: preferredStartTime, durationMinutes, kind: 'spaced-review',
      lessonId: modMatch ? Number(modMatch[1]) : 1,
      title: `${getCourseById(target.courseId).shortTitle} Recovery Sprint`,
      subtitle: `${target.reason} · targeted FSRS & exam recovery`, status: 'scheduled',
    };
    updatedBlocks.push(recoveryBlock);
    touchedIds.add(blockId);
    touchedDates.add(toDate);
    inserted += 1;
    proposals.push({ id: `prop-insert-${blockId}`, kind: 'insert-recovery', courseId: target.courseId, blockId, title: recoveryBlock.title, reason: target.reason, fromDate: null, toDate, durationMinutes });
  }

  // 3. Defer mastered / low-priority blocks by 3-5 days to respect dailyMinutes budget
  let deferred = 0;
  for (const day of [day0, day1]) {
    while (minsOn(day) > dailyMinutes) {
      const deferrable = updatedBlocks
        .filter((b) => b.status !== 'completed' && b.date === day && !touchedIds.has(b.id) && !strugglingSet.has(normalizeBlockCourseId(b)))
        .sort((a, b) => (mastered.has(normalizeBlockCourseId(a)) ? 0 : 1) - (mastered.has(normalizeBlockCourseId(b)) ? 0 : 1) || (a.kind === 'spaced-review' ? 0 : 1) - (b.kind === 'spaced-review' ? 0 : 1) || b.durationMinutes - a.durationMinutes);
      if (deferrable.length === 0) break;
      const victim = deferrable[0];
      const courseId = normalizeBlockCourseId(victim);
      const offsetDays = 3 + (deferred % 3);
      const toDate = findNextStudyDateKey(addDaysToDateKey(day, offsetDays), studyDays);
      victim.date = toDate;
      touchedIds.add(victim.id);
      touchedDates.add(day);
      touchedDates.add(toDate);
      deferred += 1;
      const recallPct = Math.round((recallByCourse.get(courseId) ?? 1) * 100);
      proposals.push({
        id: `prop-defer-${victim.id}`, kind: 'defer-mastered', courseId, blockId: victim.id, title: victim.title,
        reason: mastered.has(courseId) ? `Mastered (${recallPct}% recall) · deferred +${offsetDays}d to stay within ${dailyMinutes}m/day` : `Low-priority block deferred +${offsetDays}d to stay within ${dailyMinutes}m/day`,
        fromDate: day, toDate, durationMinutes: victim.durationMinutes,
      });
    }
  }

  // 4. Re-pack start times cleanly on modified days and sort schedule
  for (const dateKey of touchedDates) {
    const dayPending = updatedBlocks
      .filter((b) => b.status !== 'completed' && b.date === dateKey)
      .sort((a, b) => (strugglingSet.has(normalizeBlockCourseId(a)) ? 0 : 1) - (strugglingSet.has(normalizeBlockCourseId(b)) ? 0 : 1) || a.startTime.localeCompare(b.startTime));
    let cursor = preferredStartTime;
    for (const blk of dayPending) {
      blk.startTime = cursor;
      cursor = addMinutesToTimeString(cursor, blk.durationMinutes + 5);
    }
  }
  updatedBlocks.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

  const promotedCount = proposals.filter((p) => p.kind === 'promote').length;
  const parts = [promotedCount > 0 ? `${promotedCount} promoted` : '', inserted > 0 ? `${inserted} recovery inserted` : '', deferred > 0 ? `${deferred} deferred` : ''].filter(Boolean);
  return {
    proposals,
    updatedBlocks,
    summary: proposals.length > 0 ? `${proposals.length} telemetry ${proposals.length === 1 ? 'adjustment' : 'adjustments'} ready: ${parts.join(', ')}.` : 'Struggling courses already have recovery blocks scheduled for Today/Tomorrow.',
    hasChanges: proposals.length > 0,
  };
}

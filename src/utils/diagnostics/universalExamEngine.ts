import type { CourseId, MathCourseSpec, MathModuleSpec, MathProblem, MathTrapCheck } from '../../types/course.ts';
import type { CloudProblemAttemptRecord } from '../cloudSyncMerge.ts';
import { readStoredRecentAttempts, writeStoredRecentAttempts } from '../cloudSyncLocalStore.ts';
import { recordFsrsReviewEvent } from '../fsrs/fsrsRuntime.ts';
import { verifyMathProblemAnswer, type MathErrorCode } from '../math/mathAnswerVerifier.ts';
import { recordCompletedMockExam, type MockExamRunRecord } from './mockExamHistory.ts';

export type UniversalExamPresetId = 'quiz-15' | 'midterm-30' | 'final-60';

export interface UniversalExamPreset {
  readonly id: UniversalExamPresetId; readonly label: string; readonly shortLabel: string;
  readonly questionCount: number; readonly durationSeconds: number; readonly passThresholdPct: number;
}

export const UNIVERSAL_EXAM_PRESETS: Readonly<Record<UniversalExamPresetId, UniversalExamPreset>> = {
  'quiz-15': { id: 'quiz-15', label: '15-Min Quick Quiz', shortLabel: '15-Min Quiz', questionCount: 5, durationSeconds: 900, passThresholdPct: 70 },
  'midterm-30': { id: 'midterm-30', label: '30-Min Midterm', shortLabel: '30-Min Midterm', questionCount: 10, durationSeconds: 1800, passThresholdPct: 70 },
  'final-60': { id: 'final-60', label: '60-Min Full Exam', shortLabel: '60-Min Final', questionCount: 16, durationSeconds: 3600, passThresholdPct: 70 },
};

export const UNIVERSAL_EXAM_PRESET_ORDER: readonly UniversalExamPresetId[] = ['quiz-15', 'midterm-30', 'final-60'];

export type UniversalExamQuestion =
  | { readonly id: string; readonly kind: 'problem'; readonly moduleId: string; readonly moduleNumber: number; readonly moduleShortTitle: string; readonly problem: MathProblem }
  | { readonly id: string; readonly kind: 'trap'; readonly moduleId: string; readonly moduleNumber: number; readonly moduleShortTitle: string; readonly trap: MathTrapCheck };

export interface UniversalExamGradedItem {
  readonly itemId: string; readonly kind: 'problem' | 'trap'; readonly moduleId: string;
  readonly moduleNumber: number; readonly moduleShortTitle: string; readonly title: string;
  readonly prompt: string; readonly userAnswer: string; readonly answered: boolean; readonly passed: boolean;
  readonly canonicalAnswer: string; readonly solutionSteps: readonly string[]; readonly explanation: string;
  readonly errorCode?: MathErrorCode; readonly elapsedSeconds: number;
  readonly isTimeOutlier: boolean; readonly outlierReason?: 'median-spike' | 'pace-stall' | 'both';
}

export interface UniversalExamModuleStat {
  readonly moduleId: string; readonly moduleNumber: number; readonly moduleShortTitle: string;
  readonly passed: number; readonly total: number; readonly accuracyPct: number;
}

export interface UniversalExamGradeResult {
  readonly passedCount: number; readonly totalCount: number; readonly scorePct: number;
  readonly passedExam: boolean; readonly passThresholdPct: number; readonly totalElapsedSeconds: number;
  readonly medianQuestionSeconds: number; readonly targetPaceSeconds: number;
  readonly items: readonly UniversalExamGradedItem[]; readonly moduleBreakdown: readonly UniversalExamModuleStat[];
  readonly weakModuleIds: readonly string[]; readonly timeOutliers: readonly UniversalExamGradedItem[];
  readonly missedItems: readonly UniversalExamGradedItem[];
}

function createSeededRng(seed: number): () => number {
  let s = (Math.trunc(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const isQuickExamProblem = (p: MathProblem): boolean =>
  p.answerSpec.kind === 'numeric' || p.answerSpec.kind === 'complex' || p.answerSpec.kind === 'choice' || p.answerSpec.kind === 'keyword';

const wrapProblem = (mod: MathModuleSpec, problem: MathProblem): UniversalExamQuestion => ({
  id: problem.id, kind: 'problem', moduleId: mod.id, moduleNumber: mod.number, moduleShortTitle: mod.shortTitle, problem,
});

const wrapTrap = (mod: MathModuleSpec, trap: MathTrapCheck): UniversalExamQuestion => ({
  id: trap.id, kind: 'trap', moduleId: mod.id, moduleNumber: mod.number, moduleShortTitle: mod.shortTitle, trap,
});

export function assembleUniversalExamQuestions(
  course: MathCourseSpec,
  presetId: UniversalExamPresetId,
  seed?: number,
): UniversalExamQuestion[] {
  const preset = UNIVERSAL_EXAM_PRESETS[presetId];
  const rng = createSeededRng(typeof seed === 'number' && Number.isFinite(seed) ? seed : hashSeed(`${course.courseId}:${presetId}:v1`));
  const buckets = course.modules
    .map((mod) => {
      const quick = mod.problems.filter(isQuickExamProblem);
      return { mod, problems: shuffleWithRng(quick.length > 0 ? quick : mod.problems, rng), traps: shuffleWithRng(mod.traps, rng) };
    })
    .filter((b) => b.problems.length > 0 || b.traps.length > 0);
  if (buckets.length === 0) return [];

  const ordered = shuffleWithRng(buckets, rng);
  const selected: UniversalExamQuestion[] = [];
  const seen = new Set<string>();
  let round = 0;
  while (selected.length < preset.questionCount) {
    let added = false;
    for (const b of ordered) {
      if (selected.length >= preset.questionCount) break;
      const preferTrap = (selected.length + round) % 4 === 3;
      const takeTrap = (): UniversalExamQuestion | null => {
        const t = b.traps.shift();
        return t && !seen.has(t.id) ? wrapTrap(b.mod, t) : null;
      };
      const takeProblem = (): UniversalExamQuestion | null => {
        const p = b.problems.shift();
        return p && !seen.has(p.id) ? wrapProblem(b.mod, p) : null;
      };
      const candidate = preferTrap ? (takeTrap() ?? takeProblem()) : (takeProblem() ?? takeTrap());
      if (candidate) {
        seen.add(candidate.id);
        selected.push(candidate);
        added = true;
      }
    }
    if (!added) break;
    round += 1;
  }
  return selected;
}

function resolveCanonicalProblemAnswer(problem: MathProblem): string {
  const spec = problem.answerSpec;
  if (spec.kind === 'choice') return spec.canonicalDisplay ?? spec.choices.find((c) => c.id === spec.correctChoiceId)?.label ?? spec.correctChoiceId;
  return 'canonicalDisplay' in spec && typeof spec.canonicalDisplay === 'string' ? spec.canonicalDisplay : problem.takeaway;
}

function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function gradeUniversalExam(
  questions: readonly UniversalExamQuestion[],
  answersById: Readonly<Record<string, string>>,
  elapsedSecondsById: Readonly<Record<string, number>>,
  options?: { presetId?: UniversalExamPresetId; durationSeconds?: number },
): UniversalExamGradeResult {
  const preset = options?.presetId ? UNIVERSAL_EXAM_PRESETS[options.presetId] : null;
  const durationSeconds = options?.durationSeconds ?? preset?.durationSeconds ?? Math.max(1, questions.length) * 180;
  const passThresholdPct = preset?.passThresholdPct ?? 70;
  const targetPaceSeconds = Math.max(1, Math.round(durationSeconds / Math.max(1, questions.length)));
  const medianQuestionSeconds = Math.round(computeMedian(questions.map((q) => Math.max(0, Math.round(elapsedSecondsById[q.id] ?? 0))).filter((s) => s > 0)));

  const gradedItems: UniversalExamGradedItem[] = questions.map((q) => {
    const userAnswer = (answersById[q.id] ?? '').trim();
    const answered = userAnswer.length > 0;
    const elapsedSeconds = Math.max(0, Math.round(elapsedSecondsById[q.id] ?? 0));
    const medianSpike = medianQuestionSeconds > 0 && elapsedSeconds > medianQuestionSeconds * 1.75;
    const paceStall = elapsedSeconds > targetPaceSeconds * 2;
    const isTimeOutlier = elapsedSeconds > 0 && (medianSpike || paceStall);
    const outlierReason = medianSpike && paceStall ? 'both' : medianSpike ? 'median-spike' : paceStall ? 'pace-stall' : undefined;

    if (q.kind === 'problem') {
      const check = answered ? verifyMathProblemAnswer(q.problem, userAnswer) : null;
      return {
        itemId: q.id, kind: 'problem', moduleId: q.moduleId, moduleNumber: q.moduleNumber, moduleShortTitle: q.moduleShortTitle,
        title: q.problem.title, prompt: q.problem.prompt, userAnswer, answered, passed: Boolean(check?.passed),
        canonicalAnswer: resolveCanonicalProblemAnswer(q.problem), solutionSteps: q.problem.derivationSteps,
        explanation: q.problem.takeaway, errorCode: check && !check.passed ? check.errorCode : undefined, elapsedSeconds, isTimeOutlier, outlierReason,
      };
    }
    const passed = answered && userAnswer === q.trap.correctChoiceId;
    return {
      itemId: q.id, kind: 'trap', moduleId: q.moduleId, moduleNumber: q.moduleNumber, moduleShortTitle: q.moduleShortTitle,
      title: q.trap.title, prompt: q.trap.statement, userAnswer, answered, passed,
      canonicalAnswer: q.trap.choices.find((c) => c.id === q.trap.correctChoiceId)?.label ?? q.trap.correctChoiceId,
      solutionSteps: [q.trap.examRule], explanation: q.trap.explanation,
      errorCode: answered && !passed ? 'wrong-choice' : undefined, elapsedSeconds, isTimeOutlier, outlierReason,
    };
  });

  const passedCount = gradedItems.filter((it) => it.passed).length;
  const totalCount = gradedItems.length;
  const scorePct = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
  const byMod = new Map<string, { moduleNumber: number; moduleShortTitle: string; passed: number; total: number }>();
  for (const it of gradedItems) {
    const cur = byMod.get(it.moduleId) ?? { moduleNumber: it.moduleNumber, moduleShortTitle: it.moduleShortTitle, passed: 0, total: 0 };
    cur.total += 1;
    if (it.passed) cur.passed += 1;
    byMod.set(it.moduleId, cur);
  }
  const moduleBreakdown: UniversalExamModuleStat[] = Array.from(byMod.entries())
    .map(([moduleId, s]) => ({
      moduleId, moduleNumber: s.moduleNumber, moduleShortTitle: s.moduleShortTitle,
      passed: s.passed, total: s.total, accuracyPct: s.total > 0 ? Math.round((s.passed / s.total) * 100) : 0,
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct || a.moduleNumber - b.moduleNumber);

  return {
    passedCount, totalCount, scorePct, passedExam: scorePct >= passThresholdPct, passThresholdPct,
    totalElapsedSeconds: gradedItems.reduce((sum, it) => sum + it.elapsedSeconds, 0),
    medianQuestionSeconds, targetPaceSeconds, items: gradedItems, moduleBreakdown,
    weakModuleIds: moduleBreakdown.filter((m) => m.accuracyPct < 70).map((m) => m.moduleId),
    timeOutliers: gradedItems.filter((it) => it.isTimeOutlier).sort((a, b) => b.elapsedSeconds - a.elapsedSeconds),
    missedItems: gradedItems.filter((it) => !it.passed),
  };
}

export function persistUniversalExamRun(params: {
  courseId: CourseId;
  presetId: UniversalExamPresetId;
  result: UniversalExamGradeResult;
  nowMs?: number;
}): MockExamRunRecord {
  const { courseId, presetId, result, nowMs = Date.now() } = params;
  const passedByItemId: Record<string, boolean> = {};
  const answeredIds: Record<string, boolean> = {};
  for (const it of result.items) {
    passedByItemId[it.itemId] = it.passed;
    if (it.answered) answeredIds[it.itemId] = true;
  }
  return recordCompletedMockExam({
    courseId, examSize: result.totalCount, presetId, durationSeconds: result.totalElapsedSeconds,
    items: result.items.map((it) => ({ id: it.itemId, moduleId: it.moduleId })),
    passedByItemId, answeredIds, weakModuleIds: [...result.weakModuleIds], nowMs,
  });
}

export function captureMissedItemsToFsrsAndNotebook(params: {
  courseId: CourseId;
  missedItems: readonly UniversalExamGradedItem[];
  onRecordMathAttempt?: (itemId: string) => void;
  nowMs?: number;
}): number {
  const { courseId, missedItems, onRecordMathAttempt, nowMs = Date.now() } = params;
  if (missedItems.length === 0) return 0;
  const appended: CloudProblemAttemptRecord[] = missedItems.map((item, idx) => {
    recordFsrsReviewEvent({ courseId, itemId: item.itemId, rating: 1, nowMs: nowMs + idx, force: true });
    onRecordMathAttempt?.(item.itemId);
    return {
      id: `exam-miss-${courseId}-${item.itemId}-${nowMs + idx}`, courseId, unitId: item.moduleId,
      problemId: item.itemId, microSkillId: item.moduleId, modality: item.kind === 'trap' ? 'exam-trap' : 'math-problem',
      lessonId: item.moduleNumber, passed: false, durationMs: Math.max(1000, item.elapsedSeconds * 1000),
      errorCode: item.errorCode ?? (item.answered ? 'exam-miss' : 'exam-skipped'), createdAtMs: nowMs + idx,
    };
  });
  writeStoredRecentAttempts([...appended, ...readStoredRecentAttempts()]);
  return missedItems.length;
}

import type { CourseId, MathProblem } from '../types/course.ts';
import type { PredictQuestion } from '../types/workbench.ts';
import type { CloudCustomProblemRecord } from '../utils/cloudSyncMerge.ts';
import { IEEE_STANDALONE_LESSON_IDS } from './courseCatalog.ts';
import { getMathCourseSpec } from './courses/mathCourses.ts';
import { PROBABILITY_MODULES } from './courses/probability/index.ts';
import { SIGNALS_MODULES } from './courses/signals/index.ts';
import {
  buildCustomCodeDrillRecord,
  buildCustomMathProblemRecord,
  extractCustomCodeDrill,
  extractCustomMathProblem,
  extractCustomPredictQuestion,
  type CustomCodeDrillDraftInput,
  type CustomCodeDrillPayload,
  type CustomMathProblemDraftInput,
} from './customProblemBuilders.ts';
import { PROBLEM_BANK_RECORDS, type ProblemBankDifficulty } from './problemBankDb.ts';

export {
  buildCustomCodeDrillRecord,
  buildCustomMathProblemRecord,
  extractCustomCodeDrill,
  extractCustomMathProblem,
  extractCustomPredictQuestion,
};
export type { CustomCodeDrillDraftInput, CustomCodeDrillPayload, CustomMathProblemDraftInput };

export type ActiveBankCourseId = 'rust' | 'ieee754' | 'probability' | 'signals-systems';

export type UnifiedProblemModality =
  | 'guided-task'
  | 'predict-rustc'
  | 'coding-drill'
  | 'camp-diagnostic'
  | 'math-problem'
  | 'exam-trap';

export interface UnifiedProblemRecord {
  id: string;
  courseId: ActiveBankCourseId;
  unitId: string;
  unitNumber: number;
  unitLabel: string;
  lessonId?: number;
  moduleId?: string;
  microSkillId: string;
  microSkillCode: string;
  modality: UnifiedProblemModality;
  subMode: string;
  difficulty: ProblemBankDifficulty;
  title: string;
  specRef: string;
  source: 'curated' | 'custom';
  solvedDrillKey?: string;
  legacySolvedDrillKey?: string;
  customMathProblem?: MathProblem;
  customCodeDrill?: CustomCodeDrillPayload;
  customPredictQuestion?: PredictQuestion;
}

export interface UnifiedProblemBankFilter {
  courseId: ActiveBankCourseId;
  unitId?: string;
  modality?: UnifiedProblemModality;
  difficulty?: ProblemBankDifficulty;
  source?: 'curated' | 'custom';
  search?: string;
  limit?: number;
}

export interface CourseProblemBankSummary {
  courseId: ActiveBankCourseId;
  curatedCount: number;
  customCount: number;
  totalCount: number;
  byModality: Partial<Record<UnifiedProblemModality, number>>;
}

const IEEE_LESSON_SET = new Set<number>(IEEE_STANDALONE_LESSON_IDS);

function normalizeIeeeKcCode(rawCode: string, lessonId: number): string {
  const displayUnit = Math.max(1, lessonId - 10);
  return rawCode.replace(new RegExp(`\\bKC\\s*${lessonId}\\.`, 'i'), `KC ${displayUnit}.`);
}

function buildRustBankRecords(): readonly UnifiedProblemRecord[] {
  return PROBLEM_BANK_RECORDS.map((rec) => ({
    id: rec.id,
    courseId: 'rust',
    unitId: `lesson-${rec.primaryLessonId}`,
    unitNumber: rec.primaryLessonId,
    unitLabel: `L${rec.primaryLessonId}`,
    lessonId: rec.primaryLessonId,
    microSkillId: rec.microSkillId,
    microSkillCode: rec.microSkillCode,
    modality: rec.modality,
    subMode: rec.subMode,
    difficulty: rec.difficulty,
    title: rec.title,
    specRef: rec.specRef,
    source: 'curated',
    solvedDrillKey: rec.solvedDrillKey,
    legacySolvedDrillKey: rec.legacySolvedDrillKey,
  }));
}

function buildIeeeBankRecords(): readonly UnifiedProblemRecord[] {
  return PROBLEM_BANK_RECORDS.filter((rec) => IEEE_LESSON_SET.has(rec.primaryLessonId)).map(
    (rec) => {
      const displayUnit = rec.primaryLessonId - 10;
      const kcCode = normalizeIeeeKcCode(rec.microSkillCode, rec.primaryLessonId);
      const cleanTitle = rec.title.replace(
        new RegExp(`^KC\\s*${rec.primaryLessonId}\\.(\\d+)`, 'i'),
        `KC ${displayUnit}.$1`
      );
      return {
        id: rec.id,
        courseId: 'ieee754',
        unitId: `lesson-${rec.primaryLessonId}`,
        unitNumber: displayUnit,
        unitLabel: `L${displayUnit}`,
        lessonId: rec.primaryLessonId,
        microSkillId: rec.microSkillId,
        microSkillCode: kcCode,
        modality: rec.modality,
        subMode: rec.subMode,
        difficulty: rec.difficulty,
        title: cleanTitle,
        specRef: rec.specRef,
        source: 'curated',
        solvedDrillKey: rec.solvedDrillKey,
        legacySolvedDrillKey: rec.legacySolvedDrillKey,
      };
    }
  );
}

function buildMathCourseBankRecords(
  courseId: 'probability' | 'signals-systems',
  modules: typeof PROBABILITY_MODULES
): readonly UnifiedProblemRecord[] {
  const isSignals = courseId === 'signals-systems';
  const idPrefix = isSignals ? 'sns' : 'prob';
  const probCodePrefix = isSignals ? 'SS' : 'PM';
  const trapCodePrefix = isSignals ? 'ST' : 'PT';
  const records: UnifiedProblemRecord[] = [];
  for (const mod of modules) {
    mod.problems.forEach((problem, idx) => {
      const ordinal = idx + 1;
      records.push({
        id: problem.id,
        courseId,
        unitId: mod.id,
        unitNumber: mod.number,
        unitLabel: `M${mod.number}`,
        moduleId: mod.id,
        microSkillId: `${idPrefix}-m${mod.number}-kc${ordinal}`,
        microSkillCode: `${probCodePrefix} ${mod.number}.${ordinal}`,
        modality: 'math-problem',
        subMode: problem.category,
        difficulty:
          problem.category === 'case-study'
            ? 'synthesis'
            : ordinal === 1
              ? 'foundation'
              : 'edge-case',
        title: problem.title,
        specRef: mod.textbookRef,
        source: 'curated',
      });
    });

    mod.traps.forEach((trap, idx) => {
      const ordinal = idx + 1;
      records.push({
        id: trap.id,
        courseId,
        unitId: mod.id,
        unitNumber: mod.number,
        unitLabel: `M${mod.number}`,
        moduleId: mod.id,
        microSkillId: `${idPrefix}-m${mod.number}-trap${ordinal}`,
        microSkillCode: `${trapCodePrefix} ${mod.number}.${ordinal}`,
        modality: 'exam-trap',
        subMode: 'conceptual-trap',
        difficulty: 'edge-case',
        title: trap.title,
        specRef: mod.textbookRef,
        source: 'curated',
      });
    });
  }
  return records;
}

export const CURATED_BANK_BY_COURSE: Readonly<
  Record<ActiveBankCourseId, readonly UnifiedProblemRecord[]>
> = {
  rust: buildRustBankRecords(),
  ieee754: buildIeeeBankRecords(),
  probability: buildMathCourseBankRecords('probability', PROBABILITY_MODULES),
  'signals-systems': buildMathCourseBankRecords('signals-systems', SIGNALS_MODULES),
};

/** Pre-built O(1) lookup index by (courseId -> problemId -> UnifiedProblemRecord). */
export const CURATED_BANK_INDEX_BY_COURSE: Readonly<
  Record<ActiveBankCourseId, ReadonlyMap<string, UnifiedProblemRecord>>
> = {
  rust: new Map(CURATED_BANK_BY_COURSE.rust.map((r) => [r.id, r])),
  ieee754: new Map(CURATED_BANK_BY_COURSE.ieee754.map((r) => [r.id, r])),
  probability: new Map(CURATED_BANK_BY_COURSE.probability.map((r) => [r.id, r])),
  'signals-systems': new Map(CURATED_BANK_BY_COURSE['signals-systems'].map((r) => [r.id, r])),
};

export function isActiveBankCourseId(
  courseId: CourseId | string | undefined
): courseId is ActiveBankCourseId {
  return (
    courseId === 'rust' ||
    courseId === 'ieee754' ||
    courseId === 'probability' ||
    courseId === 'signals-systems'
  );
}

export function resolveCustomRecordCourseId(rec: CloudCustomProblemRecord): ActiveBankCourseId {
  if (isActiveBankCourseId(rec.courseId)) return rec.courseId;
  if (rec.unitId?.startsWith('sns-') || rec.problemId.startsWith('sns-')) {
    return 'signals-systems';
  }
  if (rec.modality === 'math-problem' || rec.modality === 'exam-trap') return 'probability';
  return IEEE_LESSON_SET.has(rec.lessonId) ? 'ieee754' : 'rust';
}

function toUnifiedCustomRecord(rec: CloudCustomProblemRecord): UnifiedProblemRecord {
  const courseId = resolveCustomRecordCourseId(rec);
  if (courseId === 'probability' || courseId === 'signals-systems') {
    const courseModules = getMathCourseSpec(courseId).modules;
    const mod =
      courseModules.find((m) => m.id === rec.unitId) ??
      courseModules[Math.min(courseModules.length - 1, Math.max(0, rec.lessonId - 1))] ??
      courseModules[0];
    const codePrefix = courseId === 'signals-systems' ? 'SS' : 'PM';
    return {
      id: rec.problemId,
      courseId,
      unitId: mod.id,
      unitNumber: mod.number,
      unitLabel: `M${mod.number}`,
      moduleId: mod.id,
      microSkillId: rec.microSkillId,
      microSkillCode: `${codePrefix} ${mod.number}.C`,
      modality: rec.modality === 'exam-trap' ? 'exam-trap' : 'math-problem',
      subMode: 'custom-bank',
      difficulty: rec.difficulty,
      title: rec.title,
      specRef: mod.textbookRef,
      source: 'custom',
      customMathProblem: extractCustomMathProblem(rec) ?? undefined,
    };
  }

  const lessonId = Math.min(14, Math.max(1, rec.lessonId));
  const isIeee = courseId === 'ieee754';
  const unitNumber = isIeee ? Math.max(1, lessonId - 10) : lessonId;
  return {
    id: rec.problemId,
    courseId,
    unitId: rec.unitId || `lesson-${lessonId}`,
    unitNumber,
    unitLabel: `L${unitNumber}`,
    lessonId,
    microSkillId: rec.microSkillId,
    microSkillCode: `KC ${unitNumber}.C`,
    modality: rec.modality,
    subMode: 'custom-bank',
    difficulty: rec.difficulty,
    title: rec.title,
    specRef: isIeee ? 'IEEE 754-2019' : `Lesson ${lessonId}`,
    source: 'custom',
    customCodeDrill: extractCustomCodeDrill(rec) ?? undefined,
    customPredictQuestion: extractCustomPredictQuestion(rec) ?? undefined,
  };
}

/**
 * Queries a specific course's strictly partitioned Problem Bank (curated + synced custom records).
 */
export function queryUnifiedProblemBank(
  filter: UnifiedProblemBankFilter,
  customRecords: readonly CloudCustomProblemRecord[] = []
): UnifiedProblemRecord[] {
  const curated = CURATED_BANK_BY_COURSE[filter.courseId] ?? [];
  const curatedIndex = CURATED_BANK_INDEX_BY_COURSE[filter.courseId];
  const customForCourse: UnifiedProblemRecord[] = [];
  const seenCustom = new Set<string>();

  for (const raw of customRecords) {
    const mapped = toUnifiedCustomRecord(raw);
    if (mapped.courseId !== filter.courseId) continue;
    if (curatedIndex.has(mapped.id) || seenCustom.has(mapped.id)) continue;
    seenCustom.add(mapped.id);
    customForCourse.push(mapped);
  }

  const combined = [...customForCourse, ...curated];
  const needle = filter.search?.trim().toLowerCase() ?? '';

  const filtered = combined.filter((rec) => {
    if (filter.unitId && rec.unitId !== filter.unitId) return false;
    if (filter.modality && rec.modality !== filter.modality) return false;
    if (filter.difficulty && rec.difficulty !== filter.difficulty) return false;
    if (filter.source && rec.source !== filter.source) return false;
    if (needle) {
      const hay = `${rec.title} ${rec.microSkillCode} ${rec.unitLabel} ${rec.specRef} ${rec.subMode}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });

  return filter.limit && filter.limit > 0 ? filtered.slice(0, filter.limit) : filtered;
}

export function getUnifiedBankRecordById(
  courseId: ActiveBankCourseId,
  problemId: string,
  customRecords: readonly CloudCustomProblemRecord[] = []
): UnifiedProblemRecord | null {
  const curatedMatch = CURATED_BANK_INDEX_BY_COURSE[courseId].get(problemId);
  if (curatedMatch) return curatedMatch;
  for (const raw of customRecords) {
    if (raw.problemId !== problemId) continue;
    const mapped = toUnifiedCustomRecord(raw);
    if (mapped.courseId === courseId) return mapped;
  }
  return null;
}

export function getUnifiedBankSummaryByCourse(
  customRecords: readonly CloudCustomProblemRecord[] = []
): Record<ActiveBankCourseId, CourseProblemBankSummary> {
  const courses: readonly ActiveBankCourseId[] = [
    'rust',
    'ieee754',
    'probability',
    'signals-systems',
  ];
  const summary = {} as Record<ActiveBankCourseId, CourseProblemBankSummary>;

  for (const courseId of courses) {
    const items = queryUnifiedProblemBank({ courseId }, customRecords);
    const byModality: Partial<Record<UnifiedProblemModality, number>> = {};
    let curatedCount = 0;
    let customCount = 0;
    for (const item of items) {
      byModality[item.modality] = (byModality[item.modality] ?? 0) + 1;
      if (item.source === 'custom') customCount += 1;
      else curatedCount += 1;
    }
    summary[courseId] = {
      courseId,
      curatedCount,
      customCount,
      totalCount: items.length,
      byModality,
    };
  }
  return summary;
}

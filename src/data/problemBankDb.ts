import type { DrillSkillFocus } from '../types/workbench.ts';
import {
  buildLegacySolvedDrillId,
  buildSolvedDrillId,
} from '../utils/mastery/masteryModel.ts';
import { DEFAULT_LESSONS } from './curriculum.ts';
import { ALL_CURATED_CODING_DRILLS } from './mastery/camp/campCuratedCodingDrills.ts';
import {
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
} from './mastery/campChallengeBank.ts';
import { MASTERY_PREDICT_BANK } from './masteryBank.ts';
import {
  getMicroSkillById,
  getMicroSkillsForLesson,
  inferMicroSkillForItem,
  MICRO_SKILL_GRAPH,
  type MicroSkillId,
} from './rustKcGraphData.ts';
export {
  evaluateLessonMicroSkills,
  type LessonMicroSkillDiagnostic,
  type MicroSkillVerificationItem,
} from './rustKcGraphData.ts';
export { isCodingDrillRecordSolved } from './mastery/problemBankIndex.ts';

export type ProblemBankModality =
  | 'guided-task'
  | 'predict-rustc'
  | 'coding-drill'
  | 'camp-diagnostic';

export type ProblemBankDifficulty = 'foundation' | 'edge-case' | 'synthesis';

export interface ProblemBankRecord {
  id: string;
  modality: ProblemBankModality;
  subMode: string;
  primaryLessonId: number;
  lessons: readonly number[];
  maxLessonRequired: number;
  isSingleLesson: boolean;
  microSkillId: MicroSkillId;
  microSkillCode: string;
  microSkillTitle: string;
  microSkillShortLabel: string;
  parentSkill: Exclude<DrillSkillFocus, 'auto'>;
  difficulty: ProblemBankDifficulty;
  title: string;
  specRef: string;
  invariant: string;
  failureSignature: string;
  solvedDrillKey?: string;
  legacySolvedDrillKey?: string;
}

export interface ProblemBankStats {
  totalMicroSkills: number;
  microSkillsPerLesson: number;
  totalProblems: number;
  byModality: Record<ProblemBankModality, number>;
  byDifficulty: Record<ProblemBankDifficulty, number>;
  byLesson: ReadonlyArray<{
    lessonId: number;
    microSkillCount: number;
    totalProblems: number;
    selfContainedProblems: number;
    predictCount: number;
    codingDrillCount: number;
  }>;
  byMicroSkill: Readonly<Record<MicroSkillId, number>>;
}

function buildProblemBankRecords(): readonly ProblemBankRecord[] {
  const records: ProblemBankRecord[] = [];

  // 1. Index 42 Guided Mini-Tasks (1-to-1 with KC k.1, KC k.2, KC k.3)
  for (const lesson of DEFAULT_LESSONS) {
    lesson.miniTasks.forEach((task, idx) => {
      const ordinal = (Math.min(3, Math.max(1, idx + 1)) as 1 | 2 | 3);
      const expectedId = `kc-l${lesson.id}-${ordinal}` as MicroSkillId;
      const kc =
        getMicroSkillById(expectedId) ??
        inferMicroSkillForItem({
          lessonId: lesson.id,
          text: `${task.title} ${task.goal}`,
          fallbackOrdinal: ordinal,
        });

      records.push({
        id: task.id,
        modality: 'guided-task',
        subMode: `step-${ordinal}`,
        primaryLessonId: lesson.id,
        lessons: [lesson.id],
        maxLessonRequired: lesson.id,
        isSingleLesson: true,
        microSkillId: kc.id,
        microSkillCode: kc.code,
        microSkillTitle: kc.title,
        microSkillShortLabel: kc.shortLabel,
        parentSkill: kc.parentSkill,
        difficulty: ordinal === 1 ? 'foundation' : ordinal === 2 ? 'edge-case' : 'synthesis',
        title: `${kc.code} Guided Task: ${task.title}`,
        specRef: kc.specRef,
        invariant: kc.invariant,
        failureSignature: kc.failureSignature,
      });
    });
  }

  // 2. Index Curated Predict-rustc Questions (explicit microSkillId with deterministic fallback)
  const predictOrdinalCounters = new Map<number, number>();
  for (const q of MASTERY_PREDICT_BANK) {
    const maxLessonRequired = Math.max(...q.lessons);
    const isSingleLesson = q.lessons.length === 1;
    const countSoFar = predictOrdinalCounters.get(maxLessonRequired) ?? 0;
    predictOrdinalCounters.set(maxLessonRequired, countSoFar + 1);
    const fallbackOrdinal = (((countSoFar % 3) + 1) as 1 | 2 | 3);

    const kc = inferMicroSkillForItem({
      lessonId: maxLessonRequired,
      explicitMicroSkillId: getMicroSkillById(q.microSkillId)?.id,
      text: `${q.title} ${q.code} ${q.explanation} ${q.propertyTakeaway}`,
      fallbackOrdinal,
    });
    const primaryLessonId = kc.lessonId;

    records.push({
      id: q.id,
      modality: 'predict-rustc',
      subMode: q.expectedOutcome,
      primaryLessonId,
      lessons: q.lessons,
      maxLessonRequired,
      isSingleLesson,
      microSkillId: kc.id,
      microSkillCode: kc.code,
      microSkillTitle: kc.title,
      microSkillShortLabel: kc.shortLabel,
      parentSkill: kc.parentSkill,
      difficulty: !isSingleLesson
        ? 'synthesis'
        : q.difficulty === 'edge-case'
          ? 'edge-case'
          : 'foundation',
      title: q.title,
      specRef: q.specRefs?.[0] || kc.specRef,
      invariant: kc.invariant,
      failureSignature: kc.failureSignature,
    });
  }

  // 3. Index Curated Coding Drills (`ALL_CURATED_CODING_DRILLS`)
  for (const d of ALL_CURATED_CODING_DRILLS) {
    const maxLessonRequired = Math.max(...d.lessons);
    const isSingleLesson = d.lessons.length === 1;
    const kc = inferMicroSkillForItem({
      lessonId: maxLessonRequired,
      explicitMicroSkillId: d.microSkillId,
      text: `${d.drill.title} ${d.drill.explanation} ${(d.drill.requirements ?? []).join(' ')}`,
      fallbackOrdinal: 1,
    });
    const primaryLessonId = kc.lessonId;

    records.push({
      id: d.id,
      modality: 'coding-drill',
      subMode: d.mode,
      primaryLessonId,
      lessons: d.lessons,
      maxLessonRequired,
      isSingleLesson,
      microSkillId: kc.id,
      microSkillCode: kc.code,
      microSkillTitle: kc.title,
      microSkillShortLabel: kc.shortLabel,
      parentSkill: d.skillFocus,
      difficulty: !isSingleLesson
        ? 'synthesis'
        : d.mode === 'scratch-challenge'
          ? 'synthesis'
          : 'edge-case',
      title: d.drill.title,
      specRef: d.drill.specCitations?.[0] ?? kc.specRef,
      invariant: kc.invariant,
      failureSignature: kc.failureSignature,
      solvedDrillKey: buildSolvedDrillId({
        mode: d.mode,
        title: d.drill.title,
        starterCode: d.drill.starterCode,
        lessonIds: d.lessons,
      }),
      legacySolvedDrillKey: buildLegacySolvedDrillId({
        mode: d.mode,
        title: d.drill.title,
      }),
    });
  }

  // 4. Index Curated Training Camp Diagnostics (Spot Fault, Exact Recall, Explain Why, Verdict Blitz)
  const campItems = [
    ...CURATED_SPOT_FAULT.map((c) => ({ ...c, subMode: 'spot-fault', text: `${c.title} ${c.explanation}` })),
    ...CURATED_EXACT_RECALL.map((c) => ({ ...c, subMode: 'exact-recall', text: `${c.title} ${c.prompt} ${c.explanation}` })),
    ...CURATED_EXPLAIN_WHY.map((c) => ({ ...c, subMode: 'explain-why', text: `${c.title} ${c.prompt} ${c.explanation}` })),
    ...CURATED_VERDICT_BLITZ.map((c) => ({ ...c, subMode: 'verdict-blitz', text: `${c.title} ${c.explanation}` })),
  ];

  for (const c of campItems) {
    const maxLessonRequired = Math.max(...c.lessons);
    const isSingleLesson = c.lessons.length === 1;
    const kc = inferMicroSkillForItem({
      lessonId: maxLessonRequired,
      explicitMicroSkillId: getMicroSkillById(c.microSkillId)?.id,
      text: c.text,
      fallbackOrdinal: 2,
    });
    const primaryLessonId = kc.lessonId;

    records.push({
      id: c.id,
      modality: 'camp-diagnostic',
      subMode: c.subMode,
      primaryLessonId,
      lessons: c.lessons,
      maxLessonRequired,
      isSingleLesson,
      microSkillId: kc.id,
      microSkillCode: kc.code,
      microSkillTitle: kc.title,
      microSkillShortLabel: kc.shortLabel,
      parentSkill: c.skillFocus,
      difficulty: isSingleLesson ? 'edge-case' : 'synthesis',
      title: c.title,
      specRef: kc.specRef,
      invariant: kc.invariant,
      failureSignature: kc.failureSignature,
    });
  }

  return records;
}

export const PROBLEM_BANK_RECORDS: readonly ProblemBankRecord[] = buildProblemBankRecords();

/**
 * Computes aggregate statistics across all 42 atomic micro-skills and all indexed problems.
 */
export function getProblemBankStats(): ProblemBankStats {
  const byModality: Record<ProblemBankModality, number> = {
    'guided-task': 0,
    'predict-rustc': 0,
    'coding-drill': 0,
    'camp-diagnostic': 0,
  };
  const byDifficulty: Record<ProblemBankDifficulty, number> = {
    foundation: 0,
    'edge-case': 0,
    synthesis: 0,
  };
  const byMicroSkill = {} as Record<MicroSkillId, number>;
  for (const node of MICRO_SKILL_GRAPH) {
    byMicroSkill[node.id] = 0;
  }

  for (const rec of PROBLEM_BANK_RECORDS) {
    byModality[rec.modality] += 1;
    byDifficulty[rec.difficulty] += 1;
    byMicroSkill[rec.microSkillId] = (byMicroSkill[rec.microSkillId] ?? 0) + 1;
  }

  const byLesson = DEFAULT_LESSONS.map((lesson) => {
    const lessonMicroSkills = getMicroSkillsForLesson(lesson.id);
    const lessonRecords = PROBLEM_BANK_RECORDS.filter((r) =>
      r.lessons.includes(lesson.id)
    );
    const selfContained = lessonRecords.filter(
      (r) => r.maxLessonRequired <= lesson.id
    );
    return {
      lessonId: lesson.id,
      microSkillCount: lessonMicroSkills.length,
      totalProblems: lessonRecords.length,
      selfContainedProblems: selfContained.length,
      predictCount: selfContained.filter((r) => r.modality === 'predict-rustc').length,
      codingDrillCount: selfContained.filter((r) => r.modality === 'coding-drill').length,
    };
  });

  return {
    totalMicroSkills: MICRO_SKILL_GRAPH.length,
    microSkillsPerLesson: 3,
    totalProblems: PROBLEM_BANK_RECORDS.length,
    byModality,
    byDifficulty,
    byLesson,
    byMicroSkill,
  };
}

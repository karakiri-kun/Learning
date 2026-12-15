import {
  ALL_PROCEDURAL_CONCEPT_FAMILIES,
  buildRustTraceForLesson,
  COURSE_CATALOG,
  deriveLcgSeed,
  generateProceduralRustDrill,
  generateProceduralRustPredictQuestion,
  getUnifiedBankSummaryByCourse,
  type ActiveBankCourseId,
  type CramDifficultyTier,
} from '../../shared/procedural.ts';
import { DEFAULT_LESSONS } from '../../shared/curriculum.ts';
import { signDrillHarness } from '../ai/harnessSigner.ts';

export const ACTIVE_BANK_COURSES: readonly ActiveBankCourseId[] = [
  'rust',
  'ieee754',
  'probability',
  'signals-systems',
  'linear-algebra',
];

export type ProceduralTier = 'foundation' | 'core' | 'exam-stretch';

const TIER_TO_NUMERIC: Readonly<Record<ProceduralTier, CramDifficultyTier>> = {
  foundation: 1,
  core: 2,
  'exam-stretch': 3,
};

export function deriveItemSeed(baseSeed: number, index: number): number {
  return deriveLcgSeed(baseSeed, index + 1);
}

export function buildMultiCourseStats() {
  const proceduralByCourse: Record<ActiveBankCourseId, number> = {
    rust: DEFAULT_LESSONS.length,
    ieee754: 0,
    probability: 0,
    'signals-systems': 0,
    'linear-algebra': 0,
    'engineering-math': 0,
    microprocessor: 0,
  };
  for (const fam of ALL_PROCEDURAL_CONCEPT_FAMILIES) {
    if (fam.courseId in proceduralByCourse) {
      proceduralByCourse[fam.courseId as ActiveBankCourseId] += 1;
    }
  }

  const summaries = getUnifiedBankSummaryByCourse();
  const courses = ACTIVE_BANK_COURSES.map((courseId) => {
    const summary = summaries[courseId];
    const catalog = COURSE_CATALOG.find((c) => c.id === courseId);
    return {
      courseId,
      title: catalog?.title ?? courseId,
      labMode: catalog?.labMode ?? 'math',
      curatedCount: summary.curatedCount,
      byModality: summary.byModality,
      proceduralFamilyCount: proceduralByCourse[courseId],
    };
  });

  const totalCuratedAcrossCourses = courses.reduce((sum, c) => sum + c.curatedCount, 0);
  const totalProceduralFamilies = Object.values(proceduralByCourse).reduce((s, n) => s + n, 0);

  return {
    courses,
    totalCuratedAcrossCourses,
    procedural: {
      byCourse: proceduralByCourse,
      totalFamilies: totalProceduralFamilies,
    },
  };
}

export function synthesizeDynamicRustItems(params: {
  seed: number;
  count: number;
  lessonId?: number;
  modality: string;
}) {
  const items: Array<Record<string, unknown>> = [];
  const totalLessons = DEFAULT_LESSONS.length;

  for (let i = 0; i < params.count; i++) {
    const itemSeed = deriveItemSeed(params.seed, i);
    const lessonId =
      params.lessonId ?? (((params.seed + i * 3) % totalLessons) + 1);
    const chosenModality =
      params.modality === 'auto'
        ? (['predict', 'drill', 'trace'] as const)[i % 3]
        : params.modality;

    if (chosenModality === 'trace') {
      const trace = buildRustTraceForLesson(lessonId, itemSeed);
      items.push({
        id: `dyn-rust-trace-l${lessonId}-${itemSeed}`,
        courseId: 'rust',
        lessonId,
        modality: 'trace',
        seed: itemSeed,
        title: trace.title,
        code: trace.code,
        expectedVerdict: trace.expectedVerdict,
        verdictLabel: trace.verdictLabel,
        predictedOutput: trace.stdoutOrError,
        walkthrough: trace.traceSteps,
        trapSpotlight: trace.trapSpotlight,
        takeaway: trace.takeaway,
      });
    } else if (chosenModality === 'drill' || chosenModality === 'fix-bug') {
      const drillMode =
        chosenModality === 'fix-bug' || i % 2 === 1 ? 'fix-bug' : 'scratch-challenge';
      const drill = generateProceduralRustDrill({
        lessonId,
        mode: drillMode,
        seed: itemSeed,
      });
      const signedHarness = drill.verificationHarness
        ? signDrillHarness({ mode: drillMode, title: drill.title }, drill.verificationHarness)
        : undefined;
      items.push({
        id: `dyn-rust-${drillMode}-l${lessonId}-${itemSeed}`,
        courseId: 'rust',
        lessonId,
        modality: drillMode,
        seed: itemSeed,
        title: drill.title,
        explanation: drill.explanation,
        specCitations: drill.specCitations,
        requirements: drill.requirements ?? [],
        hints: drill.hints ?? [],
        starterCode: drill.starterCode ?? '',
        verificationHarness: signedHarness ?? drill.verificationHarness,
        compilerVerified: true,
      });
    } else {
      const predict = generateProceduralRustPredictQuestion({
        lessonId,
        seed: itemSeed,
      });
      items.push({
        id: predict.id,
        courseId: 'rust',
        lessonId,
        modality: 'predict',
        seed: itemSeed,
        title: predict.title,
        code: predict.code,
        expectedOutcome: predict.expectedOutcome,
        choices: predict.choices,
        correctChoiceId: predict.correctChoiceId,
        explanation: predict.explanation,
        specRefs: predict.specRefs,
        propertyTakeaway: predict.propertyTakeaway,
      });
    }
  }
  return items;
}

export function synthesizeDynamicMathItems(params: {
  courseId: Exclude<ActiveBankCourseId, 'rust'>;
  seed: number;
  count: number;
  moduleId?: string;
  tier: ProceduralTier;
}) {
  const courseFamilies = ALL_PROCEDURAL_CONCEPT_FAMILIES.filter(
    (f) => f.courseId === params.courseId
  );
  const filteredFamilies = params.moduleId
    ? courseFamilies.filter((f) => f.relatedItemId.startsWith(params.moduleId!))
    : courseFamilies;
  const pool = filteredFamilies.length > 0 ? filteredFamilies : courseFamilies;
  if (pool.length === 0) return [];

  const numericTier = TIER_TO_NUMERIC[params.tier];
  const items: Array<Record<string, unknown>> = [];
  for (let i = 0; i < params.count; i++) {
    const itemSeed = deriveItemSeed(params.seed, i);
    const family = pool[(params.seed + i) % pool.length];
    const generated = family.generate(itemSeed, numericTier);
    items.push({
      id: `dyn-${params.courseId}-${family.conceptId}-${itemSeed}`,
      courseId: params.courseId,
      conceptId: family.conceptId,
      stageId: family.stageId,
      relatedItemId: family.relatedItemId,
      modality: generated.inputMode === 'numeric' ? 'numeric-problem' : 'choice-problem',
      tier: params.tier,
      seed: itemSeed,
      title: family.title,
      tag: generated.tag,
      prompt: generated.prompt,
      formula: family.lesson.formula,
      explanation: generated.why,
      stepByStepSolution: generated.stepByStepSolution,
      expectedAnswer:
        generated.inputMode === 'numeric'
          ? {
              kind: 'numeric',
              expected: generated.expectedNumeric,
              tolerance: generated.tolerance,
              canonicalAnswer: generated.canonicalAnswer,
              unit: generated.numericUnit,
            }
          : {
              kind: 'choice',
              choices: generated.choices,
              correctChoiceId: generated.correctChoiceId,
              canonicalAnswer: generated.canonicalAnswer,
            },
    });
  }
  return items;
}

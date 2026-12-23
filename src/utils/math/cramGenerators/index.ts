import { PROB_STAGE1_GENERATORS } from './probStage1Generators.ts';
import { PROB_STAGE2_GENERATORS } from './probStage2Generators.ts';
import { PROB_STAGE3_GENERATORS } from './probStage3Generators.ts';
import { PROB_STAGE4_GENERATORS } from './probStage4Generators.ts';
import { PROB_STAGE5_GENERATORS } from './probStage5Generators.ts';
import { LINALG_GENERATORS_A } from './linalgGeneratorsA.ts';
import { LINALG_GENERATORS_B } from './linalgGeneratorsB.ts';
import { LINALG_GENERATORS_C } from './linalgGeneratorsC.ts';
import { SIGNALS_GENERATORS_A } from './signalsGeneratorsA.ts';
import { SIGNALS_GENERATORS_B } from './signalsGeneratorsB.ts';
import { SIGNALS_GENERATORS_C } from './signalsGeneratorsC.ts';
import { SIGNALS_GENERATORS_D } from './signalsGeneratorsD.ts';
import { IEEE754_GENERATORS } from './ieee754Generators.ts';
import { MICROPROCESSOR_GENERATORS } from './microprocessorGenerators.ts';
import { ENG_MATH_GENERATORS_A } from './engMathGeneratorsA.ts';
import { ENG_MATH_GENERATORS_B } from './engMathGeneratorsB.ts';
import { ENG_MATH_GENERATORS_C } from './engMathGeneratorsC.ts';
import { GERMAN_READING_GENERATORS } from './germanReadingGenerators.ts';
import { EXTRA_PROB_LA_GENERATORS } from './extraProbLaGenerators.ts';
import { CROSS_COURSE_EXAM_GAP_GENERATORS } from './crossCourseExamGapGenerators.ts';
import type { ProceduralConceptFamily } from './types.ts';

export type {
  ConceptLessonCard,
  ConceptSymbolMeaning,
  GeneratedChoiceOption,
  GeneratedDrillProblem,
  ProceduralConceptFamily,
} from './types.ts';

export const ALL_PROCEDURAL_CONCEPT_FAMILIES: readonly ProceduralConceptFamily[] = [
  ...PROB_STAGE1_GENERATORS,
  ...PROB_STAGE2_GENERATORS,
  ...PROB_STAGE3_GENERATORS,
  ...PROB_STAGE4_GENERATORS,
  ...PROB_STAGE5_GENERATORS,
  ...LINALG_GENERATORS_A,
  ...LINALG_GENERATORS_B,
  ...LINALG_GENERATORS_C,
  ...SIGNALS_GENERATORS_A,
  ...SIGNALS_GENERATORS_B,
  ...SIGNALS_GENERATORS_C,
  ...SIGNALS_GENERATORS_D,
  ...IEEE754_GENERATORS,
  ...MICROPROCESSOR_GENERATORS,
  ...ENG_MATH_GENERATORS_A,
  ...ENG_MATH_GENERATORS_B,
  ...ENG_MATH_GENERATORS_C,
  ...GERMAN_READING_GENERATORS,
  ...EXTRA_PROB_LA_GENERATORS,
  ...CROSS_COURSE_EXAM_GAP_GENERATORS,
];

const BY_STAGE_MAP = new Map<string, readonly ProceduralConceptFamily[]>();
const BY_CONCEPT_ID_MAP = new Map<string, ProceduralConceptFamily>();

for (const family of ALL_PROCEDURAL_CONCEPT_FAMILIES) {
  BY_CONCEPT_ID_MAP.set(family.conceptId, family);
  const existing = BY_STAGE_MAP.get(family.stageId) ?? [];
  BY_STAGE_MAP.set(family.stageId, [...existing, family]);
}

export function getStageConceptFamilies(stageId: string): readonly ProceduralConceptFamily[] {
  return BY_STAGE_MAP.get(stageId) ?? [];
}

export function getConceptFamilyById(conceptId: string): ProceduralConceptFamily | undefined {
  return BY_CONCEPT_ID_MAP.get(conceptId);
}

export function getModuleConceptFamilies(moduleId: string): readonly ProceduralConceptFamily[] {
  const prefix = `${moduleId}-`;
  return ALL_PROCEDURAL_CONCEPT_FAMILIES.filter((f) => f.relatedItemId.startsWith(prefix));
}

export { generateProceduralDesignVariation } from './proceduralDesignGenerators.ts';

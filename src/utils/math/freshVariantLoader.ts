import { isMathCourseId } from '../../data/courses/mathCourseMeta.ts';
import type { CourseId, MathCourseId, MathProblem } from '../../types/course.ts';
import type {
  GeneratedDrillProblem,
  ProceduralConceptFamily,
} from './cramGenerators/types.ts';

/**
 * Returns true for all 7 non-Rust math/engineering courses that have
 * procedural concept families in `cramGenerators/`.
 */
export function hasFreshVariantSupport(
  courseId: CourseId | MathCourseId
): courseId is MathCourseId {
  return isMathCourseId(courseId);
}

function adaptGeneratedToMathProblem(
  generated: GeneratedDrillProblem,
  family: ProceduralConceptFamily,
  moduleId: string,
  seed: number
): MathProblem {
  const answerSpec: MathProblem['answerSpec'] =
    generated.inputMode === 'numeric' && typeof generated.expectedNumeric === 'number'
      ? {
          kind: 'numeric',
          expected: generated.expectedNumeric,
          tolerance: generated.tolerance ?? 0.02,
          canonicalDisplay: generated.canonicalAnswer,
          scale: generated.numericUnit === '%' ? 'percent' : 'plain',
        }
      : {
          kind: 'choice',
          choices: (generated.choices ?? []).map((c) => ({ id: c.id, label: c.label })),
          correctChoiceId: generated.correctChoiceId ?? 'a',
          canonicalDisplay: generated.canonicalAnswer,
        };

  return {
    id: `variant:${moduleId}:${seed}`,
    moduleId,
    stepNumber: 1,
    title: `${family.title} · Fresh Variant`,
    category: 'guided',
    prompt: generated.prompt,
    givenBullets: [
      `Concept: ${family.title}`,
      `Key relation: ${family.lesson.formula}`,
    ],
    formulaHint: `${family.lesson.formula} — ${family.lesson.plainEnglish}`,
    inputLabel:
      answerSpec.kind === 'numeric'
        ? `Compute exact value${generated.numericUnit ? ` (${generated.numericUnit})` : ''}`
        : 'Select the exact answer',
    inputPlaceholder: generated.numericPlaceholder ?? 'e.g., 1/4 or 0.25',
    unitHint: generated.numericUnit
      ? `Enter value in ${generated.numericUnit} (decimals or fractions accepted)`
      : answerSpec.kind === 'numeric'
        ? 'Decimals, exact integers, or fractions like 1/4 are accepted.'
        : undefined,
    answerSpec,
    derivationSteps: generated.stepByStepSolution,
    takeaway: `${generated.why} Exam trap: ${family.lesson.examTrap}`,
  };
}

/**
 * Lazily loads `cramGenerators` on demand so `math-cram-data` stays out of
 * eager bundles, picks a seeded isomorphic generator for `moduleId` (falling
 * back cleanly to the course's generator pool), and adapts it into a full,
 * verifiable `MathProblem`.
 */
export async function generateFreshVariantForModule(
  courseId: MathCourseId,
  moduleId: string,
  seed: number
): Promise<MathProblem | null> {
  if (!hasFreshVariantSupport(courseId)) return null;

  const normalizedSeed = Math.abs(Math.trunc(seed)) || 1;
  const { ALL_PROCEDURAL_CONCEPT_FAMILIES, getModuleConceptFamilies } = await import(
    './cramGenerators/index.ts'
  );

  const moduleFamilies = getModuleConceptFamilies(moduleId).filter(
    (f) => f.courseId === courseId
  );
  const pool =
    moduleFamilies.length > 0
      ? moduleFamilies
      : ALL_PROCEDURAL_CONCEPT_FAMILIES.filter((f) => f.courseId === courseId);

  if (pool.length === 0) return null;

  const family = pool[normalizedSeed % pool.length];
  const genSeed = ((normalizedSeed * 131 + moduleId.length * 19 + 7) >>> 0) || 7;
  const generated = family.generate(genSeed, 3);

  return adaptGeneratedToMathProblem(generated, family, moduleId, normalizedSeed);
}

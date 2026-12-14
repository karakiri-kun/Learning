import type { CourseId, MathCourseId, MathCourseSpec, MathModuleSpec } from '../../types/course.ts';
import { isCatalogMathCourseId } from '../courseCatalog.ts';
import { PROBABILITY_COURSE_SPEC } from './probability/index.ts';
import { SIGNALS_COURSE_SPEC } from './signals/index.ts';
import { LINALG_COURSE_SPEC } from './linalg/index.ts';
import { ENG_MATH_COURSE_SPEC } from './engMath/index.ts';
import { IEEE754_COURSE_SPEC } from './ieee754/index.ts';
import { MICROPROCESSOR_COURSE_SPEC } from './microprocessor/index.ts';

export type { MathCourseId };

export interface MathCourseRegistryEntry {
  id: MathCourseId;
  idPrefix: string;
  probCodePrefix: string;
  trapCodePrefix: string;
  midpointModuleNumber: number;
  spec: MathCourseSpec;
}

export const MATH_COURSE_REGISTRY: Record<MathCourseId, MathCourseRegistryEntry> = {
  probability: {
    id: 'probability',
    idPrefix: 'prob',
    probCodePrefix: 'PM',
    trapCodePrefix: 'PT',
    midpointModuleNumber: 5,
    spec: PROBABILITY_COURSE_SPEC,
  },
  'signals-systems': {
    id: 'signals-systems',
    idPrefix: 'sns',
    probCodePrefix: 'SS',
    trapCodePrefix: 'ST',
    midpointModuleNumber: 6,
    spec: SIGNALS_COURSE_SPEC,
  },
  'linear-algebra': {
    id: 'linear-algebra',
    idPrefix: 'la',
    probCodePrefix: 'LA',
    trapCodePrefix: 'LT',
    midpointModuleNumber: 5,
    spec: LINALG_COURSE_SPEC,
  },
  'engineering-math': {
    id: 'engineering-math',
    idPrefix: 'em',
    probCodePrefix: 'EM',
    trapCodePrefix: 'ET',
    midpointModuleNumber: 6,
    spec: ENG_MATH_COURSE_SPEC,
  },
  ieee754: {
    id: 'ieee754',
    idPrefix: 'ieee',
    probCodePrefix: 'FP',
    trapCodePrefix: 'FT',
    midpointModuleNumber: 2,
    spec: IEEE754_COURSE_SPEC,
  },
  microprocessor: {
    id: 'microprocessor',
    idPrefix: 'mp',
    probCodePrefix: 'MP',
    trapCodePrefix: 'MT',
    midpointModuleNumber: 4,
    spec: MICROPROCESSOR_COURSE_SPEC,
  },
};

export const MATH_COURSE_IDS: readonly MathCourseId[] = Object.keys(
  MATH_COURSE_REGISTRY
) as MathCourseId[];

export const MATH_COURSES_BY_ID: Record<MathCourseId, MathCourseSpec> = {
  probability: MATH_COURSE_REGISTRY.probability.spec,
  'signals-systems': MATH_COURSE_REGISTRY['signals-systems'].spec,
  'linear-algebra': MATH_COURSE_REGISTRY['linear-algebra'].spec,
  'engineering-math': MATH_COURSE_REGISTRY['engineering-math'].spec,
  ieee754: MATH_COURSE_REGISTRY.ieee754.spec,
  microprocessor: MATH_COURSE_REGISTRY.microprocessor.spec,
};

export function getMathCourseRegistryEntry(courseId: MathCourseId): MathCourseRegistryEntry {
  return MATH_COURSE_REGISTRY[courseId];
}

export const ALL_MATH_COURSES: readonly MathCourseSpec[] = MATH_COURSE_IDS.map(
  (id) => MATH_COURSES_BY_ID[id]
);

export const ALL_MATH_MODULES: readonly MathModuleSpec[] = ALL_MATH_COURSES.flatMap(
  (course) => course.modules
);

export function isMathCourseId(courseId: string): courseId is MathCourseId {
  return isCatalogMathCourseId(courseId);
}

export function getMathCourseSpec(courseId: MathCourseId): MathCourseSpec {
  return MATH_COURSES_BY_ID[courseId];
}

export function getMathModuleById(
  courseId: MathCourseId,
  moduleId: string
): MathModuleSpec {
  const modules = MATH_COURSES_BY_ID[courseId].modules;
  return modules.find((m) => m.id === moduleId) ?? modules[0];
}

export function getDefaultMathModuleId(courseId: MathCourseId): string {
  return MATH_COURSES_BY_ID[courseId].modules[0].id;
}

const MODULE_TO_MATH_COURSE_MAP: ReadonlyMap<string, MathCourseId> = new Map(
  MATH_COURSE_IDS.flatMap((courseId) =>
    MATH_COURSES_BY_ID[courseId].modules.map((mod) => [mod.id, courseId] as const)
  )
);

export function resolveMathCourseIdForModule(moduleId: string): MathCourseId {
  return MODULE_TO_MATH_COURSE_MAP.get(moduleId) ?? 'probability';
}

export function isCourseMathLab(courseId: CourseId): courseId is MathCourseId {
  return isMathCourseId(courseId);
}

import type { MathCourseId, MathCourseSpec, MathModuleSpec } from '../../types/course.ts';
import {
  MATH_COURSE_IDS,
  MATH_COURSE_META,
  getDefaultMathModuleId,
  isCourseMathLab,
  isMathCourseId,
  resolveMathCourseIdForModule,
} from './mathCourseMeta.ts';
import { PROBABILITY_COURSE_SPEC } from './probability/index.ts';
import { SIGNALS_COURSE_SPEC } from './signals/index.ts';
import { LINALG_COURSE_SPEC } from './linalg/index.ts';
import { ENG_MATH_COURSE_SPEC } from './engMath/index.ts';
import { IEEE754_COURSE_SPEC } from './ieee754/index.ts';
import { MICROPROCESSOR_COURSE_SPEC } from './microprocessor/index.ts';
import { GERMAN_READING_COURSE_SPEC } from './germanReading/index.ts';

export type { MathCourseId };
export {
  MATH_COURSE_IDS,
  getDefaultMathModuleId,
  isCourseMathLab,
  isMathCourseId,
  resolveMathCourseIdForModule,
};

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
    id: MATH_COURSE_META.probability.id,
    idPrefix: MATH_COURSE_META.probability.idPrefix,
    probCodePrefix: MATH_COURSE_META.probability.probCodePrefix,
    trapCodePrefix: MATH_COURSE_META.probability.trapCodePrefix,
    midpointModuleNumber: MATH_COURSE_META.probability.midpointModuleNumber,
    spec: PROBABILITY_COURSE_SPEC,
  },
  'signals-systems': {
    id: MATH_COURSE_META['signals-systems'].id,
    idPrefix: MATH_COURSE_META['signals-systems'].idPrefix,
    probCodePrefix: MATH_COURSE_META['signals-systems'].probCodePrefix,
    trapCodePrefix: MATH_COURSE_META['signals-systems'].trapCodePrefix,
    midpointModuleNumber: MATH_COURSE_META['signals-systems'].midpointModuleNumber,
    spec: SIGNALS_COURSE_SPEC,
  },
  'linear-algebra': {
    id: MATH_COURSE_META['linear-algebra'].id,
    idPrefix: MATH_COURSE_META['linear-algebra'].idPrefix,
    probCodePrefix: MATH_COURSE_META['linear-algebra'].probCodePrefix,
    trapCodePrefix: MATH_COURSE_META['linear-algebra'].trapCodePrefix,
    midpointModuleNumber: MATH_COURSE_META['linear-algebra'].midpointModuleNumber,
    spec: LINALG_COURSE_SPEC,
  },
  'engineering-math': {
    id: MATH_COURSE_META['engineering-math'].id,
    idPrefix: MATH_COURSE_META['engineering-math'].idPrefix,
    probCodePrefix: MATH_COURSE_META['engineering-math'].probCodePrefix,
    trapCodePrefix: MATH_COURSE_META['engineering-math'].trapCodePrefix,
    midpointModuleNumber: MATH_COURSE_META['engineering-math'].midpointModuleNumber,
    spec: ENG_MATH_COURSE_SPEC,
  },
  ieee754: {
    id: MATH_COURSE_META.ieee754.id,
    idPrefix: MATH_COURSE_META.ieee754.idPrefix,
    probCodePrefix: MATH_COURSE_META.ieee754.probCodePrefix,
    trapCodePrefix: MATH_COURSE_META.ieee754.trapCodePrefix,
    midpointModuleNumber: MATH_COURSE_META.ieee754.midpointModuleNumber,
    spec: IEEE754_COURSE_SPEC,
  },
  microprocessor: {
    id: MATH_COURSE_META.microprocessor.id,
    idPrefix: MATH_COURSE_META.microprocessor.idPrefix,
    probCodePrefix: MATH_COURSE_META.microprocessor.probCodePrefix,
    trapCodePrefix: MATH_COURSE_META.microprocessor.trapCodePrefix,
    midpointModuleNumber: MATH_COURSE_META.microprocessor.midpointModuleNumber,
    spec: MICROPROCESSOR_COURSE_SPEC,
  },
  'german-reading': {
    id: MATH_COURSE_META['german-reading'].id,
    idPrefix: MATH_COURSE_META['german-reading'].idPrefix,
    probCodePrefix: MATH_COURSE_META['german-reading'].probCodePrefix,
    trapCodePrefix: MATH_COURSE_META['german-reading'].trapCodePrefix,
    midpointModuleNumber: MATH_COURSE_META['german-reading'].midpointModuleNumber,
    spec: GERMAN_READING_COURSE_SPEC,
  },
};

export const MATH_COURSES_BY_ID: Record<MathCourseId, MathCourseSpec> = {
  probability: MATH_COURSE_REGISTRY.probability.spec,
  'signals-systems': MATH_COURSE_REGISTRY['signals-systems'].spec,
  'linear-algebra': MATH_COURSE_REGISTRY['linear-algebra'].spec,
  'engineering-math': MATH_COURSE_REGISTRY['engineering-math'].spec,
  ieee754: MATH_COURSE_REGISTRY.ieee754.spec,
  microprocessor: MATH_COURSE_REGISTRY.microprocessor.spec,
  'german-reading': MATH_COURSE_REGISTRY['german-reading'].spec,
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

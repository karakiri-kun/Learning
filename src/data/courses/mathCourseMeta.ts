import type { CourseId, MathCourseId } from '../../types/course.ts';

export type { MathCourseId };

export interface MathCourseMetaEntry {
  readonly id: MathCourseId;
  readonly idPrefix: string;
  readonly probCodePrefix: string;
  readonly trapCodePrefix: string;
  readonly midpointModuleNumber: number;
  readonly defaultModuleId: string;
  readonly cramStoragePrefix: string;
}

export const MATH_COURSE_META: Readonly<Record<MathCourseId, MathCourseMetaEntry>> = {
  probability: {
    id: 'probability',
    idPrefix: 'prob',
    probCodePrefix: 'PM',
    trapCodePrefix: 'PT',
    midpointModuleNumber: 5,
    defaultModuleId: 'prob-m1',
    cramStoragePrefix: 'rbw_prob',
  },
  'signals-systems': {
    id: 'signals-systems',
    idPrefix: 'sns',
    probCodePrefix: 'SS',
    trapCodePrefix: 'ST',
    midpointModuleNumber: 6,
    defaultModuleId: 'sns-m1',
    cramStoragePrefix: 'rbw_sns',
  },
  'linear-algebra': {
    id: 'linear-algebra',
    idPrefix: 'la',
    probCodePrefix: 'LA',
    trapCodePrefix: 'LT',
    midpointModuleNumber: 5,
    defaultModuleId: 'la-m1',
    cramStoragePrefix: 'rbw_la',
  },
  'engineering-math': {
    id: 'engineering-math',
    idPrefix: 'em',
    probCodePrefix: 'EM',
    trapCodePrefix: 'ET',
    midpointModuleNumber: 6,
    defaultModuleId: 'em-m1',
    cramStoragePrefix: 'rbw_em',
  },
  ieee754: {
    id: 'ieee754',
    idPrefix: 'ieee',
    probCodePrefix: 'FP',
    trapCodePrefix: 'FT',
    midpointModuleNumber: 2,
    defaultModuleId: 'ieee-m1',
    cramStoragePrefix: 'rbw_ieee',
  },
  microprocessor: {
    id: 'microprocessor',
    idPrefix: 'mp',
    probCodePrefix: 'MP',
    trapCodePrefix: 'MT',
    midpointModuleNumber: 4,
    defaultModuleId: 'mp-m1',
    cramStoragePrefix: 'rbw_mp',
  },
  'german-reading': {
    id: 'german-reading',
    idPrefix: 'ger',
    probCodePrefix: 'GR',
    trapCodePrefix: 'GT',
    midpointModuleNumber: 3,
    defaultModuleId: 'ger-m1',
    cramStoragePrefix: 'rbw_ger',
  },
};

export const MATH_COURSE_IDS: readonly MathCourseId[] = Object.keys(
  MATH_COURSE_META
) as MathCourseId[];

const MODULE_PREFIX_ENTRIES: ReadonlyArray<readonly [string, MathCourseId]> = MATH_COURSE_IDS.map(
  (courseId) => [`${MATH_COURSE_META[courseId].idPrefix}-`, courseId] as const
);

export function getMathCourseMeta(courseId: MathCourseId): MathCourseMetaEntry {
  return MATH_COURSE_META[courseId];
}

export function isMathCourseId(courseId: string): courseId is MathCourseId {
  return Object.prototype.hasOwnProperty.call(MATH_COURSE_META, courseId);
}

export function isCourseMathLab(courseId: CourseId): courseId is MathCourseId {
  return isMathCourseId(courseId);
}

export function getDefaultMathModuleId(courseId: MathCourseId): string {
  return MATH_COURSE_META[courseId].defaultModuleId;
}

export function resolveMathCourseIdForModule(moduleId: string): MathCourseId {
  for (const [prefix, courseId] of MODULE_PREFIX_ENTRIES) {
    if (moduleId.startsWith(prefix)) return courseId;
  }
  return 'probability';
}

export function getCramScheduleStorageKey(courseId: string): string {
  const prefix = isMathCourseId(courseId)
    ? MATH_COURSE_META[courseId].cramStoragePrefix
    : MATH_COURSE_META.probability.cramStoragePrefix;
  return `${prefix}_cram_schedule_v1`;
}

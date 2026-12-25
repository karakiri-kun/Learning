import type { ModuleConceptSequence } from '../../components/math/conceptEngine/types';
import type { MathCourseId } from '../../types/course';
import type { LessonChapterSpec } from '../../utils/math/foundationsEngine';

export type CourseConceptMap = Readonly<Record<string, ModuleConceptSequence>>;

const courseCache = new Map<MathCourseId, CourseConceptMap>();
const inflightCache = new Map<MathCourseId, Promise<CourseConceptMap>>();
const moduleCache = new Map<string, ModuleConceptSequence>();

const PREFIX_TO_COURSE: readonly [string, MathCourseId][] = [
  ['ieee-', 'ieee754'],
  ['prob-', 'probability'],
  ['mp-', 'microprocessor'],
  ['sns-', 'signals-systems'],
  ['la-', 'linear-algebra'],
  ['em-', 'engineering-math'],
  ['ger-', 'german-reading'],
];

export function resolveMathCourseIdFromModuleId(moduleId: string): MathCourseId | null {
  for (const [prefix, courseId] of PREFIX_TO_COURSE) {
    if (moduleId.startsWith(prefix)) return courseId;
  }
  return null;
}

export function getCachedConceptSequence(moduleId: string): ModuleConceptSequence | null {
  return moduleCache.get(moduleId) ?? null;
}

export function toConceptBridgeChapters(
  seq: ModuleConceptSequence | null
): readonly LessonChapterSpec[] {
  if (!seq) return [];
  return [{
    id: 'bridge',
    label: seq.shortLabel,
    shortLabel: seq.shortLabel,
    headline: seq.headline,
    subtitle: seq.subtitle,
    nextCtaLabel: 'Continue to Lab',
  }];
}

const COURSE_IMPORTERS: Record<MathCourseId, () => Promise<readonly ModuleConceptSequence[]>> = {
  ieee754: async () => {
    const [m1, a, b] = await Promise.all([
      import('./ieee754/ieeeM1AssemblySequence'),
      import('./ieee754/ieeeM2ToM5Concepts'),
      import('./ieee754/ieeeM6ToM10Concepts'),
    ]);
    return [m1.IEEE_M1_ASSEMBLY_SEQUENCE, ...a.IEEE_M2_TO_M5_CONCEPT_SEQUENCES, ...b.IEEE_M6_TO_M10_CONCEPT_SEQUENCES];
  },
  probability: async () => {
    const [a, b] = await Promise.all([import('./probability/probM1ToM5Concepts'), import('./probability/probM6ToM10Concepts')]);
    return [...a.PROB_M1_TO_M5_CONCEPT_SEQUENCES, ...b.PROB_M6_TO_M10_CONCEPT_SEQUENCES];
  },
  microprocessor: async () => {
    const [a, b] = await Promise.all([import('./microprocessor/mpM1ToM5Concepts'), import('./microprocessor/mpM6ToM9Concepts')]);
    return [...a.MP_M1_TO_M5_CONCEPT_SEQUENCES, ...b.MP_M6_TO_M9_CONCEPT_SEQUENCES];
  },
  'signals-systems': async () => {
    const [a, b] = await Promise.all([import('./signals/snsM1ToM6Concepts'), import('./signals/snsM7ToM11Concepts')]);
    return [...a.SNS_M1_TO_M6_CONCEPT_SEQUENCES, ...b.SNS_M7_TO_M11_CONCEPT_SEQUENCES];
  },
  'linear-algebra': async () => {
    const [a, b] = await Promise.all([import('./linalg/laM1ToM5Concepts'), import('./linalg/laM6ToM10Concepts')]);
    return [...a.LA_M1_TO_M5_CONCEPT_SEQUENCES, ...b.LA_M6_TO_M10_CONCEPT_SEQUENCES];
  },
  'engineering-math': async () => {
    const [a, b] = await Promise.all([import('./engMath/emM1ToM6Concepts'), import('./engMath/emM7ToM12Concepts')]);
    return [...a.EM_M1_TO_M6_CONCEPT_SEQUENCES, ...b.EM_M7_TO_M12_CONCEPT_SEQUENCES];
  },
  'german-reading': async () => {
    const [a, b] = await Promise.all([import('./germanReading/gerM1ToM5Concepts'), import('./germanReading/gerM6ToM12Concepts')]);
    return [...a.GER_M1_TO_M5_CONCEPT_SEQUENCES, ...b.GER_M6_TO_M12_CONCEPT_SEQUENCES];
  },
};

export function loadCourseConceptSequences(courseId: MathCourseId): Promise<CourseConceptMap> {
  const cached = courseCache.get(courseId);
  if (cached) return Promise.resolve(cached);
  const inflight = inflightCache.get(courseId);
  if (inflight) return inflight;
  const promise = COURSE_IMPORTERS[courseId]()
    .then((sequences) => {
      const record: Record<string, ModuleConceptSequence> = {};
      for (const seq of sequences) { record[seq.moduleId] = seq; moduleCache.set(seq.moduleId, seq); }
      courseCache.set(courseId, record);
      inflightCache.delete(courseId);
      return record;
    })
    .catch((err) => { inflightCache.delete(courseId); throw err; });
  inflightCache.set(courseId, promise);
  return promise;
}

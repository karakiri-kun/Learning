import type { CourseCatalogEntry, CourseId, MathCourseId } from '../types/course.ts';

export const COURSE_CATALOG: readonly CourseCatalogEntry[] = [
  {
    id: 'rust',
    title: 'Rust Language',
    shortTitle: 'Rust',
    courseCode: 'RUST-101',
    labMode: 'rustc',
    epistemology: 'convergent',
    status: 'active',
    accentColor: '#E05A2B',
    tagline:
      'Learn core Rust syntax, data types, safe type conversions, and how computers store numbers by writing real compiler-checked code.',
    sourceReference: 'Rust Reference Ch. 8 & 10',
    codeLessonIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    crossCourseBridge: {
      targetCourseId: 'ieee754',
      targetCourseTitle: 'IEEE Std 754-2019',
      label: 'Standalone IEEE 754 Course',
      description:
        'Want floating-point standards without Rust prerequisites? Jump straight into IEEE Std 754-2019.',
    },
  },
  {
    id: 'ieee754',
    title: 'IEEE Std 754-2019',
    shortTitle: 'IEEE 754',
    courseCode: 'IEEE-754',
    labMode: 'math',
    epistemology: 'convergent',
    status: 'active',
    accentColor: '#38BDF8',
    tagline:
      'Master all 10 IEEE Std 754-2019 modules (54 curated items): binary/decimal formats, rounding, NaN payloads & totalOrder, FMA, Pmin, sticky exceptions, DPD cohorts, 2019 ops & reproducibility.',
    sourceReference: 'IEEE Std 754-2019 Clauses 3–11 · 10 Modules · 54 Curated Items',
    crossCourseBridge: {
      targetCourseId: 'rust',
      targetCourseTitle: 'Rust Language',
      label: 'Rust Bitwise Bridge',
      description:
        'Want hands-on compiler practice with bit masks and `.to_bits()` in Rust? Switch to the Rust Language course anytime.',
    },
  },
  {
    id: 'probability',
    title: 'Probability & Stochastics',
    shortTitle: 'Probability',
    courseCode: 'ENCE605020',
    labMode: 'math',
    epistemology: 'convergent',
    status: 'active',
    accentColor: '#10B981',
    tagline:
      'Build clear intuition for chance, conditional events, common distributions, averages over large samples, and step-by-step random processes.',
    sourceReference: 'Yates & Goodman 3rd Ed. · Weeks 1–14',
  },
  {
    id: 'linear-algebra',
    title: 'Linear Algebra (VMLS)',
    shortTitle: 'Linear Algebra',
    courseCode: 'EE-ALIN',
    labMode: 'math',
    epistemology: 'convergent',
    status: 'active',
    accentColor: '#A78BFA',
    tagline:
      'Work with vectors, distances, matrices, systems of equations, and best-fit data models used across engineering and machine learning.',
    sourceReference: 'Boyd & Vandenberghe VMLS · Aljabar Linear Lanjut (Ch. 1–16)',
    crossCourseBridge: {
      targetCourseId: 'engineering-math',
      targetCourseTitle: 'Engineering Mathematics IA',
      label: 'Classical Linear Algebra & Vector Calculus (MA2072)',
      description:
        'Want RREF, determinants, subspaces, rank-nullity, eigenvalues, or vector calculus? Open Engineering Mathematics IA (MA2072).',
    },
  },
  {
    id: 'engineering-math',
    title: 'Engineering Mathematics IA',
    shortTitle: 'Eng. Math IA',
    courseCode: 'MA2072',
    labMode: 'math',
    epistemology: 'convergent',
    status: 'active',
    accentColor: '#F43F5E',
    tagline:
      'Master elementary linear algebra (RREF, determinants, subspaces, weighted inner products, eigenvalues) and multivariable vector calculus (grad, div, curl, Green, Stokes & Gauss).',
    sourceReference: 'Kreyszig 10th Ed. (Ch. 7–10) · Anton 12th Ed. · MA2072 ITB Weeks 1–14',
    crossCourseBridge: {
      targetCourseId: 'linear-algebra',
      targetCourseTitle: 'Linear Algebra (VMLS)',
      label: 'Applied Optimization & Data Models',
      description:
        'Ready for applied Least Squares, QR, Ridge regularization, and KKT optimization? Continue to Linear Algebra (VMLS).',
    },
  },
  {
    id: 'signals-systems',
    title: 'Signals & Systems',
    shortTitle: 'Signals & Systems',
    courseCode: 'EE-SNS',
    labMode: 'math',
    epistemology: 'convergent',
    status: 'active',
    accentColor: '#F59E0B',
    tagline:
      'Explore how signals change over time and frequency, how digital sampling works, and how filters transform real-world audio and sensor data.',
    sourceReference: 'Haykin & Van Veen · MIT 6.003 · Lectures 01–11',
  },
  {
    id: 'microprocessor',
    title: 'Microprocessor Systems',
    shortTitle: 'Microprocessor',
    courseCode: 'EL3012',
    labMode: 'math',
    epistemology: 'convergent',
    status: 'active',
    accentColor: '#06B6D4',
    tagline:
      'Master ESP32 SoC, ATmega328 registers, 10 V/BJT interfacing, ADC/DAC attenuation, 80 MHz timers/EXTI, UART/SPI/I²C/RS-485, Bilinear C FSMs, FreeRTOS, and Wi-Fi/BLE IoT.',
    sourceReference: 'EL3012 ITB (Waskita Adijarto) · ESP32 SoC, ATmega328, Wireless & FreeRTOS · Ch. 01–13',
  },
  {
    id: 'german-reading',
    title: 'German for Reading',
    shortTitle: 'German Reading',
    courseCode: 'GER-101',
    labMode: 'math',
    epistemology: 'convergent',
    status: 'active',
    accentColor: '#F59E0B',
    tagline:
      'Parse scholarly German sentences mechanically — cognates, cases, word order, overloaded adjectives, passive, and Konjunktiv — built for reading Freud and Nietzsche.',
    sourceReference: 'Wilson, German Quickly (Ch. 1–36) · Sandberg & Wendel, German for Reading (Ch. 1–24)',
  },
];

export const COURSE_BY_ID: Readonly<Record<CourseId, CourseCatalogEntry>> = Object.fromEntries(
  COURSE_CATALOG.map((course) => [course.id, course])
) as Record<CourseId, CourseCatalogEntry>;

export const VALID_COURSE_IDS: ReadonlySet<string> = new Set(COURSE_CATALOG.map((c) => c.id));

export const CATALOG_MATH_COURSE_IDS: readonly MathCourseId[] = COURSE_CATALOG.filter(
  (c): c is CourseCatalogEntry & { id: MathCourseId } => c.labMode === 'math'
).map((c) => c.id);

const CATALOG_MATH_COURSE_ID_SET: ReadonlySet<string> = new Set(CATALOG_MATH_COURSE_IDS);

export function isCatalogMathCourseId(courseId: string): courseId is MathCourseId {
  return CATALOG_MATH_COURSE_ID_SET.has(courseId);
}

export const IEEE_STANDALONE_LESSON_IDS: readonly number[] = [11, 12, 13, 14];

export type MathCatalogCourseId = MathCourseId;

export interface MathPlannerModuleMeta {
  id: string;
  number: number;
  weekLabel: string;
  shortTitle: string;
  title: string;
  problemIds: readonly string[];
  trapIds: readonly string[];
}

export const PROBABILITY_MODULE_IDS: readonly string[] = [
  'prob-m1', 'prob-m2', 'prob-m3', 'prob-m4', 'prob-m5',
  'prob-m6', 'prob-m7', 'prob-m8', 'prob-m9', 'prob-m10',
];
export const SIGNALS_MODULE_IDS: readonly string[] = [
  'sns-m1', 'sns-m2', 'sns-m3', 'sns-m4', 'sns-m5', 'sns-m6',
  'sns-m7', 'sns-m8', 'sns-m9', 'sns-m10', 'sns-m11',
];
export const LINALG_MODULE_IDS: readonly string[] = [
  'la-m1', 'la-m2', 'la-m3', 'la-m4', 'la-m5',
  'la-m6', 'la-m7', 'la-m8', 'la-m9', 'la-m10',
];
export const IEEE754_MODULE_IDS: readonly string[] = [
  'ieee-m1', 'ieee-m2', 'ieee-m3', 'ieee-m4', 'ieee-m5',
  'ieee-m6', 'ieee-m7', 'ieee-m8', 'ieee-m9', 'ieee-m10',
];
export const MICROPROCESSOR_MODULE_IDS: readonly string[] = [
  'mp-m1', 'mp-m2', 'mp-m3', 'mp-m4', 'mp-m5',
  'mp-m6', 'mp-m7', 'mp-m8', 'mp-m9',
];
export const ENG_MATH_MODULE_IDS: readonly string[] = [
  'em-m1', 'em-m2', 'em-m3', 'em-m4', 'em-m5', 'em-m6',
  'em-m7', 'em-m8', 'em-m9', 'em-m10', 'em-m11', 'em-m12',
];
export const GERMAN_READING_MODULE_IDS: readonly string[] = [
  'ger-m1', 'ger-m2', 'ger-m3', 'ger-m4', 'ger-m5', 'ger-m6',
  'ger-m7', 'ger-m8', 'ger-m9', 'ger-m10', 'ger-m11', 'ger-m12',
];

export const PROBABILITY_TOTAL_ITEMS = 65;
export const SIGNALS_TOTAL_ITEMS = 68;
export const LINALG_TOTAL_ITEMS = 54;
export const IEEE754_TOTAL_ITEMS = 54;
export const MICROPROCESSOR_TOTAL_ITEMS = 62;
export const ENG_MATH_TOTAL_ITEMS = 62;
export const GERMAN_READING_TOTAL_ITEMS = 84;

const MATH_TOTAL_ITEMS_BY_COURSE: Readonly<Record<MathCatalogCourseId, number>> = {
  probability: PROBABILITY_TOTAL_ITEMS,
  'signals-systems': SIGNALS_TOTAL_ITEMS,
  'linear-algebra': LINALG_TOTAL_ITEMS,
  'engineering-math': ENG_MATH_TOTAL_ITEMS,
  ieee754: IEEE754_TOTAL_ITEMS,
  microprocessor: MICROPROCESSOR_TOTAL_ITEMS,
  'german-reading': GERMAN_READING_TOTAL_ITEMS,
};

const MATH_MODULE_ID_SET_BY_COURSE: Readonly<Record<MathCatalogCourseId, ReadonlySet<string>>> = {
  probability: new Set(PROBABILITY_MODULE_IDS),
  'signals-systems': new Set(SIGNALS_MODULE_IDS),
  'linear-algebra': new Set(LINALG_MODULE_IDS),
  'engineering-math': new Set(ENG_MATH_MODULE_IDS),
  ieee754: new Set(IEEE754_MODULE_IDS),
  microprocessor: new Set(MICROPROCESSOR_MODULE_IDS),
  'german-reading': new Set(GERMAN_READING_MODULE_IDS),
};

export interface FirstMathModuleSummary {
  readonly id: string;
  readonly number: number;
  readonly weekLabel: string;
  readonly shortTitle: string;
}

export const FIRST_MATH_MODULE_SUMMARY: Readonly<
  Record<MathCatalogCourseId, FirstMathModuleSummary>
> = {
  ieee754: { id: 'ieee-m1', number: 1, weekLabel: 'Clause 3.2–3.4', shortTitle: 'Representation & Bias' },
  probability: { id: 'prob-m1', number: 1, weekLabel: 'Week 1', shortTitle: 'Axioms & Bayes' },
  'linear-algebra': { id: 'la-m1', number: 1, weekLabel: 'Ch. 1', shortTitle: 'Vectors & Inner Products' },
  'engineering-math': { id: 'em-m1', number: 1, weekLabel: 'Week 1 · Kreyszig 7.3, 7.5', shortTitle: 'Linear Systems & RREF' },
  'signals-systems': { id: 'sns-m1', number: 1, weekLabel: 'Lecture 01', shortTitle: 'Signals & Operations' },
  microprocessor: { id: 'mp-m1', number: 1, weekLabel: 'Ch. 01–02', shortTitle: 'Architecture & Memory' },
  'german-reading': { id: 'ger-m1', number: 1, weekLabel: 'Sandberg Ch. 1 · Wilson Ch. 1', shortTitle: 'Cognates & Compounds' },
};

export function getMathModuleIdSet(courseId: MathCatalogCourseId): ReadonlySet<string> {
  return MATH_MODULE_ID_SET_BY_COURSE[courseId];
}

export function getMathCourseTotalItems(courseId: MathCatalogCourseId): number {
  return MATH_TOTAL_ITEMS_BY_COURSE[courseId];
}

export function isValidCourseId(value: unknown): value is CourseId {
  return typeof value === 'string' && VALID_COURSE_IDS.has(value);
}

export function getCourseById(id: CourseId): CourseCatalogEntry {
  return COURSE_BY_ID[id] ?? COURSE_CATALOG[0];
}

export const MATH_CRAM_COURSE_IDS: ReadonlySet<MathCatalogCourseId> = new Set([
  'probability',
  'signals-systems',
  'linear-algebra',
  'engineering-math',
  'ieee754',
  'microprocessor',
  'german-reading',
]);

/**
 * Lightweight Cram availability check that avoids pulling all heavy MathCramPacks
 * into Home / navigation chunks.
 */
export function hasMathCramPack(courseId: string): courseId is MathCatalogCourseId {
  return MATH_CRAM_COURSE_IDS.has(courseId as MathCatalogCourseId);
}

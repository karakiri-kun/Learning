import type { CourseCatalogEntry, CourseId } from '../types/course.ts';

export const COURSE_CATALOG: readonly CourseCatalogEntry[] = [
  {
    id: 'rust',
    title: 'Rust Language',
    shortTitle: 'Rust',
    courseCode: 'RUST-101',
    labMode: 'rustc',
    status: 'active',
    accentColor: '#E05A2B',
    tagline: 'Core types, expressions, casts, bit operations, and compiler-verified drills.',
    sourceReference: 'Rust Reference Ch. 8 & 10',
    codeLessonIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    crossCourseBridge: {
      targetCourseId: 'ieee754',
      targetCourseTitle: 'IEEE Std 754-2019',
      label: 'Standalone IEEE 754 Course',
      description:
        'Want floating-point standards without Rust prerequisites? Jump straight into IEEE Std 754-2019 Lesson 1.',
    },
  },
  {
    id: 'ieee754',
    title: 'IEEE Std 754-2019',
    shortTitle: 'IEEE 754',
    courseCode: 'IEEE-754',
    labMode: 'rustc',
    status: 'active',
    accentColor: '#38BDF8',
    tagline: 'Standalone floating-point standard: 4 levels, binary32/64 bits, subnormals, NaN & decimals.',
    sourceReference: 'IEEE Std 754-2019 Clause 3 (§3.1–§3.7)',
    codeLessonIds: [11, 12, 13, 14],
    crossCourseBridge: {
      targetCourseId: 'rust',
      targetCourseTitle: 'Rust Language',
      label: 'Rust Bitwise Bridge',
      description:
        'Practicing bit masks and `.to_bits()` in Rust? Switch to the Rust Language course anytime — your verified IEEE 754 progress stays synced.',
    },
  },
  {
    id: 'probability',
    title: 'Probability & Stochastics',
    shortTitle: 'Probability',
    courseCode: 'ENCE605020',
    labMode: 'math',
    status: 'active',
    accentColor: '#10B981',
    tagline: 'Axioms, Bayes, RVs, bivariate integrals, derived RVs, random vectors, LLN/CLT & Markov chains.',
    sourceReference: 'Yates & Goodman 3rd Ed. · Weeks 1–14',
  },
  {
    id: 'linear-algebra',
    title: 'Linear Algebra',
    shortTitle: 'Linear Algebra',
    courseCode: 'MATH-LA',
    labMode: 'coming-soon',
    status: 'ready-for-materials',
    accentColor: '#A78BFA',
    tagline: 'Vector spaces, linear transformations, eigenvalues, orthogonality, and SVD.',
    sourceReference: 'Awaiting your lecture slides / syllabus',
    plannedTopics: [
      'Systems of Linear Equations, Row Reduction & Matrix Algebra',
      'Vector Spaces, Subspaces, Basis, Rank & Nullity',
      'Determinants, Eigenvalues, Eigenvectors & Diagonalization',
      'Inner Products, Gram-Schmidt, Least Squares & SVD',
    ],
  },
  {
    id: 'signals-systems',
    title: 'Signals & Systems',
    shortTitle: 'Signals & Systems',
    courseCode: 'EE-SNS',
    labMode: 'math',
    status: 'active',
    accentColor: '#F59E0B',
    tagline: 'LTI systems, operator algebra, poles, Z/Laplace transforms, ADC sampling, convolution, Fourier & DFT/FFT.',
    sourceReference: 'Haykin & Van Veen · MIT 6.003 · Lectures 01–11',
  },
];

export const COURSE_BY_ID: Readonly<Record<CourseId, CourseCatalogEntry>> = Object.fromEntries(
  COURSE_CATALOG.map((course) => [course.id, course])
) as Record<CourseId, CourseCatalogEntry>;

export const VALID_COURSE_IDS: ReadonlySet<string> = new Set(COURSE_CATALOG.map((c) => c.id));

export const IEEE_STANDALONE_LESSON_IDS: readonly number[] = [11, 12, 13, 14];

export interface MathPlannerModuleMeta {
  id: string;
  number: number;
  weekLabel: string;
  shortTitle: string;
  title: string;
  problemIds: readonly string[];
  trapIds: readonly string[];
}

export type ProbabilityPlannerModuleMeta = MathPlannerModuleMeta;

export const PROBABILITY_PLANNER_MODULES: readonly MathPlannerModuleMeta[] = [
  {
    id: 'prob-m1',
    number: 1,
    weekLabel: 'Week 1',
    shortTitle: 'Axioms & Bayes',
    title: 'Probability Axioms, Conditioning & Bayes',
    problemIds: ['prob-m1-p1', 'prob-m1-p2', 'prob-m1-p3'],
    trapIds: ['prob-m1-t1', 'prob-m1-t2'],
  },
  {
    id: 'prob-m2',
    number: 2,
    weekLabel: 'Week 2A',
    shortTitle: 'Counting & Discrete RVs',
    title: 'Counting, Sequential Trials & Discrete RVs',
    problemIds: ['prob-m2-p1', 'prob-m2-p2', 'prob-m2-p3'],
    trapIds: ['prob-m2-t1', 'prob-m2-t2'],
  },
  {
    id: 'prob-m3',
    number: 3,
    weekLabel: 'Week 2B',
    shortTitle: 'Six Discrete Families',
    title: 'Six Discrete Families & Binomial–Poisson Limit',
    problemIds: ['prob-m3-p1', 'prob-m3-p2', 'prob-m3-p3', 'prob-m3-p4'],
    trapIds: ['prob-m3-t1', 'prob-m3-t2'],
  },
  {
    id: 'prob-m4',
    number: 4,
    weekLabel: 'Week 3',
    shortTitle: 'Continuous RVs & Gaussian',
    title: 'Continuous RVs, Exponential, Erlang & Gaussian',
    problemIds: ['prob-m4-p1', 'prob-m4-p2', 'prob-m4-p3'],
    trapIds: ['prob-m4-t1', 'prob-m4-t2'],
  },
  {
    id: 'prob-m5',
    number: 5,
    weekLabel: 'Week 5',
    shortTitle: 'Bivariate Distributions',
    title: 'Bivariate Distributions, Marginals & Integration Limits',
    problemIds: ['prob-m5-p1', 'prob-m5-p2', 'prob-m5-p3'],
    trapIds: ['prob-m5-t1', 'prob-m5-t2'],
  },
  {
    id: 'prob-m6',
    number: 6,
    weekLabel: 'Week 6',
    shortTitle: 'Covariance & Bivariate Gaussian',
    title: 'Covariance, Correlation & Bivariate Gaussian',
    problemIds: ['prob-m6-p1', 'prob-m6-p2', 'prob-m6-p3'],
    trapIds: ['prob-m6-t1', 'prob-m6-t2', 'prob-m6-t3'],
  },
  {
    id: 'prob-m7',
    number: 7,
    weekLabel: 'Week 7',
    shortTitle: 'Derived RVs & Tower',
    title: 'Derived Random Variables, Conditional Expectation & Sums',
    problemIds: ['prob-m7-p1', 'prob-m7-p2', 'prob-m7-p3', 'prob-m7-p4'],
    trapIds: ['prob-m7-t1', 'prob-m7-t2', 'prob-m7-t3'],
  },
  {
    id: 'prob-m8',
    number: 8,
    weekLabel: 'Week 9',
    shortTitle: 'Random Vectors & MMSE',
    title: 'Random Vectors, Covariance Matrices & MMSE Prediction',
    problemIds: ['prob-m8-p1', 'prob-m8-p2', 'prob-m8-p3', 'prob-m8-p4'],
    trapIds: ['prob-m8-t1', 'prob-m8-t2', 'prob-m8-t3'],
  },
  {
    id: 'prob-m9',
    number: 9,
    weekLabel: 'Week 10',
    shortTitle: 'LLN, Chebyshev & CLT',
    title: 'Sequences, Laws of Large Numbers & Central Limit Theorem',
    problemIds: ['prob-m9-p1', 'prob-m9-p2', 'prob-m9-p3', 'prob-m9-p4'],
    trapIds: ['prob-m9-t1', 'prob-m9-t2', 'prob-m9-t3'],
  },
  {
    id: 'prob-m10',
    number: 10,
    weekLabel: 'Week 14',
    shortTitle: 'Markov Chains & Pⁿ',
    title: 'Markov Chains, Transition Matrices & n-Step Probabilities',
    problemIds: ['prob-m10-p1', 'prob-m10-p2', 'prob-m10-p3', 'prob-m10-p4', 'prob-m10-p5'],
    trapIds: ['prob-m10-t1', 'prob-m10-t2', 'prob-m10-t3', 'prob-m10-t4'],
  },
];

export const PROBABILITY_MODULE_IDS: readonly string[] = PROBABILITY_PLANNER_MODULES.map(
  (m) => m.id
);

export const PROBABILITY_TOTAL_ITEMS = PROBABILITY_PLANNER_MODULES.reduce(
  (sum, m) => sum + m.problemIds.length + m.trapIds.length,
  0
);

export const SIGNALS_PLANNER_MODULES: readonly MathPlannerModuleMeta[] = [
  {
    id: 'sns-m1',
    number: 1,
    weekLabel: 'Lecture 01',
    shortTitle: 'Signals & Operations',
    title: 'Classification & Operations on Signals',
    problemIds: ['sns-m1-p1', 'sns-m1-p2', 'sns-m1-p3'],
    trapIds: ['sns-m1-t1', 'sns-m1-t2'],
  },
  {
    id: 'sns-m2',
    number: 2,
    weekLabel: 'Lecture 02',
    shortTitle: 'System Properties',
    title: 'Classification of Systems & Signal Symmetry',
    problemIds: ['sns-m2-p1', 'sns-m2-p2', 'sns-m2-p3'],
    trapIds: ['sns-m2-t1', 'sns-m2-t2'],
  },
  {
    id: 'sns-m3',
    number: 3,
    weekLabel: 'Lecture 03',
    shortTitle: 'DT Operator Algebra',
    title: 'Discrete-Time Systems & Operator Algebra',
    problemIds: ['sns-m3-p1', 'sns-m3-p2', 'sns-m3-p3'],
    trapIds: ['sns-m3-t1', 'sns-m3-t2'],
  },
  {
    id: 'sns-m4',
    number: 4,
    weekLabel: 'Lecture 04',
    shortTitle: 'Poles & Modes',
    title: 'Feedback, Poles & Fundamental Modes',
    problemIds: ['sns-m4-p1', 'sns-m4-p2', 'sns-m4-p3'],
    trapIds: ['sns-m4-t1', 'sns-m4-t2'],
  },
  {
    id: 'sns-m5',
    number: 5,
    weekLabel: 'Lecture 05',
    shortTitle: 'Z-Transform & ROC',
    title: 'Z-Transform & Region of Convergence (ROC)',
    problemIds: ['sns-m5-p1', 'sns-m5-p2', 'sns-m5-p3'],
    trapIds: ['sns-m5-t1', 'sns-m5-t2'],
  },
  {
    id: 'sns-m6',
    number: 6,
    weekLabel: 'Lecture 06',
    shortTitle: 'ADC, Nyquist & PCM',
    title: 'Analog-to-Digital Converter (ADC), Sampling & PCM',
    problemIds: ['sns-m6-p1', 'sns-m6-p2', 'sns-m6-p3'],
    trapIds: ['sns-m6-t1', 'sns-m6-t2'],
  },
  {
    id: 'sns-m7',
    number: 7,
    weekLabel: 'Lecture 07',
    shortTitle: 'Laplace Transform',
    title: 'Laplace Transform, s-Plane ROC & ODEs',
    problemIds: ['sns-m7-p1', 'sns-m7-p2', 'sns-m7-p3', 'sns-m7-p4'],
    trapIds: ['sns-m7-t1', 'sns-m7-t2'],
  },
  {
    id: 'sns-m8',
    number: 8,
    weekLabel: 'Lecture 08',
    shortTitle: 'DT & CT Convolution',
    title: 'Discrete-Time & Continuous-Time Convolution',
    problemIds: ['sns-m8-p1', 'sns-m8-p2', 'sns-m8-p3'],
    trapIds: ['sns-m8-t1', 'sns-m8-t2'],
  },
  {
    id: 'sns-m9',
    number: 9,
    weekLabel: 'Lecture 09',
    shortTitle: 'Fourier Series & Filters',
    title: 'Fourier Series, Gibbs Phenomenon & RC Filtering',
    problemIds: ['sns-m9-p1', 'sns-m9-p2', 'sns-m9-p3', 'sns-m9-p4'],
    trapIds: ['sns-m9-t1', 'sns-m9-t2'],
  },
  {
    id: 'sns-m10',
    number: 10,
    weekLabel: 'Lecture 10',
    shortTitle: 'Fourier Transform',
    title: 'Continuous-Time Fourier Transform (CTFT)',
    problemIds: ['sns-m10-p1', 'sns-m10-p2', 'sns-m10-p3'],
    trapIds: ['sns-m10-t1', 'sns-m10-t2'],
  },
  {
    id: 'sns-m11',
    number: 11,
    weekLabel: 'Lecture 11',
    shortTitle: 'DTFT, DFT & FFT',
    title: 'DTFT, Discrete Fourier Transform (DFT) & FFT',
    problemIds: ['sns-m11-p1', 'sns-m11-p2', 'sns-m11-p3', 'sns-m11-p4', 'sns-m11-p5'],
    trapIds: ['sns-m11-t1', 'sns-m11-t2', 'sns-m11-t3'],
  },
];

export const SIGNALS_MODULE_IDS: readonly string[] = SIGNALS_PLANNER_MODULES.map((m) => m.id);

export const SIGNALS_TOTAL_ITEMS = SIGNALS_PLANNER_MODULES.reduce(
  (sum, m) => sum + m.problemIds.length + m.trapIds.length,
  0
);

export function getMathPlannerModules(
  courseId: 'probability' | 'signals-systems'
): readonly MathPlannerModuleMeta[] {
  return courseId === 'signals-systems' ? SIGNALS_PLANNER_MODULES : PROBABILITY_PLANNER_MODULES;
}

export function getMathPlannerModuleById(
  courseId: 'probability' | 'signals-systems',
  moduleId: string
): MathPlannerModuleMeta {
  const modules = getMathPlannerModules(courseId);
  return modules.find((m) => m.id === moduleId) ?? modules[0];
}

export const PROBABILITY_CURATED_ITEM_ID_SET: ReadonlySet<string> = new Set(
  PROBABILITY_PLANNER_MODULES.flatMap((m) => [...m.problemIds, ...m.trapIds])
);

export const SIGNALS_CURATED_ITEM_ID_SET: ReadonlySet<string> = new Set(
  SIGNALS_PLANNER_MODULES.flatMap((m) => [...m.problemIds, ...m.trapIds])
);

export function getMathCuratedItemIdSet(
  courseId: 'probability' | 'signals-systems'
): ReadonlySet<string> {
  return courseId === 'signals-systems'
    ? SIGNALS_CURATED_ITEM_ID_SET
    : PROBABILITY_CURATED_ITEM_ID_SET;
}

export function isValidCourseId(value: unknown): value is CourseId {
  return typeof value === 'string' && VALID_COURSE_IDS.has(value);
}

export function getCourseById(id: CourseId): CourseCatalogEntry {
  return COURSE_BY_ID[id] ?? COURSE_CATALOG[0];
}

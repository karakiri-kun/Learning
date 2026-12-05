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
    tagline: 'Axioms, Bayes, discrete & continuous RVs, bivariate integrals, covariance & bivariate Gaussian.',
    sourceReference: 'Yates & Goodman 3rd Ed. · Weeks 1–6',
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
    labMode: 'coming-soon',
    status: 'ready-for-materials',
    accentColor: '#F59E0B',
    tagline: 'LTI systems, convolution, Fourier series/transforms, Laplace & Z-transform analysis.',
    sourceReference: 'Awaiting your lecture slides / syllabus',
    plannedTopics: [
      'Signal Transformations, System Properties & LTI Impulse Response',
      'Continuous & Discrete Convolution Integrals / Sums',
      'Fourier Series, Continuous/Discrete-Time Fourier Transform & Frequency Response',
      'Laplace Transform, Region of Convergence, Poles/Zeros & Sampling Theorem',
    ],
  },
];

export const COURSE_BY_ID: Readonly<Record<CourseId, CourseCatalogEntry>> = Object.fromEntries(
  COURSE_CATALOG.map((course) => [course.id, course])
) as Record<CourseId, CourseCatalogEntry>;

export const VALID_COURSE_IDS: ReadonlySet<string> = new Set(COURSE_CATALOG.map((c) => c.id));

export const IEEE_STANDALONE_LESSON_IDS: readonly number[] = [11, 12, 13, 14];

export const PROBABILITY_MODULE_IDS: readonly string[] = [
  'prob-m1',
  'prob-m2',
  'prob-m3',
  'prob-m4',
  'prob-m5',
  'prob-m6',
];

export const PROBABILITY_TOTAL_ITEMS = 31;

export function isValidCourseId(value: unknown): value is CourseId {
  return typeof value === 'string' && VALID_COURSE_IDS.has(value);
}

export function getCourseById(id: CourseId): CourseCatalogEntry {
  return COURSE_BY_ID[id] ?? COURSE_CATALOG[0];
}

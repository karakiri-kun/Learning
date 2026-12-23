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

export interface MathPlannerModuleMeta {
  id: string;
  number: number;
  weekLabel: string;
  shortTitle: string;
  title: string;
  problemIds: readonly string[];
  trapIds: readonly string[];
}

export const PROBABILITY_PLANNER_MODULES: readonly MathPlannerModuleMeta[] = [
  {
    id: 'prob-m1',
    number: 1,
    weekLabel: 'Week 1',
    shortTitle: 'Axioms & Bayes',
    title: 'Probability Axioms, Conditioning & Bayes',
    problemIds: ['prob-m1-p1', 'prob-m1-p2', 'prob-m1-p3', 'prob-m1-p4'],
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
    problemIds: ['prob-m3-p1', 'prob-m3-p2', 'prob-m3-p3', 'prob-m3-p4', 'prob-m3-p5'],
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
    problemIds: ['prob-m10-p1', 'prob-m10-p2', 'prob-m10-p3', 'prob-m10-p4', 'prob-m10-p5', 'prob-m10-p6'],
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
    problemIds: ['sns-m3-p1', 'sns-m3-p2', 'sns-m3-p3', 'sns-m3-p4'],
    trapIds: ['sns-m3-t1', 'sns-m3-t2', 'sns-m3-t3'],
  },
  {
    id: 'sns-m4',
    number: 4,
    weekLabel: 'Lecture 04',
    shortTitle: 'Poles & Modes',
    title: 'Feedback, Poles & Fundamental Modes',
    problemIds: ['sns-m4-p1', 'sns-m4-p2', 'sns-m4-p3', 'sns-m4-p4'],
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
    problemIds: ['sns-m6-p1', 'sns-m6-p2', 'sns-m6-p3', 'sns-m6-p4', 'sns-m6-p5'],
    trapIds: ['sns-m6-t1', 'sns-m6-t2'],
  },
  {
    id: 'sns-m7',
    number: 7,
    weekLabel: 'Lecture 07',
    shortTitle: 'Laplace Transform',
    title: 'Laplace Transform, s-Plane ROC & ODEs',
    problemIds: ['sns-m7-p1', 'sns-m7-p2', 'sns-m7-p3', 'sns-m7-p4'],
    trapIds: ['sns-m7-t1', 'sns-m7-t2', 'sns-m7-t3'],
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
    problemIds: ['sns-m9-p1', 'sns-m9-p2', 'sns-m9-p3', 'sns-m9-p4', 'sns-m9-p5'],
    trapIds: ['sns-m9-t1', 'sns-m9-t2'],
  },
  {
    id: 'sns-m10',
    number: 10,
    weekLabel: 'Lecture 10',
    shortTitle: 'Fourier Transform',
    title: 'Continuous-Time Fourier Transform (CTFT)',
    problemIds: ['sns-m10-p1', 'sns-m10-p2', 'sns-m10-p3', 'sns-m10-p4'],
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

export const LINALG_PLANNER_MODULES: readonly MathPlannerModuleMeta[] = [
  {
    id: 'la-m1',
    number: 1,
    weekLabel: 'Ch. 1',
    shortTitle: 'Vectors & Inner Products',
    title: 'Vectors, Linear Combinations, Inner Products & Flops',
    problemIds: ['la-m1-p1', 'la-m1-p2', 'la-m1-p3'],
    trapIds: ['la-m1-t1', 'la-m1-t2'],
  },
  {
    id: 'la-m2',
    number: 2,
    weekLabel: 'Ch. 2',
    shortTitle: 'Linear & Affine Functions',
    title: 'Linear & Affine Functions, Taylor Approximation & Regression',
    problemIds: ['la-m2-p1', 'la-m2-p2', 'la-m2-p3'],
    trapIds: ['la-m2-t1', 'la-m2-t2'],
  },
  {
    id: 'la-m3',
    number: 3,
    weekLabel: 'Ch. 3',
    shortTitle: 'Norm, Distance & Correlation',
    title: 'Norms, RMS, Chebyshev Bound, Angle & Correlation',
    problemIds: ['la-m3-p1', 'la-m3-p2', 'la-m3-p3'],
    trapIds: ['la-m3-t1', 'la-m3-t2'],
  },
  {
    id: 'la-m4',
    number: 4,
    weekLabel: 'Ch. 6–7',
    shortTitle: 'Matrices & Graph Incidence',
    title: 'Matrices, Graph Incidence, Dirichlet Energy & Toeplitz Convolution',
    problemIds: ['la-m4-p1', 'la-m4-p2', 'la-m4-p3'],
    trapIds: ['la-m4-t1', 'la-m4-t2'],
  },
  {
    id: 'la-m5',
    number: 5,
    weekLabel: 'Ch. 8',
    shortTitle: 'Linear Equations & Jacobian',
    title: 'Linear Maps, Price Elasticity, Jacobian & Chemical Balancing',
    problemIds: ['la-m5-p1', 'la-m5-p2', 'la-m5-p3'],
    trapIds: ['la-m5-t1', 'la-m5-t2'],
  },
  {
    id: 'la-m6',
    number: 6,
    weekLabel: 'Ch. 9',
    shortTitle: 'Linear Dynamical Systems',
    title: 'Linear Dynamical Systems: Leslie Population & SIRD Epidemics',
    problemIds: ['la-m6-p1', 'la-m6-p2', 'la-m6-p3'],
    trapIds: ['la-m6-t1', 'la-m6-t2'],
  },
  {
    id: 'la-m7',
    number: 7,
    weekLabel: 'Ch. 12',
    shortTitle: 'Least Squares & QR',
    title: 'Least Squares, Normal Equations, Pseudo-Inverse & QR',
    problemIds: ['la-m7-p1', 'la-m7-p2', 'la-m7-p3', 'la-m7-p4'],
    trapIds: ['la-m7-t1', 'la-m7-t2'],
  },
  {
    id: 'la-m8',
    number: 8,
    weekLabel: 'Ch. 13–14',
    shortTitle: 'Data Fitting & Classification',
    title: 'Least Squares Data Fitting, Cross-Validation & Classification',
    problemIds: ['la-m8-p1', 'la-m8-p2', 'la-m8-p3'],
    trapIds: ['la-m8-t1', 'la-m8-t2'],
  },
  {
    id: 'la-m9',
    number: 9,
    weekLabel: 'Ch. 15',
    shortTitle: 'Multi-Objective & Regularization',
    title: 'Multi-Objective Least Squares, Pareto Curve & Regularization',
    problemIds: ['la-m9-p1', 'la-m9-p2', 'la-m9-p3', 'la-m9-p4'],
    trapIds: ['la-m9-t1', 'la-m9-t2'],
  },
  {
    id: 'la-m10',
    number: 10,
    weekLabel: 'Ch. 16',
    shortTitle: 'Constrained LS & KKT',
    title: 'Constrained Least Squares, Least Norm & KKT Systems',
    problemIds: ['la-m10-p1', 'la-m10-p2', 'la-m10-p3', 'la-m10-p4', 'la-m10-p5'],
    trapIds: ['la-m10-t1', 'la-m10-t2'],
  },
];

export const LINALG_MODULE_IDS: readonly string[] = LINALG_PLANNER_MODULES.map((m) => m.id);

export const LINALG_TOTAL_ITEMS = LINALG_PLANNER_MODULES.reduce(
  (sum, m) => sum + m.problemIds.length + m.trapIds.length,
  0
);

export const IEEE754_PLANNER_MODULES: readonly MathPlannerModuleMeta[] = [
  {
    id: 'ieee-m1',
    number: 1,
    weekLabel: 'Clause 3.2–3.4',
    shortTitle: 'Representation & Bias',
    title: 'Floating-Point Representation, Sign, Bias & Normalization',
    problemIds: ['ieee-m1-p1', 'ieee-m1-p2', 'ieee-m1-p3'],
    trapIds: ['ieee-m1-t1', 'ieee-m1-t2'],
  },
  {
    id: 'ieee-m2',
    number: 2,
    weekLabel: 'Clause 3.4–3.6',
    shortTitle: 'binary32 & binary64',
    title: 'binary32 & binary64 Encoding, Precision & Hex Decoding',
    problemIds: ['ieee-m2-p1', 'ieee-m2-p2', 'ieee-m2-p3', 'ieee-m2-p4'],
    trapIds: ['ieee-m2-t1', 'ieee-m2-t2'],
  },
  {
    id: 'ieee-m3',
    number: 3,
    weekLabel: 'Clause 3.3–3.4',
    shortTitle: 'Subnormals & ULP',
    title: 'Subnormals, Gradual Underflow, ULP & Machine Epsilon',
    problemIds: ['ieee-m3-p1', 'ieee-m3-p2', 'ieee-m3-p3'],
    trapIds: ['ieee-m3-t1', 'ieee-m3-t2'],
  },
  {
    id: 'ieee-m4',
    number: 4,
    weekLabel: 'Clause 4.3 & 3.7',
    shortTitle: 'Rounding, NaN & Decimals',
    title: 'Rounding Modes, Special Values (±∞, NaN, −0) & Decimal Formats',
    problemIds: ['ieee-m4-p1', 'ieee-m4-p2', 'ieee-m4-p3', 'ieee-m4-p4'],
    trapIds: ['ieee-m4-t1', 'ieee-m4-t2'],
  },
  {
    id: 'ieee-m5',
    number: 5,
    weekLabel: 'Clause 6, 5.5, 5.10–5.11',
    shortTitle: 'NaN Payloads & totalOrder',
    title: 'NaN Payloads, Signed Zero, Comparisons & totalOrder',
    problemIds: ['ieee-m5-p1', 'ieee-m5-p2', 'ieee-m5-p3'],
    trapIds: ['ieee-m5-t1', 'ieee-m5-t2'],
  },
  {
    id: 'ieee-m6',
    number: 6,
    weekLabel: 'Clause 5.3–5.4, 5.12',
    shortTitle: 'FMA, remainder & Pmin',
    title: 'Fused Multiply-Add, IEEE remainder, scaleB & Pmin Round-Trip',
    problemIds: ['ieee-m6-p1', 'ieee-m6-p2', 'ieee-m6-p3'],
    trapIds: ['ieee-m6-t1', 'ieee-m6-t2'],
  },
  {
    id: 'ieee-m7',
    number: 7,
    weekLabel: 'Clause 7 & 8',
    shortTitle: 'Exceptions & Sticky Flags',
    title: 'Exceptions, Sticky Status Flags & Alternate Handling',
    problemIds: ['ieee-m7-p1', 'ieee-m7-p2', 'ieee-m7-p3'],
    trapIds: ['ieee-m7-t1', 'ieee-m7-t2'],
  },
  {
    id: 'ieee-m8',
    number: 8,
    weekLabel: 'Clause 3.5, 5.2, 5.3.2',
    shortTitle: 'Decimal Cohorts & DPD',
    title: 'Decimal Cohorts, DPD Encodings & quantize(x, y)',
    problemIds: ['ieee-m8-p1', 'ieee-m8-p2', 'ieee-m8-p3'],
    trapIds: ['ieee-m8-t1', 'ieee-m8-t2'],
  },
  {
    id: 'ieee-m9',
    number: 9,
    weekLabel: 'Clause 9.2, 9.4–9.7',
    shortTitle: '2019 Augmented & min/max',
    title: '2019 Augmented Arithmetic, min/max, π-Trig, pow Variants & Reductions',
    problemIds: ['ieee-m9-p1', 'ieee-m9-p2', 'ieee-m9-p3', 'ieee-m9-p4'],
    trapIds: ['ieee-m9-t1', 'ieee-m9-t2'],
  },
  {
    id: 'ieee-m10',
    number: 10,
    weekLabel: 'Clause 10 & 11',
    shortTitle: 'Eval Rules & Reproducibility',
    title: 'Expression Evaluation Rules, Value-Changing Optimizations & Reproducibility',
    problemIds: ['ieee-m10-p1', 'ieee-m10-p2', 'ieee-m10-p3', 'ieee-m10-p4'],
    trapIds: ['ieee-m10-t1', 'ieee-m10-t2'],
  },
];

export const IEEE754_MODULE_IDS: readonly string[] = IEEE754_PLANNER_MODULES.map((m) => m.id);

export const IEEE754_TOTAL_ITEMS = IEEE754_PLANNER_MODULES.reduce(
  (sum, m) => sum + m.problemIds.length + m.trapIds.length,
  0
);

export const MICROPROCESSOR_PLANNER_MODULES: readonly MathPlannerModuleMeta[] = [
  {
    id: 'mp-m1',
    number: 1,
    weekLabel: 'Ch. 01–02',
    shortTitle: 'Architecture & Memory',
    title: 'Embedded Architecture, Real-Time Classes & Memory Taxonomy',
    problemIds: ['mp-m1-p1', 'mp-m1-p2', 'mp-m1-p3', 'mp-m1-p4'],
    trapIds: ['mp-m1-t1', 'mp-m1-t2', 'mp-m1-t3'],
  },
  {
    id: 'mp-m2',
    number: 2,
    weekLabel: 'Ch. 04A',
    shortTitle: 'GPIO Registers',
    title: 'GPIO Port Registers & Bitmask Manipulation',
    problemIds: ['mp-m2-p1', 'mp-m2-p2', 'mp-m2-p3'],
    trapIds: ['mp-m2-t1', 'mp-m2-t2', 'mp-m2-t3'],
  },
  {
    id: 'mp-m3',
    number: 3,
    weekLabel: 'Ch. 04B',
    shortTitle: 'I/O, Relay & Motor',
    title: 'Digital I/O Interfacing: LEDs, BJT Relay Drivers & H-Bridge Motors',
    problemIds: ['mp-m3-p1', 'mp-m3-p2', 'mp-m3-p3', 'mp-m3-p4', 'mp-m3-p5'],
    trapIds: ['mp-m3-t1', 'mp-m3-t2'],
  },
  {
    id: 'mp-m4',
    number: 4,
    weekLabel: 'Ch. 05',
    shortTitle: 'ADC, DAC & Conditioning',
    title: 'ADC Quantization, Flash/SAR Architectures, DAC & Signal Conditioning',
    problemIds: ['mp-m4-p1', 'mp-m4-p2', 'mp-m4-p3', 'mp-m4-p4'],
    trapIds: ['mp-m4-t1', 'mp-m4-t2', 'mp-m4-t3'],
  },
  {
    id: 'mp-m5',
    number: 5,
    weekLabel: 'Ch. 07',
    shortTitle: 'Timers & Interrupts',
    title: 'Hardware Timers, Prescalers, Interrupts & Quadrature Encoders',
    problemIds: ['mp-m5-p1', 'mp-m5-p2', 'mp-m5-p3', 'mp-m5-p4', 'mp-m5-p5'],
    trapIds: ['mp-m5-t1', 'mp-m5-t2', 'mp-m5-t3'],
  },
  {
    id: 'mp-m6',
    number: 6,
    weekLabel: 'Ch. 08',
    shortTitle: 'Serial (UART/SPI/I²C)',
    title: 'Serial Communication: UART Framing, Throughput, SPI & I²C',
    problemIds: ['mp-m6-p1', 'mp-m6-p2', 'mp-m6-p3', 'mp-m6-p4'],
    trapIds: ['mp-m6-t1', 'mp-m6-t2', 'mp-m6-t3'],
  },
  {
    id: 'mp-m7',
    number: 7,
    weekLabel: 'Ch. 10 & 13',
    shortTitle: 'Bilinear DSP & FSM',
    title: 'Digital Filters (Bilinear Transform) & Finite State Machines (FSM)',
    problemIds: ['mp-m7-p1', 'mp-m7-p2', 'mp-m7-p3', 'mp-m7-p4', 'mp-m7-p5', 'mp-m7-p6'],
    trapIds: ['mp-m7-t1', 'mp-m7-t2'],
  },
  {
    id: 'mp-m8',
    number: 8,
    weekLabel: 'Ch. 11–12',
    shortTitle: 'FreeRTOS & Sync',
    title: 'FreeRTOS Real-Time Scheduling, Delays & Shared-Resource Synchronization',
    problemIds: ['mp-m8-p1', 'mp-m8-p2', 'mp-m8-p3', 'mp-m8-p4'],
    trapIds: ['mp-m8-t1', 'mp-m8-t2'],
  },
  {
    id: 'mp-m9',
    number: 9,
    weekLabel: 'Ch. 09 & IoT',
    shortTitle: 'Wireless, ULP & Arch',
    title: 'ESP32 Wireless (BLE, Wi-Fi STA/AP, HTTP), ULP & Software Architectures',
    problemIds: ['mp-m9-p1', 'mp-m9-p2', 'mp-m9-p3', 'mp-m9-p4'],
    trapIds: ['mp-m9-t1', 'mp-m9-t2'],
  },
];

export const MICROPROCESSOR_MODULE_IDS: readonly string[] = MICROPROCESSOR_PLANNER_MODULES.map(
  (m) => m.id
);

export const MICROPROCESSOR_TOTAL_ITEMS = MICROPROCESSOR_PLANNER_MODULES.reduce(
  (sum, m) => sum + m.problemIds.length + m.trapIds.length,
  0
);

export const ENG_MATH_PLANNER_MODULES: readonly MathPlannerModuleMeta[] = [
  {
    id: 'em-m1',
    number: 1,
    weekLabel: 'Week 1 · Kreyszig 7.3, 7.5',
    shortTitle: 'Linear Systems & RREF',
    title: 'Linear Systems, Row Operations (OBE) & Consistency',
    problemIds: ['em-m1-p1', 'em-m1-p2', 'em-m1-p3'],
    trapIds: ['em-m1-t1', 'em-m1-t2'],
  },
  {
    id: 'em-m2',
    number: 2,
    weekLabel: 'Week 2 · Kreyszig 7.6–7.8',
    shortTitle: 'Determinants & Cramer',
    title: 'Determinants, Cofactor Adjugate Inverses & Cramer’s Rule',
    problemIds: ['em-m2-p1', 'em-m2-p2', 'em-m2-p3'],
    trapIds: ['em-m2-t1', 'em-m2-t2'],
  },
  {
    id: 'em-m3',
    number: 3,
    weekLabel: 'Week 3 · Kreyszig 7.4, 7.9',
    shortTitle: 'Vector Spaces & Rank',
    title: 'Vector Spaces, Subspaces, Linear Independence & Rank',
    problemIds: ['em-m3-p1', 'em-m3-p2', 'em-m3-p3'],
    trapIds: ['em-m3-t1', 'em-m3-t2'],
  },
  {
    id: 'em-m4',
    number: 4,
    weekLabel: 'Week 4 · Kreyszig 7.4, 7.9',
    shortTitle: 'Basis & Rank-Nullity',
    title: 'Basis, Dimension, Nullspace & Rank-Nullity Theorem',
    problemIds: ['em-m4-p1', 'em-m4-p2', 'em-m4-p3'],
    trapIds: ['em-m4-t1', 'em-m4-t2'],
  },
  {
    id: 'em-m5',
    number: 5,
    weekLabel: 'Week 5 · Kreyszig 7.9',
    shortTitle: 'Weighted RHKD & Maps',
    title: 'Weighted Inner Product Spaces (RHKD) & Linear Transformations',
    problemIds: ['em-m5-p1', 'em-m5-p2', 'em-m5-p3'],
    trapIds: ['em-m5-t1', 'em-m5-t2'],
  },
  {
    id: 'em-m6',
    number: 6,
    weekLabel: 'Week 6 · Kreyszig 8.1, 8.4',
    shortTitle: 'Eigen & Diagonalization',
    title: 'Eigenvalues, Eigenvectors, Shifts & Matrix Diagonalization',
    problemIds: ['em-m6-p1', 'em-m6-p2', 'em-m6-p3', 'em-m6-p4'],
    trapIds: ['em-m6-t1', 'em-m6-t2'],
  },
  {
    id: 'em-m7',
    number: 7,
    weekLabel: 'Week 8 · Kreyszig 9.4–9.7',
    shortTitle: 'Curves, Grad & Planes',
    title: 'Parametric Curves, Arc Length, Gradient & Directional Derivatives',
    problemIds: ['em-m7-p1', 'em-m7-p2', 'em-m7-p3'],
    trapIds: ['em-m7-t1', 'em-m7-t2'],
  },
  {
    id: 'em-m8',
    number: 8,
    weekLabel: 'Week 9 · Kreyszig 9.8–9.9',
    shortTitle: 'Div, Curl & Potentials',
    title: 'Vector Fields, Divergence, Curl & Conservative Potentials',
    problemIds: ['em-m8-p1', 'em-m8-p2', 'em-m8-p3'],
    trapIds: ['em-m8-t1', 'em-m8-t2'],
  },
  {
    id: 'em-m9',
    number: 9,
    weekLabel: 'Week 10 · Kreyszig 10.3',
    shortTitle: 'Multiple Integrals & |J|',
    title: 'Multiple Integrals, Polar/Spherical Bounds & Jacobian Transforms',
    problemIds: ['em-m9-p1', 'em-m9-p2', 'em-m9-p3'],
    trapIds: ['em-m9-t1', 'em-m9-t2'],
  },
  {
    id: 'em-m10',
    number: 10,
    weekLabel: 'Weeks 11–12 · Kreyszig 10.1–10.4',
    shortTitle: 'Line Integrals & Green',
    title: 'Line Integrals, Path Independence (FTLI) & Green’s Theorem',
    problemIds: ['em-m10-p1', 'em-m10-p2', 'em-m10-p3'],
    trapIds: ['em-m10-t1', 'em-m10-t2'],
  },
  {
    id: 'em-m11',
    number: 11,
    weekLabel: 'Week 13 · Kreyszig 10.5–10.6',
    shortTitle: 'Surface Area & Flux',
    title: 'Tangent Planes, Surface Integrals & 3D Vector Flux',
    problemIds: ['em-m11-p1', 'em-m11-p2', 'em-m11-p3'],
    trapIds: ['em-m11-t1', 'em-m11-t2'],
  },
  {
    id: 'em-m12',
    number: 12,
    weekLabel: 'Week 14 · Kreyszig 10.7, 10.9',
    shortTitle: 'Gauss & Stokes',
    title: 'Gauss Divergence Theorem, Stokes’ Theorem & Theorem Selection',
    problemIds: ['em-m12-p1', 'em-m12-p2', 'em-m12-p3', 'em-m12-p4'],
    trapIds: ['em-m12-t1', 'em-m12-t2'],
  },
];

export const ENG_MATH_MODULE_IDS: readonly string[] = ENG_MATH_PLANNER_MODULES.map((m) => m.id);

export const ENG_MATH_TOTAL_ITEMS = ENG_MATH_PLANNER_MODULES.reduce(
  (sum, m) => sum + m.problemIds.length + m.trapIds.length,
  0
);

export const GERMAN_READING_MODULE_IDS = [
  'ger-m1',
  'ger-m2',
  'ger-m3',
  'ger-m4',
  'ger-m5',
  'ger-m6',
  'ger-m7',
  'ger-m8',
  'ger-m9',
  'ger-m10',
  'ger-m11',
  'ger-m12',
] as const;

export const GERMAN_READING_PLANNER_MODULES: readonly MathPlannerModuleMeta[] = [
  {
    id: 'ger-m1',
    number: 1,
    weekLabel: 'Sandberg Ch. 1 · Wilson Ch. 1',
    shortTitle: 'Cognates & Compounds',
    title: 'Cognates, Gender, Plurals & Compounds',
    problemIds: ['ger-m1-p1', 'ger-m1-p2', 'ger-m1-p3', 'ger-m1-p4', 'ger-m1-p5'],
    trapIds: ['ger-m1-t1', 'ger-m1-t2'],
  },
  {
    id: 'ger-m2',
    number: 2,
    weekLabel: 'Sandberg Ch. 2–3 · Wilson Ch. 2 & 6',
    shortTitle: 'Verbs & V2 Order',
    title: 'Present Tense, Pronouns, es gibt & V2 Word Order',
    problemIds: ['ger-m2-p1', 'ger-m2-p2', 'ger-m2-p3', 'ger-m2-p4', 'ger-m2-p5'],
    trapIds: ['ger-m2-t1', 'ger-m2-t2'],
  },
  {
    id: 'ger-m3',
    number: 3,
    weekLabel: 'Wilson Ch. 3 · §5.16',
    shortTitle: 'The Four Cases',
    title: 'The Four Cases (Nom / Akk / Dat / Gen)',
    problemIds: ['ger-m3-p1', 'ger-m3-p2', 'ger-m3-p3', 'ger-m3-p4', 'ger-m3-p5'],
    trapIds: ['ger-m3-t1', 'ger-m3-t2'],
  },
  {
    id: 'ger-m4',
    number: 4,
    weekLabel: 'Sandberg §13–14 · Wilson Ch. 4',
    shortTitle: 'Adjectives & Adverbs',
    title: 'Adjectives, Adverbs & Dual-Role Traps',
    problemIds: ['ger-m4-p1', 'ger-m4-p2', 'ger-m4-p3', 'ger-m4-p4', 'ger-m4-p5'],
    trapIds: ['ger-m4-t1', 'ger-m4-t2'],
  },
  {
    id: 'ger-m5',
    number: 5,
    weekLabel: 'Wilson Ch. 5',
    shortTitle: 'Prepositions & Cases',
    title: 'Prepositions, Contractions & Case Shortcuts',
    problemIds: ['ger-m5-p1', 'ger-m5-p2', 'ger-m5-p3', 'ger-m5-p4', 'ger-m5-p5'],
    trapIds: ['ger-m5-t1', 'ger-m5-t2'],
  },
  {
    id: 'ger-m6',
    number: 6,
    weekLabel: 'Wilson Ch. 13, 19–20 · Sandberg §22–34',
    shortTitle: 'Prefixes & Modals',
    title: 'Verb Prefixes, Modals & zu-Infinitives',
    problemIds: ['ger-m6-p1', 'ger-m6-p2', 'ger-m6-p3', 'ger-m6-p4', 'ger-m6-p5'],
    trapIds: ['ger-m6-t1', 'ger-m6-t2'],
  },
  {
    id: 'ger-m7',
    number: 7,
    weekLabel: 'Wilson Ch. 14–15 · Sandberg §16–48',
    shortTitle: 'Past Tenses',
    title: 'Past Tenses (Präteritum, Perfekt & Plusquamperfekt)',
    problemIds: ['ger-m7-p1', 'ger-m7-p2', 'ger-m7-p3', 'ger-m7-p4', 'ger-m7-p5'],
    trapIds: ['ger-m7-t1', 'ger-m7-t2'],
  },
  {
    id: 'ger-m8',
    number: 8,
    weekLabel: 'Wilson Ch. 21–25, 35 · Sandberg §31–43',
    shortTitle: 'Clauses & Relatives',
    title: 'Coordinating, Subordinating & Relative Clauses',
    problemIds: ['ger-m8-p1', 'ger-m8-p2', 'ger-m8-p3', 'ger-m8-p4', 'ger-m8-p5'],
    trapIds: ['ger-m8-t1', 'ger-m8-t2'],
  },
  {
    id: 'ger-m9',
    number: 9,
    weekLabel: 'Wilson Ch. 12, 26, 33, 36 · Sandberg §44–51',
    shortTitle: 'Reflexives & Traps',
    title: 'Reflexives, da-/wo- Compounds & Troublesome Words',
    problemIds: ['ger-m9-p1', 'ger-m9-p2', 'ger-m9-p3', 'ger-m9-p4', 'ger-m9-p5'],
    trapIds: ['ger-m9-t1', 'ger-m9-t2'],
  },
  {
    id: 'ger-m10',
    number: 10,
    weekLabel: 'Wilson Ch. 27 · Sandberg §60–61',
    shortTitle: 'Overloaded Adjectives',
    title: 'The Overloaded Adjective (Extended Participial) Construction',
    problemIds: ['ger-m10-p1', 'ger-m10-p2', 'ger-m10-p3', 'ger-m10-p4', 'ger-m10-p5'],
    trapIds: ['ger-m10-t1', 'ger-m10-t2'],
  },
  {
    id: 'ger-m11',
    number: 11,
    weekLabel: 'Wilson Ch. 28–29 · Sandberg §62–68, §80',
    shortTitle: 'Passive & werden',
    title: 'The Passive Voice & All Four Uses of werden',
    problemIds: ['ger-m11-p1', 'ger-m11-p2', 'ger-m11-p3', 'ger-m11-p4', 'ger-m11-p5'],
    trapIds: ['ger-m11-t1', 'ger-m11-t2'],
  },
  {
    id: 'ger-m12',
    number: 12,
    weekLabel: 'Wilson Ch. 30–32 · Sandberg §69–79',
    shortTitle: 'Konjunktiv & Freud',
    title: 'Subjunctive I & II (Konjunktiv), Indirect Discourse & Reading Freud',
    problemIds: ['ger-m12-p1', 'ger-m12-p2', 'ger-m12-p3', 'ger-m12-p4', 'ger-m12-p5'],
    trapIds: ['ger-m12-t1', 'ger-m12-t2'],
  },
];

export const GERMAN_READING_TOTAL_ITEMS = GERMAN_READING_PLANNER_MODULES.reduce(
  (sum, m) => sum + m.problemIds.length + m.trapIds.length,
  0
);

export type MathCatalogCourseId = MathCourseId;

const MATH_PLANNER_MODULES_BY_COURSE: Record<
  MathCatalogCourseId,
  readonly MathPlannerModuleMeta[]
> = {
  probability: PROBABILITY_PLANNER_MODULES,
  'signals-systems': SIGNALS_PLANNER_MODULES,
  'linear-algebra': LINALG_PLANNER_MODULES,
  'engineering-math': ENG_MATH_PLANNER_MODULES,
  ieee754: IEEE754_PLANNER_MODULES,
  microprocessor: MICROPROCESSOR_PLANNER_MODULES,
  'german-reading': GERMAN_READING_PLANNER_MODULES,
};

export function getMathPlannerModules(
  courseId: MathCatalogCourseId
): readonly MathPlannerModuleMeta[] {
  return MATH_PLANNER_MODULES_BY_COURSE[courseId];
}

export function getMathPlannerModuleById(
  courseId: MathCatalogCourseId,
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

export const LINALG_CURATED_ITEM_ID_SET: ReadonlySet<string> = new Set(
  LINALG_PLANNER_MODULES.flatMap((m) => [...m.problemIds, ...m.trapIds])
);

export const IEEE754_CURATED_ITEM_ID_SET: ReadonlySet<string> = new Set(
  IEEE754_PLANNER_MODULES.flatMap((m) => [...m.problemIds, ...m.trapIds])
);

export const MICROPROCESSOR_CURATED_ITEM_ID_SET: ReadonlySet<string> = new Set(
  MICROPROCESSOR_PLANNER_MODULES.flatMap((m) => [...m.problemIds, ...m.trapIds])
);

export const ENG_MATH_CURATED_ITEM_ID_SET: ReadonlySet<string> = new Set(
  ENG_MATH_PLANNER_MODULES.flatMap((m) => [...m.problemIds, ...m.trapIds])
);

export const GERMAN_READING_CURATED_ITEM_ID_SET: ReadonlySet<string> = new Set(
  GERMAN_READING_PLANNER_MODULES.flatMap((m) => [...m.problemIds, ...m.trapIds])
);

const MATH_CURATED_ITEM_ID_SET_BY_COURSE: Record<
  MathCatalogCourseId,
  ReadonlySet<string>
> = {
  probability: PROBABILITY_CURATED_ITEM_ID_SET,
  'signals-systems': SIGNALS_CURATED_ITEM_ID_SET,
  'linear-algebra': LINALG_CURATED_ITEM_ID_SET,
  'engineering-math': ENG_MATH_CURATED_ITEM_ID_SET,
  ieee754: IEEE754_CURATED_ITEM_ID_SET,
  microprocessor: MICROPROCESSOR_CURATED_ITEM_ID_SET,
  'german-reading': GERMAN_READING_CURATED_ITEM_ID_SET,
};

export function getMathCuratedItemIdSet(
  courseId: MathCatalogCourseId
): ReadonlySet<string> {
  return MATH_CURATED_ITEM_ID_SET_BY_COURSE[courseId];
}

const MATH_MODULE_ID_SET_BY_COURSE: Record<
  MathCatalogCourseId,
  ReadonlySet<string>
> = {
  probability: new Set(PROBABILITY_MODULE_IDS),
  'signals-systems': new Set(SIGNALS_MODULE_IDS),
  'linear-algebra': new Set(LINALG_MODULE_IDS),
  'engineering-math': new Set(ENG_MATH_MODULE_IDS),
  ieee754: new Set(IEEE754_MODULE_IDS),
  microprocessor: new Set(MICROPROCESSOR_MODULE_IDS),
  'german-reading': new Set(GERMAN_READING_MODULE_IDS),
};

export function getMathModuleIdSet(courseId: MathCatalogCourseId): ReadonlySet<string> {
  return MATH_MODULE_ID_SET_BY_COURSE[courseId];
}

export function getMathCourseTotalItems(courseId: MathCatalogCourseId): number {
  return MATH_CURATED_ITEM_ID_SET_BY_COURSE[courseId].size;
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
 * Lightweight Cram availability check that avoids pulling all 4 heavy MathCramPacks
 * into Home / navigation chunks.
 */
export function hasMathCramPack(courseId: string): courseId is MathCatalogCourseId {
  return MATH_CRAM_COURSE_IDS.has(courseId as MathCatalogCourseId);
}

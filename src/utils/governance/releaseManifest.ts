import {
  CATALOG_MATH_COURSE_IDS,
  COURSE_CATALOG,
  getCourseById,
  getMathPlannerModules,
  IEEE754_PLANNER_MODULES,
  IEEE754_TOTAL_ITEMS,
  LINALG_PLANNER_MODULES,
  LINALG_TOTAL_ITEMS,
  MICROPROCESSOR_PLANNER_MODULES,
  MICROPROCESSOR_TOTAL_ITEMS,
  PROBABILITY_PLANNER_MODULES,
  PROBABILITY_TOTAL_ITEMS,
  SIGNALS_PLANNER_MODULES,
  SIGNALS_TOTAL_ITEMS,
} from '../../data/courseCatalog.ts';
import { CURRICULUM_VERSION, CURRICULUM_VERSION_LABEL } from '../../data/curriculumManifest.ts';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course.ts';
import type { PlannerState } from '../../types/workbench.ts';

export const WORKBENCH_APP_VERSION = '2.14.0';
export const WORKBENCH_SCHEMA_VERSION = CURRICULUM_VERSION;
export const WORKBENCH_RELEASE_DATE = '2026-12-14';

export interface CourseReleaseFingerprint {
  readonly unitCount: number;
  readonly curatedItemCount: number;
}

export interface CourseReleaseSpec {
  readonly courseId: CourseId;
  readonly contentRevision: number;
  readonly versionTag: string;
  readonly updatedAt: string;
  readonly unitCount: number;
  readonly curatedItemCount: number;
  /**
   * Declared release counts checked by `npm run doctor` against live curriculum/bank totals.
   * When an AI or human developer adds lessons, modules, or problems, doctor fails with exact
   * remediation instructions until contentRevision, releaseSnapshot, and RELEASE_CHANGELOG are updated.
   */
  readonly releaseSnapshot: CourseReleaseFingerprint;
  readonly headline: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly expectedPlannerUnitCount?: number;
}

export interface ReleaseChangelogEntry {
  readonly version: string;
  readonly date: string;
  readonly title: string;
  readonly scope: 'platform' | CourseId;
  readonly changes: readonly string[];
}

export type SeenCourseRevisions = Partial<Record<CourseId, number>>;

export interface PendingCourseUpdateNotice {
  readonly id: string;
  readonly courseId: CourseId;
  readonly fromRevision: number;
  readonly toRevision: number;
  readonly versionTag: string;
  readonly title: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly requiresPlannerSync: boolean;
  readonly missingUnitCount: number;
}

export const COURSE_RELEASE_MANIFEST: Readonly<Record<CourseId, CourseReleaseSpec>> = {
  rust: {
    courseId: 'rust',
    contentRevision: CURRICULUM_VERSION,
    versionTag: `v${CURRICULUM_VERSION}`,
    updatedAt: '2026-12-03',
    unitCount: DEFAULT_LESSONS.length,
    curatedItemCount: 260,
    releaseSnapshot: {
      unitCount: 14,
      curatedItemCount: 260,
    },
    headline: `Rust Language ${CURRICULUM_VERSION_LABEL}`,
    summary:
      '14-lesson compiler-verified Rust track with mandatory mastery gates, cumulative synthesis exams, and a 260-item partitioned problem bank.',
    highlights: [
      '14 rustc-verified lessons across Core Types, Ops & Bits, and IEEE 754 bridges',
      'Mandatory Mastery Gates with offline-solvable drills and Predict recall',
      'Dedicated cloud-synced personal problem bank and code drafts',
    ],
    expectedPlannerUnitCount: DEFAULT_LESSONS.length,
  },
  ieee754: {
    courseId: 'ieee754',
    contentRevision: 5,
    versionTag: 'v5 · Pure Math + FP8 Design & Decoder Flowchart',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: IEEE754_PLANNER_MODULES.length,
    curatedItemCount: IEEE754_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 4,
      curatedItemCount: 22,
    },
    headline: 'IEEE Std 754-2019 v3: Pure Mathematical Floating-Point Concepts & 1-Day Cram Studio',
    summary:
      'Rebuilt as a pure mathematical concepts track (zero coding editor): 4 modules, 20 KaTeX formulas, 20 curated problems & traps, interactive bit-representation visualizers, and a full procedural 1-Day Cram Studio.',
    highlights: [
      'Pure mathematical track: bit encoding, bias, exactness, subnormals, ULP, machine epsilon, rounding ties-to-even, ±∞, NaN, and decimal formats',
      'Interactive IEEE 754 Bit-Flipper & Subnormal labs with zero code snippets',
      'Full procedural 1-Day Exam Cram Studio: 5-stage survival spine, decision tree, dynamic Quick-ID Blitz, and infinite parameterized practice',
    ],
    expectedPlannerUnitCount: IEEE754_PLANNER_MODULES.length,
  },
  probability: {
    courseId: 'probability',
    contentRevision: 6,
    versionTag: 'v6 · Weeks 1–14 + Bayes Tree & Markov Graph Labs',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: PROBABILITY_PLANNER_MODULES.length,
    curatedItemCount: PROBABILITY_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 10,
      curatedItemCount: 65,
    },
    headline: 'Probability & Stochastics v4: 1-Day Exam Cram Studio & 8h Survival Spine',
    summary:
      '62 curated items across 10 modules (Weeks 1–14), 10 interactive SVG visualizers, plus the 1-Day Exam Cram Studio (5-stage 8h survival spine, 15-leaf classification decision tree, and cross-module no-hints mock exam).',
    highlights: [
      '1-Day Cram Studio: 5-stage 8h Survival Spine with curated anchor problems, traps & exam formulas',
      '15-Leaf Decision Tree: Interactive classification wizard mapping word problems to the exact distribution or rule',
      'No-Hints Mock Exam: Cross-module timed exam readiness simulator with post-exam breakdown',
      'Full 10-Visualizer Lab: Dedicated interactive SVG visualizers for every module M1–M10 including Discrete PMF/CDF',
    ],
    expectedPlannerUnitCount: PROBABILITY_PLANNER_MODULES.length,
  },
  'linear-algebra': {
    courseId: 'linear-algebra',
    contentRevision: 3,
    versionTag: 'v3 · VMLS Ch. 1–16 + Ridge & KKT Diagram Labs',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: LINALG_PLANNER_MODULES.length,
    curatedItemCount: LINALG_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 10,
      curatedItemCount: 54,
    },
    headline: 'Linear Algebra (VMLS) v1: Vectors to KKT + 1-Day Exam Cram Studio',
    summary:
      '52 curated items across 10 VMLS modules (Ch. 1–16), 50 KaTeX formulas, 4 interactive SVG labs (Vector Geometry, 2D Map/SIRD Dynamics, LS/Pareto Regularization, CLS/KKT Tangency), and a full 1-Day Exam Cram Studio.',
    highlights: [
      'Full VMLS Curriculum: Vectors, Linear/Affine/Taylor, Norms & Correlation, Incidence & Toeplitz, Jacobians, Leslie/SIRD, Least Squares & QR, Fitting/ROC, Regularization & KKT',
      '4 Interactive Visual Labs: Vector Angle/Projection, 2D Map & SIRD Epidemic LDS, Tikhonov Pareto Trade-Off, and CLS/Least Norm KKT Geometry',
      '1-Day Exam Cram Studio: 5-stage 8h Survival Spine, 10-leaf VMLS Method Finder, 18-item Disguised Blitz & Timed No-Hints Mock Exam',
    ],
    expectedPlannerUnitCount: LINALG_PLANNER_MODULES.length,
  },
  'signals-systems': {
    courseId: 'signals-systems',
    contentRevision: 4,
    versionTag: 'v4 · Lectures 01–11 + DF-II, Pole-Zero & ADC Labs',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: SIGNALS_PLANNER_MODULES.length,
    curatedItemCount: SIGNALS_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 11,
      curatedItemCount: 68,
    },
    headline: 'Signals & Systems v2: Complex DFT, s-Plane, Asymptotic Bode & Spectral Replicas',
    summary:
      'Upgraded to 65 curated items, 58 KaTeX formulas, and 8 interactive labs including Log-Frequency Asymptotic Bode, s/z-Plane ROC strips & annuli, spectral-replica folding, Rect vs. Hann FFT windowing, and Signals-exclusive Scratch tools.',
    highlights: [
      'Complex/Phasor Engine: Enter rectangular (-2 + 2j), polar (2.828∠135°), or Euler forms in lab & scratchpad',
      'New Visualizers: Laplace s-Plane Pole/ROC & Damping Explorer (M7) and CTFT Pulse ↔ Sinc Duality (M10)',
      'Upgraded Labs: ADC quantization staircase, z-Plane × poles + ROC toggle, CT convolution & editable DFT inputs',
      'Curriculum Depth: Second-order damping ratio ζ, Bode dB roll-off, complex DFT bin & zero-padded FFT convolution',
    ],
    expectedPlannerUnitCount: SIGNALS_PLANNER_MODULES.length,
  },
  microprocessor: {
    courseId: 'microprocessor',
    contentRevision: 4,
    versionTag: 'v4 · EL3012 Ch. 01–13 + RTOS Architecture & FSM Labs',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: MICROPROCESSOR_PLANNER_MODULES.length,
    curatedItemCount: MICROPROCESSOR_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 8,
      curatedItemCount: 45,
    },
    headline: 'Microprocessor Systems (EL3012) v1: ESP32, ATmega328 & FreeRTOS + 1-Day Cram',
    summary:
      '40 curated exam items across 8 modules (Ch. 01–13), 24 formulas, 3 interactive hardware/RTOS visualizers (GPIO Register Lab, ADC/Timer Prescaler Lab, FreeRTOS Utilization Lab), Register Bitmask Foundation Lab, and a full 1-Day Exam Cram Studio.',
    highlights: [
      'Grounded in real EL3012 UTS/UAS exams: DDRx/PORTx/PINx, BJT relay + flyback sizing, 7-segment LEDs, Flash ADC & R-2R DAC',
      'ESP32 80 MHz timer prescaler, 4× quadrature encoders, UART 8N1/8E1 framing, SPI/I²C bus trade-offs',
      'Bilinear Transform digital filter discretization, Extended FSM debouncing, and FreeRTOS RMS/Hyperperiod/Mutex synchronization',
    ],
    expectedPlannerUnitCount: MICROPROCESSOR_PLANNER_MODULES.length,
  },
};

export const RELEASE_CHANGELOG: readonly ReleaseChangelogEntry[] = [
  {
    version: '2.14.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'Signal-Flow & Structural Diagram Evaluator (kind: "diagram") + Procedural Design Variations',
    scope: 'platform',
    changes: [
      'Built deterministic 0ms Signal-Flow & Structural Diagram Evaluator (signalFlowEvaluator.ts) + SVG DiagramWorkbenchForm for Direct Form II impulse-response verification, z-Plane conjugate pole-zero filter placement, and symmetric KKT block-matrix assembly',
      'Shipped 3 flagship Structural Diagram labs: Signals Canonical Direct Form II (sns-m3-p4), z-Plane Resonator Filter (sns-m4-p4), and Linear Algebra KKT Block Assembler (la-m10-p5)',
      'Added seeded procedural Design Lab spec generators (proceduralDesignGenerators.ts) wired into MathLab variation drilling for infinite fresh ESP32 Timer, Relay BJT, ADC Frontend, and Ridge Pareto specs',
    ],
  },
  {
    version: '2.13.0',
    date: WORKBENCH_RELEASE_DATE,
    title: '6-Course Design & Flowchart Parity (Bayes Tree, Markov Graph, FreeRTOS & Rust Labs)',
    scope: 'platform',
    changes: [
      'Added Interactive 2-Stage Bayes Event-Tree Builder (prob-m1-p4), 4-State Augmented Markov Chain Graph (prob-m10-p6), and FreeRTOS Priority/Drift/Mutex Architecture Lab (mp-m8-p4)',
      'Added shared RustDesignFlowchartTab modality adapter inside MasteryView with Lesson 6 `as`-Cast Flowchart, Lesson 8 Short-Circuit Launch-Gate Flowchart, and Lesson 10 Packed u16 Telemetry Bitfield Designer',
      'Achieved 100% 6-course parity for deterministic 0ms Design & Flowchart synthesis labs across Rust, IEEE 754, Probability, Linear Algebra, Signals & Systems, and Microprocessor Systems',
    ],
  },
  {
    version: '2.12.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'Interactive Flowchart / FSM Builder & Trace Simulator (4 Flagship Labs)',
    scope: 'platform',
    changes: [
      'Built pure 0ms Flowchart & Extended FSM Trace Simulator (kind: "flowchart") with cycle/dead-end detection, state-count budgets, and counter-guard thresholds',
      'Built SVG FlowchartBuilderForm reusing Bezier/self-loop primitives plus a live step-through Trace Debugger',
      'Shipped 4 flagship Flowchart & FSM labs: EL3012 4-State Switch Debouncer (mp-m7-p4), 20% Duty Extended FSM (mp-m7-p5), IEEE 754 Binary32 Classifier Flowchart (ieee-m4-p4), and Probability Discrete Distribution Tree (prob-m3-p5)',
    ],
  },
  {
    version: '2.11.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'Parametric Engineering Design Engine & 5 Flagship Design Labs',
    scope: 'platform',
    changes: [
      'Added deterministic 0ms Parametric Engineering Design Engine (kind: "design") with itemized constraint checklists, live physical readouts, and non-unique solution grading',
      'Shipped 5 flagship Design Labs across 4 courses: EL3012 12 V Relay BJT Driver (mp-m3-p4), ESP32 25 ms Hardware Timer (P, N_alarm) (mp-m5-p4), IEEE 754 Custom FP8 Bit-Budget (ieee-m2-p4), Signals Anti-Aliasing & PCM Frontend (sns-m6-p5), and Linear Algebra Ridge Pareto Tuner (la-m9-p4)',
      'Extended Curriculum Doctor solvability audits to verify both canonical passing designs and canonical flawed attempts automatically',
    ],
  },
  {
    version: '2.10.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'Pure Mathematical IEEE 754 Course & Dynamic Procedural Rust Engine',
    scope: 'platform',
    changes: [
      'Rebuilt IEEE Std 754-2019 as a pure mathematical concepts course (labMode: math, zero coding editor or Rust snippets) with 4 modules, 20 KaTeX formulas, 20 curated problems & traps, procedural problem generation, and a full 5-stage 1-Day Exam Cram Studio',
      'Built an instant 0ms Procedural Rust Engine across all 14 Rust lessons: mastery-calibrated dynamic Concept Briefs with live re-parameterizable Rust traces, instant procedural Predict-rustc variations, and instant procedural Coding Drills & Fix-the-Bug challenges',
      'Expanded procedural practice, non-spoiling dynamic concept briefs, and dynamic Blitz/Diagnostic/Surgical Recall modals across all active mathematical tracks',
    ],
  },
  {
    version: '2.9.0',
    date: '2026-12-10',
    title: '2-Step Signal Ops Lab & 15-Stage Guided 1-Day Cram Intuition Overhaul',
    scope: 'platform',
    changes: [
      'Rebuilt SignalOpsVisualizer (x(at - b)) as a 2-step Shift-then-Scale progression on an unclipped wide axis with directional shift/scale arrows, 1-click question presets, and a Wrong-Order Trap overlay',
      'Added Core Intuition & How-to-Read-This-Graph primers and aligned default visualizers across all 15 Guided 1-Day Cram Stage Lessons (Probability, Signals & Systems, and Linear Algebra)',
      'Added de-meaned correlation ρ(ã, b̃) and Orthogonal Trap preset to Linear Algebra VectorGeometryLab, explicit color legends across math visualizers, and default-open sandboxes in MathProblemLab',
    ],
  },
  {
    version: '2.8.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'Linear Algebra (VMLS) Interactive Course & 1-Day Exam Cram Studio',
    scope: 'linear-algebra',
    changes: [
      'Launched Linear Algebra (EE-ALIN · Boyd & Vandenberghe VMLS Ch. 1–16) with 10 modules, 32 worked problems, 20 exam-trap rapid checks (52 curated items), and 50 curated KaTeX formulas',
      'Built 4 lazy-loaded interactive SVG labs: Vector Angle/Projection/Cauchy-Schwarz, 2D Linear Map & SIRD Epidemic Dynamics, Least Squares & Tikhonov Pareto Curve, and Constrained LS / Least Norm / KKT Geometry',
      'Added Linear Algebra 1-Day Exam Cram Studio with 5-stage 8h Survival Spine, 10-leaf VMLS Method Finder, 4 Guided Stage Lessons, 18-item Disguised Blitz, and Timed Mock Exam',
    ],
  },
  {
    version: '2.7.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'Probability 1-Day Exam Cram Studio & Multi-Course Planner Backup Parity',
    scope: 'platform',
    changes: [
      'Added Probability 1-Day Exam Cram Studio (1-Day tab) with a 5-stage 8h Survival Spine, 15-leaf Distribution Decision Tree, and cross-module No-Hints Mock Exam',
      'Added 1-Day Cram · 9h study planner pace preset (up to 600m/day) with 7-day schedules and full multi-course backup/import/reconciliation parity across Rust, IEEE 754, Probability, and Signals & Systems',
      'Strengthened doctor freshness & governance audits across README.md, AGENTS.md, and multi-course planner snapshots',
    ],
  },
  {
    version: '2.6.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'App Architecture, Complex Signals Engine & Curriculum Hardening',
    scope: 'platform',
    changes: [
      'Eliminated eager mastery-problem-bank bundle bleed from the initial HTML preload and lazy-loaded runtime governance diagnostics',
      'Normalized multi-course backup/import/reset, Strict Lock-In across courses & modules, URL popstate sync, and Midterm/Final synthesis + spaced-review blocks in Study Planner',
      'Added complex/phasor evaluator & verifier, implicit multiplication, postfix factorials, Acklam phi_inv, and Signals-aware Scratchpad',
      'Built 3 new visualizers (Discrete PMF/CDF, Laplace s-Plane/ROC, CTFT Sinc Duality), upgraded ADC/z-Plane/Convolution/DFT labs, and expanded Probability (62 items) & Signals (60 items)',
    ],
  },
  {
    version: '2.5.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'Signals & Systems Interactive Course Launch (Lectures 01–11)',
    scope: 'signals-systems',
    changes: [
      'Launched Signals & Systems (EE-SNS) with 11 modules, 33 worked problems, 22 exam-trap rapid checks (55 curated items), and 100% curated KaTeX coverage across 55 formulas',
      'Built 6 interactive SVG visualizers: Signal Shift/Scale & Even-Odd, z-Plane Pole-Zero & Impulse Modes, ADC Nyquist Aliasing & PCM Quantizer, Flip-and-Slide Convolution, Fourier Gibbs/RC Filter, and 4-Point DFT/FFT Speedup Explorer',
      'Generalized Math Workbench, partitioned Problem Bank, Study Planner, URL routing, and Firestore cloud sync across both Probability and Signals & Systems',
    ],
  },
  {
    version: '2.4.0',
    date: WORKBENCH_RELEASE_DATE,
    title: 'Meta-Governance, Runtime Integrity & Release Reconciliation',
    scope: 'platform',
    changes: [
      'Added unified multi-course release manifest and returning-learner update detection',
      'Added live browser runtime integrity diagnostics for curriculum, Problem Bank, KaTeX, and storage hygiene',
      'Added Firestore-backed Maintainer Console (/governance/runtime) for maintenance notices, feature flags, and course lifecycle controls',
    ],
  },
  {
    version: '2.3.0',
    date: '2026-12-05',
    title: 'Probability & Stochastics Full Semester Expansion (Weeks 7–14)',
    scope: 'probability',
    changes: [
      'Added Modules 7–10 (Derived RVs, Random Vectors/MMSE, LLN/CLT, Markov Chains) bringing Probability to 10 modules and 59 curated items',
      'Built 4 interactive visualizers: Conditional Expectation Tower, Linear MMSE Predictor, CLT Sampling Explorer, and Markov Pⁿ Explorer',
      'Completed 100% KaTeX formula override coverage across all 10 Probability modules',
    ],
  },
  {
    version: '2.2.0',
    date: '2026-12-04',
    title: 'Dedicated Course Problem Banks & Per-Course Cloud Isolation',
    scope: 'platform',
    changes: [
      'Unified Rust (260), IEEE 754 (64), and Probability (59) into strictly partitioned Problem Banks',
      'Added custom problem authoring, editing, deletion tombstones, and per-course Firestore progress documents',
      'Added course-aware Study Plan & Calendar scheduling across all active tracks',
    ],
  },
  {
    version: '2.1.0',
    date: '2026-12-03',
    title: 'Rust Curriculum v4 Mandatory Mastery Gates',
    scope: 'rust',
    changes: [
      'Introduced Mandatory Deep Mastery Gates and Cumulative 1..K Synthesis progression across Lessons 1–14',
      'Added automated curriculum v2/v3 -> v4 migration with stale-task reconciliation',
    ],
  },
];

export function getCurrentSeenCourseRevisions(): SeenCourseRevisions {
  const result: SeenCourseRevisions = {};
  for (const course of COURSE_CATALOG) {
    result[course.id] = COURSE_RELEASE_MANIFEST[course.id].contentRevision;
  }
  return result;
}

export function sanitizeSeenCourseRevisions(raw: unknown): SeenCourseRevisions {
  if (!raw || typeof raw !== 'object') return {};
  const record = raw as Record<string, unknown>;
  const cleaned: SeenCourseRevisions = {};
  for (const course of COURSE_CATALOG) {
    const val = record[course.id];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 100) {
      cleaned[course.id] = Math.trunc(val);
    }
  }
  return cleaned;
}

export interface PendingUpdateDetectionInput {
  seenRevisions: SeenCourseRevisions;
  hasStoredSeenRevisions: boolean;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  linalgProgress?: MathCourseProgress;
  ieee754Progress?: MathCourseProgress;
  plannerState: Pick<PlannerState, 'blocks'>;
  rustCompletedCount: number;
  ieeeCompletedCount?: number;
}

/**
 * Pure detector that surfaces concise, actionable course content updates ONLY to
 * returning learners whose local state predates newly released modules/revisions.
 * Brand-new learners start at the latest revisions with zero update banners.
 */
export function detectPendingLearnerUpdates(
  input: PendingUpdateDetectionInput
): PendingCourseUpdateNotice[] {
  const notices: PendingCourseUpdateNotice[] = [];

  const resolvedProgress: Partial<Record<MathCourseId, MathCourseProgress>> = {
    ...input.mathProgressByCourse,
    ...(input.probabilityProgress && !input.mathProgressByCourse?.probability
      ? { probability: input.probabilityProgress }
      : {}),
    ...(input.signalsProgress && !input.mathProgressByCourse?.['signals-systems']
      ? { 'signals-systems': input.signalsProgress }
      : {}),
    ...(input.linalgProgress && !input.mathProgressByCourse?.['linear-algebra']
      ? { 'linear-algebra': input.linalgProgress }
      : {}),
    ...(input.ieee754Progress && !input.mathProgressByCourse?.ieee754
      ? { ieee754: input.ieee754Progress }
      : {}),
  };

  const mathTracks = CATALOG_MATH_COURSE_IDS.map((courseId) => ({
    courseId,
    progress: resolvedProgress[courseId],
    expectedModules: getMathPlannerModules(courseId).length,
    label: getCourseById(courseId).shortTitle,
  }));

  for (const track of mathTracks) {
    const spec = COURSE_RELEASE_MANIFEST[track.courseId];
    const courseBlocks = input.plannerState.blocks.filter((b) => b.courseId === track.courseId);
    const scheduledUnitIds = new Set(
      courseBlocks
        .map((b) => b.moduleId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    );
    const hasPriorActivity =
      (track.progress?.completedProblemIds.length ?? 0) > 0 ||
      (track.progress?.passedTrapIds.length ?? 0) > 0 ||
      Object.keys(track.progress?.attemptsByItemId ?? {}).length > 0 ||
      courseBlocks.length > 0;

    const plannerMissingModules =
      courseBlocks.length > 0 &&
      scheduledUnitIds.size > 0 &&
      scheduledUnitIds.size < track.expectedModules
        ? track.expectedModules - scheduledUnitIds.size
        : 0;

    const recordedRev = input.seenRevisions[track.courseId];
    const revOutdated =
      typeof recordedRev === 'number'
        ? recordedRev > 0 && recordedRev < spec.contentRevision
        : !input.hasStoredSeenRevisions && hasPriorActivity && plannerMissingModules > 0;

    if (revOutdated || plannerMissingModules > 0) {
      const fromRev = typeof recordedRev === 'number' ? recordedRev : 1;
      notices.push({
        id: `update-${track.courseId}-r${spec.contentRevision}`,
        courseId: track.courseId,
        fromRevision: fromRev,
        toRevision: spec.contentRevision,
        versionTag: spec.versionTag,
        title: spec.headline,
        summary:
          plannerMissingModules > 0
            ? `${plannerMissingModules} new ${track.label} module${plannerMissingModules === 1 ? '' : 's'} can be added to your Study Plan without losing existing completions.`
            : spec.summary,
        highlights: spec.highlights,
        requiresPlannerSync: plannerMissingModules > 0,
        missingUnitCount: plannerMissingModules,
      });
    }
  }

  // Generic check for code-lab courses if a returning learner's seen revision lags behind
  for (const courseId of ['rust'] as const) {
    const spec = COURSE_RELEASE_MANIFEST[courseId];
    const seenRev = input.seenRevisions[courseId];
    if (typeof seenRev === 'number' && seenRev > 0 && seenRev < spec.contentRevision) {
      notices.push({
        id: `update-${courseId}-r${spec.contentRevision}`,
        courseId,
        fromRevision: seenRev,
        toRevision: spec.contentRevision,
        versionTag: spec.versionTag,
        title: spec.headline,
        summary: spec.summary,
        highlights: spec.highlights,
        requiresPlannerSync: false,
        missingUnitCount: 0,
      });
    }
  }

  return notices;
}

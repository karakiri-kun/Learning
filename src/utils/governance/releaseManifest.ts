import {
  CATALOG_MATH_COURSE_IDS,
  COURSE_CATALOG,
  ENG_MATH_PLANNER_MODULES,
  ENG_MATH_TOTAL_ITEMS,
  GERMAN_READING_PLANNER_MODULES,
  GERMAN_READING_TOTAL_ITEMS,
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
import { TOTAL_LESSONS_META } from '../../data/lessonMetaIndex.ts';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course.ts';
import type { PlannerState } from '../../types/workbench.ts';
import { RELEASE_CHANGELOG, type ReleaseChangelogEntry } from './releaseChangelog.ts';

export { RELEASE_CHANGELOG, type ReleaseChangelogEntry };

export const WORKBENCH_APP_VERSION = '2.19.0';
export const WORKBENCH_SCHEMA_VERSION = CURRICULUM_VERSION;
export const WORKBENCH_RELEASE_DATE = '2026-12-23';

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
    unitCount: TOTAL_LESSONS_META,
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
    expectedPlannerUnitCount: TOTAL_LESSONS_META,
  },
  ieee754: {
    courseId: 'ieee754',
    contentRevision: 6,
    versionTag: 'v2.17.0',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: IEEE754_PLANNER_MODULES.length,
    curatedItemCount: IEEE754_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 10,
      curatedItemCount: 54,
    },
    headline: 'IEEE Std 754-2019 Complete: 10 Modules (Clauses 3–11) & 54 Curated Items',
    summary:
      'Expanded pure-math IEEE Std 754-2019 track from 4 to 10 modules (50 KaTeX formulas, 54 curated items) covering NaN payloads & totalOrder, FMA/remainder/Pmin, sticky exceptions, DPD decimal cohorts, 2019 augmented arithmetic & min/max, and Clause 10–11 reproducibility.',
    highlights: [
      'Clauses 3–11 complete across 10 modules (54 curated items, 50 KaTeX formulas) with zero Rust/coding prerequisites',
      'New labs for Clause 9.6 minimum/minimumNumber decision flowchart (ieee-m9-p4) and Clause 11 Reproducibility Design Profile (ieee-m10-p4)',
      'Expanded 1-Day Cram Studio with 6 new procedural concept families (16 total), 2 new Blitz templates, and cross-course callbacks to Microprocessor & Linear Algebra',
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
    contentRevision: 5,
    versionTag: 'v5 · EL3012 Ch. 01–13 + Wireless IoT, ULP & Concept/Impl Blueprint',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: MICROPROCESSOR_PLANNER_MODULES.length,
    curatedItemCount: MICROPROCESSOR_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 9,
      curatedItemCount: 62,
    },
    headline: 'Microprocessor Systems (EL3012) v5: ESP32 SoC, Hardware I/O, Wireless IoT & FreeRTOS',
    summary:
      '62 curated exam items across 9 modules (Ch. 01–13 + Wireless/ULP IoT), 27 formulas, 4 interactive hardware/RTOS/SoC visualizers, 3 new blueprint flagship labs (10 V divider/4 V LED, Pulse/Architecture flowchart, Wireless IoT node), Recall-Only Signals callbacks, and 23 procedural families.',
    highlights: [
      'Added full conceptual & implementation blueprint coverage: Intel/RPi/ESP32 tiers, Dual-Core LX6 & ULP, Embedded C loop, GPIO 34–39 pull-ups, 28 mA sink limits, 11 dB ADC attenuation, DAC LPF, EXTI/PCNT, MOSFET I²C shifters & RS-485',
      'Launched Module 9 (Wireless IoT & Software Architectures: BLE, Wi-Fi STA/AP, HTTP Client/Server, NVS config, ULP deep-sleep I_avg) + interactive ESP32 SoC Block Diagram & Duty-Cycle Visualizer',
      'Added 3 flagship blueprint labs (mp-m3-p5, mp-m5-p5, mp-m9-p4), 5 procedural concept families, 4 Blitz templates, and Recall-Only Signals ↔ Microprocessor callbacks',
    ],
    expectedPlannerUnitCount: MICROPROCESSOR_PLANNER_MODULES.length,
  },
  'engineering-math': {
    courseId: 'engineering-math',
    contentRevision: 1,
    versionTag: 'v1.0.0',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: ENG_MATH_PLANNER_MODULES.length,
    curatedItemCount: ENG_MATH_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 12,
      curatedItemCount: 62,
    },
    headline: 'Engineering Mathematics IA (MA2072): Kreyszig Ch. 7–10, Anton & Vector Calculus',
    summary:
      '62 curated exam items across 12 modules (Elementary Linear Algebra + Vector Calculus), 48 KaTeX formulas, 5 interactive SVG visualizers, Row-Ops Foundation Lab, 2 Flagship Synthesis Labs, Recall-Only Cross-Course Callbacks, and a full 1-Day Exam Cram Studio.',
    highlights: [
      'Elementary Linear Algebra (M1–M6): OBE/RREF consistency, determinant scaling, Rank–Nullity, weighted RHKD inner products, and diagonalization (with em-m6-p4 Design Matrix Lab)',
      'Vector Calculus (M7–M12): scalar/vector fields, gradient & curl, conservative potentials, Jacobians & curvilinear integrals, and Green/Gauss/Stokes theorems (with em-m12-p4 Flowchart)',
      'Recall-Only Conditional Cross-Course Callbacks linking shared foundations without lock-outs, plus 24 procedural concept families and 12 disguised Blitz templates',
    ],
    expectedPlannerUnitCount: ENG_MATH_PLANNER_MODULES.length,
  },
  'german-reading': {
    courseId: 'german-reading',
    contentRevision: 2,
    versionTag: 'v2.0.0 · Phase G2 Complete (Topics 1–12)',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: GERMAN_READING_PLANNER_MODULES.length,
    curatedItemCount: GERMAN_READING_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 12,
      curatedItemCount: 84,
    },
    headline: 'German for Reading (GER-101) Complete: All 12 Topics (84 Curated Items)',
    summary:
      'Completed all 12 modules (ger-m1..m12, 60 curated parsing problems + 24 traps = 84 items) grounded in Wilson (Ch. 1–36) and Sandberg & Wendel (Ch. 1–24, §§1–80), culminating in Overloaded Adjectives, Passive & werden, Konjunktiv I/II, and Freud/Nietzsche prose.',
    highlights: [
      'Topics 6–12 complete: separable/inseparable prefixes & modals, Präteritum/Perfekt/Plusquamperfekt, relative clauses & commas, reflexives/da-wo/erst/als traps, Overloaded Adjectives (Wilson §27.4–8), Passive & 4 uses of werden (§80), and Konjunktiv I/II + Freud/Nietzsche capstones',
      'Expanded Clause & Case Decoder (GermanSyntaxLab) to all 12 authentic sentences with slim modular data extraction (germanSyntaxLabData.ts)',
      'Full 88/88 platform parity: 12 visual concept sequences (36 stages, 12 assembly pipelines), 12 Faded Completion Checks, 12 German SVG specimens, and 7 new procedural Blitz/Cram families',
    ],
    expectedPlannerUnitCount: GERMAN_READING_PLANNER_MODULES.length,
  },
};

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

import {
  COURSE_CATALOG,
  IEEE_STANDALONE_LESSON_IDS,
  PROBABILITY_PLANNER_MODULES,
  PROBABILITY_TOTAL_ITEMS,
  SIGNALS_PLANNER_MODULES,
  SIGNALS_TOTAL_ITEMS,
} from '../../data/courseCatalog.ts';
import { CURRICULUM_VERSION, CURRICULUM_VERSION_LABEL } from '../../data/curriculumManifest.ts';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { CURATED_BANK_BY_COURSE } from '../../data/unifiedProblemBankDb.ts';
import type { CourseId, MathCourseProgress } from '../../types/course.ts';
import type { PlannerState } from '../../types/workbench.ts';

export const WORKBENCH_APP_VERSION = '2.5.0';
export const WORKBENCH_SCHEMA_VERSION = CURRICULUM_VERSION;
export const WORKBENCH_RELEASE_DATE = '2026-12-06';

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
    curatedItemCount: CURATED_BANK_BY_COURSE.rust.length,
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
    contentRevision: 2,
    versionTag: 'v2',
    updatedAt: '2026-12-04',
    unitCount: IEEE_STANDALONE_LESSON_IDS.length,
    curatedItemCount: CURATED_BANK_BY_COURSE.ieee754.length,
    releaseSnapshot: {
      unitCount: 4,
      curatedItemCount: 64,
    },
    headline: 'IEEE Std 754-2019 Standalone Track v2',
    summary:
      'Standalone 4-lesson IEEE 754-2019 Clause 3 course with dedicated 64-item problem bank, bit-level visualizers, and isolated study planning.',
    highlights: [
      'Independent 4-lesson track (Levels, binary32/64, Subnormals/NaN, Decimal formats)',
      'Dedicated 64-item problem bank isolated from general Rust lessons',
      'Direct bitwise bridge back to Rust Language without losing progress',
    ],
    expectedPlannerUnitCount: IEEE_STANDALONE_LESSON_IDS.length,
  },
  probability: {
    courseId: 'probability',
    contentRevision: 2,
    versionTag: 'v2 · Weeks 1–14',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: PROBABILITY_PLANNER_MODULES.length,
    curatedItemCount: PROBABILITY_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 10,
      curatedItemCount: 59,
    },
    headline: 'Probability & Stochastics v2: Weeks 7, 9, 10 & 14 Added',
    summary:
      'Expanded from 6 to 10 modules (59 curated items) covering Derived RVs, Random Vectors & MMSE, LLN/CLT, and Markov Chains with 4 new interactive visualizers.',
    highlights: [
      'Module 7 (Week 7): Derived RVs, conditional expectation & Tower Property',
      'Module 8 (Week 9): Random vectors, covariance matrices & linear MMSE prediction',
      'Module 9 (Week 10): Markov/Chebyshev bounds, WLLN & Central Limit Theorem explorer',
      'Module 10 (Week 14): Markov chains, transition matrices & n-step Pⁿ explorer',
    ],
    expectedPlannerUnitCount: PROBABILITY_PLANNER_MODULES.length,
  },
  'linear-algebra': {
    courseId: 'linear-algebra',
    contentRevision: 0,
    versionTag: 'planned',
    updatedAt: '2026-12-04',
    unitCount: 0,
    curatedItemCount: 0,
    releaseSnapshot: {
      unitCount: 0,
      curatedItemCount: 0,
    },
    headline: 'Linear Algebra (Planned)',
    summary: 'Course slot registered in the catalog and Firestore rules; awaiting lecture materials.',
    highlights: ['Registered course schema & cloud isolation ready for syllabus import'],
  },
  'signals-systems': {
    courseId: 'signals-systems',
    contentRevision: 1,
    versionTag: 'v1 · Lectures 01–11',
    updatedAt: WORKBENCH_RELEASE_DATE,
    unitCount: SIGNALS_PLANNER_MODULES.length,
    curatedItemCount: SIGNALS_TOTAL_ITEMS,
    releaseSnapshot: {
      unitCount: 11,
      curatedItemCount: 55,
    },
    headline: 'Signals & Systems v1: Full 11-Lecture Interactive Track Launched',
    summary:
      'Complete 11-module Signals & Systems engineering curriculum (55 curated items, 55 KaTeX formulas, 6 interactive SVG visualizers) synthesized from Lectures 01–11.',
    highlights: [
      'Lectures 01–04: Signal operations, system properties, DT delay operator ℛ, feedback loops & poles',
      'Lectures 05–08: Z-Transform & ROC, ADC Nyquist/PCM quantization, Laplace transform & DT/CT convolution',
      'Lectures 09–11: Fourier series & RC filtering, CTFT duality/modulation, DTFT, 4-point DFT & radix-2 FFT',
      '6 interactive visualizers (Shift/Scale, z-Plane Poles, ADC Aliasing, Flip-Slide Convolution, Gibbs/RC, DFT/FFT)',
    ],
    expectedPlannerUnitCount: SIGNALS_PLANNER_MODULES.length,
  },
};

export const RELEASE_CHANGELOG: readonly ReleaseChangelogEntry[] = [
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
  probabilityProgress: MathCourseProgress;
  plannerState: PlannerState;
  rustCompletedCount: number;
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

  const probSpec = COURSE_RELEASE_MANIFEST.probability;
  const probBlocks = input.plannerState.blocks.filter((b) => b.courseId === 'probability');
  const scheduledProbUnitIds = new Set(
    probBlocks
      .map((b) => b.moduleId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
  );
  const probHasPriorActivity =
    input.probabilityProgress.completedProblemIds.length > 0 ||
    input.probabilityProgress.passedTrapIds.length > 0 ||
    Object.keys(input.probabilityProgress.attemptsByItemId ?? {}).length > 0 ||
    probBlocks.length > 0;

  const probPlannerMissingModules =
    probBlocks.length > 0 &&
    scheduledProbUnitIds.size > 0 &&
    scheduledProbUnitIds.size < PROBABILITY_PLANNER_MODULES.length
      ? PROBABILITY_PLANNER_MODULES.length - scheduledProbUnitIds.size
      : 0;

  const recordedProbRev = input.seenRevisions.probability;
  const probRevOutdated =
    typeof recordedProbRev === 'number'
      ? recordedProbRev < probSpec.contentRevision
      : !input.hasStoredSeenRevisions && probHasPriorActivity && probPlannerMissingModules > 0;

  if (probRevOutdated || probPlannerMissingModules > 0) {
    const fromRev = typeof recordedProbRev === 'number' ? recordedProbRev : 1;
    notices.push({
      id: `update-probability-r${probSpec.contentRevision}`,
      courseId: 'probability',
      fromRevision: fromRev,
      toRevision: probSpec.contentRevision,
      versionTag: probSpec.versionTag,
      title: probSpec.headline,
      summary:
        probPlannerMissingModules > 0
          ? `${probPlannerMissingModules} new Probability modules (Weeks 7–14) are ready and can be added to your Study Plan without losing your existing completions.`
          : probSpec.summary,
      highlights: probSpec.highlights,
      requiresPlannerSync: probPlannerMissingModules > 0,
      missingUnitCount: probPlannerMissingModules,
    });
  }

  // Generic check for any other active course if a returning learner's seen revision lags behind
  for (const courseId of ['rust', 'ieee754', 'signals-systems'] as const) {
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

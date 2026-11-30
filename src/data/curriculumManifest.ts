import { DEFAULT_LESSONS } from './curriculum.ts';
import type {
  CurriculumGateSnapshot,
  CurriculumUpgradeRecommendation,
  CurriculumUpgradeReport,
  MasteryStats,
  ReconciledUpgradeReport,
  ResolvedCurriculumUpgradeRecommendation,
  UpgradeItemStatus,
} from '../types/workbench.ts';

/**
 * Monotonic curriculum schema version.
 *
 * - v1: Original 8-lesson Rust Reference Ch. 8 & 10 curriculum (Lessons 1–8)
 * - v2: Added 4-lesson IEEE Std 754-2019 Clause 3 track at Lessons 9–12
 * - v3: Reorganized into 3 progressive tracks (Track I Core Types L1–5, Track II Ops & Bits L6–10,
 *       Track III IEEE 754 L11–14), inserted bit-level bridge lessons at L9–10, shifted IEEE 754
 *       Clause 3 lessons 9–12 -> 11–14, added `let` shadowing to L1, streamlined L1/L8, and
 *       upgraded L9-T1 (nibble grouping), L9-T3 (`^` XOR vs power), and L11-T1 (ULP/quantum).
 * - v4: Mandatory Deep Mastery Gates & Cumulative 1..K Synthesis progression — every lesson N >= 2
 *       is locked until Lesson N-1 passes Guided rustc Steps + Lesson Deep Mastery (>= 80% skill,
 *       Predict recall, rustc drill) + Combined 1..K Synthesis (>= 85% exam + combined drill for K >= 2).
 *       Unverified completions from earlier versions are retracted while preserving all mastery metrics.
 */
export const CURRICULUM_VERSION = 4;

export const CURRICULUM_VERSION_LABEL = 'v4 · Mandatory Mastery Gates';

/**
 * Legacy v2 -> v3 numeric lesson ID shift map (when L9–10 bit foundations were inserted before IEEE 754).
 */
export const LEGACY_V2_TO_V3_LESSON_MAP: Readonly<Record<number, number>> = {
  9: 11,
  10: 12,
  11: 13,
  12: 14,
};

export const LEGACY_V2_TO_V3_TASK_MAP: Readonly<Record<string, string>> = {
  'l9-t1': 'l11-t1',
  'l9-t2': 'l11-t2',
  'l9-t3': 'l11-t3',
  'l10-t1': 'l12-t1',
  'l10-t2': 'l12-t2',
  'l10-t3': 'l12-t3',
  'l11-t1': 'l13-t1',
  'l11-t2': 'l13-t2',
  'l11-t3': 'l13-t3',
  'l12-t1': 'l14-t1',
  'l12-t2': 'l14-t2',
  'l12-t3': 'l14-t3',
};

/**
 * Current revision map keyed by immutable lesson slug (`{ [slug]: contentRevision }`).
 */
export const CURRENT_LESSON_REVISIONS: Readonly<Record<string, number>> = Object.fromEntries(
  DEFAULT_LESSONS.map((lesson) => [lesson.slug, lesson.contentRevision])
);

export interface CurriculumUpgradeDescriptor {
  readonly id: string;
  readonly introducedInVersion: number;
  readonly lessonSlug: string;
  readonly minRevision: number;
  readonly taskId?: string;
  readonly kind: 'redo-step' | 'review-concept' | 'new-lesson';
  readonly title: string;
  readonly reason: string;
  readonly actionLabel: string;
  /** When true, learners who touched the lesson (or passed it) without completing `taskId` get a `review-concept` recommendation. */
  readonly allowReviewFallbackWhenLessonTouched?: boolean;
  readonly reviewActionLabel?: string;
  /** For `new-lesson` items, minimum highest touched lesson ID required before recommending the bridge lesson. */
  readonly minHighestTouchedLessonToSuggest?: number;
}

const EXPLICIT_UPGRADE_CATALOG: readonly CurriculumUpgradeDescriptor[] = [
  {
    id: 'v3-l1-shadowing-redo',
    introducedInVersion: 3,
    lessonSlug: 'rust-bool',
    minRevision: 2,
    taskId: 'l1-t3',
    kind: 'redo-step',
    title: 'Lesson 1 upgraded: let shadowing & refreshed Step 3',
    reason:
      'Lesson 1 now introduces `let` shadowing across types and leaves `&&`/`||` for Lesson 8. Compile & pass Step 3 in rustc to prove the updated shadowing + bool fix.',
    actionLabel: 'Redo L1 Step 3',
    allowReviewFallbackWhenLessonTouched: true,
    reviewActionLabel: 'Review Lesson 1',
  },
  {
    id: 'v3-l11-quantum-ulp-redo',
    introducedInVersion: 3,
    lessonSlug: 'ieee-levels',
    minRevision: 2,
    taskId: 'l11-t1',
    kind: 'redo-step',
    title: 'Lesson 11 Step 1 upgraded: IEEE 754 §3.3 Quantum / ULP',
    reason:
      'Step 1 no longer repeats 0.5 + 0.25 from Lesson 9 — compile & pass the new ULP spacing (`2^-23`) vs half-ULP (`2^-24`) roundTiesToEven proof at `1.0_f32`.',
    actionLabel: 'Redo L11 Step 1',
  },
  {
    id: 'v3-l9-new-bridge',
    introducedInVersion: 3,
    lessonSlug: 'bit-binary-fractions',
    minRevision: 1,
    kind: 'new-lesson',
    title: 'New Track II Lesson 9: Nibble-to-Hex & Binary Fractions',
    reason:
      'Builds on Lesson 2 with 4-bit hex nibble grouping (`0b1010_1111 == 0xAF`), exact binary fractions, and why `^` is XOR (not exponentiation) in Rust.',
    actionLabel: 'Open Lesson 9',
    minHighestTouchedLessonToSuggest: 6,
  },
  {
    id: 'v3-l10-new-bridge',
    introducedInVersion: 3,
    lessonSlug: 'bit-shifts-masks',
    minRevision: 1,
    kind: 'new-lesson',
    title: 'New Track II Lesson 10: Bit Shifts, Masks & .to_bits()',
    reason:
      'Practice `<<`, `>>`, `&`, `|`, field packing, and `.to_bits()` X-rays on simple 8-bit bytes before decoding 32-bit IEEE 754 bit strings.',
    actionLabel: 'Open Lesson 10',
    minHighestTouchedLessonToSuggest: 6,
  },
];

/**
 * Automatically derives upgrade descriptors from any `MiniTask` across `DEFAULT_LESSONS`
 * that specifies `contentRevision > 1` or `upgradeNote`, merging with `EXPLICIT_UPGRADE_CATALOG`.
 */
function buildDerivedUpgradeCatalog(): readonly CurriculumUpgradeDescriptor[] {
  const explicitTaskIds = new Set(
    EXPLICIT_UPGRADE_CATALOG.map((item) => item.taskId).filter((id): id is string => Boolean(id))
  );
  const derived: CurriculumUpgradeDescriptor[] = [...EXPLICIT_UPGRADE_CATALOG];

  for (const lesson of DEFAULT_LESSONS) {
    for (const task of lesson.miniTasks) {
      if (explicitTaskIds.has(task.id)) continue;
      const minRevision = task.contentRevision ?? (task.upgradeNote ? Math.max(2, lesson.contentRevision) : 1);
      if (minRevision <= 1 && !task.upgradeNote) continue;
      derived.push({
        id: task.upgradeNote?.id ?? `v${CURRICULUM_VERSION}-${task.id}-redo`,
        introducedInVersion: task.upgradeNote?.introducedInVersion ?? CURRICULUM_VERSION,
        lessonSlug: lesson.slug,
        minRevision,
        taskId: task.id,
        kind: 'redo-step',
        title:
          task.upgradeNote?.title ??
          `Lesson ${lesson.id} Step ${task.stepNumber} upgraded: ${task.title}`,
        reason:
          task.upgradeNote?.reason ??
          `Step ${task.stepNumber} (${task.title}) was updated in revision ${minRevision}. Compile & pass it with rustc to verify the new requirements.`,
        actionLabel:
          task.upgradeNote?.actionLabel ?? `Redo L${lesson.id} Step ${task.stepNumber}`,
      });
    }
  }
  return derived;
}

export const CURRICULUM_UPGRADE_CATALOG: readonly CurriculumUpgradeDescriptor[] =
  buildDerivedUpgradeCatalog();

const SLUG_TO_LESSON = new Map(DEFAULT_LESSONS.map((l) => [l.slug, l]));
const ID_TO_LESSON = new Map(DEFAULT_LESSONS.map((l) => [l.id, l]));

/**
 * Single source of truth for tasks whose requirements materially changed in a higher
 * lesson/task `contentRevision` (e.g., `l1-t3 -> 2`, `l11-t1 -> 2`, plus any task declaring `contentRevision > 1`).
 */
export const UPGRADED_TASK_REVISIONS: Readonly<Record<string, number>> = Object.fromEntries([
  ...DEFAULT_LESSONS.flatMap((lesson) =>
    lesson.miniTasks
      .filter((task) => typeof task.contentRevision === 'number' && task.contentRevision > 1)
      .map((task) => [task.id, task.contentRevision!] as const)
  ),
  ...CURRICULUM_UPGRADE_CATALOG.filter(
    (item): item is CurriculumUpgradeDescriptor & { taskId: string } =>
      Boolean(item.taskId) && item.minRevision > 1
  ).map((item) => [item.taskId, item.minRevision] as const),
]);

/**
 * Maps every mini-task ID (and any catalog task ID) to its parent lesson ID automatically.
 */
export const UPGRADED_TASK_LESSON_MAP: Readonly<Record<string, number>> = Object.fromEntries([
  ...DEFAULT_LESSONS.flatMap((lesson) =>
    lesson.miniTasks.map((task) => [task.id, lesson.id] as const)
  ),
  ...CURRICULUM_UPGRADE_CATALOG.filter(
    (item): item is CurriculumUpgradeDescriptor & { taskId: string } =>
      Boolean(item.taskId) && SLUG_TO_LESSON.has(item.lessonSlug)
  ).map((item) => [item.taskId, SLUG_TO_LESSON.get(item.lessonSlug)!.id] as const),
]);


/**
 * Returns true if the learner has real rustc-verified mastery (not manual self-marking)
 * for `taskId` at or above the required lesson `contentRevision`.
 */
export function isTaskCompilerVerifiedAtCurrentRevision(
  taskId: string,
  state: {
    completedTaskIds: readonly string[];
    staleTaskIds: readonly string[];
    masteryStats: MasteryStats;
  }
): boolean {
  if (state.staleTaskIds.includes(taskId)) return false;
  if (!state.completedTaskIds.includes(taskId)) return false;
  const ev = state.masteryStats.taskMastery?.[taskId];
  if (!ev || ev.independence === 'manual') return false;
  const requiredRev = UPGRADED_TASK_REVISIONS[taskId] ?? 1;
  if (requiredRev > 1) {
    return (ev.verifiedRevision ?? 0) >= requiredRev;
  }
  return true;
}

/**
 * Live-reconciles a CurriculumUpgradeReport against real learner progress so:
 * - Tapping/visiting a lesson NEVER marks an upgrade done;
 * - Passing the upgraded task or all steps of a new lesson with rustc IMMEDIATELY registers it as verified;
 * - Self-marking without compiling with rustc is honestly flagged as unverified.
 */
export function reconcileUpgradeReportWithProgress(
  report: CurriculumUpgradeReport,
  state: {
    completedLessons: readonly number[];
    completedTaskIds: readonly string[];
    staleTaskIds: readonly string[];
    masteryStats: MasteryStats;
    gateSnapshot?: CurriculumGateSnapshot;
  }
): ReconciledUpgradeReport {
  const completedTaskSet = new Set(state.completedTaskIds);
  const staleTaskSet = new Set(state.staleTaskIds);

  const resolved: ResolvedCurriculumUpgradeRecommendation[] = report.recommendations.map((rec) => {
    if (rec.kind === 'mastery-gate') {
      const gateStatus = state.gateSnapshot?.byLessonId[rec.lessonId];
      if (gateStatus) {
        const allCriteria = [
          ...gateStatus.guidedCriteria,
          ...gateStatus.lessonMasteryCriteria,
          ...gateStatus.synthesisCriteria,
        ];
        const passedCount = allCriteria.filter((c) => c.passed).length;
        const remainingCount = allCriteria.length - passedCount;
        const verified = gateStatus.gatePassed;
        const status: UpgradeItemStatus = verified
          ? 'verified'
          : passedCount > 0
            ? 'in-progress'
            : 'pending';
        const progressLabel = verified
          ? `Lesson ${rec.lessonId} Mastery Gate passed`
          : `${passedCount}/${allCriteria.length} gate checks passed · ${remainingCount} remaining`;
        return {
          ...rec,
          status,
          verified,
          progressLabel,
        };
      }
      const done = state.completedLessons.includes(rec.lessonId);
      return {
        ...rec,
        status: done ? 'verified' : 'pending',
        verified: done,
        progressLabel: done ? 'Mastery Gate passed' : 'Mastery Gate required',
      };
    }

    if ((rec.kind === 'redo-step' || rec.kind === 'review-concept') && rec.taskId) {
      const taskId = rec.taskId;
      const verified = isTaskCompilerVerifiedAtCurrentRevision(taskId, state);
      const isStale = staleTaskSet.has(taskId);
      const isSelfMarkedOnly =
        !verified &&
        !isStale &&
        completedTaskSet.has(taskId) &&
        state.masteryStats.taskMastery?.[taskId]?.independence === 'manual';

      const status: UpgradeItemStatus = verified ? 'verified' : 'pending';
      const progressLabel = verified
        ? 'Verified with rustc'
        : isSelfMarkedOnly
          ? 'Self-marked only · run rustc to verify'
          : 'Needs rustc pass';

      return {
        ...rec,
        status,
        verified,
        progressLabel,
      };
    }

    // New lesson (or lesson-level recommendation): requires real rustc verification on all guided steps
    const lesson = ID_TO_LESSON.get(rec.lessonId) ?? SLUG_TO_LESSON.get(rec.lessonSlug);
    const tasks = lesson?.miniTasks ?? [];
    const totalSteps = tasks.length;

    if (totalSteps === 0) {
      const done = state.completedLessons.includes(rec.lessonId);
      return {
        ...rec,
        status: done ? 'verified' : 'pending',
        verified: done,
        progressLabel: done ? 'Completed' : 'Not started',
      };
    }

    const verifiedSteps = tasks.filter((t) =>
      isTaskCompilerVerifiedAtCurrentRevision(t.id, state)
    ).length;
    const completedSteps = tasks.filter(
      (t) => completedTaskSet.has(t.id) && !staleTaskSet.has(t.id)
    ).length;

    const verified = verifiedSteps >= totalSteps;
    const status: UpgradeItemStatus = verified
      ? 'verified'
      : verifiedSteps > 0
        ? 'in-progress'
        : 'pending';

    const progressLabel = verified
      ? `${verifiedSteps}/${totalSteps} steps verified with rustc`
      : completedSteps > verifiedSteps
        ? `${verifiedSteps}/${totalSteps} verified · self-marked steps need rustc`
        : `${verifiedSteps}/${totalSteps} steps verified`;

    return {
      ...rec,
      status,
      verified,
      progressLabel,
    };
  });

  const totalCount = resolved.length;
  const verifiedCount = resolved.filter((r) => r.verified).length;
  const remainingCount = totalCount - verifiedCount;
  const allSatisfied = remainingCount === 0;

  return {
    ...report,
    recommendations: resolved,
    totalCount,
    verifiedCount,
    remainingCount,
    allSatisfied,
  };
}

/**
 * Builds an on-demand "What's New in Curriculum v3" report that any learner can
 * open manually from the Lessons tab or Progress & Data modal.
 */
export function buildWhatsNewCatalogReport(): CurriculumUpgradeReport {
  const recommendations: CurriculumUpgradeRecommendation[] = [];

  for (const item of CURRICULUM_UPGRADE_CATALOG) {
    const lesson = SLUG_TO_LESSON.get(item.lessonSlug);
    if (!lesson) continue;
    recommendations.push({
      id: item.id,
      kind: item.kind,
      lessonId: lesson.id,
      lessonSlug: lesson.slug,
      ...(item.taskId ? { taskId: item.taskId } : {}),
      title: item.title,
      reason: item.reason,
      actionLabel: item.actionLabel,
    });
  }

  return {
    fromVersion: CURRICULUM_VERSION - 1,
    toVersion: CURRICULUM_VERSION,
    detectedAt: new Date().toISOString(),
    headline: `What's New in Curriculum ${CURRICULUM_VERSION_LABEL}`,
    summary:
      'v4 enforces Mandatory Deep Mastery Gates: each lesson requires rustc-verified steps, >= 80% skill mastery, Predict recall, and a rustc coding drill — plus Combined 1–K Synthesis (>= 85% exam + combined drill) from Lesson 2 onward to unlock the next lesson.',
    migratedLessonIds: [],
    recommendations,
    manualPreview: true,
  };
}

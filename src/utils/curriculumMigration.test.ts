import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import {
  getAdjacentLessonMeta,
  getLessonMetaById,
  getLessonMetaTrack,
  LESSON_META_INDEX,
} from '../data/lessonMetaIndex.ts';
import { CURRICULUM_BUNDLES } from '../data/curriculumBundles.ts';
import {
  CURRICULUM_VERSION,
  CURRENT_LESSON_REVISIONS,
  buildWhatsNewCatalogReport,
  reconcileUpgradeReportWithProgress,
} from '../data/curriculumManifest.ts';
import {
  getDefaultLesson,
  LESSON_BY_SLUG,
  TASK_ID_BY_SLUG,
  TASK_SLUG_BY_ID,
} from '../data/lessonRegistry.ts';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank.ts';
import { ALL_CURATED_CODING_DRILLS } from '../data/mastery/camp/campCuratedCodingDrills.ts';
import { SKILL_FOCUS_META } from '../data/mastery/metadata.ts';
import { BUILT_IN_TASK_VERIFIERS, verifyMiniTask } from './taskVerifier.ts';
import {
  detectLegacyV2IeeeProgress,
  migrateProgressPayload,
  runLocalStorageCurriculumMigration,
  type StorageLike,
} from './migration/migrationMapper.ts';
import {
  buildBackupCurriculumMetadata,
  validateProgressBackup,
} from './progressBackup.ts';
import { computeTaskAndLessonCompletion } from './progressState.ts';
import { computeNextBestAction } from './guideMasteryDirective.ts';
import {
  buildMentorLearnerSnapshot,
  computeMentorNudge,
} from './mentor/mentorSnapshot.ts';
import { DEFAULT_MASTERY_STATS } from './masteryEngine.ts';
import { STORAGE_KEYS } from '../hooks/progress/storageKeys.ts';

function createMemoryStorage(initial: Record<string, unknown> = {}): StorageLike & {
  dump: () => Record<string, unknown>;
} {
  const map = new Map<string, string>();
  for (const [k, v] of Object.entries(initial)) {
    map.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  }
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      const out: Record<string, unknown> = {};
      for (const [k, v] of map.entries()) {
        try {
          out[k] = JSON.parse(v);
        } catch {
          out[k] = v;
        }
      }
      return out;
    },
  };
}

test('CURRICULUM_BUNDLES co-locates lessons, verifiers, mastery questions, and derives SKILL_FOCUS_META dynamically', () => {
  assert.equal(CURRICULUM_BUNDLES.length, 4);

  const bundledLessons = CURRICULUM_BUNDLES.flatMap((b) => b.lessons);
  assert.deepEqual(
    DEFAULT_LESSONS.map((l) => l.id),
    bundledLessons.map((l) => l.id),
    'DEFAULT_LESSONS must maintain exact 1-to-1 order parity with CURRICULUM_BUNDLES'
  );

  const bundledVerifierIds = CURRICULUM_BUNDLES.flatMap((b) => Object.keys(b.verifiers)).sort();
  assert.deepEqual(
    Object.keys(BUILT_IN_TASK_VERIFIERS).sort(),
    bundledVerifierIds,
    'BUILT_IN_TASK_VERIFIERS must maintain exact 1-to-1 key parity with CURRICULUM_BUNDLES'
  );

  const bundledDrills = CURRICULUM_BUNDLES.flatMap((b) => b.curatedDrills);
  assert.deepEqual(
    ALL_CURATED_CODING_DRILLS.map((d) => d.drill.title),
    bundledDrills.map((d) => d.drill.title),
    'ALL_CURATED_CODING_DRILLS must maintain exact 1-to-1 parity with CURRICULUM_BUNDLES'
  );

  const bundledTaskIds = bundledLessons.flatMap((l) => l.miniTasks.map((t) => t.id));
  for (const taskId of bundledTaskIds) {
    assert.ok(taskId in BUILT_IN_TASK_VERIFIERS, `Missing verifier for ${taskId}`);
    assert.ok(TASK_SLUG_BY_ID.has(taskId), `Missing immutable slug for ${taskId}`);
  }

  // Every lesson has a unique immutable slug and positive contentRevision
  assert.equal(LESSON_BY_SLUG.size, DEFAULT_LESSONS.length);
  for (const lesson of DEFAULT_LESSONS) {
    assert.ok(lesson.slug.length >= 3);
    assert.ok(lesson.contentRevision >= 1);
    assert.equal(LESSON_BY_SLUG.get(lesson.slug)?.id, lesson.id);
  }

  // Dynamic SKILL_FOCUS_META lesson lists reflect primarySkill + secondarySkills from DEFAULT_LESSONS
  assert.ok(SKILL_FOCUS_META['mutability-shadowing'].lessons.includes(1));
  assert.ok(SKILL_FOCUS_META['numeric-overflow-casts'].lessons.includes(6));
  assert.ok(SKILL_FOCUS_META['numeric-overflow-casts'].lessons.includes(9));
  assert.ok(SKILL_FOCUS_META['ieee754-formats-bits'].lessons.includes(11));
  assert.ok(SKILL_FOCUS_META['ieee754-formats-bits'].lessons.includes(14));

  // MASTERY_PREDICT_BANK matches the union of all bundle questions in exact order
  const bundledPredictIds = CURRICULUM_BUNDLES.flatMap((b) => b.predictQuestions.map((q) => q.id));
  assert.deepEqual(
    MASTERY_PREDICT_BANK.map((q) => q.id),
    bundledPredictIds,
    'MASTERY_PREDICT_BANK must maintain exact 1-to-1 order parity with CURRICULUM_BUNDLES'
  );
});

test('Brand-new localStorage stamps curriculum v3 silently with empty staleTaskIds and no banner', () => {
  const storage = createMemoryStorage();
  const report = runLocalStorageCurriculumMigration(storage, STORAGE_KEYS);
  assert.equal(report, null);

  const dumped = storage.dump();
  assert.equal(dumped[STORAGE_KEYS.curriculumVersion], CURRICULUM_VERSION);
  assert.deepEqual(dumped[STORAGE_KEYS.lessonRevisions], CURRENT_LESSON_REVISIONS);
  assert.deepEqual(dumped[STORAGE_KEYS.staleTaskIds], []);
  assert.equal(dumped[STORAGE_KEYS.pendingUpgradeReport], undefined);
});

test('Returning v2 learner has IEEE 754 IDs shifted AND materially upgraded tasks/lessons revoked until re-verified with rustc', () => {
  const legacyStorage = createMemoryStorage({
    [STORAGE_KEYS.activeLessonId]: 10,
    [STORAGE_KEYS.completedLessons]: [1, 8, 9],
    [STORAGE_KEYS.completedTasks]: ['l1-t1', 'l1-t2', 'l1-t3', 'l9-t1', 'l9-t2', 'l10-t1'],
    [STORAGE_KEYS.codeByLesson]: {
      1: 'fn main() { let x = true; println!("{x}"); }',
      9: 'fn main() { let exact_dyadic = 0.5_f64 + 0.25_f64 == 0.75_f64; println!("{exact_dyadic}"); }',
      10: 'fn main() { let biased_e: u32 = (6.5_f32.to_bits() >> 23) & 0xff; println!("{biased_e}"); }',
    },
    [STORAGE_KEYS.codeByTaskId]: {
      'l1-t3': 'fn main() { let old_bool = true && true; println!("{old_bool}"); }',
      'l9-t1': 'fn main() { let exact_dyadic = true; println!("{exact_dyadic}"); }',
      'l10-t1': 'fn main() { let biased_e = 129; println!("{biased_e}"); }',
    },
    [STORAGE_KEYS.lastPassingCodeByTaskId]: {
      'l9-t1': 'fn main() { let exact_dyadic = true; println!("{exact_dyadic}"); }',
    },
    [STORAGE_KEYS.activeTaskByLesson]: {
      9: { id: 'l9-t1', label: 'Step 1: Exact Dyadic Fractions' },
      10: { id: 'l10-t1', label: 'Step 1: Extract Sign, Biased Exponent & Trailing Significand' },
    },
    [STORAGE_KEYS.quirkHistoryByLesson]: {
      9: [
        {
          id: 'q1',
          lessonId: 9,
          question: 'Why does 0.1 + 0.2 != 0.3?',
          title: 'Binary rounding',
          answer: '0.1 is non-dyadic.',
          specCitations: ['IEEE 754 §3.3'],
          hints: [],
          createdAt: 1000,
        },
      ],
    },
  });

  const firstReport = runLocalStorageCurriculumMigration(legacyStorage, STORAGE_KEYS);
  assert.ok(firstReport, 'Expected personalized upgrade report for returning v2 learner');
  assert.equal(firstReport.toVersion, CURRICULUM_VERSION);
  assert.deepEqual(firstReport.migratedLessonIds, [11, 12]);

  const recIds = firstReport.recommendations.map((r) => r.id);
  assert.ok(recIds.includes('v3-l1-shadowing-redo'), 'Should recommend redoing upgraded L1 Step 3');
  assert.ok(recIds.includes('v3-l11-quantum-ulp-redo'), 'Should recommend redoing upgraded L11 Step 1');
  assert.ok(recIds.includes('v3-l9-new-bridge'), 'Should recommend new Track II Lesson 9');
  assert.ok(recIds.includes('v3-l10-new-bridge'), 'Should recommend new Track II Lesson 10');

  const dumped = legacyStorage.dump();
  // v4 Mandatory Mastery Gates: activeLessonId clamps to unlocked frontier (Lesson 1) and unverified completions retract
  assert.equal(dumped[STORAGE_KEYS.activeLessonId], 1);
  assert.deepEqual(firstReport.retractedLessonIds, [1, 8, 11]);
  assert.equal(firstReport.retractedFromLessonId, 12);

  // Strict revocation + v4 gating: no lesson is falsely marked 100% completed without Mastery Gate proof!
  assert.deepEqual(dumped[STORAGE_KEYS.completedLessons], []);
  // l1-t3 and l11-t1 are revoked from completedTasks and placed in staleTaskIds
  assert.deepEqual(dumped[STORAGE_KEYS.completedTasks], [
    'l1-t1',
    'l1-t2',
    'l11-t2',
    'l12-t1',
  ]);
  assert.deepEqual(dumped[STORAGE_KEYS.staleTaskIds], ['l1-t3', 'l11-t1']);

  const migratedCodeByLesson = dumped[STORAGE_KEYS.codeByLesson] as Record<string, string>;
  // Lesson 11 was active on invalidated l11-t1 -> reset to fresh v3 starter code (quantum/ULP)
  assert.ok(!migratedCodeByLesson['11'].includes('exact_dyadic'));
  assert.ok(migratedCodeByLesson['12'].includes('biased_e'));
  // Newly inserted Lessons 9 & 10 receive clean starter code, never leftover IEEE 754 code
  assert.ok(!migratedCodeByLesson['9'].includes('exact_dyadic'));
  assert.ok(!migratedCodeByLesson['10'].includes('biased_e'));

  // Stale task code snapshots are cleared so user gets fresh v3 starter code
  const migratedCodeByTask = dumped[STORAGE_KEYS.codeByTaskId] as Record<string, string>;
  assert.equal(migratedCodeByTask['l1-t3'], undefined);
  assert.equal(migratedCodeByTask['l11-t1'], undefined);
  assert.ok(migratedCodeByTask['l12-t1'].includes('biased_e'));
  assert.equal(migratedCodeByTask['l9-t1'], undefined);

  // Idempotency: running migration a second time MUST NOT shift 11..12 again or lose staleTaskIds!
  const secondReport = runLocalStorageCurriculumMigration(legacyStorage, STORAGE_KEYS);
  assert.deepEqual(secondReport?.migratedLessonIds, [11, 12]);
  const dumpedAgain = legacyStorage.dump();
  assert.equal(dumpedAgain[STORAGE_KEYS.activeLessonId], 1);
  assert.deepEqual(dumpedAgain[STORAGE_KEYS.completedLessons], []);
  assert.deepEqual(dumpedAgain[STORAGE_KEYS.staleTaskIds], ['l1-t3', 'l11-t1']);
});

test('One-time strictRevisionAudit catches browsers that already migrated to v3 before strict revocation shipped', () => {
  const preAuditV3Storage = createMemoryStorage({
    [STORAGE_KEYS.curriculumVersion]: CURRICULUM_VERSION,
    [STORAGE_KEYS.lessonRevisions]: CURRENT_LESSON_REVISIONS,
    // Note: no STORAGE_KEYS.staleTaskIds stamped yet!
    [STORAGE_KEYS.activeLessonId]: 1,
    [STORAGE_KEYS.completedLessons]: [1, 8, 11],
    [STORAGE_KEYS.completedTasks]: ['l1-t1', 'l1-t2', 'l1-t3', 'l11-t1', 'l11-t2', 'l11-t3'],
    [STORAGE_KEYS.masteryStats]: {
      ...DEFAULT_MASTERY_STATS,
      taskMastery: {
        // l1-t3 passed without verifiedRevision: 2 (legacy)
        'l1-t3': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000 },
        // l11-t1 ALREADY verified at revision 2 with rustc -> must NOT be revoked!
        'l11-t1': {
          independence: 'independent',
          attempts: 1,
          hintsUsed: 0,
          completedAt: 2000,
          verifiedRevision: 2,
        },
      },
    },
  });

  const auditReport = runLocalStorageCurriculumMigration(preAuditV3Storage, STORAGE_KEYS);
  assert.ok(auditReport, 'Expected audit report when unverified completion was revoked');
  assert.ok(auditReport.recommendations.some((r) => r.id === 'v3-l1-shadowing-redo'));
  assert.ok(!auditReport.recommendations.some((r) => r.id === 'v3-l11-quantum-ulp-redo'));

  const dumped = preAuditV3Storage.dump();
  assert.deepEqual(dumped[STORAGE_KEYS.staleTaskIds], ['l1-t3']);
  assert.deepEqual(dumped[STORAGE_KEYS.completedLessons], []);
  assert.deepEqual(dumped[STORAGE_KEYS.completedTasks], [
    'l1-t1',
    'l1-t2',
    'l11-t1',
    'l11-t2',
    'l11-t3',
  ]);
});

test('v3 learners working on new Track II bridge Lessons 9–10 are NEVER falsely shifted', () => {
  const v3BridgeSnapshot = {
    activeLessonId: 9,
    completedLessons: [1, 2, 9],
    completedTaskIds: ['l9-t1', 'l9-t2'],
    codeByLesson: {
      9: 'fn main() { let bin_byte: u8 = 0b1010_1111; let hex_byte: u8 = 0xAF; println!("{bin_byte} {hex_byte}"); }',
    },
  };
  assert.equal(detectLegacyV2IeeeProgress(v3BridgeSnapshot), false);

  const outcome = migrateProgressPayload(v3BridgeSnapshot);
  assert.equal(outcome.didShiftLegacyIeeeIds, false);
  assert.equal(outcome.migrated.activeLessonId, 1);
  assert.deepEqual(outcome.migrated.completedLessons, []);
  assert.deepEqual(outcome.retractedLessonIds, [1, 2, 9]);
  assert.deepEqual(outcome.migrated.staleTaskIds, ['l1-t3']);
});

test('validateProgressBackup enforces strict revocation on legacy v1 backups and preserves verified v2 round-trips', () => {
  // 1) Legacy v1 backup with IEEE 754 progress under ID 9 shifts to 11 AND revokes stale upgraded tasks
  const legacyV1Json = JSON.stringify({
    schema: 'rust-workbench-progress.v1',
    exportedAt: '2026-01-01T00:00:00.000Z',
    activeLessonId: 9,
    completedLessons: [1, 8, 9],
    completedTaskIds: ['l1-t1', 'l1-t3', 'l9-t1'],
    codeByLesson: {
      9: 'fn main() { let exact_dyadic = true; println!("{exact_dyadic}"); }',
    },
    quirkHistoryByLesson: {},
  });
  const importedV1 = validateProgressBackup(legacyV1Json);
  assert.equal(importedV1.ok, true);
  if (importedV1.ok) {
    assert.equal(importedV1.data.activeLessonId, 1);
    assert.deepEqual(importedV1.data.completedLessons, []);
    assert.deepEqual(importedV1.data.completedTaskIds, ['l1-t1']);
    assert.deepEqual(importedV1.data.staleTaskIds, ['l1-t3', 'l11-t1']);
    assert.ok(importedV1.data.upgradeReport);
    assert.deepEqual(importedV1.data.upgradeReport.migratedLessonIds, [11]);
    assert.deepEqual(importedV1.data.upgradeReport.retractedLessonIds, [1, 8, 11]);
  }

  // 2) Slug-aware v2 backup resolves task slugs cleanly and enforces v4 mastery gates on completions
  const meta = buildBackupCurriculumMetadata([1, 11], ['l1-t3', 'l11-t1']);
  assert.equal(meta.schema, 'rust-workbench-progress.v2');
  assert.equal(meta.curriculumVersion, CURRICULUM_VERSION);
  assert.deepEqual(meta.completedLessonSlugs, ['rust-bool', 'ieee-levels']);
  assert.equal(TASK_ID_BY_SLUG.get(meta.completedTaskSlugs![1]), 'l11-t1');

  const v2Json = JSON.stringify({
    ...meta,
    exportedAt: new Date().toISOString(),
    activeLessonId: 11,
    completedLessons: [999], // intentionally wrong numeric ID to prove slug resolution runs before gating
    completedTaskIds: ['l99-t9'],
    staleTaskIds: [],
    codeByLesson: {},
    quirkHistoryByLesson: {},
  });
  const importedV2 = validateProgressBackup(v2Json);
  assert.equal(importedV2.ok, true);
  if (importedV2.ok) {
    // Task slugs resolved accurately while unverified lessons retract under v4 gates
    assert.deepEqual(importedV2.data.completedLessons, []);
    assert.deepEqual(importedV2.data.completedTaskIds, ['l1-t3', 'l11-t1']);
    assert.deepEqual(importedV2.data.staleTaskIds ?? [], []);
    assert.equal(importedV2.data.activeLessonId, 1);
    assert.deepEqual(importedV2.data.upgradeReport?.retractedLessonIds, [1, 11]);
  }
});

test('reconcileUpgradeReportWithProgress rejects manual self-marks and only verifies real rustc passes', () => {
  const catalog = { ...buildWhatsNewCatalogReport(), manualPreview: false };

  // 1) Manual self-mark on l1-t3 & l9-t1..t3 MUST NOT count as verified with rustc!
  const manualOnly = reconcileUpgradeReportWithProgress(catalog, {
    completedLessons: [1, 9],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l9-t1', 'l9-t2', 'l9-t3'],
    staleTaskIds: ['l1-t3', 'l11-t1'],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      taskMastery: {
        'l1-t3': { independence: 'manual', attempts: 0, hintsUsed: 0, completedAt: 1000 },
        'l9-t1': { independence: 'manual', attempts: 0, hintsUsed: 0, completedAt: 1000 },
        'l9-t2': { independence: 'manual', attempts: 0, hintsUsed: 0, completedAt: 1000 },
        'l9-t3': { independence: 'manual', attempts: 0, hintsUsed: 0, completedAt: 1000 },
      },
    },
  });
  assert.equal(manualOnly.verifiedCount, 0);
  assert.equal(manualOnly.remainingCount, 4);
  assert.equal(manualOnly.allSatisfied, false);

  // 2) Partial rustc verification: l1-t3 passed at rev 2 + 1/3 steps of Lesson 9 passed
  const partial = reconcileUpgradeReportWithProgress(catalog, {
    completedLessons: [1],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l9-t1'],
    staleTaskIds: ['l11-t1'],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      taskMastery: {
        'l1-t3': {
          independence: 'independent',
          attempts: 1,
          hintsUsed: 0,
          completedAt: 1000,
          verifiedRevision: 2,
        },
        'l9-t1': {
          independence: 'independent',
          attempts: 1,
          hintsUsed: 0,
          completedAt: 1000,
          verifiedRevision: 1,
        },
      },
    },
  });
  assert.equal(partial.verifiedCount, 1);
  assert.equal(partial.remainingCount, 3);
  assert.equal(partial.allSatisfied, false);
  const l1Item = partial.recommendations.find((r) => r.id === 'v3-l1-shadowing-redo');
  const l9Item = partial.recommendations.find((r) => r.id === 'v3-l9-new-bridge');
  assert.equal(l1Item?.verified, true);
  assert.equal(l1Item?.status, 'verified');
  assert.equal(l9Item?.verified, false);
  assert.equal(l9Item?.status, 'in-progress');
  assert.equal(l9Item?.progressLabel, '1/3 steps verified');

  // 3) Full rustc verification across all 4 recommendations flips allSatisfied to true
  const allVerified = reconcileUpgradeReportWithProgress(catalog, {
    completedLessons: [1, 9, 10, 11],
    completedTaskIds: [
      'l1-t3',
      'l11-t1',
      'l9-t1',
      'l9-t2',
      'l9-t3',
      'l10-t1',
      'l10-t2',
      'l10-t3',
    ],
    staleTaskIds: [],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      taskMastery: {
        'l1-t3': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 2 },
        'l11-t1': { independence: 'hint-assisted', attempts: 2, hintsUsed: 1, completedAt: 1000, verifiedRevision: 2 },
        'l9-t1': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 1 },
        'l9-t2': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 1 },
        'l9-t3': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 1 },
        'l10-t1': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 1 },
        'l10-t2': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 1 },
        'l10-t3': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 1000, verifiedRevision: 1 },
      },
    },
  });
  assert.equal(allVerified.verifiedCount, 4);
  assert.equal(allVerified.remainingCount, 0);
  assert.equal(allVerified.allSatisfied, true);
});

test('computeTaskAndLessonCompletion clears staleTaskIds on rustc pass and only marks lesson completed when gatePassed is true', () => {
  const lesson1 = DEFAULT_LESSONS.find((l) => l.id === 1)!;
  const guidedOnly = computeTaskAndLessonCompletion({
    activeLesson: lesson1,
    passedTaskId: 'l1-t3',
    completedTaskIds: ['l1-t1', 'l1-t2'],
    completedLessons: [8],
    staleTaskIds: ['l1-t3', 'l11-t1'],
  });
  assert.deepEqual(guidedOnly.nextStaleTaskIds, ['l11-t1']);
  assert.equal(guidedOnly.lessonNewlyCompleted, false);
  assert.deepEqual(guidedOnly.nextCompletedLessons, [8]);
  assert.ok(guidedOnly.nextTaskIds.includes('l1-t3'));

  const gatedPass = computeTaskAndLessonCompletion({
    activeLesson: lesson1,
    passedTaskId: 'l1-t3',
    completedTaskIds: ['l1-t1', 'l1-t2'],
    completedLessons: [8],
    staleTaskIds: ['l1-t3', 'l11-t1'],
    gatePassed: true,
  });
  assert.equal(gatedPass.lessonNewlyCompleted, true);
  assert.deepEqual(gatedPass.nextCompletedLessons, [8, 1]);
});

test('Learning Compass and AI Mentor prioritize stale v3 re-verification and never celebrate false 100% completion', () => {
  const compassAction = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 8,
    completedLessons: [8],
    completedTaskIds: ['l1-t1', 'l1-t2'],
    staleTaskIds: ['l1-t3', 'l11-t1'],
    masteryStats: DEFAULT_MASTERY_STATS,
    errorCountsByLesson: {},
  });
  assert.ok(compassAction);
  assert.equal(compassAction.kind, 'reverify-upgraded-task');
  assert.equal(compassAction.lessonId, 1);
  assert.equal(compassAction.taskId, 'l1-t3');

  // Even if all lessons somehow look complete, a stale task suppresses "all complete" celebration
  const snapshot = buildMentorLearnerSnapshot({
    lessons: DEFAULT_LESSONS,
    activeLesson: DEFAULT_LESSONS[0],
    completedLessons: DEFAULT_LESSONS.map((l) => l.id),
    completedTaskIds: DEFAULT_LESSONS.flatMap((l) => l.miniTasks.map((t) => t.id)).filter(
      (id) => id !== 'l1-t3'
    ),
    staleTaskIds: ['l1-t3'],
    activeTaskSpec: null,
    activeDrill: null,
    taskAttemptsById: {},
    syntaxHintUsedTaskIds: [],
    errorCountsByLesson: {},
    masteryStats: DEFAULT_MASTERY_STATS,
    executeResult: null,
    isOutputStale: false,
  });
  const mentorNudge = computeMentorNudge(snapshot);
  assert.ok(mentorNudge);
  assert.equal(mentorNudge.id, 'reverify-v3:l1-t3');
  assert.match(mentorNudge.headline, /v3/i);
});

test('Upgraded Lesson 1 Step 3 (shadowing/bool) and What\'s New catalog work as designed', () => {
  // Lesson 1 Step 3 no longer mandates && — clean bool + let shadowing passes
  const l1t3Pass = verifyMiniTask(
    'l1-t3',
    `fn main() {
      let is_active = 1;
      let is_active: bool = true;
      let allowed: bool = is_active;
      println!("is_active = {:?}, allowed = {:?}", is_active, allowed);
    }`,
    {
      success: true,
      stdout: 'is_active = true, allowed = true\n',
      stderr: '',
      durationMs: 12,
    }
  );
  assert.equal(l1t3Pass?.status, 'pass');

  // Legacy Lesson 1 Step 3 using && still passes too
  const l1t3LegacyPass = verifyMiniTask(
    'l1-t3',
    `fn main() {
      let is_active: bool = true;
      let allowed: bool = is_active && true;
      println!("is_active = {:?}, allowed = {:?}", is_active, allowed);
    }`,
    {
      success: true,
      stdout: 'is_active = true, allowed = true\n',
      stderr: '',
      durationMs: 12,
    }
  );
  assert.equal(l1t3LegacyPass?.status, 'pass');

  // On-demand What's New catalog builds cleanly
  const whatsNew = buildWhatsNewCatalogReport();
  assert.equal(whatsNew.manualPreview, true);
  assert.equal(whatsNew.toVersion, CURRICULUM_VERSION);
  assert.ok(whatsNew.recommendations.length >= 4);
});

test('LESSON_META_INDEX maintains strict 1-to-1 parity with DEFAULT_LESSONS', () => {
  assert.equal(LESSON_META_INDEX.length, DEFAULT_LESSONS.length);
  assert.equal(getLessonMetaById(getDefaultLesson().id)?.slug, DEFAULT_LESSONS[0].slug);
  assert.equal(getAdjacentLessonMeta(1).next?.id, 2);
  assert.equal(getLessonMetaTrack(LESSON_META_INDEX[0]), 'rust-core');
  for (let i = 0; i < DEFAULT_LESSONS.length; i++) {
    const full = DEFAULT_LESSONS[i];
    const meta = LESSON_META_INDEX[i];
    assert.equal(meta.id, full.id, `lesson[${i}].id`);
    assert.equal(meta.slug, full.slug, `lesson[${i}].slug`);
    assert.equal(meta.contentRevision, full.contentRevision, `lesson[${i}].contentRevision`);
    assert.equal(meta.shortLabel, full.shortLabel, `lesson[${i}].shortLabel`);
    assert.equal(meta.title, full.title, `lesson[${i}].title`);
    assert.equal(meta.track, full.track ?? 'rust-core', `lesson[${i}].track`);
    assert.equal(meta.primarySkill, full.primarySkill, `lesson[${i}].primarySkill`);
    assert.deepEqual(meta.secondarySkills ?? undefined, full.secondarySkills ?? undefined, `lesson[${i}].secondarySkills`);
    assert.equal(meta.sectionRef, full.sections[0], `lesson[${i}].sectionRef`);
    assert.equal(meta.tasks.length, full.miniTasks.length, `lesson[${i}].tasks.length`);
    for (let j = 0; j < full.miniTasks.length; j++) {
      const ft = full.miniTasks[j];
      const mt = meta.tasks[j];
      assert.equal(mt.id, ft.id, `lesson[${i}].tasks[${j}].id`);
      assert.equal(mt.slug, ft.slug, `lesson[${i}].tasks[${j}].slug`);
      assert.equal(mt.stepNumber, ft.stepNumber, `lesson[${i}].tasks[${j}].stepNumber`);
      assert.equal(mt.level, ft.level, `lesson[${i}].tasks[${j}].level`);
      assert.equal(mt.title, ft.title, `lesson[${i}].tasks[${j}].title`);
      assert.equal(mt.contentRevision, ft.contentRevision, `lesson[${i}].tasks[${j}].contentRevision`);
    }
  }
});

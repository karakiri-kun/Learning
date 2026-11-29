import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import { CURRICULUM_BUNDLES } from '../data/curriculumBundles.ts';
import {
  CURRICULUM_VERSION,
  CURRENT_LESSON_REVISIONS,
  buildWhatsNewCatalogReport,
} from '../data/curriculumManifest.ts';
import {
  LESSON_BY_SLUG,
  TASK_ID_BY_SLUG,
  TASK_SLUG_BY_ID,
} from '../data/lessonRegistry.ts';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank.ts';
import { SKILL_FOCUS_META } from '../data/mastery/metadata.ts';
import { BUILT_IN_TASK_VERIFIERS, verifyMiniTask } from './taskVerifier.ts';
import {
  detectLegacyV2IeeeProgress,
  migrateProgressPayload,
  runLocalStorageCurriculumMigration,
  type StorageLike,
} from './curriculumMigration.ts';
import {
  buildBackupCurriculumMetadata,
  validateProgressBackup,
} from './progressBackup.ts';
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
  assert.equal(bundledLessons.length, DEFAULT_LESSONS.length);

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

  // MASTERY_PREDICT_BANK matches the union of all bundle questions
  const bundleQuestionCount = CURRICULUM_BUNDLES.reduce(
    (sum, b) => sum + b.predictQuestions.length,
    0
  );
  assert.equal(MASTERY_PREDICT_BANK.length, bundleQuestionCount);
});

test('Brand-new localStorage stamps curriculum v3 silently without showing an upgrade banner', () => {
  const storage = createMemoryStorage();
  const report = runLocalStorageCurriculumMigration(storage, STORAGE_KEYS);
  assert.equal(report, null);

  const dumped = storage.dump();
  assert.equal(dumped[STORAGE_KEYS.curriculumVersion], CURRICULUM_VERSION);
  assert.deepEqual(dumped[STORAGE_KEYS.lessonRevisions], CURRENT_LESSON_REVISIONS);
  assert.equal(dumped[STORAGE_KEYS.pendingUpgradeReport], undefined);
});

test('Returning v2 learner with legacy IEEE 754 IDs (9..12) is safely shifted to 11..14, is idempotent, and receives targeted redo recommendations', () => {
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
  assert.equal(dumped[STORAGE_KEYS.activeLessonId], 12);
  assert.deepEqual(dumped[STORAGE_KEYS.completedLessons], [1, 8, 11]);
  assert.deepEqual(dumped[STORAGE_KEYS.completedTasks], [
    'l1-t1',
    'l1-t2',
    'l1-t3',
    'l11-t1',
    'l11-t2',
    'l12-t1',
  ]);

  const migratedCodeByLesson = dumped[STORAGE_KEYS.codeByLesson] as Record<string, string>;
  assert.ok(migratedCodeByLesson['11'].includes('exact_dyadic'));
  assert.ok(migratedCodeByLesson['12'].includes('biased_e'));
  // Newly inserted Lessons 9 & 10 receive clean starter code, never leftover IEEE 754 code
  assert.ok(!migratedCodeByLesson['9'].includes('exact_dyadic'));
  assert.ok(!migratedCodeByLesson['10'].includes('biased_e'));

  const migratedCodeByTask = dumped[STORAGE_KEYS.codeByTaskId] as Record<string, string>;
  assert.ok(migratedCodeByTask['l11-t1'].includes('exact_dyadic'));
  assert.ok(migratedCodeByTask['l12-t1'].includes('biased_e'));
  assert.equal(migratedCodeByTask['l9-t1'], undefined);

  // Idempotency: running migration a second time MUST NOT shift 11..12 again!
  const secondReport = runLocalStorageCurriculumMigration(legacyStorage, STORAGE_KEYS);
  assert.deepEqual(secondReport?.migratedLessonIds, [11, 12]);
  const dumpedAgain = legacyStorage.dump();
  assert.equal(dumpedAgain[STORAGE_KEYS.activeLessonId], 12);
  assert.deepEqual(dumpedAgain[STORAGE_KEYS.completedLessons], [1, 8, 11]);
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
  assert.equal(outcome.migrated.activeLessonId, 9);
  assert.deepEqual(outcome.migrated.completedLessons, [1, 2, 9]);
});

test('validateProgressBackup supports both legacy v1 migration and slug-aware v2 round-trips', () => {
  // 1) Legacy v1 backup with IEEE 754 progress under ID 9 shifts to 11 + emits upgradeReport
  const legacyV1Json = JSON.stringify({
    schema: 'rust-workbench-progress.v1',
    exportedAt: '2026-01-01T00:00:00.000Z',
    activeLessonId: 9,
    completedLessons: [1, 9],
    completedTaskIds: ['l1-t3', 'l9-t1'],
    codeByLesson: {
      9: 'fn main() { let exact_dyadic = true; println!("{exact_dyadic}"); }',
    },
    quirkHistoryByLesson: {},
  });
  const importedV1 = validateProgressBackup(legacyV1Json);
  assert.equal(importedV1.ok, true);
  if (importedV1.ok) {
    assert.equal(importedV1.data.activeLessonId, 11);
    assert.deepEqual(importedV1.data.completedLessons, [1, 11]);
    assert.deepEqual(importedV1.data.completedTaskIds, ['l1-t3', 'l11-t1']);
    assert.ok(importedV1.data.upgradeReport);
    assert.deepEqual(importedV1.data.upgradeReport.migratedLessonIds, [11]);
  }

  // 2) Slug-aware v2 backup resolves completions via immutable slugs cleanly without upgrade noise
  const meta = buildBackupCurriculumMetadata([1, 11], ['l1-t3', 'l11-t1']);
  assert.equal(meta.schema, 'rust-workbench-progress.v2');
  assert.equal(meta.curriculumVersion, CURRICULUM_VERSION);
  assert.deepEqual(meta.completedLessonSlugs, ['rust-bool', 'ieee-levels']);
  assert.equal(TASK_ID_BY_SLUG.get(meta.completedTaskSlugs![1]), 'l11-t1');

  const v2Json = JSON.stringify({
    ...meta,
    exportedAt: new Date().toISOString(),
    activeLessonId: 11,
    completedLessons: [999], // intentionally wrong numeric ID to prove slug resolution wins
    completedTaskIds: ['l99-t9'],
    codeByLesson: {},
    quirkHistoryByLesson: {},
  });
  const importedV2 = validateProgressBackup(v2Json);
  assert.equal(importedV2.ok, true);
  if (importedV2.ok) {
    assert.deepEqual(importedV2.data.completedLessons, [1, 11]);
    assert.deepEqual(importedV2.data.completedTaskIds, ['l1-t3', 'l11-t1']);
    assert.equal(importedV2.data.upgradeReport, undefined);
  }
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

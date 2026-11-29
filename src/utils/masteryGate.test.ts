import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank.ts';
import {
  buildCumulativeLessonRange,
  clampLessonIdToUnlocked,
  DEFAULT_MASTERY_STATS,
  evaluateCurriculumGates,
  MASTERY_GATE_MIN_SKILL_PCT,
  reconcileGatedCompletedLessons,
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
  SYNTHESIS_GATE_MIN_SPRINT_PCT,
} from './masteryEngine.ts';
import {
  migrateProgressPayload,
  runLocalStorageCurriculumMigration,
  type StorageLike,
} from './curriculumMigration.ts';
import { validateProgressBackup } from './progressBackup.ts';
import { computeNextBestAction } from './learningCompass.ts';
import { STORAGE_KEYS } from '../hooks/progress/storageKeys.ts';
import type { MasteryStats } from '../types/workbench.ts';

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

/**
 * Helper: cleanly satisfies Stage A (guided rustc steps) + Stage B (Lesson K deep mastery)
 * without satisfying Stage C (Combined 1..K Synthesis).
 */
function passLessonStageAAndB(
  lessonId: number,
  state: { completedTaskIds: string[]; stats: MasteryStats },
  now: number
): { completedTaskIds: string[]; stats: MasteryStats } {
  const lesson = DEFAULT_LESSONS.find((l) => l.id === lessonId)!;
  let stats = state.stats;
  const completedTaskIds = [...state.completedTaskIds];

  // Stage A: all guided steps verified by rustc at current revision
  for (const task of lesson.miniTasks) {
    if (!completedTaskIds.includes(task.id)) completedTaskIds.push(task.id);
    stats = recordTaskCompletionEvidence(stats, task.id, {
      independence: 'independent',
      attempts: 1,
      hintsUsed: 0,
      completedAt: now,
      verifiedRevision: 2,
    });
  }

  // Stage B1: pass >= 2 distinct Predict-rustc questions targeting this lesson
  const lessonQs = MASTERY_PREDICT_BANK.filter((q) => q.lessons.includes(lessonId));
  for (const q of lessonQs.slice(0, 3)) {
    stats = recordMasteryOutcome(stats, q, true, now, { modality: 'predict' });
  }

  // Stage B2: ensure primary skill has strong distinct coding + recall evidence >= 80%
  for (let i = 1; i <= 4; i++) {
    stats = recordMasteryOutcome(
      stats,
      {
        id: `synthetic-l${lessonId}-q${i}`,
        skillFocus: lesson.primarySkill,
        difficulty: 'edge-case',
      },
      true,
      now,
      { modality: 'predict' }
    );
  }

  // Stage B3: pass >= 1 rustc-verified coding drill for Lesson K (single-lesson scope)
  const drillRes = recordDrillPassOutcome(
    stats,
    {
      mode: 'scratch-challenge',
      title: `L${lessonId} Independent Proof`,
      lessonIds: [lessonId],
      difficulty: 'edge-case',
      skillFocus: lesson.primarySkill,
    },
    now
  );
  stats = drillRes.stats;

  return { completedTaskIds, stats };
}

/**
 * Helper: satisfies Stage C (Combined 1..K Synthesis) via a qualifying Combined 1..K Sprint
 * (>= 85%, >= 4 rounds) + Combined 1..K Coding Drill uniting Lesson K with earlier lessons.
 */
function passLessonStageC(
  lessonId: number,
  state: { completedTaskIds: string[]; stats: MasteryStats },
  now: number
): { completedTaskIds: string[]; stats: MasteryStats } {
  const lesson = DEFAULT_LESSONS.find((l) => l.id === lessonId)!;
  const range = buildCumulativeLessonRange(lessonId);
  let stats = recordCompletedSprint(
    state.stats,
    {
      totalCount: 5,
      correctCount: 5,
      accuracyPct: 100,
      totalElapsedSec: 90,
      avgSecondsPerRound: 18,
      gradeLabel: 'Spec Fluent',
      missedQuestionIds: [],
      missedProperties: [],
    },
    {
      lessonIds: range,
      source: 'sprint',
    }
  );

  const combinedDrill = recordDrillPassOutcome(
    stats,
    {
      mode: 'scratch-challenge',
      title: `Combined L1–${lessonId} Synthesis Proof`,
      lessonIds: range,
      difficulty: 'edge-case',
      skillFocus: lesson.primarySkill,
    },
    now + 1000
  );
  stats = combinedDrill.stats;

  return { completedTaskIds: state.completedTaskIds, stats };
}

test('Fresh learner has only Lesson 1 unlocked, Lessons 2–14 locked, and 0 verified completions', () => {
  const now = 1_750_000_000_000;
  const snapshot = evaluateCurriculumGates({
    lessons: DEFAULT_LESSONS,
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    now,
  });

  assert.equal(snapshot.maxUnlockedLessonId, 1);
  assert.deepEqual(snapshot.unlockedLessonIds, [1]);
  assert.equal(snapshot.lockedLessonIds.length, DEFAULT_LESSONS.length - 1);
  assert.deepEqual(snapshot.verifiedCompletedLessons, []);
  assert.equal(snapshot.byLessonId[1].isUnlocked, true);
  assert.equal(snapshot.byLessonId[2].isUnlocked, false);
  assert.equal(clampLessonIdToUnlocked(11, snapshot), 1);
});

test('Completing guided rustc steps alone (or manual check-offs) NEVER unlocks Lesson 2 or marks Lesson 1 verified', () => {
  const now = 1_750_000_000_000;
  const lesson1 = DEFAULT_LESSONS[0];
  const taskIds = lesson1.miniTasks.map((t) => t.id);

  // 1) Manual check-offs do not even pass Stage A
  let manualStats = DEFAULT_MASTERY_STATS;
  for (const id of taskIds) {
    manualStats = recordTaskCompletionEvidence(manualStats, id, {
      independence: 'manual',
      attempts: 0,
      hintsUsed: 0,
      completedAt: now,
      verifiedRevision: 2,
    });
  }
  const manualSnap = evaluateCurriculumGates({
    completedTaskIds: taskIds,
    masteryStats: manualStats,
    now,
  });
  assert.equal(manualSnap.byLessonId[1].guidedTasksPassed, false);
  assert.equal(manualSnap.byLessonId[1].gatePassed, false);
  assert.deepEqual(manualSnap.unlockedLessonIds, [1]);
  assert.deepEqual(manualSnap.verifiedCompletedLessons, []);

  // 2) Real rustc guided steps pass Stage A, but Stage B (Deep Mastery) keeps Lesson 2 LOCKED
  let rustcStats = DEFAULT_MASTERY_STATS;
  for (const id of taskIds) {
    rustcStats = recordTaskCompletionEvidence(rustcStats, id, {
      independence: 'independent',
      attempts: 1,
      hintsUsed: 0,
      completedAt: now,
      verifiedRevision: 2,
    });
  }
  const guidedOnlySnap = evaluateCurriculumGates({
    completedTaskIds: taskIds,
    masteryStats: rustcStats,
    now,
  });
  assert.equal(guidedOnlySnap.byLessonId[1].guidedTasksPassed, true);
  assert.equal(guidedOnlySnap.byLessonId[1].lessonMasteryPassed, false);
  assert.equal(guidedOnlySnap.byLessonId[1].gatePassed, false);
  assert.deepEqual(guidedOnlySnap.unlockedLessonIds, [1]);
  assert.deepEqual(guidedOnlySnap.verifiedCompletedLessons, []);
});

test('Progressive unlock chain: L1 Deep Mastery -> L2; L2 Mastery + Combined 1–2 Synthesis -> L3; L3 Mastery + Combined 1–3 Synthesis -> L4', () => {
  const now = 1_750_000_000_000;
  let progress = { completedTaskIds: [] as string[], stats: DEFAULT_MASTERY_STATS };

  // --- Lesson 1: Stage A + Stage B unlocks Lesson 2 (Lesson 3 remains locked) ---
  progress = passLessonStageAAndB(1, progress, now);
  const afterL1 = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now,
  });
  assert.equal(afterL1.byLessonId[1].gatePassed, true);
  assert.ok(afterL1.byLessonId[1].primarySkillPct >= MASTERY_GATE_MIN_SKILL_PCT);
  assert.deepEqual(afterL1.verifiedCompletedLessons, [1]);
  assert.deepEqual(afterL1.unlockedLessonIds, [1, 2]);
  assert.equal(afterL1.byLessonId[2].isUnlocked, true);
  assert.equal(afterL1.byLessonId[3].isUnlocked, false);

  // --- Lesson 2: Stage A + Stage B WITHOUT Combined 1–2 Synthesis MUST keep Lesson 3 LOCKED ---
  progress = passLessonStageAAndB(2, progress, now + 5_000);
  const afterL2NoSynth = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 5_000,
  });
  assert.equal(afterL2NoSynth.byLessonId[2].guidedTasksPassed, true);
  assert.equal(afterL2NoSynth.byLessonId[2].lessonMasteryPassed, true);
  assert.equal(afterL2NoSynth.byLessonId[2].requiresSynthesis, true);
  assert.equal(afterL2NoSynth.byLessonId[2].synthesisPassed, false);
  assert.equal(afterL2NoSynth.byLessonId[2].gatePassed, false);
  assert.deepEqual(afterL2NoSynth.unlockedLessonIds, [1, 2]);
  assert.equal(afterL2NoSynth.byLessonId[3].isUnlocked, false);

  // Learning Compass guides directly to Combined L1–2 Synthesis Exam
  const compassAtL2 = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 2,
    completedLessons: afterL2NoSynth.verifiedCompletedLessons,
    completedTaskIds: progress.completedTaskIds,
    errorCountsByLesson: {},
    masteryStats: progress.stats,
    now: now + 5_000,
  });
  assert.equal(compassAtL2?.kind, 'synthesis-exam');
  assert.equal(compassAtL2?.synthesisUpToLessonId, 2);

  // A low-scoring Combined 1–2 Sprint (< 85%) MUST NOT pass Stage C
  const lowSprintStats = recordCompletedSprint(
    progress.stats,
    {
      totalCount: 5,
      correctCount: 3,
      accuracyPct: 60,
      totalElapsedSec: 100,
      avgSecondsPerRound: 20,
      gradeLabel: 'Solid Foundation',
      missedQuestionIds: [],
      missedProperties: [],
    },
    { lessonIds: [1, 2], source: 'sprint' }
  );
  const lowSprintSnap = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: lowSprintStats,
    now: now + 6_000,
  });
  assert.equal(lowSprintSnap.byLessonId[2].synthesisSprintPassed, false);
  assert.equal(lowSprintSnap.byLessonId[2].synthesisBestSprintPct, 60);
  assert.equal(lowSprintSnap.byLessonId[3].isUnlocked, false);

  // --- Lesson 2: Passing Combined 1–2 Synthesis (>= 85% Sprint + Combined 1–2 Drill) unlocks Lesson 3 ---
  progress = passLessonStageC(2, progress, now + 10_000);
  const afterL2Full = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 10_000,
  });
  assert.equal(afterL2Full.byLessonId[2].synthesisPassed, true);
  assert.ok(
    (afterL2Full.byLessonId[2].synthesisBestSprintPct ?? 0) >= SYNTHESIS_GATE_MIN_SPRINT_PCT
  );
  assert.equal(afterL2Full.byLessonId[2].gatePassed, true);
  assert.deepEqual(afterL2Full.verifiedCompletedLessons, [1, 2]);
  assert.deepEqual(afterL2Full.unlockedLessonIds, [1, 2, 3]);
  assert.equal(afterL2Full.byLessonId[3].isUnlocked, true);
  assert.equal(afterL2Full.byLessonId[4].isUnlocked, false);

  // --- Lesson 3: Stage A + Stage B alone keeps Lesson 4 LOCKED ---
  progress = passLessonStageAAndB(3, progress, now + 20_000);
  const afterL3NoSynth = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 20_000,
  });
  assert.equal(afterL3NoSynth.byLessonId[3].lessonMasteryPassed, true);
  assert.equal(afterL3NoSynth.byLessonId[3].synthesisPassed, false);
  assert.equal(afterL3NoSynth.byLessonId[4].isUnlocked, false);

  // A Combined Sprint covering only [2, 3] (missing L1 breadth = 2 < min(3, 4) = 3) MUST NOT unlock Lesson 4
  const narrowSprintStats = recordCompletedSprint(
    progress.stats,
    {
      totalCount: 5,
      correctCount: 5,
      accuracyPct: 100,
      totalElapsedSec: 90,
      avgSecondsPerRound: 18,
      gradeLabel: 'Spec Fluent',
      missedQuestionIds: [],
      missedProperties: [],
    },
    { lessonIds: [2, 3], source: 'sprint' }
  );
  const narrowSnap = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: narrowSprintStats,
    now: now + 21_000,
  });
  assert.equal(narrowSnap.byLessonId[3].synthesisSprintPassed, false);
  assert.equal(narrowSnap.byLessonId[4].isUnlocked, false);

  // --- Lesson 3: Passing Combined 1–3 Synthesis unlocks Lesson 4 ---
  progress = passLessonStageC(3, progress, now + 25_000);
  const afterL3Full = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 25_000,
  });
  assert.equal(afterL3Full.byLessonId[3].gatePassed, true);
  assert.deepEqual(afterL3Full.verifiedCompletedLessons, [1, 2, 3]);
  assert.deepEqual(afterL3Full.unlockedLessonIds, [1, 2, 3, 4]);
  assert.equal(afterL3Full.byLessonId[4].isUnlocked, true);
  assert.equal(afterL3Full.byLessonId[5].isUnlocked, false);
});

test('Previous-version v3 learner gets completion bar retracted & downstream lessons locked WHILE 100% of mastery metrics & saved code are preserved', () => {
  const now = 1_750_000_000_000;
  const richPriorMastery: MasteryStats = {
    ...DEFAULT_MASTERY_STATS,
    totalAnswered: 18,
    totalCorrect: 15,
    bestSprintPct: 90,
    sprintsCompleted: 3,
    seenQuestionIds: ['p-bool-1', 'p-num-1'],
    passedQuestionIds: ['p-bool-1', 'p-num-1'],
    missedQuestionIds: [],
    bySkill: {
      'mutability-shadowing': {
        answered: 6,
        correct: 5,
        drillsPassed: 0,
        distinctPassedIds: ['p-bool-1'],
        recentSamples: [{ ok: 1, w: 1.6, itemId: 'p-bool-1' }],
        lastPracticedAt: now - 3600_000,
      },
      'numeric-overflow-casts': {
        answered: 12,
        correct: 10,
        drillsPassed: 1,
        distinctPassedIds: ['p-num-1'],
        recentSamples: [{ ok: 1, w: 1.6, itemId: 'p-num-1' }],
        lastPracticedAt: now - 3600_000,
      },
    },
    taskMastery: {
      'l1-t1': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: now, verifiedRevision: 1 },
      'l1-t2': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: now, verifiedRevision: 1 },
      'l1-t3': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: now, verifiedRevision: 2 },
    },
  };

  const legacyV3Storage = createMemoryStorage({
    [STORAGE_KEYS.curriculumVersion]: 3,
    [STORAGE_KEYS.activeLessonId]: 11,
    [STORAGE_KEYS.completedLessons]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    [STORAGE_KEYS.completedTasks]: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1', 'l2-t2', 'l2-t3'],
    [STORAGE_KEYS.staleTaskIds]: [],
    [STORAGE_KEYS.masteryStats]: richPriorMastery,
    [STORAGE_KEYS.errorCounts]: { 1: { E0308: 2 }, 11: { E0277: 1 } },
    [STORAGE_KEYS.codeByLesson]: {
      1: 'fn main() { println!("saved l1"); }',
      11: 'fn main() { println!("saved l11"); }',
    },
  });

  const report = runLocalStorageCurriculumMigration(legacyV3Storage, STORAGE_KEYS);
  assert.ok(report, 'Expected v4 Mastery Gate upgrade report on previous-version learner');
  assert.deepEqual(report.retractedLessonIds, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(report.retractedFromLessonId, 11);
  assert.ok(report.recommendations.some((r) => r.kind === 'mastery-gate'));

  const dumped = legacyV3Storage.dump();
  // Retraction & lockout enforced
  assert.equal(dumped[STORAGE_KEYS.activeLessonId], 1);
  assert.deepEqual(dumped[STORAGE_KEYS.completedLessons], []);

  // 100% of prior mastery metrics, compiler history, and saved code preserved intact!
  const preservedStats = dumped[STORAGE_KEYS.masteryStats] as MasteryStats;
  assert.equal(preservedStats.totalAnswered, 18);
  assert.equal(preservedStats.totalCorrect, 15);
  assert.equal(preservedStats.bestSprintPct, 90);
  assert.deepEqual(preservedStats.passedQuestionIds, ['p-bool-1', 'p-num-1']);
  assert.equal(preservedStats.bySkill['numeric-overflow-casts']?.answered, 12);
  assert.deepEqual(dumped[STORAGE_KEYS.errorCounts], {
    1: { E0308: 2 },
    11: { E0277: 1 },
  });
  const savedCode = dumped[STORAGE_KEYS.codeByLesson] as Record<string, string>;
  assert.equal(savedCode['11'], 'fn main() { println!("saved l11"); }');

  // Imported JSON backup also retracts unverified completions while keeping masteryStats
  const backupJson = JSON.stringify({
    schema: 'rust-workbench-progress.v2',
    curriculumVersion: 3,
    exportedAt: '2026-01-01T00:00:00.000Z',
    activeLessonId: 8,
    completedLessons: [1, 2, 3, 4, 5, 6, 7, 8],
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    codeByLesson: { 8: 'fn main() { println!("l8"); }' },
    quirkHistoryByLesson: {},
    masteryStats: richPriorMastery,
  });
  const imported = validateProgressBackup(backupJson);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.data.activeLessonId, 1);
    assert.deepEqual(imported.data.completedLessons, []);
    assert.equal(imported.data.masteryStats?.totalAnswered, 18);
    assert.equal(imported.data.masteryStats?.totalCorrect, 15);
    assert.equal(imported.data.codeByLesson[8], 'fn main() { println!("l8"); }');
    assert.ok((imported.data.upgradeReport?.retractedLessonIds?.length ?? 0) > 0);
  }
});

test('reconcileGatedCompletedLessons and migrateProgressPayload honor already-proven mastery without losing verified lessons', () => {
  const now = 1_750_000_000_000;
  let progress = { completedTaskIds: [] as string[], stats: DEFAULT_MASTERY_STATS };
  progress = passLessonStageAAndB(1, progress, now);

  const outcome = migrateProgressPayload(
    {
      activeLessonId: 5,
      completedLessons: [1, 2, 3, 4, 5],
      completedTaskIds: progress.completedTaskIds,
      masteryStats: progress.stats,
    },
    { now }
  );

  // Lesson 1 legitimately passed Stage A + Stage B -> kept! Lessons 2..5 retracted, active clamped to L2
  assert.deepEqual(outcome.migrated.completedLessons, [1]);
  assert.deepEqual(outcome.retractedLessonIds, [2, 3, 4, 5]);
  assert.equal(outcome.migrated.activeLessonId, 2);

  const snap = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now,
  });
  const reconciled = reconcileGatedCompletedLessons([1, 2, 3], snap);
  assert.deepEqual(reconciled.nextCompletedLessons, [1]);
  assert.deepEqual(reconciled.retractedLessonIds, [2, 3]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import {
  buildCumulativeLessonRange,
  clampLessonIdToUnlocked,
  DEFAULT_MASTERY_STATS,
  evaluateCurriculumGates,
  isSynthesisCheckpointLesson,
  MASTERY_GATE_MIN_SKILL_PCT,
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordTaskCompletionEvidence,
  SYNTHESIS_CHECKPOINT_LESSON_IDS,
  SYNTHESIS_GATE_MIN_SPRINT_PCT,
} from '../masteryEngine.ts';
import { computeNextBestAction } from '../guideMasteryDirective.ts';
import { passLessonStageAAndB, passLessonStageC } from '../../testUtils/masteryGateFixtures.ts';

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

test('Progressive unlock chain & Cognitive-Boundary Synthesis Checkpoints ([3, 5, 8, 10, 12, 14]) work 100% offline', () => {
  const now = 1_750_000_000_000;
  let progress = { completedTaskIds: [] as string[], stats: DEFAULT_MASTERY_STATS };

  assert.deepEqual([...SYNTHESIS_CHECKPOINT_LESSON_IDS], [3, 5, 8, 10, 12, 14]);

  // --- Lesson 1: Stage A + Stage B unlocks Lesson 2 ---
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

  // --- Lesson 2: Non-checkpoint lesson passes with Stage A + Stage B (unless enforceAllLessonsSynthesis is true) ---
  progress = passLessonStageAAndB(2, progress, now + 5_000);
  const afterL2StrictAll = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 5_000,
    enforceAllLessonsSynthesis: true,
  });
  assert.equal(afterL2StrictAll.byLessonId[2].requiresSynthesis, true);
  assert.equal(afterL2StrictAll.byLessonId[2].gatePassed, false);

  const afterL2Standard = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 5_000,
  });
  assert.equal(afterL2Standard.byLessonId[2].requiresSynthesis, false);
  assert.equal(afterL2Standard.byLessonId[2].gatePassed, true);
  assert.deepEqual(afterL2Standard.unlockedLessonIds, [1, 2, 3]);

  // --- Lesson 3 (Scalar Capstone Checkpoint): Stage A + Stage B alone keeps Lesson 4 LOCKED ---
  progress = passLessonStageAAndB(3, progress, now + 10_000);
  const afterL3NoSynth = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 10_000,
  });
  assert.equal(afterL3NoSynth.byLessonId[3].requiresSynthesis, true);
  assert.equal(afterL3NoSynth.byLessonId[3].lessonMasteryPassed, true);
  assert.equal(afterL3NoSynth.byLessonId[3].synthesisPassed, false);
  assert.equal(afterL3NoSynth.byLessonId[3].gatePassed, false);
  assert.equal(afterL3NoSynth.byLessonId[4].isUnlocked, false);

  // Learning Compass guides directly to Combined L1–3 Synthesis Exam
  const compassAtL3 = computeNextBestAction({
    lessons: DEFAULT_LESSONS,
    activeLessonId: 3,
    completedLessons: afterL3NoSynth.verifiedCompletedLessons,
    completedTaskIds: progress.completedTaskIds,
    errorCountsByLesson: {},
    masteryStats: progress.stats,
    now: now + 10_000,
  });
  assert.equal(compassAtL3?.kind, 'synthesis-exam');
  assert.equal(compassAtL3?.synthesisUpToLessonId, 3);

  // A low-scoring Combined 1–3 Sprint (< 85%) or narrow [2, 3] Sprint MUST NOT unlock Lesson 4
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
    { lessonIds: [1, 2, 3], source: 'sprint' }
  );
  const lowSprintSnap = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: lowSprintStats,
    now: now + 11_000,
  });
  assert.equal(lowSprintSnap.byLessonId[3].synthesisSprintPassed, false);
  assert.equal(lowSprintSnap.byLessonId[3].synthesisBestSprintPct, 60);
  assert.equal(lowSprintSnap.byLessonId[4].isUnlocked, false);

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
    now: now + 12_000,
  });
  assert.equal(narrowSnap.byLessonId[3].synthesisSprintPassed, false);
  assert.equal(narrowSnap.byLessonId[4].isUnlocked, false);

  // --- Lesson 3: Passing Combined 1–3 Synthesis unlocks Lesson 4 ---
  progress = passLessonStageC(3, progress, now + 15_000);
  const afterL3Full = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 15_000,
  });
  assert.equal(afterL3Full.byLessonId[3].synthesisPassed, true);
  assert.ok(
    (afterL3Full.byLessonId[3].synthesisBestSprintPct ?? 0) >= SYNTHESIS_GATE_MIN_SPRINT_PCT
  );
  assert.equal(afterL3Full.byLessonId[3].gatePassed, true);
  assert.deepEqual(afterL3Full.verifiedCompletedLessons, [1, 2, 3]);
  assert.deepEqual(afterL3Full.unlockedLessonIds, [1, 2, 3, 4]);
});

test('Offline / No-API-Key Progression Contract: all 14 lessons unlock and verify 100% offline using only curated Predict questions and curated coding drills', () => {
  const baseNow = 1_750_000_000_000;
  let progress = { completedTaskIds: [] as string[], stats: DEFAULT_MASTERY_STATS };

  for (let lessonId = 1; lessonId <= DEFAULT_LESSONS.length; lessonId++) {
    const stepTime = baseNow + lessonId * 60_000;
    progress = passLessonStageAAndB(lessonId, progress, stepTime);

    if (isSynthesisCheckpointLesson(lessonId)) {
      const beforeSynth = evaluateCurriculumGates({
        completedTaskIds: progress.completedTaskIds,
        masteryStats: progress.stats,
        now: stepTime,
      });
      assert.equal(
        beforeSynth.byLessonId[lessonId].gatePassed,
        false,
        `Synthesis checkpoint Lesson ${lessonId} must require Stage C before passing`
      );
      progress = passLessonStageC(lessonId, progress, stepTime + 5_000);
    }

    const snap = evaluateCurriculumGates({
      completedTaskIds: progress.completedTaskIds,
      masteryStats: progress.stats,
      now: stepTime + 10_000,
    });
    assert.equal(
      snap.byLessonId[lessonId].gatePassed,
      true,
      `Expected Lesson ${lessonId} gate to pass 100% offline (skillPct=${snap.byLessonId[lessonId].primarySkillPct}%)`
    );
    if (lessonId < DEFAULT_LESSONS.length) {
      assert.equal(
        snap.byLessonId[lessonId + 1].isUnlocked,
        true,
        `Expected Lesson ${lessonId + 1} to unlock offline after Lesson ${lessonId}`
      );
    }
  }

  const finalSnap = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: baseNow + 15 * 60_000,
  });
  assert.equal(finalSnap.verifiedCompletedLessons.length, 14);
  assert.equal(finalSnap.maxUnlockedLessonId, 14);
});

test('Standalone IEEE 754 course (Lessons 11–14) progresses through Stage C Synthesis Checkpoints (L12 & L14) with zero Rust prerequisites and course-relative labels', () => {
  const now = 1_750_000_000_000;
  const ieeeLessons = DEFAULT_LESSONS.filter((l) => l.id >= 11 && l.id <= 14);
  let progress = { completedTaskIds: [] as string[], stats: DEFAULT_MASTERY_STATS };

  // 1. Fresh standalone IEEE 754 learner starts at Lesson 11 (display Lesson 1)
  const freshSnap = evaluateCurriculumGates({
    lessons: ieeeLessons,
    completedTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    now,
  });
  assert.equal(freshSnap.maxUnlockedLessonId, 11);
  assert.deepEqual(freshSnap.unlockedLessonIds, [11]);
  assert.equal(
    freshSnap.byLessonId[11].lessonMasteryCriteria[0].label,
    'Lesson 1 Predict-rustc recall'
  );
  assert.equal(freshSnap.byLessonId[11].lessonMasteryCriteria[2].actionLabel, 'Drill L1');

  // 2. Pass Lesson 11 (IEEE L1) Stage A + Stage B -> unlocks Lesson 12 (IEEE L2)
  progress = passLessonStageAAndB(11, progress, now);
  const afterL11 = evaluateCurriculumGates({
    lessons: ieeeLessons,
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 1000,
  });
  assert.equal(afterL11.byLessonId[11].gatePassed, true);
  assert.deepEqual(afterL11.unlockedLessonIds, [11, 12]);

  // 3. Pass Lesson 12 (IEEE L2) Stage A + Stage B -> Stage C Synthesis is required over [11, 12] (L1–2)
  progress = passLessonStageAAndB(12, progress, now + 2000);
  const afterL12StageB = evaluateCurriculumGates({
    lessons: ieeeLessons,
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 3000,
  });
  assert.equal(afterL12StageB.byLessonId[12].requiresSynthesis, true);
  assert.equal(afterL12StageB.byLessonId[12].synthesisPassed, false);
  assert.equal(
    afterL12StageB.byLessonId[12].synthesisCriteria[0].label,
    'Combined Lessons 1–2 Exam >= 85%'
  );
  assert.equal(afterL12StageB.byLessonId[12].synthesisCriteria[0].actionLabel, 'Exam L1–2');
  assert.equal(afterL12StageB.byLessonId[12].synthesisCriteria[1].actionLabel, 'Synthesize L1–2');

  // 4. Pass Stage C Synthesis at Lesson 12 using ONLY standalone IEEE range [11, 12] (zero Rust lessons 1..10!)
  const range11To12 = buildCumulativeLessonRange(12, 11);
  assert.deepEqual(range11To12, [11, 12]);
  progress.stats = recordCompletedSprint(
    progress.stats,
    {
      totalCount: 4,
      correctCount: 4,
      accuracyPct: 100,
      totalElapsedSec: 60,
      avgSecondsPerRound: 15,
      gradeLabel: 'Spec Fluent',
      missedQuestionIds: [],
      missedProperties: [],
    },
    { lessonIds: range11To12, source: 'sprint', now: now + 4000 }
  );
  progress.stats = recordDrillPassOutcome(
    progress.stats,
    {
      mode: 'fix-bug',
      title: 'IEEE L1–2 Combined Synthesis',
      starterCode: 'fn main() { println!("(1026, 3)"); }',
      lessonIds: range11To12,
      difficulty: 'edge-case',
      skillFocus: 'auto',
    },
    now + 5000
  ).stats;

  const afterL12Synth = evaluateCurriculumGates({
    lessons: ieeeLessons,
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: now + 6000,
  });
  assert.equal(afterL12Synth.byLessonId[12].synthesisPassed, true);
  assert.equal(afterL12Synth.byLessonId[12].gatePassed, true);
  assert.deepEqual(afterL12Synth.unlockedLessonIds, [11, 12, 13]);
  assert.deepEqual(afterL12Synth.verifiedCompletedLessons, [11, 12]);
});

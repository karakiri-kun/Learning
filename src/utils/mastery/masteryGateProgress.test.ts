import test from 'node:test';
import assert from 'node:assert/strict';
import { MASTERY_PREDICT_BANK } from '../../data/masteryBank.ts';
import {
  buildCumulativeLessonRange,
  buildSolvedDrillId,
  clampLessonIdToUnlocked,
  computeSkillMasteryScore,
  DEFAULT_MASTERY_STATS,
  evaluateCurriculumGates,
  MASTERY_GATE_MIN_SKILL_PCT,
  reconcileGatedCompletedLessons,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
  sanitizeMasteryStats,
} from '../masteryEngine.ts';
import {
  migrateProgressPayload,
  runLocalStorageCurriculumMigration,
} from '../migration/migrationMapper.ts';
import { validateProgressBackup } from '../progressBackup.ts';
import { verifyMiniTask } from '../taskVerifier.ts';
import { STORAGE_KEYS } from '../../hooks/progress/storageKeys.ts';
import type { MasteryStats } from '../../types/workbench.ts';
import {
  createJsonMemoryStorage,
  passLessonStageAAndB,
  passLessonStageC,
} from '../../testUtils/masteryGateFixtures.ts';

test('Forgetting-curve separation: time-based staleness flags staleReviewLessonIds without domino-collapsing unlocked lessons or booting activeLessonId back to Lesson 1', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const t0 = 1_750_000_000_000;
  let progress = { completedTaskIds: [] as string[], stats: DEFAULT_MASTERY_STATS };

  // Master Lessons 1, 2, and 3 at t0
  progress = passLessonStageAAndB(1, progress, t0);
  progress = passLessonStageAAndB(2, progress, t0 + 1000);
  progress = passLessonStageAAndB(3, progress, t0 + 2000);
  progress = passLessonStageC(3, progress, t0 + 3000);

  const atT0 = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: t0 + 5000,
  });
  assert.deepEqual(atT0.unlockedLessonIds, [1, 2, 3, 4]);
  assert.deepEqual(atT0.verifiedCompletedLessons, [1, 2, 3]);
  assert.deepEqual(atT0.staleReviewLessonIds, []);

  // Advance 30 days without touching Lesson 1..3:
  // Retention review debt is flagged, but structuralGatePassed keeps Lessons 1..4 UNLOCKED!
  const t30d = t0 + 30 * dayMs;
  const after30Days = evaluateCurriculumGates({
    completedTaskIds: progress.completedTaskIds,
    masteryStats: progress.stats,
    now: t30d,
  });
  assert.equal(after30Days.byLessonId[1].primarySkillStale, true);
  assert.equal(after30Days.byLessonId[1].structuralGatePassed, true);
  assert.equal(after30Days.byLessonId[1].gatePassed, true);
  assert.ok((after30Days.staleReviewLessonIds ?? []).includes(1));
  assert.deepEqual(after30Days.unlockedLessonIds, [1, 2, 3, 4]);
  assert.deepEqual(after30Days.verifiedCompletedLessons, [1, 2, 3]);
  assert.equal(clampLessonIdToUnlocked(4, after30Days), 4);
});

test('Combined Synthesis Drills with skillFocus="auto" credit the frontier lesson primarySkill AND refresh constituent lesson lastPracticedAt', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const t0 = 1_750_000_000_000;
  let progress = { completedTaskIds: [] as string[], stats: DEFAULT_MASTERY_STATS };
  progress = passLessonStageAAndB(1, progress, t0);

  const l1Before = progress.stats.bySkill['mutability-shadowing']!;
  assert.equal(l1Before.lastPracticedAt, t0);

  // 15 days later, learner passes a Combined L1..12 Synthesis Drill with skillFocus: 'auto'
  const t15d = t0 + 15 * dayMs;
  const range1To12 = buildCumulativeLessonRange(12);
  const combinedRes = recordDrillPassOutcome(
    progress.stats,
    {
      mode: 'scratch-challenge',
      title: 'Combined L1–12 IEEE 754 Bit Layout Synthesis',
      starterCode: 'fn main() { let x = (6.5_f32.to_bits() >> 23) & 0xff; println!("{x}"); }',
      lessonIds: range1To12,
      difficulty: 'edge-case',
      skillFocus: 'auto',
    },
    t15d
  );

  assert.equal(combinedRes.newlyCredited, true);
  // 1) Primary credit goes to Lesson 12's primarySkill ('ieee754-formats-bits'), NOT 'compound-nesting'
  assert.equal(
    combinedRes.stats.bySkill['ieee754-formats-bits']?.drillsPassed,
    1,
    'Combined L1..12 drill with skillFocus=auto must credit frontier Lesson 12 primarySkill'
  );
  assert.equal(
    combinedRes.stats.bySkill['compound-nesting']?.drillsPassed ?? 0,
    0,
    'Combined L1..12 drill must not dump primary credit into compound-nesting'
  );
  // 2) Constituent Lesson 1 ('mutability-shadowing') has its lastPracticedAt refreshed to t15d!
  assert.equal(
    combinedRes.stats.bySkill['mutability-shadowing']?.lastPracticedAt,
    t15d,
    'Combined L1..12 drill must refresh lastPracticedAt on constituent skills'
  );
});

test('Anti-cheating guards: strict compilerVerified === true enforcement, content-hashed drill deduplication, and small-bank cleared-miss Bayesian recovery', () => {
  const now = 1_750_000_000_000;

  // 1. Content-hashed buildSolvedDrillId distinguishes drills with identical mode+title but different starterCode
  const idA = buildSolvedDrillId('fix-bug', 'Fix Bit Mask', {
    starterCode: 'fn main() { let a = 0xAF & 0x03; println!("{a}"); }',
    lessonIds: [10],
  });
  const idB = buildSolvedDrillId('fix-bug', 'Fix Bit Mask', {
    starterCode: 'fn main() { let b = 0xAF >> 4; println!("{b}"); }',
    lessonIds: [10],
  });
  assert.notEqual(idA, idB);

  let stats = DEFAULT_MASTERY_STATS;
  const resA = recordDrillPassOutcome(
    stats,
    {
      mode: 'fix-bug',
      title: 'Fix Bit Mask',
      starterCode: 'fn main() { let a = 0xAF & 0x03; println!("{a}"); }',
      lessonIds: [10],
      skillFocus: 'ieee754-formats-bits',
    },
    now
  );
  assert.equal(resA.newlyCredited, true);

  // Exact same starterCode is deduplicated
  const resDup = recordDrillPassOutcome(
    resA.stats,
    {
      mode: 'fix-bug',
      title: 'Fix Bit Mask',
      starterCode: 'fn main() { let a = 0xAF & 0x03; println!("{a}"); }',
      lessonIds: [10],
      skillFocus: 'ieee754-formats-bits',
    },
    now + 1000
  );
  assert.equal(resDup.newlyCredited, false);

  // Same title with different starterCode IS credited!
  const resB = recordDrillPassOutcome(
    resA.stats,
    {
      mode: 'fix-bug',
      title: 'Fix Bit Mask',
      starterCode: 'fn main() { let b = 0xAF >> 4; println!("{b}"); }',
      lessonIds: [10],
      skillFocus: 'ieee754-formats-bits',
    },
    now + 2000
  );
  assert.equal(resB.newlyCredited, true);
  assert.equal(resB.stats.bySkill['ieee754-formats-bits']?.drillsPassed, 2);

  // 2. Spoofed drillPassHistory entry without strict `compilerVerified: true` is rejected by sanitizer & gate
  const spoofedRaw = {
    ...DEFAULT_MASTERY_STATS,
    drillPassHistory: [
      {
        id: 'scratch-challenge:spoofed',
        mode: 'scratch-challenge',
        lessonIds: [1],
        skillFocus: 'mutability-shadowing',
        difficulty: 'standard',
        passedAt: now,
        // compilerVerified omitted -> sanitizer must coerce to false!
      },
    ],
  };
  const sanitized = sanitizeMasteryStats(spoofedRaw);
  assert.equal(sanitized.drillPassHistory?.[0]?.compilerVerified, false);
  const gateWithSpoof = evaluateCurriculumGates({
    completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    masteryStats: sanitized,
    now,
  });
  assert.equal(gateWithSpoof.byLessonId[1].lessonDrillCount, 0);

  // 3. Small-bank Bayesian recovery: 1 early miss on Lesson 9 that is later cleared into distinctPassedIds
  //    + 3 independent guided tasks + 1 coding drill + 3 self-contained curated Predict passes reaches >= 80%
  const l9Questions = MASTERY_PREDICT_BANK.filter(
    (q) => q.lessons.includes(9) && q.lessons.every((id) => id <= 9)
  );
  assert.ok(l9Questions.length >= 3);
  let l9Stats = DEFAULT_MASTERY_STATS;
  // Early miss on first question
  l9Stats = recordMasteryOutcome(l9Stats, l9Questions[0], false, now, { modality: 'predict' });
  // Learner completes Lesson 9's 3 guided tasks independently
  for (const tid of ['l9-t1', 'l9-t2', 'l9-t3']) {
    l9Stats = recordTaskCompletionEvidence(
      l9Stats,
      tid,
      {
        independence: 'independent',
        attempts: 1,
        hintsUsed: 0,
        completedAt: now + 1000,
        verifiedRevision: 2,
      },
      9
    );
  }
  // Learner clears the missed question and passes the other Lesson 9 curated questions + 1 coding drill
  for (const q of l9Questions) {
    l9Stats = recordMasteryOutcome(l9Stats, q, true, now + 2000, { modality: 'predict' });
  }
  l9Stats = recordDrillPassOutcome(
    l9Stats,
    {
      mode: 'scratch-challenge',
      title: 'L9 Nibble & Dyadic Proof',
      starterCode: 'fn main() { println!("175"); }',
      lessonIds: [9],
      difficulty: 'edge-case',
      skillFocus: 'ieee754-formats-bits',
    },
    now + 3000
  ).stats;

  const l9Score = computeSkillMasteryScore(l9Stats.bySkill['ieee754-formats-bits'], now + 4000);
  assert.ok(
    l9Score.effectivePct >= MASTERY_GATE_MIN_SKILL_PCT,
    `Expected cleared miss + full offline L9 evidence to achieve >= 80%, got ${l9Score.effectivePct}%`
  );
});

test('Semantic expression-evaluated verifiers: accept algebraically equivalent Rust formulas/masks and reject dead overwritten bindings', () => {
  // 1. l11-t3 (hasEminFormula): accepts `1 + (-emax)` and rejects dead `let emin = 1 - emax; let emin = -126;`
  const validEminAlt = `fn main() {
    let p: i32 = 24;
    let emax: i32 = 127;
    let emin: i32 = 1 + (-emax);
    let q_min_normal: i32 = emin - (p - 1);
    println!("emin = {emin}, q_min_normal = {q_min_normal}");
}`;
  const validEminRes = verifyMiniTask('l11-t3', validEminAlt, {
    success: true,
    stdout: 'emin = -126, q_min_normal = -149\n',
    stderr: '',
    durationMs: 10,
  });
  assert.equal(validEminRes?.status, 'pass');

  const deadShadowedEmin = `fn main() {
    let p: i32 = 24;
    let emax: i32 = 127;
    let emin: i32 = 1 - emax;
    let emin: i32 = -126;
    let q_min_normal: i32 = -149;
    println!("emin = {emin}, q_min_normal = {q_min_normal}");
}`;
  const deadEminRes = verifyMiniTask('l11-t3', deadShadowedEmin, {
    success: true,
    stdout: 'emin = -126, q_min_normal = -149\n',
    stderr: '',
    durationMs: 10,
  });
  assert.notEqual(
    deadEminRes?.status,
    'pass',
    'Dead shadowed `let emin = 1 - emax; let emin = -126;` must not pass l11-t3'
  );

  // 2. l12-t3 (has11BitExponentMask): accepts binary literal `0b111_1111_1111` or `(1u64 << 11) - 1`
  const binary11MaskCode = `fn main() {
    let bits: u64 = 8.0_f64.to_bits();
    let mask: u64 = 0b111_1111_1111;
    let biased_e: u64 = (bits >> 52) & mask;
    let unbiased_e: i32 = (biased_e as i32) - 1023;
    println!("biased_e = {biased_e}, unbiased_e = {unbiased_e}");
}`;
  const binMaskRes = verifyMiniTask('l12-t3', binary11MaskCode, {
    success: true,
    stdout: 'biased_e = 1026, unbiased_e = 3\n',
    stderr: '',
    durationMs: 10,
  });
  assert.equal(binMaskRes?.status, 'pass');

  // 3. l14-t3 (hasCommutativeDecimal64Bias): accepts `(p - 2) + emax` and rejects hardcoded `398` with unused dead binding
  const validDec64Bias = `fn main() {
    let p: i32 = 16;
    let emax: i32 = 384;
    let n_digits: i32 = 3;
    let dec64_bias: i32 = (p - 2) + emax;
    let cohort_size: i32 = p - n_digits + 1;
    let non_canonical_declets: i32 = 1024 - 1000;
    println!("dec64_bias = {dec64_bias}, cohort_size = {cohort_size}, non_canonical_declets = {non_canonical_declets}");
}`;
  const validDec64Res = verifyMiniTask('l14-t3', validDec64Bias, {
    success: true,
    stdout: 'dec64_bias = 398, cohort_size = 14, non_canonical_declets = 24\n',
    stderr: '',
    durationMs: 10,
  });
  assert.equal(validDec64Res?.status, 'pass');

  const hardcodedDec64WithDeadVar = `fn main() {
    let p: i32 = 16;
    let emax: i32 = 384;
    let _dead: i32 = emax + p - 2;
    let dec64_bias: i32 = 398;
    let cohort_size: i32 = 14;
    let non_canonical_declets: i32 = 24;
    println!("dec64_bias = {dec64_bias}, cohort_size = {cohort_size}, non_canonical_declets = {non_canonical_declets}");
}`;
  const hardcodedDec64Res = verifyMiniTask('l14-t3', hardcodedDec64WithDeadVar, {
    success: true,
    stdout: 'dec64_bias = 398, cohort_size = 14, non_canonical_declets = 24\n',
    stderr: '',
    durationMs: 10,
  });
  assert.notEqual(
    hardcodedDec64Res?.status,
    'pass',
    'Unused dead `_dead = emax + p - 2` with hardcoded `dec64_bias = 398` must not pass l14-t3'
  );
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

  const legacyV3Storage = createJsonMemoryStorage({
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

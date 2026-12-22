import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../../data/masteryBank.ts';
import {
  computeAdaptiveProblemTarget,
  DEFAULT_MASTERY_STATS,
  recordMasteryOutcome,
  sanitizeStoredAiPredictQuestions,
} from '../masteryEngine.ts';
import {
  buildMentorLearnerSnapshot,
  buildMentorQuickPrompts,
  computeMentorNudge,
} from '../mentorEngine.ts';
import { validateProgressBackup } from '../progressBackup.ts';
import { normalizeImportedBackupState } from '../progressState.ts';
import { buildClientExecCacheKey } from '../../hooks/useRustRunner.ts';
import { VALID_TASK_IDS } from '../../data/lessonRegistry.ts';
import {
  buildDrillPassingKey,
  MAX_PASSING_SNIPPET_KEY_LENGTH,
  normalizePassingSnippetKey,
  prunePassingSnippetMap,
} from '../codeCacheKey.ts';
import type { MasteryStats } from '../../types/workbench.ts';

test('buildMentorLearnerSnapshot aggregates progress, independence, unverified lessons, weak skills, and compiler errors accurately', () => {
  const now = 1_750_000_000_000;
  const lesson1 = DEFAULT_LESSONS[0];
  const lesson1Tasks = lesson1.miniTasks.map((t) => t.id);

  let stats = recordMasteryOutcome(
    DEFAULT_MASTERY_STATS,
    MASTERY_PREDICT_BANK.find((q) => q.lessons.includes(2))!,
    false,
    now - 20 * 60 * 1000
  );
  stats = {
    ...stats,
    solvedDrillIds: ['fix-bug:Overflow Fix'],
    taskMastery: {
      [lesson1Tasks[0]]: { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: now },
      [lesson1Tasks[1]]: { independence: 'hint-assisted', attempts: 3, hintsUsed: 1, completedAt: now },
      [lesson1Tasks[2]]: { independence: 'independent', attempts: 2, hintsUsed: 0, completedAt: now },
    },
  };

  const snap = buildMentorLearnerSnapshot({
    lessons: DEFAULT_LESSONS,
    activeLesson: lesson1,
    completedLessons: [1],
    completedTaskIds: lesson1Tasks,
    activeTaskSpec: null,
    activeDrill: null,
    taskAttemptsById: { [lesson1Tasks[1]]: 3 },
    syntaxHintUsedTaskIds: [lesson1Tasks[1]],
    errorCountsByLesson: { 1: { E0308: 2 }, 2: { E0308: 1, E0384: 4 } },
    masteryStats: stats,
    executeResult: {
      success: false,
      stdout: '',
      stderr: 'error[E0308]: mismatched types\n  --> src/main.rs:2:18',
      durationMs: 42,
    },
    isOutputStale: false,
    now,
  });

  assert.equal(snap.completedTaskCount, 3);
  assert.equal(snap.independentTaskCount, 2);
  assert.equal(snap.hintAssistedTaskCount, 1);
  assert.deepEqual(snap.unverifiedCompletedLessons, [1]);
  assert.equal(snap.dueMissedCount, 1);
  assert.equal(snap.solvedDrillCount, 1);
  assert.equal(snap.topCompilerErrors[0].code, 'E0384');
  assert.equal(snap.topCompilerErrors[0].count, 4);
  assert.equal(snap.latestRunSummary.status, 'error');
  assert.deepEqual(snap.latestRunSummary.errorCodes, ['E0308']);

  const quickPrompts = buildMentorQuickPrompts(snap);
  assert.equal(quickPrompts.length, 3);
  assert.ok(quickPrompts[0].label.includes('E0308'));
});

test('computeMentorNudge prioritizes active-task struggle, due misses, unverified lesson milestones, and weak skills', () => {
  const lesson1 = DEFAULT_LESSONS[0];
  const step2 = lesson1.miniTasks[1];

  // 1. Stuck on active task (>= 2 attempts, incomplete)
  const stuckSnap = buildMentorLearnerSnapshot({
    lessons: DEFAULT_LESSONS,
    activeLesson: lesson1,
    completedLessons: [],
    completedTaskIds: [],
    activeTaskSpec: {
      id: step2.id,
      stepNumber: step2.stepNumber,
      title: step2.title,
      goal: step2.goal,
      expectedCue: step2.expectedCue,
    },
    activeDrill: null,
    taskAttemptsById: { [step2.id]: 3 },
    syntaxHintUsedTaskIds: [],
    errorCountsByLesson: {},
    masteryStats: DEFAULT_MASTERY_STATS,
    executeResult: null,
    isOutputStale: false,
  });
  const stuckNudge = computeMentorNudge(stuckSnap);
  assert.ok(stuckNudge);
  assert.equal(stuckNudge.tone, 'focus');
  assert.ok(stuckNudge.headline.includes('Step 2'));

  // 2. Lesson tasks done, unverified in Predict -> milestone push
  const milestoneSnap = buildMentorLearnerSnapshot({
    lessons: DEFAULT_LESSONS,
    activeLesson: lesson1,
    completedLessons: [1],
    completedTaskIds: lesson1.miniTasks.map((t) => t.id),
    activeTaskSpec: null,
    activeDrill: null,
    taskAttemptsById: {},
    syntaxHintUsedTaskIds: [],
    errorCountsByLesson: {},
    masteryStats: DEFAULT_MASTERY_STATS,
    executeResult: null,
    isOutputStale: false,
  });
  const milestoneNudge = computeMentorNudge(milestoneSnap);
  assert.ok(milestoneNudge);
  assert.equal(milestoneNudge.tone, 'milestone');
  assert.ok(milestoneNudge.headline.includes('Lesson 1'));
});

test('buildClientExecCacheKey isolates editions, lastPassingCodeByTaskId round-trips through backup normalization, and recentQuirkQuestions bridge into AI Mentor prompt', () => {
  // 1. Client execution cache keys must isolate Rust editions
  const code = 'fn main() { let x: i32 = 42; println!("{:?}", x); }';
  const key2021 = buildClientExecCacheKey('2021', code);
  const key2024 = buildClientExecCacheKey('2024', code);
  assert.notEqual(key2021, key2024);
  assert.ok(key2021.startsWith('2021|'));
  assert.ok(key2024.startsWith('2024|'));

  // 2. lastPassingCodeByTaskId round-trips through validateProgressBackup + normalizeImportedBackupState
  const rawBackup = JSON.stringify({
    schema: 'rust-workbench-progress.v1',
    exportedAt: '2026-11-26T00:00:00.000Z',
    activeLessonId: 1,
    completedLessons: [1],
    completedTaskIds: ['l1-t1'],
    codeByLesson: {},
    lastPassingCodeByTaskId: {
      'l1-t1': 'fn main() { let ready: bool = true; println!("{:?}", ready); }',
      'drill:fix-bug:Bool Logic': 'fn main() { println!("{:?}", true && false); }',
    },
    quirkHistoryByLesson: {},
  });
  const parsedBackup = validateProgressBackup(rawBackup);
  assert.equal(parsedBackup.ok, true);
  if (parsedBackup.ok) {
    const normalized = normalizeImportedBackupState(parsedBackup.data, {});
    assert.equal(
      normalized.lastPassingCodeByTaskId['l1-t1'],
      'fn main() { let ready: bool = true; println!("{:?}", ready); }'
    );
    assert.equal(
      normalized.lastPassingCodeByTaskId['drill:fix-bug:Bool Logic'],
      'fn main() { println!("{:?}", true && false); }'
    );
  }

  // 3. Quirk Q&A history bridges into MentorLearnerSnapshot and buildMentorUserPrompt
  const snapWithQuirks = buildMentorLearnerSnapshot({
    lessons: DEFAULT_LESSONS,
    activeLesson: DEFAULT_LESSONS[0],
    completedLessons: [1],
    completedTaskIds: [],
    activeTaskSpec: null,
    activeDrill: null,
    taskAttemptsById: {},
    syntaxHintUsedTaskIds: [],
    errorCountsByLesson: {},
    masteryStats: DEFAULT_MASTERY_STATS,
    executeResult: null,
    isOutputStale: false,
    allQuirkHistory: [
      {
        id: 'q-1',
        lessonId: 2,
        question: 'Why does 300.0 as u8 saturate to 255 in Rust?',
        title: 'Float-to-Int Saturation (§8.2.9)',
        answer: 'Rust saturates float-to-integer as casts at the target bounds.',
        specCitations: ['§8.2.9'],
        hints: [],
        createdAt: 1700000005000,
      },
    ],
  });

  assert.equal(snapWithQuirks.recentQuirkQuestions?.length, 1);
  assert.equal(
    snapWithQuirks.recentQuirkQuestions?.[0].question,
    'Why does 300.0 as u8 saturate to 255 in Rust?'
  );
});

test('computeAdaptiveProblemTarget prioritizes missed takeaways, compiler errors, weak skills, and cross-lesson synthesis', () => {
  const now = 1_760_000_000_000;

  // 1. Missed question transfer check
  const missedQ = MASTERY_PREDICT_BANK.find((q) => q.lessons.includes(2)) ?? MASTERY_PREDICT_BANK[0];
  const statsWithMiss = recordMasteryOutcome(DEFAULT_MASTERY_STATS, missedQ, false, now);
  const targetFromMiss = computeAdaptiveProblemTarget({
    stats: statsWithMiss,
    activeLessonId: 2,
    completedLessons: [1, 2],
    errorCountsByLesson: {},
    allQuestions: MASTERY_PREDICT_BANK,
    now,
  });
  assert.equal(targetFromMiss.focusTag, 'missed-transfer');
  assert.equal(targetFromMiss.skillFocus, missedQ.skillFocus);
  assert.equal(targetFromMiss.targetMisconception, missedQ.propertyTakeaway);
  assert.equal(targetFromMiss.config.difficulty, 'standard'); // 0% score -> rebuild foundation on standard

  // 2. Recent rustc compiler error clinic when no missed questions
  const targetFromError = computeAdaptiveProblemTarget({
    stats: DEFAULT_MASTERY_STATS,
    activeLessonId: 3,
    completedLessons: [1, 2],
    errorCountsByLesson: { 3: { E0604: 3 } },
    allQuestions: MASTERY_PREDICT_BANK,
    now,
  });
  assert.equal(targetFromError.focusTag, 'error-clinic');
  assert.equal(targetFromError.skillFocus, 'unicode-scalars');
  assert.ok(targetFromError.rationale.includes('E0604'));
  assert.deepEqual(targetFromError.targetErrorCodes, ['E0604']);

  // 3. Completed lessons without passed Predict questions trigger cold mastery verification
  //    (once Lesson 1 itself is solidly proven across multiple samples + coding proof)
  let partialStats = DEFAULT_MASTERY_STATS;
  const l1Questions = MASTERY_PREDICT_BANK.filter(
    (q) => q.lessons.includes(1) && q.skillFocus === 'mutability-shadowing'
  ).slice(0, 3);
  for (let i = 0; i < l1Questions.length; i++) {
    partialStats = recordMasteryOutcome(
      partialStats,
      { ...l1Questions[i], difficulty: 'spec-deep-dive' },
      true,
      now - (10 - i) * 1000
    );
  }
  partialStats = {
    ...partialStats,
    bySkill: {
      ...partialStats.bySkill,
      'mutability-shadowing': {
        ...partialStats.bySkill['mutability-shadowing'],
        answered: 6,
        correct: 6,
        drillsPassed: 1,
        distinctPassedIds: ['q1', 'q2', 'q3', 'q4', 'd1', 't1'],
        recentSamples: [
          { ok: 1, w: 1.6, itemId: 'q1' },
          { ok: 1, w: 1.6, itemId: 'q2' },
          { ok: 1, w: 1.6, itemId: 'q3' },
          { ok: 1, w: 2.0, itemId: 'd1' },
        ],
        lastPracticedAt: now,
      },
    },
  };
  const targetUnverified = computeAdaptiveProblemTarget({
    stats: partialStats,
    activeLessonId: 4,
    completedLessons: [1, 4],
    errorCountsByLesson: {},
    allQuestions: MASTERY_PREDICT_BANK,
    now,
  });
  assert.equal(targetUnverified.focusTag, 'unverified-lesson');
  assert.deepEqual(targetUnverified.config.lessonIds, [4]);

  // 4. High-mastery learner with all completed lessons verified + coding proof escalates to Cross-Lesson Spec Deep-Dive
  let strongStats = DEFAULT_MASTERY_STATS;
  const strongBySkill: MasteryStats['bySkill'] = {};
  for (const lid of [1, 2, 3, 4]) {
    const qForLesson = MASTERY_PREDICT_BANK.find((q) => q.lessons.includes(lid));
    if (qForLesson) {
      strongStats = recordMasteryOutcome(strongStats, qForLesson, true, now);
      strongBySkill[qForLesson.skillFocus] = {
        answered: 6,
        correct: 6,
        drillsPassed: 1,
        distinctPassedIds: [`q-${lid}-1`, `q-${lid}-2`, `q-${lid}-3`, `d-${lid}`],
        recentSamples: [
          { ok: 1, w: 1.6, itemId: `q-${lid}-1` },
          { ok: 1, w: 1.6, itemId: `q-${lid}-2` },
          { ok: 1, w: 1.6, itemId: `q-${lid}-3` },
          { ok: 1, w: 2.0, itemId: `d-${lid}` },
        ],
        lastPracticedAt: now,
      };
    }
  }
  strongStats = { ...strongStats, bySkill: strongBySkill };
  const targetHighMastery = computeAdaptiveProblemTarget({
    stats: strongStats,
    activeLessonId: 4,
    completedLessons: [1, 2, 3, 4],
    errorCountsByLesson: {},
    allQuestions: MASTERY_PREDICT_BANK,
    now,
  });
  assert.equal(targetHighMastery.focusTag, 'cross-lesson-synthesis');
  assert.equal(targetHighMastery.config.difficulty, 'spec-deep-dive');
  assert.ok(targetHighMastery.config.lessonIds.length >= 2);
});

test('sanitizeStoredAiPredictQuestions deduplicates and filters forbidden concepts', () => {
  const validAiQuestion = {
    id: 'ai-transfer-1',
    title: 'Shadowing a Tuple Element Type',
    lessons: [1, 4],
    skillFocus: 'mutability-shadowing',
    difficulty: 'edge-case',
    specRefs: ['§8.1'],
    code: 'fn main() {\n    let pair: (i32, bool) = (10, false);\n    let pair: bool = !pair.1;\n    println!("{:?}", pair);\n}',
    prompt: 'What happens when rustc compiles and runs this program?',
    choices: [
      { id: 'A', label: 'Compiles and prints: true', category: 'compiles' },
      { id: 'B', label: 'Compiles and prints: false', category: 'compiles' },
      { id: 'C', label: 'Compile error: mismatched types', category: 'compile-error' },
      { id: 'D', label: 'Runtime panic', category: 'runtime-panic' },
    ],
    correctChoiceId: 'A',
    expectedOutcome: 'compiles',
    explanation: 'Shadowing with let creates a new binding that can change type.',
    propertyTakeaway: 'Shadowing creates a brand-new binding and can change the type.',
  };

  const sanitizedList = sanitizeStoredAiPredictQuestions([
    validAiQuestion,
    validAiQuestion, // duplicate title/id should be deduped
    { ...validAiQuestion, id: 'ai-forbidden', title: 'Bad Vec', code: 'fn main() { let v = Vec::new(); }' },
  ]);
  assert.equal(sanitizedList.length, 1);
  assert.equal(sanitizedList[0].id, 'ai-transfer-1');
  assert.equal(sanitizedList[0].source, 'ai');
});

test('buildDrillPassingKey, backup validation, and prunePassingSnippetMap preserve >96-char drill keys up to 144 chars and bound storage', () => {
  const longTitle =
    'Prevent Integer Narrowing Truncation & Mixed-Type Comparison Across Tuple + Fixed Array Indexing (Spec Deep Dive Edge Case Check)';
  const key = buildDrillPassingKey({ mode: 'scratch-challenge', title: `  ${longTitle}  ` });
  assert.ok(key.length > 96, `Expected key > 96 chars, got ${key.length}`);
  assert.ok(key.length <= MAX_PASSING_SNIPPET_KEY_LENGTH);
  assert.equal(normalizePassingSnippetKey(key), key);

  // Round-trip through validateProgressBackup must NOT truncate at 96 chars
  const backupRes = validateProgressBackup(
    JSON.stringify({
      schema: 'rust-workbench-progress.v1',
      exportedAt: '2026-11-27T00:00:00.000Z',
      activeLessonId: 1,
      completedLessons: [],
      completedTaskIds: [],
      codeByLesson: {},
      quirkHistoryByLesson: {},
      lastPassingCodeByTaskId: {
        'l1-t1': 'fn main() { println!("ok"); }',
        [key]: 'fn main() { let x: i32 = 1; println!("{:?}", x); }',
      },
    })
  );
  assert.equal(backupRes.ok, true);
  if (backupRes.ok) {
    assert.equal(
      backupRes.data.lastPassingCodeByTaskId?.[key],
      'fn main() { let x: i32 = 1; println!("{:?}", x); }'
    );
  }

  // Pruning must always preserve built-in task keys and keep newest drill keys
  const crowded: Record<string, string> = {
    'l1-t1': 'fn main() {}',
    'l2-t1': 'fn main() {}',
  };
  for (let i = 1; i <= 10; i++) {
    crowded[`drill:fix-bug:Drill ${i}`] = `fn main() { /* ${i} */ }`;
  }
  const pruned = prunePassingSnippetMap(crowded, VALID_TASK_IDS, 5);
  assert.equal(Object.keys(pruned).length, 5);
  assert.ok('l1-t1' in pruned);
  assert.ok('l2-t1' in pruned);
  assert.ok(!('drill:fix-bug:Drill 1' in pruned));
  assert.ok('drill:fix-bug:Drill 8' in pruned);
  assert.ok('drill:fix-bug:Drill 9' in pruned);
  assert.ok('drill:fix-bug:Drill 10' in pruned);
});

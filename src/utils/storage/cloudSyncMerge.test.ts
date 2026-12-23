import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PROBABILITY_TOTAL_ITEMS } from '../../data/courseCatalog.ts';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { MICRO_SKILL_GRAPH } from '../../data/microSkillGraph.ts';
import { PROBLEM_BANK_RECORDS } from '../../data/problemBankDb.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('cloudSyncMerge sanitizes IDs, strips undefineds, and merges local + cloud progress monotonically', async () => {
  const {
    CLOUD_SCHEMA_VERSION,
    mergeCloudAndLocalWorkbenchState,
    mergeCloudCustomPredictQuestions,
    sanitizeCloudId,
    stripUndefinedDeep,
  } = await import('../cloudSyncMerge.ts');
  const { DEFAULT_MASTERY_STATS } = await import('../masteryEngine.ts');

  assert.equal(sanitizeCloudId('ai/pred: KC 1.2!'), 'ai-pred-KC-1-2');
  assert.equal(sanitizeCloudId('   ', 'fallback-id'), 'fallback-id');

  const stripped = stripUndefinedDeep({ a: 1, b: undefined, nested: { ok: true, skip: undefined } });
  assert.deepEqual(stripped, { a: 1, nested: { ok: true } });

  const merged = mergeCloudAndLocalWorkbenchState({
    local: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 2,
      completedLessons: [1],
      completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1'],
      staleTaskIds: ['l2-t2'],
      masteryStats: {
        ...DEFAULT_MASTERY_STATS,
        totalAnswered: 5,
        totalCorrect: 4,
        seenQuestionIds: ['q1'],
        passedQuestionIds: ['q1'],
        solvedDrillIds: ['d1'],
      },
    },
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 3,
      completedLessons: [1, 2],
      completedTaskIds: ['l1-t1', 'l1-t2', 'l1-t3', 'l2-t1', 'l2-t2', 'l2-t3'],
      staleTaskIds: [],
      masteryStats: {
        ...DEFAULT_MASTERY_STATS,
        totalAnswered: 9,
        totalCorrect: 8,
        seenQuestionIds: ['q2'],
        passedQuestionIds: ['q2'],
        solvedDrillIds: ['d2'],
      },
    },
  });

  assert.equal(merged.activeLessonId, 3);
  assert.deepEqual(merged.completedLessons, [1, 2]);
  assert.ok(merged.completedTaskIds.includes('l2-t2'));
  assert.equal(merged.staleTaskIds.includes('l2-t2'), false);
  assert.equal(merged.masteryStats.totalAnswered, 9);
  assert.deepEqual((merged.masteryStats.solvedDrillIds ?? []).sort(), ['d1', 'd2']);
  assert.deepEqual((merged.masteryStats.passedQuestionIds ?? []).sort(), ['q1', 'q2']);

  const mergedQuestions = mergeCloudCustomPredictQuestions(
    [
      {
        id: 'ai-local-1',
        title: 'Local AI Question',
        lessons: [1],
        skillFocus: 'mutability-shadowing',
        microSkillId: 'kc-l1-1',
        difficulty: 'standard',
        specRefs: ['§10.1.1'],
        code: 'fn main() { println!("1"); }',
        prompt: 'What happens?',
        choices: [
          { id: 'a', label: 'Prints 1', category: 'compiles' },
          { id: 'b', label: 'Compile error', category: 'compile-error' },
        ],
        correctChoiceId: 'a',
        expectedOutcome: 'compiles',
        explanation: 'Prints 1.',
        propertyTakeaway: 'Basic println.',
      },
    ],
    [
      {
        problemId: 'ai-cloud-1',
        modality: 'predict-rustc',
        lessonId: 2,
        microSkillId: 'kc-l2-1',
        title: 'Cloud AI Question',
        difficulty: 'edge-case',
        payload: {
          id: 'ai-cloud-1',
          title: 'Cloud AI Question',
          lessons: [2],
          skillFocus: 'numeric-overflow-casts',
          microSkillId: 'kc-l2-1',
          difficulty: 'edge-case',
          specRefs: ['§10.1.2'],
          code: 'fn main() { println!("2"); }',
          prompt: 'What happens?',
          choices: [
            { id: 'a', label: 'Prints 2', category: 'compiles' },
            { id: 'b', label: 'Compile error', category: 'compile-error' },
          ],
          correctChoiceId: 'a',
          expectedOutcome: 'compiles',
          explanation: 'Prints 2.',
          propertyTakeaway: 'Basic println.',
        },
      },
    ]
  );
  assert.equal(mergedQuestions.length, 2);
});

test('guideCalmCopy strips internal KC jargon and keeps primary action labels concise', async () => {
  const { stripGuideHeadlineJargon, shortenGuideActionLabel } = await import('../guideCalmCopy.ts');

  const cleaned = stripGuideHeadlineJargon(
    'Lesson 1 Mastery Gate: pass 1 Mut & Shadow Predict check on In-Place let mut Reassignment (KC 1.2, 77% mastery, 1/2 sub-skills).'
  );
  assert.equal(cleaned.includes('KC 1.2'), false);
  assert.equal(cleaned.includes('77% mastery'), false);
  assert.equal(cleaned.includes('Lesson 1 Mastery Gate:'), false);
  assert.match(cleaned, /^Pass 1 Mut & Shadow Predict check on In-Place let mut Reassignment$/);

  assert.equal(
    shortenGuideActionLabel({ kind: 'open-predict', label: 'Predict KC 1.2 (1/2 sub-skills)', lessonId: 1 }, 1),
    'Start Predict'
  );
  assert.equal(
    shortenGuideActionLabel({ kind: 'open-drill', label: 'Launch Mutability Coding Drill', lessonId: 1 }, 1),
    'Start Drill'
  );
});

test('alphaEvolveAdvisor stays silent at 100/100 and targets exact failing blocks on regression', async () => {
  const { buildEvolveRecommendations, formatEvolveAdvisory } = await import(
    '../../../scripts/alphaEvolveAdvisor.ts'
  );
  const { EVOLVE_BLOCK_REGISTRY } = await import('../../../scripts/alphaEvolveEngine.ts');

  const perfectReport = {
    timestamp: new Date().toISOString(),
    allBlocksPresent: true,
    blocks: EVOLVE_BLOCK_REGISTRY.map((spec) => ({
      ...spec,
      found: true,
      startLine: 1,
      endLine: 20,
      lineCount: 19,
      code: '// ok',
    })),
    axes: [
      { axis: 'pedagogical-scheduler' as const, title: 'Scheduler', score: 100, heldOutF1: 1, metrics: {}, details: [] },
      { axis: 'preflight-linter' as const, title: 'Linter', score: 100, heldOutF1: 1, metrics: {}, details: [] },
      { axis: 'candidate-verifier' as const, title: 'Verifier', score: 100, heldOutF1: 1, metrics: {}, details: [] },
      { axis: 'bundle-topology' as const, title: 'Bundle', score: 100, heldOutF1: 1, metrics: {}, details: [] },
    ],
    compositeScore: 100,
  };

  assert.deepEqual(buildEvolveRecommendations(perfectReport), []);
  assert.match(formatEvolveAdvisory([]).join('\n'), /Do NOT run --propose right now/);

  const regressedReport = {
    ...perfectReport,
    compositeScore: 88.5,
    axes: perfectReport.axes.map((a) =>
      a.axis === 'bundle-topology'
        ? { ...a, score: 75, heldOutF1: 0, details: ['Chunks > 500 kB: 1'] }
        : a
    ),
  };

  const recs = buildEvolveRecommendations(regressedReport);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].blockId, 'vite-chunk-topology');
  assert.equal(recs[0].severity, 'required');
  assert.equal(recs[0].command, 'npm run evolve -- --propose vite-chunk-topology --apply');
  assert.match(formatEvolveAdvisory(recs).join('\n'), /--repair-failing/);
});

test('readmeFreshnessAudit dynamically matches canonical registry counts without hardcoded magic numbers', async () => {
  const { buildLiveReadmeSnapshot, renderReadmeFactsBlock } = await import(
    '../../../scripts/doctor/readmeFreshnessAudit.ts'
  );

  const snap = buildLiveReadmeSnapshot(REPO_ROOT);
  assert.equal(snap.lessonCount, DEFAULT_LESSONS.length);
  assert.equal(snap.microSkillCount, MICRO_SKILL_GRAPH.length);
  assert.equal(snap.totalProblemBankItems, PROBLEM_BANK_RECORDS.length);
  assert.equal(snap.courses.length, 8);
  assert.ok(snap.doctorAuditCount >= 18);
  const probCourse = snap.courses.find((c) => c.id === 'probability');
  assert.equal(probCourse?.unitCount, PROBABILITY_MODULES.length);
  assert.equal(probCourse?.itemCount, PROBABILITY_TOTAL_ITEMS);
  const rendered = renderReadmeFactsBlock(snap);
  assert.match(rendered, new RegExp(`${PROBLEM_BANK_RECORDS.length} items`));
  assert.match(
    rendered,
    new RegExp(`Probability: ${PROBABILITY_MODULES.length} modules \\/ ${PROBABILITY_TOTAL_ITEMS} items`)
  );
  assert.match(rendered, new RegExp(`${snap.doctorAuditCount}-check Doctor`));
});

test('cloudSyncMerge merges nested mastery maps monotonically and prevents zombie miss resurrection', async () => {
  const { CLOUD_SCHEMA_VERSION, mergeCloudAndLocalWorkbenchState } = await import('../cloudSyncMerge.ts');
  const { DEFAULT_MASTERY_STATS } = await import('../masteryEngine.ts');

  const merged = mergeCloudAndLocalWorkbenchState({
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 2,
      completedLessons: [1],
      completedTaskIds: ['l1-t1'],
      staleTaskIds: [],
      masteryStats: {
        ...DEFAULT_MASTERY_STATS,
        passedQuestionIds: ['q-cleared', 'q-cloud'],
        missedQuestionIds: [],
        taskMastery: {
          'l1-t1': { independence: 'independent', attempts: 1, hintsUsed: 0, completedAt: 2000, verifiedRevision: 2 },
        },
        bySkill: {
          'mutability-shadowing': {
            answered: 6,
            correct: 6,
            drillsPassed: 2,
            independentTasksPassed: 3,
            distinctPassedIds: ['q-cleared', 'q-cloud', 'drill:1'],
            lastPracticedAt: 5000,
          },
        },
      },
    },
    local: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 1,
      completedLessons: [],
      completedTaskIds: ['l1-t1'],
      staleTaskIds: [],
      masteryStats: {
        ...DEFAULT_MASTERY_STATS,
        passedQuestionIds: ['q-local'],
        missedQuestionIds: ['q-cleared'],
        missedProgress: {
          'q-cleared': { consecutiveCorrect: 0, nextReviewAt: 1500, lastMissedAt: 1000 },
        },
        taskMastery: {
          'l1-t1': { independence: 'manual', attempts: 1, hintsUsed: 0, completedAt: 3000, verifiedRevision: 1 },
        },
        bySkill: {
          'mutability-shadowing': {
            answered: 1,
            correct: 1,
            drillsPassed: 0,
            independentTasksPassed: 0,
            distinctPassedIds: ['q-local'],
            lastPracticedAt: 4000,
          },
        },
      },
    },
  });

  // Cloud independent task completion must NOT be downgraded to local manual
  assert.equal(merged.masteryStats.taskMastery?.['l1-t1']?.independence, 'independent');
  assert.equal(merged.masteryStats.taskMastery?.['l1-t1']?.verifiedRevision, 2);

  // Nested bySkill must preserve cloud drillsPassed/independentTasksPassed and union distinctPassedIds
  const skill = merged.masteryStats.bySkill['mutability-shadowing'];
  assert.equal(skill.drillsPassed, 2);
  assert.equal(skill.independentTasksPassed, 3);
  assert.deepEqual((skill.distinctPassedIds ?? []).sort(), ['drill:1', 'q-cleared', 'q-cloud', 'q-local']);

  // Cleared miss on cloud (lastPracticedAt=5000) must NOT be resurrected by stale local miss (lastMissedAt=1000)
  assert.equal(merged.masteryStats.missedQuestionIds.includes('q-cleared'), false);
});

test('seededPrimitives & 4-course unification handle ieee754 and linear-algebra across sync, planner, and view-model', async () => {
  const {
    createMulberry32,
    deriveLcgSeed,
    roundTo,
    floatToIeee32Parts,
  } = await import('../seededPrimitives.ts');
  const { MATH_COURSE_IDS } = await import('../../data/courses/mathCourses.ts');
  const {
    sanitizeMathProgressBundle,
    mergeMathProgressBundles,
  } = await import('../math/mathProgressMerge.ts');
  const { buildPerCourseProgressDocs } = await import('../cloudSyncLocalStore.ts');
  const {
    buildCourseStudyUnits,
    getCoursePlannerSummary,
    isNonRustStudyBlockVerified,
  } = await import('../planner/coursePlannerAdapter.ts');
  const { selectCourseProgressViewModel } = await import('../../hooks/progress/courseLessonScope.ts');
  const { DEFAULT_MASTERY_STATS } = await import('../masteryEngine.ts');

  const { COURSE_CATALOG } = await import('../../data/courseCatalog.ts');
  const catalogMathIds = COURSE_CATALOG.filter((c) => c.labMode === 'math').map((c) => c.id).sort();
  assert.deepEqual([...MATH_COURSE_IDS].sort(), catalogMathIds);

  // Seeded PRNG determinism + IEEE 754 binary32 bit extraction
  const rngA = createMulberry32(deriveLcgSeed(42, 7));
  const rngB = createMulberry32(deriveLcgSeed(42, 7));
  assert.equal(roundTo(rngA(), 6), roundTo(rngB(), 6));

  const minusTwoParts = floatToIeee32Parts(-2);
  assert.equal(minusTwoParts.sign, 1);
  assert.equal(minusTwoParts.expBits, 128);
  assert.equal(minusTwoParts.frac, 0);
  assert.equal(minusTwoParts.hex, '0xC0000000');

  // 4-course sanitize & merge
  const sanitized = sanitizeMathProgressBundle({
    'linear-algebra': {
      activeModuleId: 'la-m1',
      completedProblemIds: ['la-m1-p1'],
      passedTrapIds: [],
      attemptsByItemId: { 'la-m1-p1': 1 },
    },
    ieee754: {
      activeModuleId: 'ieee-m1',
      completedProblemIds: ['ieee-m1-p1'],
      passedTrapIds: ['ieee-m1-t1'],
      attemptsByItemId: {},
    },
  });
  assert.ok(sanitized);
  assert.equal(sanitized['linear-algebra']?.activeModuleId, 'la-m1');
  assert.deepEqual(sanitized.ieee754?.passedTrapIds, ['ieee-m1-t1']);

  const mergedBundle = mergeMathProgressBundles(sanitized, {
    ...sanitizeMathProgressBundle(undefined),
    'linear-algebra': {
      activeModuleId: 'la-m2',
      completedProblemIds: ['la-m2-p1'],
      passedTrapIds: ['la-m1-t1'],
      attemptsByItemId: { 'la-m2-p1': 2 },
    },
  });
  assert.ok(mergedBundle);
  assert.deepEqual(mergedBundle['linear-algebra']?.completedProblemIds.slice().sort(), [
    'la-m1-p1',
    'la-m2-p1',
  ]);
  assert.deepEqual(mergedBundle['linear-algebra']?.passedTrapIds, ['la-m1-t1']);

  // Cloud per-course docs include ieee754 & linear-algebra
  const perCourseDocs = buildPerCourseProgressDocs({
    activeLessonId: 1,
    completedTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    mathProgressByCourse: {
      probability: mergedBundle.probability,
      'signals-systems': mergedBundle.signals,
      'linear-algebra': mergedBundle['linear-algebra'],
      ieee754: mergedBundle.ieee754,
    },
  });
  assert.equal(perCourseDocs.length, 3); // rust + linear-algebra + ieee754
  assert.deepEqual(
    perCourseDocs.find((d) => d.courseId === 'ieee754')?.completedItemIds,
    ['ieee-m1-p1']
  );
  assert.deepEqual(
    perCourseDocs.find((d) => d.courseId === 'linear-algebra')?.completedItemIds.slice().sort(),
    ['la-m1-p1', 'la-m2-p1']
  );

  // Planner adapter builds & verifies ieee754 and linear-algebra units cleanly
  const laUnits = buildCourseStudyUnits({
    courseId: 'linear-algebra',
    focusBlockMinutes: 30,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    mathProgressByCourse: { 'linear-algebra': mergedBundle['linear-algebra'] },
  });
  assert.ok(laUnits.length > 0);
  const ieeeSummary = getCoursePlannerSummary({
    courseId: 'ieee754',
    activeLessonId: 1,
    activeLessonLabel: 'Binary32',
    mathProgressByCourse: { ieee754: mergedBundle.ieee754 },
  });
  assert.equal(ieeeSummary.courseId, 'ieee754');
  assert.match(ieeeSummary.activeUnitLabel, /^Module 1/);
  assert.equal(
    isNonRustStudyBlockVerified(
      {
        courseId: 'ieee754',
        moduleId: 'ieee-m1',
        kind: 'mastery-gate',
        lessonId: 1,
        taskIds: ['ieee-m1-t1'],
        status: 'scheduled',
      },
      undefined,
      undefined,
      undefined,
      undefined,
      { ieee754: mergedBundle.ieee754 }
    ),
    true
  );

  // View model reports verified count for linear-algebra and pure-math ieee754
  const laVm = selectCourseProgressViewModel({
    activeCourseId: 'linear-algebra',
    activeCourseLabMode: 'math',
    activeCourseCode: 'EE-ALIN',
    completedCount: 0,
    totalLessons: 14,
    rustCompletedCount: 0,
    ieeeCompletedCount: 0,
    probCuratedIndex: new Set(),
    probTotal: 70,
    probabilityProgress: { completedProblemIds: [], passedTrapIds: [] },
    snsCuratedIndex: new Set(),
    snsTotal: 55,
    signalsProgress: { completedProblemIds: [], passedTrapIds: [] },
    linalgCuratedIndex: new Set(['la-m1-p1', 'la-m1-t1', 'la-m2-p1']),
    linalgTotal: 40,
    linalgProgress: mergedBundle['linear-algebra'],
    ieeeMathCuratedIndex: new Set(['ieee-m1-p1', 'ieee-m1-t1']),
    ieeeMathTotal: 20,
    ieeeMathProgress: mergedBundle.ieee754,
  });
  assert.equal(laVm.progressText, '3/40 verified');
  assert.deepEqual(laVm.progressByCourse['linear-algebra'], { done: 3, total: 40 });
  assert.deepEqual(laVm.progressByCourse.ieee754, { done: 2, total: 20 });
});

test('focusAudioPresets round-trips cleanly through sanitizeWorkbenchCloudPayload and mergeCloudAndLocalWorkbenchState', async () => {
  const {
    CLOUD_SCHEMA_VERSION,
    mergeCloudAndLocalWorkbenchState,
    sanitizeWorkbenchCloudPayload,
  } = await import('../cloudSyncMerge.ts');
  const { DEFAULT_MASTERY_STATS } = await import('../masteryEngine.ts');

  const sanitized = sanitizeWorkbenchCloudPayload({
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    focusAudioPresets: [
      {
        id: 'p-bad',
        title: 'Invalid',
        url: 'https://evil.example/video',
        createdAt: 100,
      },
      {
        id: 'p-local',
        title: 'YouTube (jfKfPfyJRdk)',
        url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
        createdAt: 500,
      },
    ],
  });
  assert.equal(sanitized.focusAudioPresets?.length, 1);
  assert.equal(sanitized.focusAudioPresets?.[0].id, 'p-local');

  const merged = mergeCloudAndLocalWorkbenchState({
    local: sanitized,
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 1,
      completedLessons: [],
      completedTaskIds: [],
      staleTaskIds: [],
      masteryStats: DEFAULT_MASTERY_STATS,
      focusAudioPresets: [
        {
          id: 'p-cloud-real',
          title: 'Lofi Study Beats',
          url: 'https://youtu.be/jfKfPfyJRdk',
          createdAt: 400,
        },
        {
          id: 'p-cloud-extra',
          title: 'Ambient Rain',
          url: 'https://www.youtube.com/watch?v=5qap5aO4i9A',
          createdAt: 600,
        },
      ],
    },
  });

  assert.equal(merged.focusAudioPresets?.length, 2);
  assert.deepEqual(
    merged.focusAudioPresets?.map((p) => p.title),
    ['Ambient Rain', 'Lofi Study Beats']
  );
});

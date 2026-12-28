/**
 * Curriculum & Mastery Doctor CLI (`npm run doctor`).
 *
 * Runs the complete Cross-Verification Matrix, Pre-Solved Starter Guard, and
 * 100% Offline Mastery Gate Progression Simulator in one command so any developer
 * adding or updating a lesson, task, verifier, or mastery drill gets instant,
 * actionable feedback.
 */
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../src/data/curriculum.ts';
import { CURRICULUM_BUNDLES } from '../src/data/curriculumBundles.ts';
import { MASTERY_PREDICT_BANK } from '../src/data/masteryBank.ts';
import { ALL_CURATED_CODING_DRILLS } from '../src/data/mastery/camp/campCuratedCodingDrills.ts';
import {
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
} from '../src/data/mastery/campChallengeBank.ts';

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditCurriculumIntegrity,
  auditOfflineProgressionSolvability,
  auditStarterCodeNotPreSolved,
} from '../src/utils/curriculumIntegrity.ts';
import {
  auditClientServerBoundaries,
  auditExternalOriginsAgainstCsp,
  auditGovernanceAndDevContract,
  auditIdempotentSyncAdapters,
  auditLazySdkQuarantine,
  auditModularLineCeilings,
  auditReadmeFreshness,
  auditRegisteredTestFiles,
  syncReadmeFactsBlock,
} from './integrationDoctor.ts';
import { auditGitHygiene } from './doctor/gitHygieneAudit.ts';
import { auditCourseAndFoundationInvariants } from './doctor/courseAndFoundationAudit.ts';
import { auditRepoStaleness } from './doctor/stalenessAudit.ts';
import { getPedagogyAuditSummary } from './doctor/pedagogyAudit.ts';
import { runStylingAudit } from './doctor/stylingAudit.ts';
import { runProductDesignAudit } from './doctor/productDesignAudit.ts';
import { runPlatformRuntimeAudit } from './doctor/platformRuntimeAudit.ts';
import { runTestSuiteAudit } from './doctor/testSuiteAudit.ts';
import { runSecuritySupplyChainGuards } from './doctor/securitySupplyChainAudit.ts';
import { runDocsStandardAudit } from './doctor/docsStandardAudit.ts';
import { auditGroundTruthOracleContract } from './doctor/groundTruthOracleAudit.ts';
import { createRepoSnapshot } from './doctor/repoSnapshot.ts';
import { CAMP_CONCEPT_AXES } from '../src/utils/mastery/camp/campRoundPlanner.ts';
import { LESSON_TO_PRIMARY_SKILL } from '../src/utils/mastery/masteryModel.ts';
import { filterPredictQuestions } from '../src/utils/mastery/predictFilters.ts';
import {
  MICRO_SKILL_GRAPH,
  getMicroSkillById,
  getMicroSkillsForLesson,
} from '../src/data/microSkillGraph.ts';
import { PROBLEM_BANK_RECORDS, getProblemBankStats } from '../src/data/problemBankDb.ts';
import {
  getRegisteredMiniTaskVerifierIds,
  hasMiniTaskVerifier,
  verifyMiniTask,
} from '../src/utils/taskVerifier.ts';
import { getMathCourseSpec, MATH_COURSE_IDS } from '../src/data/courses/mathCourses.ts';
import { auditMathCurriculumSolvability } from '../src/utils/math/mathCurriculumAuditor.ts';
import { getAllFormulaLatexOverrideIds } from '../src/utils/math/mathExpressionLatex.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (process.argv.includes('--sync-readme')) {
  const res = syncReadmeFactsBlock(REPO_ROOT);
  console.log(`[doctor] ${res.message}`);
}

const repoSnapshot = createRepoSnapshot(REPO_ROOT);

const totalTasks = DEFAULT_LESSONS.reduce((sum, l) => sum + l.miniTasks.length, 0);
const registeredVerifiers = getRegisteredMiniTaskVerifierIds();
const problemBankStats = getProblemBankStats();
const campChallenges = [
  ...CURATED_SPOT_FAULT,
  ...CURATED_EXACT_RECALL,
  ...CURATED_EXPLAIN_WHY,
  ...CURATED_VERDICT_BLITZ,
  ...ALL_CURATED_CODING_DRILLS,
];

const microSkillBankIssues = [];
if (MICRO_SKILL_GRAPH.length !== DEFAULT_LESSONS.length * 3) {
  microSkillBankIssues.push({
    severity: 'error',
    area: 'micro-skill-graph',
    message: `Expected ${DEFAULT_LESSONS.length * 3} atomic micro-skills (3 per lesson), found ${MICRO_SKILL_GRAPH.length}`,
  });
}
for (const lesson of DEFAULT_LESSONS) {
  const kcs = getMicroSkillsForLesson(lesson.id);
  if (kcs.length !== 3) {
    microSkillBankIssues.push({
      severity: 'error',
      area: 'micro-skill-graph',
      message: `Lesson ${lesson.id} must define 3 atomic micro-skills, found ${kcs.length}`,
    });
  }
  for (const kc of kcs) {
    const selfContainedDrills = ALL_CURATED_CODING_DRILLS.filter(
      (d) =>
        d.microSkillId === kc.id &&
        d.lessons.includes(lesson.id) &&
        Math.max(...d.lessons) <= lesson.id
    );
    if (selfContainedDrills.length === 0) {
      microSkillBankIssues.push({
        severity: 'error',
        area: 'micro-skill-graph',
        message: `Atomic micro-skill ${kc.code} (${kc.id}) is missing a self-contained curated coding drill at Lesson ${lesson.id}`,
      });
    }
    const totalForKc = problemBankStats.byMicroSkill[kc.id] ?? 0;
    if (totalForKc < 3) {
      microSkillBankIssues.push({
        severity: 'error',
        area: 'problem-bank-db',
        message: `Atomic micro-skill ${kc.code} (${kc.id}) has only ${totalForKc} Problem Bank items (minimum 3 required).`,
      });
    }
    const kcPredictMatches = filterPredictQuestions(MASTERY_PREDICT_BANK, {
      lessonIds: [lesson.id],
      skillFocus: kc.parentSkill,
      microSkillId: kc.id,
    });
    if (kcPredictMatches.length === 0) {
      microSkillBankIssues.push({
        severity: 'error',
        area: 'problem-bank-db',
        message: `Atomic micro-skill ${kc.code} (${kc.id}) returns 0 Predict questions via filterPredictQuestions at Lesson ${lesson.id}.`,
      });
    }
  }

  const selfContainedPredictKcs = new Set(
    MASTERY_PREDICT_BANK.filter(
      (q) => q.lessons.includes(lesson.id) && Math.max(...q.lessons) <= lesson.id && q.microSkillId
    ).map((q) => q.microSkillId)
  );
  if (selfContainedPredictKcs.size < 2) {
    microSkillBankIssues.push({
      severity: 'error',
      area: 'problem-bank-db',
      message: `Lesson ${lesson.id} needs self-contained Predict questions across at least 2 distinct KCs for Stage B breadth, found ${selfContainedPredictKcs.size}.`,
    });
  }
}

for (const q of MASTERY_PREDICT_BANK) {
  const kc = getMicroSkillById(q.microSkillId);
  if (!q.microSkillId || !kc) {
    microSkillBankIssues.push({
      severity: 'error',
      area: 'problem-bank-db',
      message: `Predict question "${q.id}" is missing a valid explicit microSkillId (got "${q.microSkillId ?? 'undefined'}").`,
    });
  } else if (!q.lessons.includes(kc.lessonId)) {
    microSkillBankIssues.push({
      severity: 'error',
      area: 'problem-bank-db',
      message: `Predict question "${q.id}" maps to ${kc.id} (Lesson ${kc.lessonId}), which is not in q.lessons [${q.lessons.join(', ')}].`,
    });
  }
}

const curatedCampDiagnostics = [
  ...CURATED_SPOT_FAULT,
  ...CURATED_EXACT_RECALL,
  ...CURATED_EXPLAIN_WHY,
  ...CURATED_VERDICT_BLITZ,
];
for (const c of curatedCampDiagnostics) {
  const kc = getMicroSkillById(c.microSkillId);
  if (!c.microSkillId || !kc) {
    microSkillBankIssues.push({
      severity: 'error',
      area: 'problem-bank-db',
      message: `Camp diagnostic "${c.id}" is missing a valid explicit microSkillId (got "${c.microSkillId ?? 'undefined'}").`,
    });
  } else if (!c.lessons.includes(kc.lessonId)) {
    microSkillBankIssues.push({
      severity: 'error',
      area: 'problem-bank-db',
      message: `Camp diagnostic "${c.id}" maps to ${kc.id} (Lesson ${kc.lessonId}), which is not in c.lessons [${c.lessons.join(', ')}].`,
    });
  }
}

for (const d of ALL_CURATED_CODING_DRILLS) {
  const kc = getMicroSkillById(d.microSkillId);
  if (!d.microSkillId || !kc) {
    microSkillBankIssues.push({
      severity: 'error',
      area: 'problem-bank-db',
      message: `Curated coding drill "${d.id}" is missing a valid explicit microSkillId (got "${d.microSkillId ?? 'undefined'}").`,
    });
  } else if (!d.lessons.includes(kc.lessonId)) {
    microSkillBankIssues.push({
      severity: 'error',
      area: 'problem-bank-db',
      message: `Curated coding drill "${d.id}" maps to ${kc.id} (Lesson ${kc.lessonId}), which is not in d.lessons [${d.lessons.join(', ')}].`,
    });
  }
}

const matrixIssues = auditCurriculumIntegrity({
  lessons: DEFAULT_LESSONS,
  rules: DEFAULT_CURRICULUM_RULES,
  masteryQuestions: MASTERY_PREDICT_BANK,
  hasTaskVerifier: hasMiniTaskVerifier,
  registeredTaskVerifierIds: registeredVerifiers,
  campChallenges,
  campConceptAxisLessonIds: CAMP_CONCEPT_AXES.map((a) => a.lessonId),
  lessonPrimarySkills: LESSON_TO_PRIMARY_SKILL,
});

const starterIssues = auditStarterCodeNotPreSolved(DEFAULT_LESSONS, verifyMiniTask);
const formulaLatexOverrideIds = new Set(getAllFormulaLatexOverrideIds());
const mathCurriculumIssues = MATH_COURSE_IDS.flatMap((courseId) =>
  auditMathCurriculumSolvability({
    courseId,
    modules: getMathCourseSpec(courseId).modules,
    formulaLatexOverrideIds,
  })
).map((message) => ({
  severity: 'error',
  area: 'math-curriculum-solvability',
  message,
}));
const offlineIssues = [
  ...auditOfflineProgressionSolvability({
    lessons: DEFAULT_LESSONS,
    masteryQuestions: MASTERY_PREDICT_BANK,
    curatedDrills: ALL_CURATED_CODING_DRILLS,
  }),
  ...mathCurriculumIssues,
];

const boundaryIssues = [
  ...auditClientServerBoundaries(REPO_ROOT, repoSnapshot),
  ...runSecuritySupplyChainGuards(REPO_ROOT, repoSnapshot),
].map((message) => ({
  severity: 'error',
  area: 'client-server-boundary',
  message,
}));
const cspIssues = auditExternalOriginsAgainstCsp(REPO_ROOT, repoSnapshot).map((message) => ({
  severity: 'error',
  area: 'csp-contract',
  message,
}));
const lazyQuarantineIssues = auditLazySdkQuarantine(REPO_ROOT, repoSnapshot).map((message) => ({
  severity: 'error',
  area: 'lazy-sdk-quarantine',
  message,
}));
const syncAndModularityIssues = [
  ...auditIdempotentSyncAdapters(),
  ...auditModularLineCeilings(REPO_ROOT, repoSnapshot),
].map((message) => ({
  severity: 'error',
  area: 'sync-and-modularity',
  message,
}));
const registeredTestIssues = auditRegisteredTestFiles(REPO_ROOT, repoSnapshot).map((message) => ({
  severity: 'error',
  area: 'registered-tests',
  message,
}));
const docsStandardSummary = runDocsStandardAudit(REPO_ROOT, repoSnapshot);
const readmeFreshnessIssues = [
  ...auditReadmeFreshness(REPO_ROOT, repoSnapshot),
  ...docsStandardSummary.issues,
].map((message) => ({
  severity: 'error',
  area: 'docs-standard-and-readme',
  message,
}));
const governanceContractIssues = auditGovernanceAndDevContract(REPO_ROOT, repoSnapshot).map((message) => ({
  severity: 'error',
  area: 'governance-contract',
  message,
}));

const gitHygieneIssues = auditGitHygiene(REPO_ROOT).map((message) => ({
  severity: 'error',
  area: 'git-hygiene',
  message,
}));

const courseFoundationIssues = auditCourseAndFoundationInvariants(REPO_ROOT, repoSnapshot).map((message) => ({
  severity: 'error',
  area: 'course-foundation-invariants',
  message,
}));

const stalenessIssues = auditRepoStaleness(REPO_ROOT, repoSnapshot).map((message) => ({
  severity: 'error',
  area: 'orphan-and-i18n-staleness',
  message,
}));

const pedagogySummary = getPedagogyAuditSummary();
const pedagogyIssues = pedagogySummary.issues.map((message) => ({
  severity: 'error',
  area: 'pedagogical-readiness',
  message,
}));

const groundTruthOracleSummary = auditGroundTruthOracleContract(REPO_ROOT, repoSnapshot);
const groundTruthOracleIssues = groundTruthOracleSummary.issues.map((message) => ({
  severity: 'error',
  area: 'ground-truth-oracle',
  message,
}));

const testSuiteSummary = runTestSuiteAudit(REPO_ROOT, { snapshot: repoSnapshot });
const testSuiteIssues = testSuiteSummary.issues.map((message) => ({
  severity: 'error',
  area: 'test-suite-hygiene',
  message,
}));

const stylingSummary = runStylingAudit(REPO_ROOT, { snapshot: repoSnapshot });
const stylingIssues = stylingSummary.issues.map((message) => ({
  severity: 'error',
  area: 'styling-system-hygiene',
  message,
}));

const productDesignSummary = runProductDesignAudit(REPO_ROOT, repoSnapshot);
const productDesignIssues = productDesignSummary.issues.map((message) => ({
  severity: 'error',
  area: 'product-design-and-standards',
  message,
}));

const platformRuntimeSummary = runPlatformRuntimeAudit(REPO_ROOT, repoSnapshot);
const platformRuntimeIssues = platformRuntimeSummary.issues.map((message) => ({
  severity: 'error',
  area: 'platform-runtime-and-coverage',
  message,
}));

const allIssues = [
  ...microSkillBankIssues,
  ...matrixIssues,
  ...starterIssues,
  ...offlineIssues,
  ...boundaryIssues,
  ...cspIssues,
  ...lazyQuarantineIssues,
  ...syncAndModularityIssues,
  ...registeredTestIssues,
  ...readmeFreshnessIssues,
  ...governanceContractIssues,
  ...gitHygieneIssues,
  ...courseFoundationIssues,
  ...stalenessIssues,
  ...pedagogyIssues,
  ...groundTruthOracleIssues,
  ...testSuiteIssues,
  ...stylingIssues,
  ...productDesignIssues,
  ...platformRuntimeIssues,
];

console.log('==============================================================');
console.log(' RUST BEGINNER WORKBENCH — CURRICULUM & ARCHITECTURE DOCTOR');
console.log('==============================================================');
console.log(`  Bundles            : ${CURRICULUM_BUNDLES.length} co-located curriculum bundles`);
console.log(`  Lessons            : ${DEFAULT_LESSONS.length} lessons`);
console.log(`  Atomic Micro-Skills: ${MICRO_SKILL_GRAPH.length} sub-lesson KCs (3 per lesson, KC 1.1..14.3)`);
console.log(`  Problem Bank DB    : ${PROBLEM_BANK_RECORDS.length} indexed items across 4 modalities`);
console.log(`  Guided Mini-Tasks  : ${totalTasks} tasks (${registeredVerifiers.length} verifiers)`);
console.log(`  Predict-rustc Bank : ${MASTERY_PREDICT_BANK.length} curated questions`);
console.log(`  Curated Drills     : ${ALL_CURATED_CODING_DRILLS.length} rustc-asserted non-spoiler drills`);
console.log(`  Training Camp Axes : ${CAMP_CONCEPT_AXES.length} combinatorial concept axes`);
console.log('--------------------------------------------------------------');
console.log(
  `  [0] 42-KC Atomic Graph & DB    : ${microSkillBankIssues.length === 0 ? `PASS (${problemBankStats.totalMicroSkills} KCs · ${problemBankStats.totalProblems} DB items)` : `FAIL (${microSkillBankIssues.length} issues)`}`
);
console.log(
  `  [1] Cross-Verification Matrix  : ${matrixIssues.length === 0 ? 'PASS (0 issues)' : `FAIL (${matrixIssues.length} issues)`}`
);
console.log(
  `  [2] Unsolved Starter Guard     : ${starterIssues.length === 0 ? 'PASS (0 pre-solved tasks)' : `FAIL (${starterIssues.length} issues)`}`
);
console.log(
  `  [3] Offline Gate Simulator     : ${offlineIssues.length === 0 ? `PASS (Lessons 1..${DEFAULT_LESSONS.length} 100% solvable offline)` : `FAIL (${offlineIssues.length} issues)`}`
);
console.log(
  `  [4] 4-Way Boundary Firewall    : ${boundaryIssues.length === 0 ? 'PASS (0 src<->server or Node-in-browser leaks)' : `FAIL (${boundaryIssues.length} issues)`}`
);
console.log(
  `  [5] External URL <-> CSP Guard : ${cspIssues.length === 0 ? 'PASS (all client origins registered, 0 prod wildcards)' : `FAIL (${cspIssues.length} issues)`}`
);
console.log(
  `  [6] Lazy SDK Bundle Quarantine : ${lazyQuarantineIssues.length === 0 ? 'PASS (0 static heavy-SDK imports in eager bundle)' : `FAIL (${lazyQuarantineIssues.length} issues)`}`
);
console.log(
  `  [7] Idempotent Sync & Ceilings : ${syncAndModularityIssues.length === 0 ? 'PASS (2-pass 0-write sync & global 500-line cap)' : `FAIL (${syncAndModularityIssues.length} issues)`}`
);
console.log(
  `  [8] Registered Test Suite Guard: ${registeredTestIssues.length === 0 ? 'PASS (auto-discovered via scripts/run-tests.mjs)' : `FAIL (${registeredTestIssues.length} issues)`}`
);
console.log(
  `  [9] Docs Standard & README     : ${readmeFreshnessIssues.length === 0 ? `PASS (${docsStandardSummary.registeredDocCount} docs, ${docsStandardSummary.checkedPathCount} paths, ${docsStandardSummary.checkedRouteCount} routes, ${docsStandardSummary.checkedScriptCount} scripts, ${docsStandardSummary.checkedEnvCount} envs, live stats synced)` : `FAIL (${readmeFreshnessIssues.length} issues)`}`
);
console.log(
  `  [10] Governance & AI Contract  : ${governanceContractIssues.length === 0 ? 'PASS (version, fingerprints, runtime audit, rules & AGENTS.md)' : `FAIL (${governanceContractIssues.length} issues)`}`
);
console.log(
  `  [11] Git Hygiene Guard        : ${gitHygieneIssues.length === 0 ? 'PASS (repo exists, no stale uncommitted work)' : `FAIL (${gitHygieneIssues.length} issues)`}`
);
console.log(
  `  [12] Course & Foundation Guard: ${courseFoundationIssues.length === 0 ? 'PASS (bit/frac exponents, missions, catalog parity & 0 raw **bold**)' : `FAIL (${courseFoundationIssues.length} issues)`}`
);
console.log(
  `  [13] Orphan & Dead i18n Guard : ${stalenessIssues.length === 0 ? 'PASS (0 orphaned files, 0 unused i18n keys)' : `FAIL (${stalenessIssues.length} issues)`}`
);
console.log(
  `  [14] Pedagogical Readiness    : ${pedagogyIssues.length === 0 ? `PASS (${pedagogySummary.checkedModules}/${pedagogySummary.requiredModules} topics across all ${pedagogySummary.courseCount} courses visual-first, ${pedagogySummary.assemblyPipelineStages} assembly pipelines, ${pedagogySummary.manipulablePct}% manipulable visuals, 0 jargon leaks)` : `FAIL (${pedagogyIssues.length} issues)`}`
);
console.log(
  `  [15] Ground-Truth Rustc Oracle: ${groundTruthOracleIssues.length === 0 ? `PASS (${groundTruthOracleSummary.coveredBankCount}/7 Rust banks wired, CI toolchain paired)` : `FAIL (${groundTruthOracleIssues.length} issues)`}`
);
console.log(
  `  [16] Test Suite & Dep Hygiene : ${testSuiteIssues.length === 0 ? `PASS (${testSuiteSummary.testFileCount} discovered tests, ${testSuiteSummary.coveredStandardCount} standards covered, ${testSuiteSummary.dependencyCount} active deps, ${testSuiteSummary.oversizedLegacyCount} oversized (>600 lines), ${testSuiteSummary.bypassViolationCount} bypasses, 0 stale refs)` : `FAIL (${testSuiteIssues.length} issues)`}`
);
console.log(
  `  [17] Styling System Hygiene   : ${stylingIssues.length === 0 ? `PASS (canvas ${stylingSummary.canvasHex} synced, ${stylingSummary.uiHexCount} hex, ${stylingSummary.microTextCount} micro, ${stylingSummary.legacyVarTokenCount} var(), ${stylingSummary.neutralPaletteCount} neutral, ${stylingSummary.arbitraryRadiusCount} radius, ${stylingSummary.arbitraryTextSizeCount} text-px, ${stylingSummary.arbitraryMaxWidthCount} max-w-px)` : `FAIL (${stylingIssues.length} issues)`}`
);
console.log(
  `  [18] Product Design & Standards: ${productDesignIssues.length === 0 ? `PASS (${productDesignSummary.copyLeakCount} copy leaks, ${productDesignSummary.fakeAffordanceCount} fake affordances, ${productDesignSummary.overloadedCtaFileCount} overloaded CTAs, ${productDesignSummary.boundStandardCount} bound standards)` : `FAIL (${productDesignIssues.length} issues)`}`
);
console.log(
  `  [19] Platform & Full-Code Coverage: ${platformRuntimeIssues.length === 0 ? `PASS (${platformRuntimeSummary.coveredDirCount} dirs covered, ${platformRuntimeSummary.auditedTableCount} RLS tables, ${platformRuntimeSummary.auditedSecurityDefinerCount} hardened RPCs, ${platformRuntimeSummary.checkedApiRouteCount} routes, ${platformRuntimeSummary.registeredStorageKeyCount} storage keys)` : `FAIL (${platformRuntimeIssues.length} issues)`}`
);
console.log('==============================================================');

if (allIssues.length > 0) {
  for (const issue of allIssues) {
    console.error(`  [${issue.severity.toUpperCase()}] (${issue.area}) ${issue.message}`);
  }
  process.exit(1);
}

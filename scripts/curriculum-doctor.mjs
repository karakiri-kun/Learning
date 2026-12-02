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
  auditIdempotentSyncAdapters,
  auditLazySdkQuarantine,
  auditModularLineCeilings,
} from './integrationDoctor.ts';
import { CAMP_CONCEPT_AXES } from '../src/utils/mastery/camp/campRoundPlanner.ts';
import { LESSON_TO_PRIMARY_SKILL } from '../src/utils/mastery/masteryModel.ts';
import {
  getRegisteredMiniTaskVerifierIds,
  hasMiniTaskVerifier,
  verifyMiniTask,
} from '../src/utils/taskVerifier.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const totalTasks = DEFAULT_LESSONS.reduce((sum, l) => sum + l.miniTasks.length, 0);
const registeredVerifiers = getRegisteredMiniTaskVerifierIds();
const campChallenges = [
  ...CURATED_SPOT_FAULT,
  ...CURATED_EXACT_RECALL,
  ...CURATED_EXPLAIN_WHY,
  ...CURATED_VERDICT_BLITZ,
  ...ALL_CURATED_CODING_DRILLS,
];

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
const offlineIssues = auditOfflineProgressionSolvability({
  lessons: DEFAULT_LESSONS,
  masteryQuestions: MASTERY_PREDICT_BANK,
  curatedDrills: ALL_CURATED_CODING_DRILLS,
});

const boundaryIssues = auditClientServerBoundaries(REPO_ROOT).map((message) => ({
  severity: 'error',
  area: 'client-server-boundary',
  message,
}));
const cspIssues = auditExternalOriginsAgainstCsp(REPO_ROOT).map((message) => ({
  severity: 'error',
  area: 'csp-contract',
  message,
}));
const lazyQuarantineIssues = auditLazySdkQuarantine(REPO_ROOT).map((message) => ({
  severity: 'error',
  area: 'lazy-sdk-quarantine',
  message,
}));
const syncAndModularityIssues = [
  ...auditIdempotentSyncAdapters(),
  ...auditModularLineCeilings(REPO_ROOT),
].map((message) => ({
  severity: 'error',
  area: 'sync-and-modularity',
  message,
}));

const allIssues = [
  ...matrixIssues,
  ...starterIssues,
  ...offlineIssues,
  ...boundaryIssues,
  ...cspIssues,
  ...lazyQuarantineIssues,
  ...syncAndModularityIssues,
];

console.log('==============================================================');
console.log(' RUST BEGINNER WORKBENCH — CURRICULUM & ARCHITECTURE DOCTOR');
console.log('==============================================================');
console.log(`  Bundles            : ${CURRICULUM_BUNDLES.length} co-located curriculum bundles`);
console.log(`  Lessons            : ${DEFAULT_LESSONS.length} lessons`);
console.log(`  Guided Mini-Tasks  : ${totalTasks} tasks (${registeredVerifiers.length} verifiers)`);
console.log(`  Predict-rustc Bank : ${MASTERY_PREDICT_BANK.length} curated questions`);
console.log(`  Curated Drills     : ${ALL_CURATED_CODING_DRILLS.length} rustc-asserted offline drills`);
console.log(`  Training Camp Axes : ${CAMP_CONCEPT_AXES.length} combinatorial concept axes`);
console.log('--------------------------------------------------------------');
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
console.log('==============================================================');

if (allIssues.length > 0) {
  for (const issue of allIssues) {
    console.error(`  [${issue.severity.toUpperCase()}] (${issue.area}) ${issue.message}`);
  }
  process.exit(1);
}

import {
  COURSE_CATALOG,
  IEEE754_PLANNER_MODULES,
  IEEE754_TOTAL_ITEMS,
  IEEE_STANDALONE_LESSON_IDS,
  LINALG_PLANNER_MODULES,
  LINALG_TOTAL_ITEMS,
  PROBABILITY_PLANNER_MODULES,
  PROBABILITY_TOTAL_ITEMS,
  SIGNALS_PLANNER_MODULES,
  SIGNALS_TOTAL_ITEMS,
} from '../../data/courseCatalog.ts';
import {
  IEEE754_CRAM_PACK,
  LINEAR_ALGEBRA_CRAM_PACK,
  PROBABILITY_CRAM_PACK,
  SIGNALS_CRAM_PACK,
} from '../../data/courses/mathCramPacks.ts';
import { IEEE754_MODULES } from '../../data/courses/ieee754/index.ts';
import { LINALG_MODULES } from '../../data/courses/linalg/index.ts';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import { SIGNALS_MODULES } from '../../data/courses/signals/index.ts';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { buildProbabilityMockExam } from '../math/probabilityCramEngine.ts';
import {
  CURATED_BANK_BY_COURSE,
  getUnifiedBankSummaryByCourse,
  type ActiveBankCourseId,
} from '../../data/unifiedProblemBankDb.ts';
import type { CourseId } from '../../types/course.ts';
import type { CloudCustomProblemRecord } from '../cloudSyncMerge.ts';
import {
  getAllFormulaLatexOverrideIds,
  getPrimaryFormulaIdForProblem,
} from '../math/mathExpressionLatex.ts';
import { hasMiniTaskVerifier } from '../taskVerifier.ts';
import {
  resolveEffectiveCourseStatus,
  type CourseVisibilityStatus,
  type GovernanceRuntimeConfig,
} from './governancePolicy.ts';
import { COURSE_RELEASE_MANIFEST, WORKBENCH_APP_VERSION } from './releaseManifest.ts';

export type HealthCheckStatus = 'pass' | 'warn' | 'fail';

export interface GovernanceHealthCheck {
  readonly id: string;
  readonly label: string;
  readonly status: HealthCheckStatus;
  readonly summary: string;
  readonly details: readonly string[];
}

export interface StorageHygieneSnapshot {
  readonly totalKeys: number;
  readonly totalBytes: number;
  readonly workbenchKeys: number;
  readonly largestKey?: { key: string; bytes: number };
}

export interface CourseReadinessRow {
  readonly courseId: CourseId;
  readonly title: string;
  readonly courseCode: string;
  readonly labMode: 'rustc' | 'math' | 'coming-soon';
  readonly versionTag: string;
  readonly unitCount: number;
  readonly curatedItems: number;
  readonly customItems: number;
  readonly visibility: CourseVisibilityStatus;
  readonly notice?: string;
}

export interface GovernanceHealthReport {
  readonly generatedAtIso: string;
  readonly appVersion: string;
  readonly overallStatus: HealthCheckStatus;
  readonly passedCount: number;
  readonly warningCount: number;
  readonly failedCount: number;
  readonly checks: readonly GovernanceHealthCheck[];
  readonly storage: StorageHygieneSnapshot;
  readonly courseMatrix: readonly CourseReadinessRow[];
}

export interface RuntimeIntegrityAuditInput {
  governanceConfig: GovernanceRuntimeConfig;
  customProblems?: readonly CloudCustomProblemRecord[];
  staleTaskCount?: number;
  tombstoneCount?: number;
  storageEntries?: readonly { key: string; bytes: number }[];
}

function measureStorageHygiene(
  entries: readonly { key: string; bytes: number }[]
): StorageHygieneSnapshot {
  let totalBytes = 0;
  let workbenchKeys = 0;
  let largestKey: { key: string; bytes: number } | undefined;

  for (const entry of entries) {
    totalBytes += entry.bytes;
    if (
      entry.key.startsWith('rust-workbench') ||
      entry.key.startsWith('rbw_') ||
      entry.key.startsWith('mastery-workbench')
    ) {
      workbenchKeys += 1;
    }
    if (!largestKey || entry.bytes > largestKey.bytes) {
      largestKey = entry;
    }
  }

  return {
    totalKeys: entries.length,
    totalBytes,
    workbenchKeys,
    ...(largestKey ? { largestKey } : {}),
  };
}

export function readBrowserLocalStorageEntries(): { key: string; bytes: number }[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  const entries: { key: string; bytes: number }[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const val = window.localStorage.getItem(key) ?? '';
      entries.push({ key, bytes: (key.length + val.length) * 2 });
    }
  } catch {
    return [];
  }
  return entries;
}

export function buildCourseReadinessMatrix(
  customProblems: readonly CloudCustomProblemRecord[],
  governanceConfig: GovernanceRuntimeConfig
): CourseReadinessRow[] {
  const bankSummary = getUnifiedBankSummaryByCourse(customProblems);
  return COURSE_CATALOG.map((course) => {
    const manifest = COURSE_RELEASE_MANIFEST[course.id];
    const effective = resolveEffectiveCourseStatus(course, governanceConfig);
    const activeBank =
      course.id === 'rust' ||
      course.id === 'ieee754' ||
      course.id === 'probability' ||
      course.id === 'signals-systems'
        ? bankSummary[course.id]
        : null;
    return {
      courseId: course.id,
      title: course.title,
      courseCode: course.courseCode,
      labMode: course.labMode,
      versionTag: manifest.versionTag,
      unitCount: manifest.unitCount,
      curatedItems: activeBank ? activeBank.curatedCount : 0,
      customItems: activeBank ? activeBank.customCount : 0,
      visibility: effective.visibility,
      notice: effective.notice,
    };
  });
}

/**
 * Pure, browser-safe runtime integrity engine verifying live curriculum invariants,
 * Problem Bank partitioning, KaTeX formula completeness, deterministic rustc verifiers,
 * and browser storage hygiene with zero CLI dependencies.
 */
export function runRuntimeIntegrityAudit(
  input: RuntimeIntegrityAuditInput
): GovernanceHealthReport {
  const checks: GovernanceHealthCheck[] = [];
  const customProblems = input.customProblems ?? [];

  // 1. Math Curricula (Probability + Signals & Systems) <-> Study Planner Catalog Parity
  const mathSyncIssues: string[] = [];
  const mathParityTracks = [
    {
      label: 'Probability',
      planner: PROBABILITY_PLANNER_MODULES,
      curriculum: PROBABILITY_MODULES,
      declaredTotal: PROBABILITY_TOTAL_ITEMS,
    },
    {
      label: 'Signals & Systems',
      planner: SIGNALS_PLANNER_MODULES,
      curriculum: SIGNALS_MODULES,
      declaredTotal: SIGNALS_TOTAL_ITEMS,
    },
    {
      label: 'Linear Algebra',
      planner: LINALG_PLANNER_MODULES,
      curriculum: LINALG_MODULES,
      declaredTotal: LINALG_TOTAL_ITEMS,
    },
    {
      label: 'IEEE 754',
      planner: IEEE754_PLANNER_MODULES,
      curriculum: IEEE754_MODULES,
      declaredTotal: IEEE754_TOTAL_ITEMS,
    },
  ] as const;

  let totalMathModulesCount = 0;
  let totalMathCuratedItems = 0;
  for (const track of mathParityTracks) {
    totalMathModulesCount += track.curriculum.length;
    if (track.planner.length !== track.curriculum.length) {
      mathSyncIssues.push(
        `${track.label}: planner defines ${track.planner.length} modules, curriculum defines ${track.curriculum.length}.`
      );
    }
    for (const mod of track.curriculum) {
      const meta = track.planner.find((m) => m.id === mod.id);
      if (!meta) {
        mathSyncIssues.push(`${track.label}: module ${mod.id} is missing from planner catalog.`);
        continue;
      }
      if (meta.problemIds.length !== mod.problems.length) {
        mathSyncIssues.push(
          `${mod.id}: planner lists ${meta.problemIds.length} problems vs ${mod.problems.length} in curriculum.`
        );
      }
      if (meta.trapIds.length !== mod.traps.length) {
        mathSyncIssues.push(
          `${mod.id}: planner lists ${meta.trapIds.length} traps vs ${mod.traps.length} in curriculum.`
        );
      }
    }
    const actualTrackTotal = track.curriculum.reduce(
      (sum, m) => sum + m.problems.length + m.traps.length,
      0
    );
    totalMathCuratedItems += actualTrackTotal;
    if (actualTrackTotal !== track.declaredTotal) {
      mathSyncIssues.push(
        `${track.label}: declared total (${track.declaredTotal}) != live item count (${actualTrackTotal}).`
      );
    }
  }
  checks.push({
    id: 'probability-catalog-parity',
    label: 'Math Curricula & Planner Parity',
    status: mathSyncIssues.length === 0 ? 'pass' : 'fail',
    summary:
      mathSyncIssues.length === 0
        ? `${totalMathModulesCount} modules and ${totalMathCuratedItems} curated items across Probability & Signals stay 100% synchronized with Study Planner.`
        : `${mathSyncIssues.length} parity mismatch(es) found between catalog and curriculum.`,
    details: mathSyncIssues,
  });

  // 2. Partitioned Problem Bank Isolation & Uniqueness
  const bankIssues: string[] = [];
  const activeCourses: readonly ActiveBankCourseId[] = [
    'rust',
    'ieee754',
    'probability',
    'signals-systems',
    'linear-algebra',
  ];
  for (const courseId of activeCourses) {
    const records = CURATED_BANK_BY_COURSE[courseId];
    const seen = new Set<string>();
    for (const rec of records) {
      if (rec.courseId !== courseId) {
        bankIssues.push(`Cross-course leak: ${rec.id} reports courseId=${rec.courseId} inside ${courseId} bank.`);
      }
      if (seen.has(rec.id)) {
        bankIssues.push(`Duplicate problem ID "${rec.id}" in ${courseId} bank.`);
      }
      seen.add(rec.id);
    }
  }
  checks.push({
    id: 'problem-bank-isolation',
    label: 'Dedicated Problem Bank Isolation',
    status: bankIssues.length === 0 ? 'pass' : 'fail',
    summary:
      bankIssues.length === 0
        ? `Rust (${CURATED_BANK_BY_COURSE.rust.length}), IEEE 754 (${CURATED_BANK_BY_COURSE.ieee754.length}), Probability (${CURATED_BANK_BY_COURSE.probability.length}), and Signals (${CURATED_BANK_BY_COURSE['signals-systems'].length}) banks have zero duplicate IDs or cross-course leaks.`
        : `${bankIssues.length} problem bank integrity issue(s) detected.`,
    details: bankIssues,
  });

  // 3. KaTeX Formula Override & Primary-Formula Mapping Completeness
  const formulaOverrideSet = new Set(getAllFormulaLatexOverrideIds());
  const katexIssues: string[] = [];
  let totalFormulas = 0;
  let totalMathProblems = 0;
  for (const mod of [...PROBABILITY_MODULES, ...SIGNALS_MODULES, ...LINALG_MODULES, ...IEEE754_MODULES]) {
    for (const formula of mod.formulas) {
      totalFormulas += 1;
      if (!formulaOverrideSet.has(formula.id)) {
        katexIssues.push(`Formula ${formula.id} (${mod.id}) lacks a curated KaTeX override.`);
      }
    }
    for (const problem of mod.problems) {
      totalMathProblems += 1;
      const primaryId = getPrimaryFormulaIdForProblem(problem.id);
      if (!primaryId || !formulaOverrideSet.has(primaryId)) {
        katexIssues.push(`Problem ${problem.id} lacks a valid primary formula mapping.`);
      }
    }
  }
  checks.push({
    id: 'katex-formula-completeness',
    label: 'KaTeX Formula & Derivation Mapping',
    status: katexIssues.length === 0 ? 'pass' : 'fail',
    summary:
      katexIssues.length === 0
        ? `All ${totalFormulas} math formulas and ${totalMathProblems} problems across Probability & Signals have curated KaTeX overrides.`
        : `${katexIssues.length} KaTeX formula mapping gap(s) detected.`,
    details: katexIssues,
  });

  // 4. Rust & IEEE 754 Deterministic Verifier Coverage
  const verifierIssues: string[] = [];
  let totalGuidedTasks = 0;
  for (const lesson of DEFAULT_LESSONS) {
    for (const task of lesson.miniTasks) {
      totalGuidedTasks += 1;
      if (!hasMiniTaskVerifier(task.id)) {
        verifierIssues.push(`Lesson ${lesson.id} task ${task.id} has no registered deterministic verifier.`);
      }
    }
  }
  for (const ieeeLessonId of IEEE_STANDALONE_LESSON_IDS) {
    if (!DEFAULT_LESSONS.some((l) => l.id === ieeeLessonId)) {
      verifierIssues.push(`IEEE standalone lesson ${ieeeLessonId} missing from DEFAULT_LESSONS.`);
    }
  }
  checks.push({
    id: 'rustc-verifier-coverage',
    label: 'Rust & IEEE 754 Task Verifiers',
    status: verifierIssues.length === 0 ? 'pass' : 'fail',
    summary:
      verifierIssues.length === 0
        ? `All ${totalGuidedTasks} guided tasks across ${DEFAULT_LESSONS.length} lessons have registered deterministic verifiers.`
        : `${verifierIssues.length} missing deterministic task verifier(s).`,
    details: verifierIssues,
  });

  // 5. Storage Hygiene, Tombstones & Stale Tasks
  const storage = measureStorageHygiene(input.storageEntries ?? []);
  const staleTaskCount = input.staleTaskCount ?? 0;
  const tombstoneCount = input.tombstoneCount ?? 0;
  const storageDetails: string[] = [];
  let storageStatus: HealthCheckStatus = 'pass';
  const kb = (storage.totalBytes / 1024).toFixed(1);
  if (storage.totalBytes > 2_500_000) {
    storageStatus = 'warn';
    storageDetails.push(`Local storage footprint is high (${kb} KB). Consider clearing stale caches.`);
  }
  if (tombstoneCount > 80) {
    storageStatus = 'warn';
    storageDetails.push(`${tombstoneCount} deleted-problem tombstones cached (approaching 120 cap).`);
  }
  if (staleTaskCount > 0) {
    storageDetails.push(`${staleTaskCount} Rust task(s) are awaiting v4 re-verification.`);
  }
  checks.push({
    id: 'storage-and-schema-hygiene',
    label: 'Local Storage & Schema Hygiene',
    status: storageStatus,
    summary: `${kb} KB across ${storage.totalKeys} key(s) (${storage.workbenchKeys} workbench keys) · ${tombstoneCount} tombstones · ${staleTaskCount} stale tasks.`,
    details: storageDetails,
  });

  // 6. Math 1-Day Cram Packs integrity (Probability + Signals & Systems)
  const cramDetails: string[] = [];
  for (const pack of [PROBABILITY_CRAM_PACK, SIGNALS_CRAM_PACK, LINEAR_ALGEBRA_CRAM_PACK, IEEE754_CRAM_PACK]) {
    const modById = new Map(pack.modules.map((m) => [m.id, m]));
    if (pack.stages.length !== 5) {
      cramDetails.push(`${pack.courseId}: expected 5 cram stages, found ${pack.stages.length}.`);
    }
    for (const stage of pack.stages) {
      if (!pack.guidedLessons[stage.id]) {
        cramDetails.push(`${pack.courseId}: missing guided lesson for ${stage.id}.`);
      }
      for (const anchor of stage.anchors) {
        const mod = modById.get(anchor.moduleId);
        const exists =
          anchor.kind === 'trap'
            ? Boolean(mod?.traps.some((t) => t.id === anchor.itemId))
            : Boolean(mod?.problems.some((p) => p.id === anchor.itemId));
        if (!exists) {
          cramDetails.push(`${pack.courseId}: broken anchor ${anchor.moduleId}/${anchor.itemId}.`);
        }
      }
    }
    const visited = new Set<string>();
    const queue = [pack.decisionTreeRootId];
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (visited.has(id)) continue;
      visited.add(id);
      const node = pack.decisionTree[id];
      if (!node) {
        cramDetails.push(`${pack.courseId}: broken decision tree link "${id}".`);
        continue;
      }
      if (node.kind === 'question') {
        for (const b of node.branches) queue.push(b.nextNodeId);
      } else {
        const mod = modById.get(node.practiceModuleId);
        const exists =
          node.practiceKind === 'trap'
            ? Boolean(mod?.traps.some((t) => t.id === node.practiceItemId))
            : Boolean(mod?.problems.some((p) => p.id === node.practiceItemId));
        if (!exists) {
          cramDetails.push(`${pack.courseId}: broken tree leaf target ${node.practiceItemId}.`);
        }
      }
    }
    const mock6 = buildProbabilityMockExam({ size: 6, seed: 17, modules: pack.modules });
    const mock10 = buildProbabilityMockExam({ size: 10, seed: 17, modules: pack.modules });
    if (mock6.length !== 6 || mock10.length !== 10) {
      cramDetails.push(`${pack.courseId}: mock pool size mismatch (6Q=${mock6.length}, 10Q=${mock10.length}).`);
    }
  }
  checks.push({
    id: 'math-cram-packs-integrity',
    label: '1-Day Cram Packs (All Math Courses)',
    status: cramDetails.length === 0 ? 'pass' : 'fail',
    summary:
      cramDetails.length === 0
        ? `4 cram packs verified (20 stages, 20 guided lessons, ${Object.keys(PROBABILITY_CRAM_PACK.decisionTree).length + Object.keys(SIGNALS_CRAM_PACK.decisionTree).length + Object.keys(LINEAR_ALGEBRA_CRAM_PACK.decisionTree).length + Object.keys(IEEE754_CRAM_PACK.decisionTree).length} tree nodes, 6Q/10Q mock pools).`
        : `${cramDetails.length} cram pack integrity issue(s) detected.`,
    details: cramDetails,
  });

  const passedCount = checks.filter((c) => c.status === 'pass').length;
  const warningCount = checks.filter((c) => c.status === 'warn').length;
  const failedCount = checks.filter((c) => c.status === 'fail').length;
  const overallStatus: HealthCheckStatus =
    failedCount > 0 ? 'fail' : warningCount > 0 ? 'warn' : 'pass';

  return {
    generatedAtIso: new Date().toISOString(),
    appVersion: WORKBENCH_APP_VERSION,
    overallStatus,
    passedCount,
    warningCount,
    failedCount,
    checks,
    storage,
    courseMatrix: buildCourseReadinessMatrix(customProblems, input.governanceConfig),
  };
}

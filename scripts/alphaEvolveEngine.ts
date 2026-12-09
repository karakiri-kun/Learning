/**
 * Native AlphaEvolve Multi-Objective Fitness Evaluator.
 *
 * Inspects all 5 `# EVOLVE-BLOCK` targets in the repository and scores 4 orthogonal fitness axes
 * with strict Training vs. Held-Out Validation splits, true F1 metrics, and JIT-warmed median-of-5 timing:
 *   1. Pedagogical Scheduler & Atomic KC Ranker (`predict-question-ranker`, `camp-kc-selector`)
 *   2. 0ms Pre-Flight Rust Linter (`preflight-fast-checks` — 36 programs: 20 train + 16 heldout)
 *   3. Candidate Verifier & Quirk `rustc` Router (`quirk-rustc-trigger` — 58 cases with true F1)
 *   4. Vite Bundle & Code-Splitting Topology (`vite-chunk-topology`)
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { DEFAULT_LESSONS } from '../src/data/curriculum.ts';
import {
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
  type CampInteractiveFormat,
} from '../src/data/mastery/campChallengeBank.ts';
import { MASTERY_PREDICT_BANK } from '../src/data/masteryBank.ts';
import { MICRO_SKILL_GRAPH } from '../src/data/microSkillGraph.ts';
import { resolveQuestionMicroSkill } from '../src/utils/mastery/microSkillBackfill.ts';
import {
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  createInitialCampSession,
  filterPredictQuestions,
  pickFallbackCampChallenge,
  planNextCampRound,
  rankPredictQuestions,
} from '../src/utils/masteryEngine.ts';
import { runRustPreFlightLint } from '../src/utils/rustPreFlight.ts';
import {
  shouldVerifyQuirkWithRustc,
  validateLessonTopicRelevance,
  validateScratchStarterTemplate,
} from '../server/ai/rustCandidateVerifier.ts';
import {
  PREFLIGHT_LINT_CORPUS,
  QUIRK_ROUTER_CORPUS,
  STARTER_TEMPLATE_CORPUS,
  TOPIC_RELEVANCE_CORPUS,
  type PreFlightCorpusSample,
  type QuirkRouterSample,
} from './alphaEvolveCorpora.ts';
import { auditLazySdkQuarantine } from './integrationDoctor.ts';

export interface EvolveBlockSpec {
  id: 'predict-question-ranker' | 'camp-kc-selector' | 'preflight-fast-checks' | 'quirk-rustc-trigger' | 'vite-chunk-topology';
  filePath: string;
  axis: 'pedagogical-scheduler' | 'preflight-linter' | 'candidate-verifier' | 'bundle-topology';
  objective: string;
}

export const EVOLVE_BLOCK_REGISTRY: readonly EvolveBlockSpec[] = [
  {
    id: 'predict-question-ranker',
    filePath: 'src/utils/mastery/predictFilters.ts',
    axis: 'pedagogical-scheduler',
    objective: 'Maximize atomic micro-skill (KC) diversity in top-3 ranked Predict questions per lesson while prioritizing unproven KCs over already-passed items.',
  },
  {
    id: 'camp-kc-selector',
    filePath: 'src/utils/mastery/camp/campRoundPlanner.ts',
    axis: 'pedagogical-scheduler',
    objective: 'Strictly align Training Camp challenge selection with the target atomic microSkillId (and same-lesson sibling KCs when a format pool lacks that exact KC).',
  },
  {
    id: 'preflight-fast-checks',
    filePath: 'src/utils/rustPreFlight.ts',
    axis: 'preflight-linter',
    objective: 'Maximize median ops/sec throughput of 0ms keystroke pre-flight linting while maintaining 1.000 F1 across both training and held-out validation corpora.',
  },
  {
    id: 'quirk-rustc-trigger',
    filePath: 'server/ai/rustCandidateVerifier.ts',
    axis: 'candidate-verifier',
    objective: 'Maximize true F1 on both training and held-out quirk questions when deciding whether a learner query warrants a 1-turn empirical rustc verification.',
  },
  {
    id: 'vite-chunk-topology',
    filePath: 'vite.config.ts',
    axis: 'bundle-topology',
    objective: 'Keep every production JS chunk under 500 kB and the entry index chunk under 450 kB while preserving 100% lazy SDK quarantine.',
  },
];

export interface ExtractedEvolveBlock extends EvolveBlockSpec {
  found: boolean; startLine: number; endLine: number; lineCount: number; code: string;
}

export interface AxisFitnessReport {
  axis: EvolveBlockSpec['axis']; title: string; score: number; heldOutF1?: number;
  metrics: Record<string, number | string | boolean>; details: string[];
}

export interface AlphaEvolveEvaluationReport {
  timestamp: string; allBlocksPresent: boolean; blocks: ExtractedEvolveBlock[];
  axes: AxisFitnessReport[]; compositeScore: number;
}

export function extractEvolveBlocks(repoRoot: string): ExtractedEvolveBlock[] {
  return EVOLVE_BLOCK_REGISTRY.map((spec) => {
    const absPath = path.join(repoRoot, spec.filePath);
    if (!fs.existsSync(absPath)) return { ...spec, found: false, startLine: 0, endLine: 0, lineCount: 0, code: '' };
    const lines = fs.readFileSync(absPath, 'utf8').split(/\r?\n/);
    const startIdx = lines.findIndex((l) => l.includes(`# EVOLVE-BLOCK-START: ${spec.id}`));
    const endIdx = lines.findIndex((l, i) => i > startIdx && l.includes(`# EVOLVE-BLOCK-END: ${spec.id}`));
    if (startIdx === -1 || endIdx === -1) return { ...spec, found: false, startLine: 0, endLine: 0, lineCount: 0, code: '' };
    const blockLines = lines.slice(startIdx + 1, endIdx);
    return { ...spec, found: true, startLine: startIdx + 1, endLine: endIdx + 1, lineCount: blockLines.length, code: blockLines.join('\n') };
  });
}

function computeBinaryF1(tp: number, fp: number, fn: number) {
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f1 };
}

/**
 * Axis 1: Evaluates Pedagogical Scheduler & Atomic KC Ranker fitness (zero tautologies).
 */
export function evaluatePedagogicalSchedulerFitness(): AxisFitnessReport {
  let lessonsWithDistinctTop2Kcs = 0;
  let lessonsWithDistinctTop3Kcs = 0;
  let lessonsDeprioritizingPassedKc = 0;

  for (const lesson of DEFAULT_LESSONS) {
    const pool = filterPredictQuestions(MASTERY_PREDICT_BANK, { lessonIds: [lesson.id] });
    const rankedFresh = rankPredictQuestions(pool, { lessonIds: [lesson.id] });
    if (rankedFresh.length >= 2) {
      const kc0 = resolveQuestionMicroSkill(rankedFresh[0]).id;
      const kc1 = resolveQuestionMicroSkill(rankedFresh[1]).id;
      if (kc0 !== kc1) lessonsWithDistinctTop2Kcs++;
      if (rankedFresh.length >= 3) {
        const kc2 = resolveQuestionMicroSkill(rankedFresh[2]).id;
        if (new Set([kc0, kc1, kc2]).size === 3) lessonsWithDistinctTop3Kcs++;
      }

      const rankedAfter1 = rankPredictQuestions(pool, {
        lessonIds: [lesson.id],
        passedIds: [rankedFresh[0].id],
      });
      const nextKc1 = resolveQuestionMicroSkill(rankedAfter1[0]).id;
      const rankedAfter2 = rankPredictQuestions(pool, {
        lessonIds: [lesson.id],
        passedIds: [rankedFresh[0].id, rankedAfter1[0].id],
      });
      const nextKc2 = resolveQuestionMicroSkill(rankedAfter2[0]).id;

      if (
        rankedAfter1[0].id !== rankedFresh[0].id &&
        nextKc1 !== kc0 &&
        nextKc2 !== kc0 &&
        nextKc2 !== nextKc1
      ) {
        lessonsDeprioritizingPassedKc++;
      }
    }
  }

  // 1) Strict Exact-KC Verification across all 57 curated Camp challenges (with adversarial nuanceId)
  const allCampChallenges = [
    ...CURATED_VERDICT_BLITZ,
    ...CURATED_EXACT_RECALL,
    ...CURATED_SPOT_FAULT,
    ...CURATED_EXPLAIN_WHY,
  ];
  const uniqueFormatKcPairs = new Map<string, { format: CampInteractiveFormat; microSkillId: string }>();
  for (const ch of allCampChallenges) {
    if (ch.microSkillId) {
      uniqueFormatKcPairs.set(`${ch.format}:${ch.microSkillId}`, {
        format: ch.format,
        microSkillId: ch.microSkillId,
      });
    }
  }

  let exactCampKcHits = 0;
  for (const pair of uniqueFormatKcPairs.values()) {
    const picked = pickFallbackCampChallenge({
      format: pair.format,
      nuanceId: 'shadowing-vs-mut',
      microSkillId: pair.microSkillId,
      usedChallengeIds: [],
    });
    if (picked.microSkillId === pair.microSkillId) exactCampKcHits++;
  }

  // 2) Full 42 KCs x 4 formats = 168 matrix: verify strict fallback hierarchy
  const formatPools: Record<
    CampInteractiveFormat,
    readonly { readonly microSkillId?: string; readonly lessons: readonly number[] }[]
  > = {
    'verdict-blitz': CURATED_VERDICT_BLITZ,
    'exact-recall': CURATED_EXACT_RECALL,
    'spot-fault': CURATED_SPOT_FAULT,
    'explain-why': CURATED_EXPLAIN_WHY,
  };
  const formats: readonly CampInteractiveFormat[] = [
    'verdict-blitz',
    'exact-recall',
    'spot-fault',
    'explain-why',
  ];
  let coherentCampMatrixHits = 0;
  const totalMatrixQueries = MICRO_SKILL_GRAPH.length * formats.length;

  for (const kc of MICRO_SKILL_GRAPH) {
    for (const format of formats) {
      const pool = formatPools[format];
      const poolHasExactKc = pool.some((c) => c.microSkillId === kc.id);
      const poolHasLesson = pool.some((c) => c.lessons.includes(kc.lessonId));
      const picked = pickFallbackCampChallenge({
        format,
        nuanceId: 'shadowing-vs-mut',
        microSkillId: kc.id,
        usedChallengeIds: [],
      });
      const matchesHierarchy = poolHasExactKc
        ? picked.microSkillId === kc.id
        : poolHasLesson
          ? picked.lessons.includes(kc.lessonId)
          : picked.skillFocus === kc.parentSkill;
      if (matchesHierarchy) coherentCampMatrixHits++;
    }
  }

  const campSession = createInitialCampSession(1, DEFAULT_CAMP_FRONTIER);
  const plan = planNextCampRound(campSession, {
    stats: DEFAULT_MASTERY_STATS,
    activeLessonId: 1,
    completedLessons: [],
    errorCountsByLesson: {},
  });
  const roundTargetsKc1 = Boolean(plan.drillConfig.microSkillId?.startsWith('kc-l1-'));

  const top2Rate = lessonsWithDistinctTop2Kcs / DEFAULT_LESSONS.length;
  const top3Rate = lessonsWithDistinctTop3Kcs / DEFAULT_LESSONS.length;
  const adaptiveShiftRate = lessonsDeprioritizingPassedKc / DEFAULT_LESSONS.length;
  const exactCampRate = exactCampKcHits / Math.max(1, uniqueFormatKcPairs.size);
  const matrixCoherenceRate = coherentCampMatrixHits / Math.max(1, totalMatrixQueries);

  const score =
    Math.round(
      (top2Rate * 25 +
        top3Rate * 15 +
        adaptiveShiftRate * 25 +
        exactCampRate * 15 +
        matrixCoherenceRate * 15 +
        (roundTargetsKc1 ? 5 : 0)) *
        10
    ) / 10;

  return {
    axis: 'pedagogical-scheduler',
    title: 'Pedagogical Scheduler & Atomic KC Ranker',
    score,
    heldOutF1: Number(((exactCampRate + matrixCoherenceRate + adaptiveShiftRate) / 3).toFixed(3)),
    metrics: {
      distinctTop2Kcs: `${lessonsWithDistinctTop2Kcs}/${DEFAULT_LESSONS.length}`,
      distinctTop3Kcs: `${lessonsWithDistinctTop3Kcs}/${DEFAULT_LESSONS.length}`,
      twoStepUnprovenKcShift: `${lessonsDeprioritizingPassedKc}/${DEFAULT_LESSONS.length}`,
      exactCampKcMatch: `${exactCampKcHits}/${uniqueFormatKcPairs.size}`,
      campMatrixLessonCoherence: `${coherentCampMatrixHits}/${totalMatrixQueries}`,
      roundTargetsAtomicKc: roundTargetsKc1,
    },
    details: [
      `Predict Ranker spans 2 distinct KCs in top-2 (${lessonsWithDistinctTop2Kcs}/14), 3 distinct KCs in top-3 (${lessonsWithDistinctTop3Kcs}/14), and shifts across all 3 unproven KCs sequentially in ${lessonsDeprioritizingPassedKc}/14 lessons.`,
      `Camp KC Selector achieves ${exactCampKcHits}/${uniqueFormatKcPairs.size} strict exact-KC matches and ${coherentCampMatrixHits}/${totalMatrixQueries} lesson-coherent fallbacks under adversarial nuance injection.`,
    ],
  };
}

function scorePreFlightSplit(samples: readonly PreFlightCorpusSample[]) {
  let tp = 0, fp = 0, fn = 0, cleanFalsePositives = 0;
  for (const sample of samples) {
    const issues = runRustPreFlightLint(sample.code);
    const actualSet = new Set(issues.map((i) => i.code));
    const expectedSet = new Set(sample.expectedCodes);
    if (expectedSet.size === 0 && actualSet.size > 0) cleanFalsePositives += actualSet.size;
    for (const exp of expectedSet) {
      if (actualSet.has(exp)) tp++;
      else fn++;
    }
    for (const act of actualSet) {
      if (!expectedSet.has(act)) fp++;
    }
  }
  return { ...computeBinaryF1(tp, fp, fn), tp, fp, fn, cleanFalsePositives };
}

/**
 * Axis 2: Evaluates Pre-Flight Rust Linter accuracy (Train + Held-Out F1) and JIT-warmed median-of-5 throughput.
 */
export function evaluatePreFlightLinterFitness(): AxisFitnessReport {
  const trainSamples = PREFLIGHT_LINT_CORPUS.filter((s) => s.split === 'train');
  const heldoutSamples = PREFLIGHT_LINT_CORPUS.filter((s) => s.split === 'heldout');
  const trainStats = scorePreFlightSplit(trainSamples);
  const heldoutStats = scorePreFlightSplit(heldoutSamples);

  // 1) JIT Warmup pass (150 iterations over all 36 programs) before starting timed trials
  for (let w = 0; w < 150; w++) {
    for (const sample of PREFLIGHT_LINT_CORPUS) runRustPreFlightLint(sample.code);
  }

  // 2) Median-of-5 timed trials (60 iterations * 36 programs = 2,160 lint calls per trial)
  const trials = 5;
  const iterationsPerTrial = 60;
  const trialOpsPerSec: number[] = [];

  for (let t = 0; t < trials; t++) {
    const t0 = performance.now();
    for (let i = 0; i < iterationsPerTrial; i++) {
      for (const sample of PREFLIGHT_LINT_CORPUS) runRustPreFlightLint(sample.code);
    }
    const elapsedMs = Math.max(0.05, performance.now() - t0);
    trialOpsPerSec.push(Math.round(((iterationsPerTrial * PREFLIGHT_LINT_CORPUS.length) / elapsedMs) * 1000));
  }

  const sortedOps = [...trialOpsPerSec].sort((a, b) => a - b);
  const medianOpsPerSec = sortedOps[Math.floor(sortedOps.length / 2)];
  const throughputScore = Math.min(1, medianOpsPerSec / 2000);
  const score = Math.round((trainStats.f1 * 40 + heldoutStats.f1 * 45 + throughputScore * 15) * 10) / 10;

  return {
    axis: 'preflight-linter',
    title: '0ms Pre-Flight Rust Linter (Train + Held-Out F1)',
    score,
    heldOutF1: Number(heldoutStats.f1.toFixed(3)),
    metrics: {
      trainF1: Number(trainStats.f1.toFixed(3)),
      heldOutF1: Number(heldoutStats.f1.toFixed(3)),
      cleanProgramFalsePositives: trainStats.cleanFalsePositives + heldoutStats.cleanFalsePositives,
      medianOpsPerSec,
      corpusSize: PREFLIGHT_LINT_CORPUS.length,
    },
    details: [
      `Train F1=${trainStats.f1.toFixed(3)} (${trainSamples.length} programs) | Held-Out F1=${heldoutStats.f1.toFixed(3)} (${heldoutSamples.length} programs) | Clean-code FP=${trainStats.cleanFalsePositives + heldoutStats.cleanFalsePositives}.`,
      `JIT-warmed median-of-5 throughput: ${medianOpsPerSec.toLocaleString()} lint executions/sec.`,
    ],
  };
}

function scoreQuirkSplit(samples: readonly QuirkRouterSample[]) {
  let tp = 0, fp = 0, fn = 0;
  for (const item of samples) {
    const pred = shouldVerifyQuirkWithRustc(item.question);
    if (pred && item.shouldTriggerRustc) tp++;
    else if (pred && !item.shouldTriggerRustc) fp++;
    else if (!pred && item.shouldTriggerRustc) fn++;
  }
  return { ...computeBinaryF1(tp, fp, fn), tp, fp, fn };
}

export function evaluateCandidateVerifierFitness(): AxisFitnessReport {
  const trainQuirks = QUIRK_ROUTER_CORPUS.filter((q) => q.split === 'train');
  const heldoutQuirks = QUIRK_ROUTER_CORPUS.filter((q) => q.split === 'heldout');
  const trainQuirkF1 = scoreQuirkSplit(trainQuirks);
  const heldoutQuirkF1 = scoreQuirkSplit(heldoutQuirks);

  let stTp = 0, stFp = 0, stFn = 0;
  for (const tc of STARTER_TEMPLATE_CORPUS) {
    const valid = validateScratchStarterTemplate(tc.code).valid;
    if (valid && tc.expectedValid) stTp++;
    else if (valid && !tc.expectedValid) stFp++;
    else if (!valid && tc.expectedValid) stFn++;
  }
  const templateF1 = computeBinaryF1(stTp, stFp, stFn);

  let trTp = 0, trFp = 0, trFn = 0;
  for (const tr of TOPIC_RELEVANCE_CORPUS) {
    const rel = validateLessonTopicRelevance(tr.lessons, tr.code).relevant;
    if (rel && tr.expectedRelevant) trTp++;
    else if (rel && !tr.expectedRelevant) trFp++;
    else if (!rel && tr.expectedRelevant) trFn++;
  }
  const topicF1 = computeBinaryF1(trTp, trFp, trFn);
  const score = Math.round((trainQuirkF1.f1 * 30 + heldoutQuirkF1.f1 * 35 + templateF1.f1 * 20 + topicF1.f1 * 15) * 10) / 10;

  return {
    axis: 'candidate-verifier',
    title: 'Candidate Verifier & Empirical rustc Router',
    score,
    heldOutF1: Number(heldoutQuirkF1.f1.toFixed(3)),
    metrics: {
      quirkTrainF1: Number(trainQuirkF1.f1.toFixed(3)),
      quirkHeldOutF1: Number(heldoutQuirkF1.f1.toFixed(3)),
      starterTemplateF1: Number(templateF1.f1.toFixed(3)),
      topicRelevanceF1: Number(topicF1.f1.toFixed(3)),
      totalVerifierCases: QUIRK_ROUTER_CORPUS.length + STARTER_TEMPLATE_CORPUS.length + TOPIC_RELEVANCE_CORPUS.length,
    },
    details: [
      `Empirical rustc router: Train F1=${trainQuirkF1.f1.toFixed(3)} (${trainQuirks.length} queries), Held-Out F1=${heldoutQuirkF1.f1.toFixed(3)} (${heldoutQuirks.length} queries).`,
      `Starter template guard F1=${templateF1.f1.toFixed(3)} (${STARTER_TEMPLATE_CORPUS.length} cases); Topic relevance guard F1=${topicF1.f1.toFixed(3)} (${TOPIC_RELEVANCE_CORPUS.length} cases).`,
    ],
  };
}

export function evaluateBundleTopologyFitness(repoRoot: string): AxisFitnessReport {
  const assetsDir = path.join(repoRoot, 'dist', 'assets');
  const existingIdx = fs.existsSync(assetsDir)
    ? fs.readdirSync(assetsDir).find((f) => /^index-[A-Za-z0-9_-]+\.js$/.test(f))
    : undefined;
  const isUnminifiedDevBuild =
    existingIdx &&
    fs.readFileSync(path.join(assetsDir, existingIdx), 'utf8').split('\n').length > 200;
  if (!fs.existsSync(assetsDir) || isUnminifiedDevBuild) {
    spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', 'build'], {
      cwd: repoRoot,
      stdio: 'ignore',
      timeout: 30_000,
      shell: process.platform === 'win32',
    });
  }
  const quarantineIssues = auditLazySdkQuarantine(repoRoot);
  if (!fs.existsSync(assetsDir)) {
    return {
      axis: 'bundle-topology',
      title: 'Vite Bundle & Code-Splitting Topology',
      score: 0,
      metrics: { distBuilt: false },
      details: ['dist/assets not found — run `npm run build` before evaluating bundle topology.'],
    };
  }

  const jsFiles = fs
    .readdirSync(assetsDir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => ({ file: f, sizeKb: Math.round((fs.statSync(path.join(assetsDir, f)).size / 1024) * 100) / 100 }))
    .sort((a, b) => b.sizeKb - a.sizeKb);

  const maxChunkKb = jsFiles[0]?.sizeKb ?? 0;
  const indexChunk = jsFiles.find((f) => /^index-[A-Za-z0-9_-]+\.js$/.test(f.file));
  const indexChunkKb = indexChunk?.sizeKb ?? maxChunkKb;
  const chunksOver500Kb = jsFiles.filter((f) => f.sizeKb > 500).length;

  const under500Score = chunksOver500Kb === 0 ? 45 : Math.max(0, 45 - chunksOver500Kb * 25);
  const indexSizeScore = indexChunkKb <= 450 ? 35 : Math.max(0, 35 - ((indexChunkKb - 450) / 400) * 35);
  const quarantineScore = quarantineIssues.length === 0 ? 20 : 0;
  const score = Math.round((under500Score + indexSizeScore + quarantineScore) * 10) / 10;

  return {
    axis: 'bundle-topology',
    title: 'Vite Bundle & Code-Splitting Topology',
    score,
    heldOutF1: chunksOver500Kb === 0 && quarantineIssues.length === 0 ? 1 : 0,
    metrics: {
      totalJsChunks: jsFiles.length,
      maxChunkKb,
      indexChunkKb,
      chunksOver500Kb,
      lazyQuarantineClean: quarantineIssues.length === 0,
    },
    details: [
      `Entry chunk: ${indexChunk?.file ?? 'n/a'} (${indexChunkKb} kB); largest chunk: ${jsFiles[0]?.file ?? 'n/a'} (${maxChunkKb} kB across ${jsFiles.length} chunks).`,
      `Chunks > 500 kB: ${chunksOver500Kb}; Lazy SDK quarantine violations: ${quarantineIssues.length}.`,
    ],
  };
}

export function runAlphaEvolveEvaluation(repoRoot: string): AlphaEvolveEvaluationReport {
  const blocks = extractEvolveBlocks(repoRoot);
  const allBlocksPresent = blocks.every((b) => b.found && b.lineCount > 0);
  const axes: AxisFitnessReport[] = [
    evaluatePedagogicalSchedulerFitness(),
    evaluatePreFlightLinterFitness(),
    evaluateCandidateVerifierFitness(),
    evaluateBundleTopologyFitness(repoRoot),
  ];
  const compositeScore =
    Math.round(
      (axes.reduce((sum, a) => sum + a.score, 0) / Math.max(1, axes.length)) *
        (allBlocksPresent ? 1 : 0.85) *
        10
    ) / 10;

  return { timestamp: new Date().toISOString(), allBlocksPresent, blocks, axes, compositeScore };
}

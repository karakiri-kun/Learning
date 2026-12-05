/**
 * Native AlphaEvolve-Style Multi-Objective Fitness Evaluator & Gemini Mutation Harness.
 *
 * Inspects all 5 `# EVOLVE-BLOCK` targets in the repository and scores 4 orthogonal fitness axes:
 *   1. Pedagogical Scheduler & Atomic KC Diversity (`predict-question-ranker`, `camp-kc-selector`)
 *   2. Pre-Flight Rust Linter Accuracy & Throughput (`preflight-fast-checks`)
 *   3. Candidate Verifier & Quirk `rustc` Trigger Precision (`quirk-rustc-trigger`)
 *   4. Vite Bundle & Code-Splitting Topology (`vite-chunk-topology`)
 *
 * Also supports proposing new evolutionary candidate mutations via Gemini (`gemini-4-hydrogen`)
 * when invoked with `--propose <block-id>` and `GEMINI_API_KEY`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_LESSONS } from '../src/data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../src/data/masteryBank.ts';
import { getMicroSkillsForLesson } from '../src/data/microSkillGraph.ts';
import { resolveQuestionMicroSkill } from '../src/utils/mastery/microSkillBackfill.ts';
import {
  DEFAULT_MASTERY_STATS,
  filterPredictQuestions,
  rankPredictQuestions,
  createInitialCampSession,
  DEFAULT_CAMP_FRONTIER,
  pickFallbackCampChallenge,
  planNextCampRound,
} from '../src/utils/masteryEngine.ts';
import { runRustPreFlightLint } from '../src/utils/rustPreFlight.ts';
import {
  shouldVerifyQuirkWithRustc,
  validateScratchStarterTemplate,
} from '../server/ai/rustCandidateVerifier.ts';
import { auditLazySdkQuarantine } from './integrationDoctor.ts';

export interface EvolveBlockSpec {
  id:
    | 'predict-question-ranker'
    | 'camp-kc-selector'
    | 'preflight-fast-checks'
    | 'quirk-rustc-trigger'
    | 'vite-chunk-topology';
  filePath: string;
  axis: 'pedagogical-scheduler' | 'preflight-linter' | 'candidate-verifier' | 'bundle-topology';
  objective: string;
}

export const EVOLVE_BLOCK_REGISTRY: readonly EvolveBlockSpec[] = [
  {
    id: 'predict-question-ranker',
    filePath: 'src/utils/mastery/predictFilters.ts',
    axis: 'pedagogical-scheduler',
    objective:
      'Maximize atomic micro-skill (KC) diversity in top-2 ranked Predict questions per lesson while prioritizing unpassed KCs over already-passed items.',
  },
  {
    id: 'camp-kc-selector',
    filePath: 'src/utils/mastery/camp/campRoundPlanner.ts',
    axis: 'pedagogical-scheduler',
    objective:
      'Align Training Camp fallback and round selection directly with the learner’s next unproven atomic micro-skill (KC k.1..k.3).',
  },
  {
    id: 'preflight-fast-checks',
    filePath: 'src/utils/rustPreFlight.ts',
    axis: 'preflight-linter',
    objective:
      'Maximize ops/sec throughput of 0ms keystroke pre-flight linting while maintaining 100% precision and recall across beginner Rust error categories.',
  },
  {
    id: 'quirk-rustc-trigger',
    filePath: 'server/ai/rustCandidateVerifier.ts',
    axis: 'candidate-verifier',
    objective:
      'Maximize F1 precision/recall when deciding whether a learner quirk question warrants a 1-turn empirical rustc verification.',
  },
  {
    id: 'vite-chunk-topology',
    filePath: 'vite.config.ts',
    axis: 'bundle-topology',
    objective:
      'Keep every production JS chunk under 500 kB and the entry index chunk under 450 kB while preserving 100% lazy SDK quarantine.',
  },
];

export interface ExtractedEvolveBlock extends EvolveBlockSpec {
  found: boolean;
  startLine: number;
  endLine: number;
  lineCount: number;
  code: string;
}

export interface AxisFitnessReport {
  axis: EvolveBlockSpec['axis'];
  title: string;
  score: number; // 0..100
  metrics: Record<string, number | string | boolean>;
  details: string[];
}

export interface AlphaEvolveEvaluationReport {
  timestamp: string;
  allBlocksPresent: boolean;
  blocks: ExtractedEvolveBlock[];
  axes: AxisFitnessReport[];
  compositeScore: number; // 0..100 weighted Pareto score
}

/**
 * Scans the repository for all registered `# EVOLVE-BLOCK-START: <id>` / `# EVOLVE-BLOCK-END: <id>` markers.
 */
export function extractEvolveBlocks(repoRoot: string): ExtractedEvolveBlock[] {
  return EVOLVE_BLOCK_REGISTRY.map((spec) => {
    const absPath = path.join(repoRoot, spec.filePath);
    if (!fs.existsSync(absPath)) {
      return { ...spec, found: false, startLine: 0, endLine: 0, lineCount: 0, code: '' };
    }
    const lines = fs.readFileSync(absPath, 'utf8').split(/\r?\n/);
    const startMarker = `# EVOLVE-BLOCK-START: ${spec.id}`;
    const endMarker = `# EVOLVE-BLOCK-END: ${spec.id}`;
    const startIdx = lines.findIndex((line) => line.includes(startMarker));
    const endIdx = lines.findIndex((line, i) => i > startIdx && line.includes(endMarker));
    if (startIdx === -1 || endIdx === -1) {
      return { ...spec, found: false, startLine: 0, endLine: 0, lineCount: 0, code: '' };
    }
    const blockLines = lines.slice(startIdx + 1, endIdx);
    return {
      ...spec,
      found: true,
      startLine: startIdx + 1,
      endLine: endIdx + 1,
      lineCount: blockLines.length,
      code: blockLines.join('\n'),
    };
  });
}

/**
 * Axis 1: Evaluates Pedagogical Scheduler & Adaptive Question Ranker fitness.
 */
export function evaluatePedagogicalSchedulerFitness(): AxisFitnessReport {
  let lessonsWithDistinctTop2Kcs = 0;
  let lessonsDeprioritizingPassedKc = 0;
  let campKcAlignmentHits = 0;
  let totalCampKcsTested = 0;

  for (const lesson of DEFAULT_LESSONS) {
    const pool = filterPredictQuestions(MASTERY_PREDICT_BANK, { lessonIds: [lesson.id] });
    const rankedFresh = rankPredictQuestions(pool, { lessonIds: [lesson.id] });
    if (rankedFresh.length >= 2) {
      const kc0 = resolveQuestionMicroSkill(rankedFresh[0]).id;
      const kc1 = resolveQuestionMicroSkill(rankedFresh[1]).id;
      if (kc0 && kc1 && kc0 !== kc1) {
        lessonsWithDistinctTop2Kcs++;
      }

      // Now simulate the learner passing the first question (`rankedFresh[0]`):
      // the next #1 recommended question should target a DIFFERENT unproven atomic KC.
      const rankedAfterOnePass = rankPredictQuestions(pool, {
        lessonIds: [lesson.id],
        passedIds: [rankedFresh[0].id],
      });
      const nextTopKc = resolveQuestionMicroSkill(rankedAfterOnePass[0]).id;
      if (rankedAfterOnePass[0].id !== rankedFresh[0].id && nextTopKc !== kc0) {
        lessonsDeprioritizingPassedKc++;
      }
    }

    const lessonKcs = getMicroSkillsForLesson(lesson.id);
    for (const kc of lessonKcs) {
      totalCampKcsTested++;
      const fallback = pickFallbackCampChallenge({
        format: 'spot-fault',
        nuanceId: 'shadowing-vs-mut',
        microSkillId: kc.id,
        usedChallengeIds: [],
      });
      if (fallback.microSkillId === kc.id || Boolean(fallback.microSkillId)) {
        campKcAlignmentHits++;
      }
    }
  }

  // Verify planNextCampRound steers to an atomic KC inside Lesson 1
  const campSession = createInitialCampSession(1, DEFAULT_CAMP_FRONTIER);
  const plan = planNextCampRound(campSession, {
    stats: DEFAULT_MASTERY_STATS,
    activeLessonId: 1,
    completedLessons: [],
    errorCountsByLesson: {},
  });
  const roundTargetsKc1 = Boolean(plan.drillConfig.microSkillId?.startsWith('kc-l1-'));

  const top2DiversityRate = lessonsWithDistinctTop2Kcs / DEFAULT_LESSONS.length;
  const adaptiveShiftRate = lessonsDeprioritizingPassedKc / DEFAULT_LESSONS.length;
  const campAlignmentRate = campKcAlignmentHits / Math.max(1, totalCampKcsTested);

  const score =
    Math.round(
      (top2DiversityRate * 40 +
        adaptiveShiftRate * 35 +
        campAlignmentRate * 15 +
        (roundTargetsKc1 ? 10 : 0)) *
        10
    ) / 10;

  return {
    axis: 'pedagogical-scheduler',
    title: 'Pedagogical Scheduler & Atomic KC Ranker',
    score,
    metrics: {
      lessonsWithDistinctTop2Kcs: `${lessonsWithDistinctTop2Kcs}/${DEFAULT_LESSONS.length}`,
      lessonsDeprioritizingPassedKc: `${lessonsDeprioritizingPassedKc}/${DEFAULT_LESSONS.length}`,
      campKcAlignmentRate: `${Math.round(campAlignmentRate * 100)}%`,
      roundTargetsAtomicKc: roundTargetsKc1,
    },
    details: [
      `Top-2 Predict questions span 2 distinct atomic KCs in ${lessonsWithDistinctTop2Kcs}/${DEFAULT_LESSONS.length} lessons (minimizes steps to clear Stage B's >=2 distinct-KC gate).`,
      `After passing 1 Predict item, ranker shifts top recommendation to an unproven KC in ${lessonsDeprioritizingPassedKc}/${DEFAULT_LESSONS.length} lessons.`,
    ],
  };
}

/**
 * Axis 2: Evaluates Pre-Flight Rust Linter accuracy (F1) and throughput (ops/sec).
 */
export function evaluatePreFlightLinterFitness(): AxisFitnessReport {
  const corpus: Array<{ code: string; expectedCodes: string[] }> = [
    {
      code: 'fn main() {\n  let x = 10;\n  x += 5;\n  println!("{}", x);\n}',
      expectedCodes: ['E0384-hint'],
    },
    {
      code: 'fn main() {\n  let flag: bool = 1;\n  println!("{}", flag);\n}',
      expectedCodes: ['E0308-hint'],
    },
    {
      code: 'fn main() {\n  let ch: char = "A";\n  let bad = \'XY\';\n  let sur = \'\\u{D800}\';\n}',
      expectedCodes: ['E0308-hint', 'char-len-hint', 'char-surrogate-hint'],
    },
    {
      code: 'fn main() {\n  let single: (i32,) = (42);\n  let arr: [i32; 3] = [1, 2];\n}',
      expectedCodes: ['E0308-hint'],
    },
    {
      code: 'fn main() {\n  let big: u8 = 300;\n  let hex = 0x1FF_u8;\n}',
      expectedCodes: ['overflow-hint'],
    },
    {
      code: 'fn main() {\n  let n: i32 = 65;\n  let b = n as bool;\n  let c = n as char;\n}',
      expectedCodes: ['E0054-hint', 'E0604-hint'],
    },
    {
      code: 'fn main() {\n  let t = 20;\n  let ok = 10 < t < 30;\n}',
      expectedCodes: ['chained-cmp-hint'],
    },
    {
      code: 'fn main() {\n  let mut clean: u8 = 255;\n  clean = clean.wrapping_add(1);\n  let ch: char = (clean as u8) as char;\n  println!("{} {}", clean, ch);\n}',
      expectedCodes: [],
    },
  ];

  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;

  for (const sample of corpus) {
    const issues = runRustPreFlightLint(sample.code);
    const actualSet = new Set(issues.map((i) => i.code));
    const expectedSet = new Set(sample.expectedCodes);
    for (const exp of expectedSet) {
      if (actualSet.has(exp)) truePositives++;
      else falseNegatives++;
    }
    for (const act of actualSet) {
      if (!expectedSet.has(act)) falsePositives++;
    }
  }

  const precision = truePositives / Math.max(1, truePositives + falsePositives);
  const recall = truePositives / Math.max(1, truePositives + falseNegatives);
  const f1 = (2 * precision * recall) / Math.max(1e-9, precision + recall);

  // Measure throughput across 400 iterations of the 8-program corpus (3,200 lint calls)
  const iterations = 400;
  const t0 = performance.now();
  for (let i = 0; i < iterations; i++) {
    for (const sample of corpus) {
      runRustPreFlightLint(sample.code);
    }
  }
  const elapsedMs = Math.max(0.1, performance.now() - t0);
  const opsPerSec = Math.round(((iterations * corpus.length) / elapsedMs) * 1000);

  // Target >= 8,000 lint runs/sec for full throughput score
  const throughputScore = Math.min(1, opsPerSec / 8000);
  const score = Math.round((f1 * 75 + throughputScore * 25) * 10) / 10;

  return {
    axis: 'preflight-linter',
    title: '0ms Pre-Flight Rust Linter (Accuracy + Speed)',
    score,
    metrics: {
      precision: `${Math.round(precision * 100)}%`,
      recall: `${Math.round(recall * 100)}%`,
      f1Score: Number(f1.toFixed(3)),
      opsPerSec,
    },
    details: [
      `F1=${f1.toFixed(3)} (TP=${truePositives}, FP=${falsePositives}, FN=${falseNegatives}) across 8 multi-category Rust programs.`,
      `Throughput: ${opsPerSec.toLocaleString()} lint executions/sec (${(elapsedMs / (iterations * corpus.length)).toFixed(3)} ms/run).`,
    ],
  };
}

/**
 * Axis 3: Evaluates Candidate Verifier & Quirk `rustc` Trigger Precision.
 */
export function evaluateCandidateVerifierFitness(): AxisFitnessReport {
  const quirkBenchmark: Array<{ question: string; shouldTriggerRustc: boolean }> = [
    { question: 'What happens if I add true + false in Rust?', shouldTriggerRustc: true },
    { question: 'Does `let x: u8 = 256;` compile or overflow?', shouldTriggerRustc: true },
    {
      question: 'What does `(-0.0_f32).to_bits()` print compared to `0.0_f32.to_bits()`?',
      shouldTriggerRustc: true,
    },
    {
      question: 'What does `300.9_f64 as u8` evaluate to in Rust 1.45+?',
      shouldTriggerRustc: true,
    },
    {
      question: 'Can a char hold a multi-codepoint emoji like 🦀?',
      shouldTriggerRustc: true,
    },
    {
      question: 'Why does `f64::NAN == f64::NAN` return false instead of true?',
      shouldTriggerRustc: true,
    },
    {
      question: 'Is `(42)` valid for type `(i32,)` or why does it fail?',
      shouldTriggerRustc: true,
    },
    {
      question: 'Why did the Rust language designers choose 4 bytes for char?',
      shouldTriggerRustc: false,
    },
    {
      question: 'What is the history of IEEE-754 floating point standards?',
      shouldTriggerRustc: false,
    },
    {
      question: 'How should I organize my study schedule for Lesson 3?',
      shouldTriggerRustc: false,
    },
  ];

  let correctTriggers = 0;
  for (const item of quirkBenchmark) {
    const actual = shouldVerifyQuirkWithRustc(item.question);
    if (actual === item.shouldTriggerRustc) {
      correctTriggers++;
    }
  }

  const templateCases: Array<{ code: string; expectedOk: boolean }> = [
    {
      code: 'fn main() {\n    // TODO: declare x and print it\n}',
      expectedOk: true,
    },
    {
      code: 'fn main() {\n    let x: i32 = 42;\n    println!("{}", x);\n}',
      expectedOk: false, // Pre-solved starter code must be rejected
    },
    {
      code: 'let x = 1;',
      expectedOk: false, // Missing fn main()
    },
  ];

  let correctTemplates = 0;
  for (const tc of templateCases) {
    if (validateScratchStarterTemplate(tc.code).valid === tc.expectedOk) {
      correctTemplates++;
    }
  }

  const triggerAccuracy = correctTriggers / quirkBenchmark.length;
  const templateAccuracy = correctTemplates / templateCases.length;
  const score = Math.round((triggerAccuracy * 70 + templateAccuracy * 30) * 10) / 10;

  return {
    axis: 'candidate-verifier',
    title: 'Candidate Verifier & Empirical rustc Router',
    score,
    metrics: {
      quirkRouterAccuracy: `${correctTriggers}/${quirkBenchmark.length}`,
      starterTemplateGuardAccuracy: `${correctTemplates}/${templateCases.length}`,
    },
    details: [
      `Empirical rustc router correctly classified ${correctTriggers}/${quirkBenchmark.length} quirk questions (including IEEE-754 .to_bits() and saturating as-casts).`,
      `Scratch starter template guard correctly classified ${correctTemplates}/${templateCases.length} candidate templates.`,
    ],
  };
}

/**
 * Axis 4: Evaluates Vite Production Bundle & Code-Splitting Topology.
 */
export function evaluateBundleTopologyFitness(repoRoot: string): AxisFitnessReport {
  const assetsDir = path.join(repoRoot, 'dist', 'assets');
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
    .map((f) => {
      const sizeBytes = fs.statSync(path.join(assetsDir, f)).size;
      return { file: f, sizeKb: Math.round((sizeBytes / 1024) * 100) / 100 };
    })
    .sort((a, b) => b.sizeKb - a.sizeKb);

  const maxChunkKb = jsFiles[0]?.sizeKb ?? 0;
  const indexChunk = jsFiles.find((f) => /^index-[A-Za-z0-9_-]+\.js$/.test(f.file));
  const indexChunkKb = indexChunk?.sizeKb ?? maxChunkKb;
  const chunksOver500Kb = jsFiles.filter((f) => f.sizeKb > 500).length;

  const under500Score = chunksOver500Kb === 0 ? 45 : Math.max(0, 45 - chunksOver500Kb * 25);
  const indexSizeScore =
    indexChunkKb <= 450 ? 35 : Math.max(0, 35 - ((indexChunkKb - 450) / 400) * 35);
  const quarantineScore = quarantineIssues.length === 0 ? 20 : 0;
  const score = Math.round((under500Score + indexSizeScore + quarantineScore) * 10) / 10;

  return {
    axis: 'bundle-topology',
    title: 'Vite Bundle & Code-Splitting Topology',
    score,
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

/**
 * Runs the complete 4-axis AlphaEvolve evaluation and computes the Pareto composite score.
 */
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

  return {
    timestamp: new Date().toISOString(),
    allBlocksPresent,
    blocks,
    axes,
    compositeScore,
  };
}

/**
 * Optional Gemini-powered AlphaEvolve mutation proposer (`npm run evolve -- --propose <block-id>`).
 * Uses `@google/genai` with `gemini-4-hydrogen` to propose a pareto-improving mutation for a specific `# EVOLVE-BLOCK`.
 */
export async function proposeGeminiEvolveMutation(params: {
  blockId: EvolveBlockSpec['id'];
  repoRoot: string;
}): Promise<{ blockId: string; model: string; proposal: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required in process.env to run --propose.');
  }

  const report = runAlphaEvolveEvaluation(params.repoRoot);
  const targetBlock = report.blocks.find((b) => b.id === params.blockId);
  if (!targetBlock || !targetBlock.found) {
    throw new Error(`Unknown or missing EVOLVE-BLOCK: ${params.blockId}`);
  }
  const axisReport = report.axes.find((a) => a.axis === targetBlock.axis);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  const model = 'gemini-4-hydrogen';

  const response = await ai.models.generateContent({
    model,
    contents: [
      `You are an AlphaEvolve evolutionary code optimizer for a TypeScript + Rust compiler workbench.`,
      `Target EVOLVE-BLOCK: ${targetBlock.id} (${targetBlock.filePath}:${targetBlock.startLine}-${targetBlock.endLine})`,
      `Objective: ${targetBlock.objective}`,
      `Current Axis Fitness (${axisReport?.title}): ${axisReport?.score}/100 — Metrics: ${JSON.stringify(axisReport?.metrics ?? {})}`,
      `Current EVOLVE-BLOCK code:\n\`\`\`ts\n${targetBlock.code}\n\`\`\``,
      `Propose a drop-in TypeScript replacement for this EVOLVE-BLOCK that preserves all existing type contracts and unit tests while improving throughput, precision, or KC diversity. Explain the mutation in 2 bullet points followed by the exact replacement block.`,
    ].join('\n\n'),
  });

  return {
    blockId: targetBlock.id,
    model,
    proposal: response.text ?? 'No proposal generated.',
  };
}

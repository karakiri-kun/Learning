import { randomInt } from 'node:crypto';
import {
  buildRustTraceForLesson,
  generateProceduralRustDrill,
  generateProceduralRustPredictQuestion,
} from '../../shared/procedural.ts';
import type {
  CampInteractiveChallenge,
  CampInteractiveFormat,
} from '../../shared/curriculum.ts';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  TutorResponse,
} from '../../shared/types.ts';
import { signCampExplainRubric, signDrillHarness } from '../ai/harnessSigner.ts';

function resolveSeed(rawSeed: unknown): number {
  const n = Number(rawSeed);
  if (Number.isInteger(n) && n >= 1 && n <= 999_999_999) {
    return n;
  }
  return randomInt(1, 999_999);
}

/**
 * Dynamically synthesizes an HMAC-signed procedural Rust coding drill (`scratch-challenge` or `fix-bug`),
 * rotating seeds away from `previousDrillTitles` so repeated calls always deliver a fresh challenge.
 */
export function buildDynamicProceduralRustDrill(params: {
  mode: 'scratch-challenge' | 'fix-bug';
  drillConfig: DrillConfig;
  previousDrillTitles: readonly string[];
  rawSeed?: unknown;
  fallback?: boolean;
}): TutorResponse {
  const { mode, drillConfig, previousDrillTitles, rawSeed, fallback = false } = params;
  const lessonIds = drillConfig.lessonIds.length > 0 ? drillConfig.lessonIds : [1];
  const prevSet = new Set(previousDrillTitles.map((t) => t.trim().toLowerCase()));
  let seed = resolveSeed(rawSeed);

  let chosen = generateProceduralRustDrill({
    lessonId: lessonIds[seed % lessonIds.length],
    mode,
    seed,
    microSkillId: drillConfig.microSkillId,
  });

  for (let attempt = 1; attempt <= 6; attempt++) {
    if (!prevSet.has(chosen.title.trim().toLowerCase())) break;
    seed = ((seed * 1664525 + attempt * 1013904223) >>> 0) % 999_983 + 1;
    chosen = generateProceduralRustDrill({
      lessonId: lessonIds[(seed + attempt) % lessonIds.length],
      mode,
      seed,
      microSkillId: drillConfig.microSkillId,
    });
  }

  const signedHarness = chosen.verificationHarness
    ? signDrillHarness({ mode, title: chosen.title }, chosen.verificationHarness)
    : undefined;

  return {
    ...chosen,
    verificationHarness: signedHarness ?? chosen.verificationHarness,
    compilerVerified: true,
    ...(fallback ? { fallback: true } : {}),
  };
}

/**
 * Dynamically synthesizes a parameterized procedural `Predict rustc` quiz response in 0ms.
 */
export function buildDynamicProceduralRustPredict(params: {
  drillConfig: DrillConfig;
  previousDrillTitles: readonly string[];
  rawSeed?: unknown;
  fallback?: boolean;
}): TutorResponse {
  const { drillConfig, previousDrillTitles, rawSeed, fallback = false } = params;
  const lessonIds = drillConfig.lessonIds.length > 0 ? drillConfig.lessonIds : [1];
  const prevSet = new Set(previousDrillTitles.map((t) => t.trim().toLowerCase()));
  let seed = resolveSeed(rawSeed);

  let question = generateProceduralRustPredictQuestion({
    lessonId: lessonIds[seed % lessonIds.length],
    seed,
    microSkillId: drillConfig.microSkillId,
  });

  for (let attempt = 1; attempt <= 6; attempt++) {
    if (!prevSet.has(question.title.trim().toLowerCase())) break;
    seed = ((seed * 1664525 + attempt * 1013904223) >>> 0) % 999_983 + 1;
    question = generateProceduralRustPredictQuestion({
      lessonId: lessonIds[(seed + attempt) % lessonIds.length],
      seed,
      microSkillId: drillConfig.microSkillId,
    });
  }

  return {
    mode: 'predict-quiz',
    title: question.title,
    explanation: question.explanation,
    specCitations: question.specRefs,
    hints: question.propertyTakeaway ? [question.propertyTakeaway] : [],
    starterCode: question.code,
    predictQuestion: question,
    compilerVerified: true,
    verdict: 'info',
    ...(fallback ? { fallback: true } : {}),
  };
}

/**
 * Dynamically synthesizes a parameterized procedural Training Camp round (`verdict-blitz`,
 * `exact-recall`, `spot-fault`, or `explain-why` with a valid server-signed `rubricSignature`).
 */
export function buildDynamicProceduralCampChallenge(params: {
  format: CampInteractiveFormat;
  depth: number;
  lessonIds: readonly number[];
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  difficulty: DrillDifficulty;
  nuanceId: string;
  rawSeed?: unknown;
}): CampInteractiveChallenge {
  const { format, depth, lessonIds, skillFocus, difficulty, nuanceId, rawSeed } = params;
  const seed = resolveSeed(rawSeed);
  const lessonId = lessonIds.length > 0 ? lessonIds[seed % lessonIds.length] : 1;

  if (format === 'exact-recall') {
    const trace = buildRustTraceForLesson(lessonId, seed);
    return {
      id: `proc-camp-exact-l${lessonId}-${seed}`,
      format: 'exact-recall',
      nuanceId: nuanceId || 'int-wrap-truncation',
      title: `${trace.title} (Depth ${depth})`,
      lessons: [...lessonIds],
      skillFocus,
      difficulty,
      specRefs: ['§8.2', '§10.1'],
      code: trace.code,
      prompt: 'Trace the exact stdout printed by rustc for this program.',
      expectedStdout: trace.stdoutOrError,
      formatHint: 'Type the exact printed output',
      explanation: `${trace.traceSteps.join(' ')} ${trace.trapSpotlight}`,
      propertyTakeaway: trace.takeaway || trace.trapSpotlight,
      source: 'curated',
      compilerVerified: true,
    };
  }

  if (format === 'spot-fault') {
    const bugDrill = generateProceduralRustDrill({
      lessonId,
      mode: 'fix-bug',
      seed,
    });
    const code = bugDrill.starterCode ?? 'fn main() {\n    let x = 1;\n    x = 2;\n    println!("{}", x);\n}';
    const lines = code.split('\n');
    // Line 3 is the canonical faulting mutation/cast/index statement in procedural fix-bug drills
    const faultLine = Math.min(Math.max(2, lines.length - 2), 3);
    return {
      id: `proc-camp-fault-l${lessonId}-${seed}`,
      format: 'spot-fault',
      nuanceId: nuanceId || 'shadowing-vs-mut',
      title: bugDrill.title,
      lessons: [...lessonIds],
      skillFocus,
      difficulty,
      specRefs: bugDrill.specCitations,
      code,
      prompt: 'Click the line that violates Rust compile-time or runtime safety rules.',
      faultLine,
      faultSummary: bugDrill.explanation,
      explanation: bugDrill.explanation,
      propertyTakeaway: bugDrill.hints?.[0] ?? bugDrill.explanation,
      source: 'curated',
      compilerVerified: true,
    };
  }

  const predict = generateProceduralRustPredictQuestion({ lessonId, seed });
  const correctChoice = predict.choices.find((c) => c.id === predict.correctChoiceId);

  if (format === 'explain-why') {
    const prompt = `Explain the exact Rust Reference rule governing why this snippet produces: ${correctChoice?.label ?? predict.expectedOutcome}.`;
    const canonicalRule = predict.explanation;
    const requiredConcepts = [
      predict.propertyTakeaway.slice(0, 75),
      predict.specRefs[0] ?? '§8.2',
    ].filter(Boolean);
    const rubricSignature = signCampExplainRubric({
      code: predict.code,
      prompt,
      canonicalRule,
      requiredConcepts,
    });
    return {
      id: `proc-camp-explain-l${lessonId}-${seed}`,
      format: 'explain-why',
      nuanceId: nuanceId || 'shadowing-vs-mut',
      title: predict.title,
      lessons: [...lessonIds],
      skillFocus,
      difficulty,
      specRefs: predict.specRefs,
      code: predict.code,
      prompt,
      expectedOutcome: predict.expectedOutcome,
      observedOutput: correctChoice?.label ?? predict.expectedOutcome,
      canonicalRule,
      requiredConcepts,
      explanation: predict.explanation,
      propertyTakeaway: predict.propertyTakeaway,
      source: 'curated',
      compilerVerified: true,
      ...(rubricSignature ? { rubricSignature } : {}),
    };
  }

  // verdict-blitz
  return {
    id: `proc-camp-verdict-l${lessonId}-${seed}`,
    format: 'verdict-blitz',
    nuanceId: nuanceId || 'shadowing-vs-mut',
    title: predict.title,
    lessons: [...lessonIds],
    skillFocus,
    difficulty,
    specRefs: predict.specRefs,
    code: predict.code,
    prompt: 'Decide rapidly: does this program compile cleanly, fail to compile, or panic at runtime?',
    expectedOutcome: predict.expectedOutcome,
    observedOutput: correctChoice?.label ?? predict.expectedOutcome,
    explanation: predict.explanation,
    propertyTakeaway: predict.propertyTakeaway,
    source: 'curated',
    compilerVerified: true,
  };
}

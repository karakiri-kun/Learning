/**
 * Universal On-Site Procedural Variation Adapter.
 *
 * Bridges the 41 deterministic procedural concept families + Bayesian Knowledge
 * Tracing (BKT) engine directly into all four math learning surfaces:
 *   1. Practice Lab (MathProblemLab) — fresh generated MathProblem variations
 *   2. Exam Trap Blitz (MathTrapCheckPanel) — fresh generated MathTrapCheck variations
 *   3. Guided Stage Lesson Step 3 (Faded Worked Examples) — fresh numeric We-Do/You-Finish reps
 *   4. No-Hints Cross-Module Mock Exam — 100% fresh BKT-weighted 6Q/10Q exams every run
 */

import type {
  CourseId,
  MathCourseId,
  MathModuleSpec,
  MathProblem,
  MathTrapCheck,
} from '../../types/course.ts';
import {
  ALL_MATH_MODULES,
  resolveMathCourseIdForModule,
} from '../../data/courses/mathCourses.ts';
import {
  createInitialConceptBkt,
  deriveVariationSeed,
  getTierForMastery,
  loadCramBktStore,
  type CramBktStore,
  type CramDifficultyTier,
} from './cramBktMastery.ts';
import {
  ALL_PROCEDURAL_CONCEPT_FAMILIES,
  getConceptFamilyById,
  getStageConceptFamilies,
  type GeneratedDrillProblem,
  type ProceduralConceptFamily,
} from './cramGenerators/index.ts';
import { createSeededRng } from './cramGenerators/types.ts';
import type { CramMockExamItem } from './probabilityCramEngine.ts';

export interface ProceduralFadedExample {
  readonly conceptId: string;
  readonly stageId: string;
  readonly conceptTitle: string;
  readonly seed: number;
  readonly title: string;
  readonly scenario: string;
  readonly givenSteps: readonly string[];
  readonly fadedPrompt: string;
  readonly placeholder: string;
  readonly expected: number;
  readonly tolerance: number;
  readonly canonicalAnswer: string;
  readonly explanation: string;
  readonly formula: string;
}

export interface ProceduralMockMeta {
  readonly conceptId: string;
  readonly stageId: string;
  readonly seed: number;
  readonly tier: CramDifficultyTier;
}

export type ProceduralCramMockExamItem = CramMockExamItem & {
  readonly proceduralMeta?: ProceduralMockMeta;
};

const VALID_MATH_MODULE_IDS: ReadonlySet<string> = new Set(ALL_MATH_MODULES.map((m) => m.id));

function inferCourseFromModuleId(moduleId: string): MathCourseId | null {
  if (!VALID_MATH_MODULE_IDS.has(moduleId)) return null;
  return resolveMathCourseIdForModule(moduleId);
}

function extractModulePrefix(itemId: string): string {
  // e.g. 'prob-m3-p2' -> 'prob-m3', 'la-m10-t1' -> 'la-m10', 'sns-m11-p3' -> 'sns-m11'
  const match = itemId.match(/^([a-z]+-m\d+)/i);
  return match ? match[1] : '';
}

/**
 * Finds the best matching procedural concept families for a given module & optional itemId.
 * Priority: exact relatedItemId match -> same module families -> same course families.
 */
export function getProceduralFamiliesForLabItem(
  moduleId: string,
  itemId?: string
): readonly ProceduralConceptFamily[] {
  const courseId = inferCourseFromModuleId(moduleId);
  if (!courseId) return [];
  const courseFamilies = ALL_PROCEDURAL_CONCEPT_FAMILIES.filter((f) => f.courseId === courseId);
  if (courseFamilies.length === 0) return [];

  const exactMatches = itemId
    ? courseFamilies.filter((f) => f.relatedItemId === itemId)
    : [];
  const sameModuleMatches = courseFamilies.filter(
    (f) => extractModulePrefix(f.relatedItemId) === moduleId && !exactMatches.includes(f)
  );

  if (exactMatches.length > 0 || sameModuleMatches.length > 0) {
    return [...exactMatches, ...sameModuleMatches];
  }

  // Fallback for modules whose concepts map closely across the course (sorted deterministically by module number)
  const modNumMatch = moduleId.match(/m(\d+)$/i);
  const modNum = modNumMatch ? Number(modNumMatch[1]) : 1;
  const startIdx = ((modNum - 1) * 2) % courseFamilies.length;
  return [
    ...courseFamilies.slice(startIdx),
    ...courseFamilies.slice(0, startIdx),
  ];
}

/**
 * Picks a procedural family and generates a fresh, fully verifiable MathProblem
 * compatible with MathProblemLab, verifyMathProblemAnswer, and MathProgressiveScaffold.
 */
export function buildProceduralLabProblem(args: {
  baseProblem: MathProblem;
  variationIndex: number;
  bktStore?: CramBktStore;
  forcedFamilyId?: string;
  forcedSeed?: number;
  forcedTier?: CramDifficultyTier;
}): {
  problem: MathProblem;
  family: ProceduralConceptFamily;
  seed: number;
  tier: CramDifficultyTier;
} | null {
  const families = getProceduralFamiliesForLabItem(args.baseProblem.moduleId, args.baseProblem.id);
  const family =
    (args.forcedFamilyId ? getConceptFamilyById(args.forcedFamilyId) : undefined) ??
    families[args.variationIndex % Math.max(1, families.length)];
  if (!family) return null;

  const store = args.bktStore ?? loadCramBktStore();
  const rec = store.byConceptId[family.conceptId] ?? createInitialConceptBkt(family.conceptId, family.stageId);
  // In Practice Lab, prefer Tier 3 (typed cold numeric proof) when the family supports numeric input
  // so learners compute real values instead of guessing MC, falling back cleanly if choice-only.
  const probeT3 = family.generate(
    args.forcedSeed ?? deriveVariationSeed(family.conceptId, rec.nextSeedCounter + args.variationIndex, 31),
    3
  );
  const tier: CramDifficultyTier =
    args.forcedTier ?? (probeT3.inputMode === 'numeric' ? 3 : Math.max(2, getTierForMastery(rec.pMastery)) as CramDifficultyTier);
  const seed =
    args.forcedSeed ??
    deriveVariationSeed(family.conceptId, rec.nextSeedCounter + args.variationIndex, tier * 31 + args.variationIndex);
  const generated = tier === 3 && !args.forcedTier ? probeT3 : family.generate(seed, tier);

  return {
    problem: convertGeneratedToMathProblem(generated, family, args.baseProblem),
    family,
    seed,
    tier,
  };
}

export function convertGeneratedToMathProblem(
  generated: GeneratedDrillProblem,
  family: ProceduralConceptFamily,
  base?: Partial<MathProblem>
): MathProblem {
  const answerSpec: MathProblem['answerSpec'] =
    generated.inputMode === 'numeric' && typeof generated.expectedNumeric === 'number'
      ? {
          kind: 'numeric',
          expected: generated.expectedNumeric,
          tolerance: generated.tolerance ?? 0.02,
          canonicalDisplay: generated.canonicalAnswer,
          scale: generated.numericUnit === '%' ? 'percent' : 'plain',
        }
      : {
          kind: 'choice',
          choices: (generated.choices ?? []).map((c) => ({ id: c.id, label: c.label })),
          correctChoiceId: generated.correctChoiceId ?? 'a',
          canonicalDisplay: generated.canonicalAnswer,
        };

  return {
    id: base?.id ?? family.relatedItemId,
    moduleId: base?.moduleId ?? (extractModulePrefix(family.relatedItemId) || 'prob-m1'),
    stepNumber: base?.stepNumber ?? 1,
    title: `${family.title} · Fresh Variation`,
    category: 'guided',
    prompt: generated.prompt,
    formulaHint: `${family.lesson.formula} — ${family.lesson.plainEnglish}`,
    inputLabel:
      answerSpec.kind === 'numeric'
        ? `Compute exact value${generated.numericUnit ? ` (${generated.numericUnit})` : ''}`
        : 'Select the exact answer',
    inputPlaceholder: generated.numericPlaceholder ?? 'e.g., 1/4 or 0.25',
    unitHint: generated.numericUnit
      ? `Enter value in ${generated.numericUnit} (decimals or fractions accepted)`
      : answerSpec.kind === 'numeric'
        ? 'Decimals, exact integers, or fractions like 1/4 are accepted.'
        : undefined,
    answerSpec,
    derivationSteps: generated.stepByStepSolution,
    takeaway: `${generated.why} Exam trap: ${family.lesson.examTrap}`,
  };
}

/**
 * Builds a fresh procedural Exam-Trap Check (always choice mode with bug-specific distractors).
 */
export function buildProceduralLabTrap(args: {
  baseTrap: MathTrapCheck;
  variationIndex: number;
  bktStore?: CramBktStore;
  forcedFamilyId?: string;
  forcedSeed?: number;
}): {
  trap: MathTrapCheck;
  family: ProceduralConceptFamily;
  seed: number;
  diagnosticByChoiceId: Readonly<Record<string, string>>;
} | null {
  const families = getProceduralFamiliesForLabItem(args.baseTrap.moduleId, args.baseTrap.id);
  const family =
    (args.forcedFamilyId ? getConceptFamilyById(args.forcedFamilyId) : undefined) ??
    families[args.variationIndex % Math.max(1, families.length)];
  if (!family) return null;

  const store = args.bktStore ?? loadCramBktStore();
  const rec = store.byConceptId[family.conceptId] ?? createInitialConceptBkt(family.conceptId, family.stageId);
  const seed =
    args.forcedSeed ??
    deriveVariationSeed(family.conceptId, rec.nextSeedCounter + args.variationIndex, 53 + args.variationIndex);

  // Tier 2 guarantees an exam-trap choice variation across all 41 families
  const generated = family.generate(seed, 2);
  const effective = generated.inputMode === 'choice' && generated.choices ? generated : family.generate(seed, 1);

  const diagnosticByChoiceId: Record<string, string> = {};
  for (const c of effective.choices ?? []) {
    if (c.diagnosticBug) diagnosticByChoiceId[c.id] = c.diagnosticBug;
  }

  return {
    trap: convertGeneratedToMathTrap(effective, family, args.baseTrap),
    family,
    seed,
    diagnosticByChoiceId,
  };
}

export function convertGeneratedToMathTrap(
  generated: GeneratedDrillProblem,
  family: ProceduralConceptFamily,
  base?: Partial<MathTrapCheck>
): MathTrapCheck {
  return {
    id: base?.id ?? family.relatedItemId,
    moduleId: base?.moduleId ?? (extractModulePrefix(family.relatedItemId) || 'prob-m1'),
    title: `${family.title} · Fresh Trap Variation`,
    statement: generated.prompt,
    choices: (generated.choices ?? []).map((c) => ({ id: c.id, label: c.label })),
    correctChoiceId: generated.correctChoiceId ?? 'a',
    explanation: `${generated.why} ${generated.stepByStepSolution.join(' ')}`,
    examRule: `${family.lesson.formula} — ${family.lesson.examTrap}`,
  };
}

/**
 * Generates a fresh Step-3 Faded Worked Example ("We Do, Then You Finish")
 * for any of the 15 Cram stages using numeric-capable procedural families.
 * Prioritizes the learner's lowest live BKT concept when `bktStore` is given
 * and varies numbers cleanly across sessions via `sessionSeed`.
 */
export function buildProceduralFadedExample(
  stageId: string,
  variationIndex: number,
  options?: {
    readonly sessionSeed?: number;
    readonly bktStore?: CramBktStore;
    readonly preferredConceptId?: string | null;
  }
): ProceduralFadedExample | null {
  const stageFamilies = getStageConceptFamilies(stageId);
  if (stageFamilies.length === 0) return null;

  const store = options?.bktStore;
  const preferredId = options?.preferredConceptId ?? null;
  const orderedFamilies = [...stageFamilies].sort((a, b) => {
    if (preferredId && a.conceptId === preferredId) return -1;
    if (preferredId && b.conceptId === preferredId) return 1;
    if (!store) return 0;
    const ma = store.byConceptId[a.conceptId]?.pMastery ?? 0.25;
    const mb = store.byConceptId[b.conceptId]?.pMastery ?? 0.25;
    return ma - mb;
  });

  const seedSalt = options?.sessionSeed ? (Math.abs(options.sessionSeed) % 997) : 0;

  // Filter to families whose Tier 3 generates a numeric answer (every single stage has >= 2!)
  const numericCandidates: Array<{ family: ProceduralConceptFamily; seed: number; prob: GeneratedDrillProblem }> = [];
  for (let i = 0; i < orderedFamilies.length; i++) {
    const fam = orderedFamilies[i];
    const seed = deriveVariationSeed(fam.conceptId, variationIndex + 1 + seedSalt, 79 + i * 13);
    const prob = fam.generate(seed, 3);
    if (prob.inputMode === 'numeric' && typeof prob.expectedNumeric === 'number') {
      numericCandidates.push({ family: fam, seed, prob });
    }
  }
  if (numericCandidates.length === 0) return null;

  const picked = numericCandidates[variationIndex % numericCandidates.length];
  const { family, seed, prob } = picked;
  const cleanedScenario = prob.prompt.replace(/\s*Enter[\s\S]*$/i, '').trim();
  const givenSteps =
    prob.stepByStepSolution.length >= 2
      ? prob.stepByStepSolution.slice(0, -1)
      : [`Use the stage formula: ${family.lesson.formula}`];
  const finalStep =
    prob.stepByStepSolution[prob.stepByStepSolution.length - 1] ?? prob.why;

  return {
    conceptId: family.conceptId,
    stageId,
    conceptTitle: family.title,
    seed,
    title: `${family.title} · Fresh Guided Calc #${variationIndex + 1}`,
    scenario: cleanedScenario,
    givenSteps,
    fadedPrompt: `Your turn — complete the final calculation${prob.numericUnit ? ` (in ${prob.numericUnit})` : ''}:`,
    placeholder: prob.numericPlaceholder ?? 'e.g., 1/4 or 0.25',
    expected: prob.expectedNumeric!,
    tolerance: prob.tolerance ?? 0.02,
    canonicalAnswer: prob.canonicalAnswer,
    explanation: `${finalStep} ${prob.why}`,
    formula: family.lesson.formula,
  };
}

/**
 * Generates a brand-new No-Hints Procedural Mock Exam weighted by the learner's
 * lowest BKT mastery across the course so every sprint tests fresh numbers & weak spots.
 */
export function buildProceduralMockExam(args: {
  courseId: CourseId;
  modules: readonly MathModuleSpec[];
  size: 6 | 10;
  seed: number;
  bktStore?: CramBktStore;
}): ProceduralCramMockExamItem[] {
  const families = ALL_PROCEDURAL_CONCEPT_FAMILIES.filter((f) => f.courseId === args.courseId);
  if (families.length === 0 || args.modules.length === 0) return [];

  const store = args.bktStore ?? loadCramBktStore();
  const rng = createSeededRng(args.seed || 1);
  const modById = new Map(args.modules.map((m) => [m.id, m]));

  // Sort families by lowest live BKT mastery (with small jitter so repeated sprints stay fresh)
  const ranked = [...families]
    .map((f) => {
      const rec = store.byConceptId[f.conceptId] ?? createInitialConceptBkt(f.conceptId, f.stageId);
      return { family: f, score: rec.pMastery + rng.next() * 0.18 };
    })
    .sort((a, b) => a.score - b.score)
    .map((x) => x.family);

  const items: ProceduralCramMockExamItem[] = [];
  for (let i = 0; i < args.size; i++) {
    const family = ranked[i % ranked.length];
    const modPrefix = extractModulePrefix(family.relatedItemId);
    const mod = modById.get(modPrefix) ?? args.modules[i % args.modules.length];
    const wantTrap = i % 3 === 2;
    const itemSeed = deriveVariationSeed(family.conceptId, i + 1, args.seed + i * 37);

    if (wantTrap) {
      const gen = family.generate(itemSeed, 2);
      const effective = gen.inputMode === 'choice' && gen.choices ? gen : family.generate(itemSeed, 1);
      const trap = convertGeneratedToMathTrap(effective, family, {
        id: family.relatedItemId,
        moduleId: mod.id,
      });
      items.push({
        id: `${family.relatedItemId}::proc-${i}`,
        kind: 'trap',
        moduleId: mod.id,
        moduleNumber: mod.number,
        moduleShortTitle: mod.shortTitle,
        trap,
        proceduralMeta: {
          conceptId: family.conceptId,
          stageId: family.stageId,
          seed: itemSeed,
          tier: 2,
        },
      });
    } else {
      const gen = family.generate(itemSeed, 3);
      const problem = convertGeneratedToMathProblem(gen, family, {
        id: family.relatedItemId,
        moduleId: mod.id,
        stepNumber: i + 1,
      });
      items.push({
        id: `${family.relatedItemId}::proc-${i}`,
        kind: 'problem',
        moduleId: mod.id,
        moduleNumber: mod.number,
        moduleShortTitle: mod.shortTitle,
        problem,
        proceduralMeta: {
          conceptId: family.conceptId,
          stageId: family.stageId,
          seed: itemSeed,
          tier: 3,
        },
      });
    }
  }

  return items;
}

/**
 * Reconstructs a persisted procedural mock item from `{ conceptId, seed, tier }` on page reload.
 */
export function rebuildProceduralMockItem(args: {
  id: string;
  kind: 'problem' | 'trap';
  mod: MathModuleSpec;
  meta: ProceduralMockMeta;
  stepNumber: number;
}): ProceduralCramMockExamItem | null {
  const family = getConceptFamilyById(args.meta.conceptId);
  if (!family) return null;

  if (args.kind === 'trap') {
    const gen = family.generate(args.meta.seed, args.meta.tier);
    const effective = gen.inputMode === 'choice' && gen.choices ? gen : family.generate(args.meta.seed, 1);
    return {
      id: args.id,
      kind: 'trap',
      moduleId: args.mod.id,
      moduleNumber: args.mod.number,
      moduleShortTitle: args.mod.shortTitle,
      trap: convertGeneratedToMathTrap(effective, family, {
        id: family.relatedItemId,
        moduleId: args.mod.id,
      }),
      proceduralMeta: args.meta,
    };
  }

  const gen = family.generate(args.meta.seed, args.meta.tier);
  return {
    id: args.id,
    kind: 'problem',
    moduleId: args.mod.id,
    moduleNumber: args.mod.number,
    moduleShortTitle: args.mod.shortTitle,
    problem: convertGeneratedToMathProblem(gen, family, {
      id: family.relatedItemId,
      moduleId: args.mod.id,
      stepNumber: args.stepNumber,
    }),
    proceduralMeta: args.meta,
  };
}

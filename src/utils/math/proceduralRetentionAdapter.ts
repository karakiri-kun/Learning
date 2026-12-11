/**
 * Procedural Retention & Diagnostic Adapters.
 *
 * Upgrades the remaining three cram/retention surfaces from fixed static items
 * into live, on-site procedural variations synced to Bayesian Knowledge Tracing:
 *   1. Cram Diagnostic Pre-Test (`buildProceduralDiagnosticProbes`)
 *   2. Surgical Remediation Sprint Modal (`buildProceduralSurgicalVariant`)
 *   3. FSRS-6 60-Second Intraday Cold Recall Gate (`buildProceduralRecallProblem`)
 */

import type { MathCourseProgress, MathProblem } from '../../types/course.ts';
import type { MathCramPack } from '../../types/mathCramPack.ts';
import type { SurgicalDrillItem } from '../diagnostics/surgicalDrillEngine.ts';
import {
  createInitialConceptBkt,
  deriveVariationSeed,
  loadCramBktStore,
  type CramBktStore,
  type CramDifficultyTier,
} from './cramBktMastery.ts';
import {
  buildCramDiagnosticProbes,
  type CramDiagnosticProbe,
} from './cramDiagnosticEngine.ts';
import {
  getStageConceptFamilies,
  type ProceduralConceptFamily,
} from './cramGenerators/index.ts';
import {
  buildProceduralLabProblem,
  buildProceduralLabTrap,
  convertGeneratedToMathProblem,
  convertGeneratedToMathTrap,
  type ProceduralMockMeta,
} from './proceduralCourseAdapter.ts';

export type ProceduralDiagnosticProbe = CramDiagnosticProbe & {
  readonly proceduralMeta?: ProceduralMockMeta;
  readonly diagnosticByChoiceId?: Readonly<Record<string, string>>;
};

export interface ProceduralSurgicalVariantResult {
  readonly item: SurgicalDrillItem;
  readonly family: ProceduralConceptFamily;
  readonly seed: number;
  readonly tier: CramDifficultyTier;
  readonly diagnosticByChoiceId?: Readonly<Record<string, string>>;
}

/**
 * Builds 1 fresh procedural diagnostic probe per Cram stage (Stages 1–4),
 * preserving autoVerified status for already cold-verified Lab stages and
 * prioritizing the lowest-BKT concept inside each stage.
 */
export function buildProceduralDiagnosticProbes(
  pack: MathCramPack,
  progress: MathCourseProgress,
  seed: number,
  bktStore?: CramBktStore
): ProceduralDiagnosticProbe[] {
  const baseProbes = buildCramDiagnosticProbes(pack, progress);
  const store = bktStore ?? loadCramBktStore();

  return baseProbes.map((baseProbe, idx) => {
    if (baseProbe.autoVerified) return baseProbe;

    const stageFamilies = getStageConceptFamilies(baseProbe.stageId);
    if (stageFamilies.length === 0) return baseProbe;

    // Pick lowest-BKT concept (rotated by seed so re-rolling samples fresh concepts too)
    const ranked = [...stageFamilies].sort((a, b) => {
      const ma = store.byConceptId[a.conceptId]?.pMastery ?? 0.25;
      const mb = store.byConceptId[b.conceptId]?.pMastery ?? 0.25;
      return ma - mb;
    });
    const family = ranked[(Math.abs(seed) + idx) % ranked.length];
    const probeSeed = deriveVariationSeed(family.conceptId, Math.abs(seed) + idx + 1, 61 + idx * 17);

    // Tier 2 guarantees fast 4-choice exam-trap recognition for rapid 4-min diagnostics
    const gen2 = family.generate(probeSeed, 2);
    const effective = gen2.inputMode === 'choice' && gen2.choices ? gen2 : family.generate(probeSeed, 1);

    if (effective.inputMode === 'choice' && effective.choices && effective.choices.length >= 2) {
      const trap = convertGeneratedToMathTrap(effective, family, {
        id: baseProbe.itemId,
        moduleId: baseProbe.moduleId,
      });
      const diagnosticByChoiceId: Record<string, string> = {};
      for (const c of effective.choices) {
        if (c.diagnosticBug) diagnosticByChoiceId[c.id] = c.diagnosticBug;
      }
      return {
        ...baseProbe,
        kind: 'trap',
        title: `${family.title} · Diagnostic Probe`,
        prompt: trap.statement,
        trap,
        problem: undefined,
        proceduralMeta: {
          conceptId: family.conceptId,
          stageId: family.stageId,
          seed: probeSeed,
          tier: effective.tier,
        },
        diagnosticByChoiceId,
      };
    }

    const problem = convertGeneratedToMathProblem(effective, family, {
      id: baseProbe.itemId,
      moduleId: baseProbe.moduleId,
    });
    return {
      ...baseProbe,
      kind: 'problem',
      title: `${family.title} · Diagnostic Probe`,
      prompt: problem.prompt,
      problem,
      trap: undefined,
      proceduralMeta: {
        conceptId: family.conceptId,
        stageId: family.stageId,
        seed: probeSeed,
        tier: effective.tier,
      },
    };
  });
}

/**
 * Generates a fresh on-site procedural variation for any Surgical Remediation
 * Sprint target (problem or trap) so learners must prove genuine cold transfer
 * instead of reciting the exact numbers from an earlier failed attempt.
 */
export function buildProceduralSurgicalVariant(args: {
  baseItem: SurgicalDrillItem;
  variationIndex: number;
  sessionSeed: number;
  bktStore?: CramBktStore;
}): ProceduralSurgicalVariantResult | null {
  const { baseItem, variationIndex, sessionSeed, bktStore } = args;
  const store = bktStore ?? loadCramBktStore();
  const forcedSeed =
    ((Math.abs(sessionSeed) * 131 + variationIndex * 53 + baseItem.itemId.length * 17) >>> 0) || 7;

  if (baseItem.kind === 'trap') {
    const built = buildProceduralLabTrap({
      baseTrap: baseItem.trap,
      variationIndex,
      bktStore: store,
      forcedSeed,
    });
    if (!built) return null;
    return {
      item: {
        ...baseItem,
        trap: built.trap,
      },
      family: built.family,
      seed: built.seed,
      tier: 2,
      diagnosticByChoiceId: built.diagnosticByChoiceId,
    };
  }

  const built = buildProceduralLabProblem({
    baseProblem: baseItem.problem,
    variationIndex,
    bktStore: store,
    forcedSeed,
  });
  if (!built) return null;
  return {
    item: {
      ...baseItem,
      problem: built.problem,
    },
    family: built.family,
    seed: built.seed,
    tier: built.tier,
  };
}

/**
 * Generates a fresh on-site procedural cold-recall variation for the 60-second
 * FSRS-6 Intraday Recall Gate between Cram stages.
 */
export function buildProceduralRecallProblem(args: {
  baseProblem: MathProblem;
  variationIndex: number;
  sessionSeed: number;
  bktStore?: CramBktStore;
}): {
  readonly problem: MathProblem;
  readonly family: ProceduralConceptFamily;
  readonly seed: number;
  readonly bktMasteryPct: number;
} | null {
  const store = args.bktStore ?? loadCramBktStore();
  const forcedSeed =
    ((Math.abs(args.sessionSeed) * 89 + args.variationIndex * 41 + args.baseProblem.id.length * 19) >>> 0) || 11;
  const built = buildProceduralLabProblem({
    baseProblem: args.baseProblem,
    variationIndex: args.variationIndex,
    bktStore: store,
    forcedSeed,
  });
  if (!built) return null;
  const rec =
    store.byConceptId[built.family.conceptId] ??
    createInitialConceptBkt(built.family.conceptId, built.family.stageId);
  return {
    problem: built.problem,
    family: built.family,
    seed: built.seed,
    bktMasteryPct: Math.round(rec.pMastery * 100),
  };
}

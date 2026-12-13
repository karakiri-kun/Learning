/**
 * Dynamic Teaching & Concept Brief Engine.
 *
 * Replaces static textbook teaching copy with live, BKT-calibrated,
 * misconception-aware concept briefs, freshly parameterized worked numeric
 * examples, dynamic Stage 1 prediction checks, and multi-concept Formula
 * Decoder walkthroughs across all three math courses.
 */

import type {
  ConceptBktRecord,
  CramBktStore,
  CramDifficultyTier,
} from './cramBktMastery.ts';
import {
  createInitialConceptBkt,
  deriveVariationSeed,
  isConceptMastered,
  loadCramBktStore,
} from './cramBktMastery.ts';
import {
  getStageConceptFamilies,
  type GeneratedChoiceOption,
  type GeneratedDrillProblem,
  type ProceduralConceptFamily,
} from './cramGenerators/index.ts';

export type DynamicBriefMode = 'remediation' | 'first-intro' | 'sharpening' | 'exam-ready';

export interface DynamicLiveExample {
  readonly seed: number;
  readonly tier: CramDifficultyTier;
  readonly prompt: string;
  readonly steps: readonly string[];
  readonly canonicalAnswer: string;
  readonly why: string;
}

export interface DynamicTrapSpotlight {
  readonly wrongOptionLabel: string;
  readonly diagnosticBug: string;
  readonly examTrap: string;
}

export interface DynamicConceptBrief {
  readonly conceptId: string;
  readonly stageId: string;
  readonly mode: DynamicBriefMode;
  readonly statusLabel: string;
  readonly masteryPct: number;
  readonly adaptiveCoachNote: string;
  readonly plainEnglish: string;
  readonly formula: string;
  readonly symbolGlossary: readonly { readonly symbol: string; readonly meaning: string }[];
  readonly liveExample: DynamicLiveExample;
  readonly trapSpotlight: DynamicTrapSpotlight;
}

export interface DynamicPredictCheck {
  readonly conceptId: string;
  readonly stageId: string;
  readonly conceptTitle: string;
  readonly seed: number;
  readonly prompt: string;
  readonly choices: readonly GeneratedChoiceOption[];
  readonly correctChoiceId: 'a' | 'b' | 'c' | 'd';
  readonly revealText: string;
}

function cleanPromptForWorkedWalkthrough(rawPrompt: string): string {
  return rawPrompt
    .replace(/\s*Enter[\s\S]*$/i, '')
    .replace(/\s*Type[\s\S]*$/i, '')
    .trim();
}

function pickWrongChoiceDiagnostic(
  gen: GeneratedDrillProblem
): { label: string; bug: string } | null {
  if (!gen.choices || gen.choices.length === 0) return null;
  const wrongWithBug = gen.choices.find(
    (c) => c.id !== gen.correctChoiceId && c.diagnosticBug && c.diagnosticBug.trim().length > 0
  );
  if (wrongWithBug && wrongWithBug.diagnosticBug) {
    return { label: wrongWithBug.label, bug: wrongWithBug.diagnosticBug };
  }
  const anyWrong = gen.choices.find((c) => c.id !== gen.correctChoiceId);
  if (anyWrong) {
    return { label: anyWrong.label, bug: gen.why };
  }
  return null;
}

/**
 * Generates a live, BKT-calibrated concept brief with a freshly parameterized
 * numeric/worked walkthrough and a real distractor trap diagnosis.
 */
export function buildDynamicConceptBrief(args: {
  readonly family: ProceduralConceptFamily;
  readonly bktRecord?: ConceptBktRecord;
  readonly reason?: 'first-intro' | 'struggle-remediation' | 'review';
  readonly seed: number;
  readonly avoidSeed?: number | null;
  readonly recentMisconception?: string | null;
}): DynamicConceptBrief {
  const { family, reason, recentMisconception } = args;
  const rec = args.bktRecord ?? createInitialConceptBkt(family.conceptId, family.stageId);
  const masteryPct = Math.round(rec.pMastery * 100);
  const mastered = isConceptMastered(rec);

  let mode: DynamicBriefMode;
  if (reason === 'struggle-remediation' || rec.consecutiveMisses >= 2 || Boolean(recentMisconception)) {
    mode = 'remediation';
  } else if (mastered) {
    mode = 'exam-ready';
  } else if (rec.attempts > 0 || masteryPct >= 45) {
    mode = 'sharpening';
  } else {
    mode = 'first-intro';
  }

  // Ensure the worked example never duplicates the active lab problem's seed
  let exampleSeed = deriveVariationSeed(family.conceptId, Math.abs(args.seed) + 7, 173);
  if (args.avoidSeed != null && exampleSeed === args.avoidSeed) {
    exampleSeed = deriveVariationSeed(family.conceptId, Math.abs(args.seed) + 29, 211);
  }

  const preferredTier: CramDifficultyTier = mode === 'exam-ready' || mode === 'sharpening' ? 3 : 2;
  const tier3Candidate = family.generate(exampleSeed, 3);
  const tier2Candidate = family.generate(exampleSeed, 2);
  const workedGen =
    preferredTier === 3 && tier3Candidate.stepByStepSolution.length > 0
      ? tier3Candidate
      : tier2Candidate.stepByStepSolution.length > 0
        ? tier2Candidate
        : family.generate(exampleSeed, 1);

  const trapSource =
    tier2Candidate.inputMode === 'choice' && tier2Candidate.choices
      ? tier2Candidate
      : family.generate(exampleSeed, 1);
  const pickedTrap = pickWrongChoiceDiagnostic(trapSource);

  const statusLabel =
    mode === 'remediation'
      ? 'Targeted Reset'
      : mode === 'exam-ready'
        ? 'Exam-Ready Speed Check'
        : mode === 'sharpening'
          ? 'Sharpening Precision'
          : 'First-Principles Guide';

  let adaptiveCoachNote: string;
  if (mode === 'remediation') {
    adaptiveCoachNote = recentMisconception
      ? `Targeting your recent slip: ${recentMisconception} Trace the fresh worked numbers below before retrying.`
      : `You missed ${Math.max(1, rec.consecutiveMisses)} recent check(s) on ${family.shortTag} (${masteryPct}% estimated mastery). Trace every variable in the fresh worked example below, then dodge the exact exam trap highlighted underneath.`;
  } else if (mode === 'exam-ready') {
    adaptiveCoachNote = `${family.shortTag} is at ${masteryPct}% mastery (exam-ready). Scan the 1-line cue and fresh cold calculation below to stay sharp under time pressure.`;
  } else if (mode === 'sharpening') {
    adaptiveCoachNote = `You are at ${masteryPct}% mastery (${rec.attempts} attempt${rec.attempts === 1 ? '' : 's'}). To lock in 90%+ mastery, verify the setup boundary condition on this harder fresh example.`;
  } else {
    adaptiveCoachNote = `New concept (${masteryPct}% starting mastery). Learn what each symbol stands for first, then trace the live worked numbers below before attempting your first variation.`;
  }

  const steps =
    workedGen.stepByStepSolution.length > 0
      ? workedGen.stepByStepSolution
      : [family.lesson.workedExample];

  return {
    conceptId: family.conceptId,
    stageId: family.stageId,
    mode,
    statusLabel,
    masteryPct,
    adaptiveCoachNote,
    plainEnglish: family.lesson.plainEnglish,
    formula: family.lesson.formula,
    symbolGlossary: family.lesson.symbolGlossary,
    liveExample: {
      seed: exampleSeed,
      tier: workedGen.tier,
      prompt: cleanPromptForWorkedWalkthrough(workedGen.prompt),
      steps,
      canonicalAnswer: workedGen.canonicalAnswer,
      why: workedGen.why,
    },
    trapSpotlight: {
      wrongOptionLabel: pickedTrap?.label ?? 'Common exam distractor',
      diagnosticBug: recentMisconception ?? pickedTrap?.bug ?? family.lesson.examTrap,
      examTrap: family.lesson.examTrap,
    },
  };
}

/**
 * Generates a fresh Step-1 "Predict Before You Calculate" check for any Cram stage,
 * prioritizing the lowest-BKT concept inside that stage and varying numbers across rerolls.
 */
export function buildDynamicStagePredictCheck(args: {
  readonly stageId: string;
  readonly seed: number;
  readonly bktStore?: CramBktStore;
}): DynamicPredictCheck | null {
  const families = getStageConceptFamilies(args.stageId);
  if (families.length === 0) return null;

  const store = args.bktStore ?? loadCramBktStore();
  const ranked = [...families].sort((a, b) => {
    const ma = store.byConceptId[a.conceptId]?.pMastery ?? 0.25;
    const mb = store.byConceptId[b.conceptId]?.pMastery ?? 0.25;
    return ma - mb;
  });

  for (let offset = 0; offset < ranked.length; offset++) {
    const family = ranked[(Math.abs(args.seed) + offset) % ranked.length];
    const probeSeed = deriveVariationSeed(family.conceptId, Math.abs(args.seed) + offset + 3, 137);
    const tier1 = family.generate(probeSeed, 1);
    const candidate =
      tier1.inputMode === 'choice' && tier1.choices && tier1.choices.length >= 2
        ? tier1
        : family.generate(probeSeed, 2);
    if (candidate.inputMode === 'choice' && candidate.choices && candidate.choices.length >= 2) {
      return {
        conceptId: family.conceptId,
        stageId: family.stageId,
        conceptTitle: family.title,
        seed: probeSeed,
        prompt: candidate.prompt,
        choices: candidate.choices,
        correctChoiceId: candidate.correctChoiceId ?? candidate.choices[0].id,
        revealText: `${candidate.why} ${candidate.stepByStepSolution[0] ?? ''}`.trim(),
      };
    }
  }
  return null;
}

/**
 * Returns stage concepts ordered by weakest live BKT mastery first, ready for
 * Step 2 Formula Decoder switching and the Complete Stage Playbook.
 */
export function getBktOrderedStageConcepts(
  stageId: string,
  bktStore?: CramBktStore
): ReadonlyArray<{
  readonly family: ProceduralConceptFamily;
  readonly record: ConceptBktRecord;
  readonly masteryPct: number;
  readonly mastered: boolean;
}> {
  const families = getStageConceptFamilies(stageId);
  const store = bktStore ?? loadCramBktStore();
  return [...families]
    .map((family) => {
      const record =
        store.byConceptId[family.conceptId] ??
        createInitialConceptBkt(family.conceptId, family.stageId);
      return {
        family,
        record,
        masteryPct: Math.round(record.pMastery * 100),
        mastered: isConceptMastered(record),
      };
    })
    .sort((a, b) => a.record.pMastery - b.record.pMastery);
}

const FEYNMAN_STOPWORDS = new Set([
  'that', 'this', 'with', 'from', 'your', 'into', 'when', 'then', 'than', 'have',
  'will', 'must', 'only', 'just', 'always', 'never', 'each', 'every', 'both',
  'before', 'after', 'first', 'second', 'where', 'what', 'which', 'about', 'using',
  'gives', 'find', 'check', 'make', 'sure', 'trap', 'avoid', 'exam', 'instead',
]);

export interface AdaptiveFeynmanPrompt {
  readonly conceptId: string;
  readonly conceptTitle: string;
  readonly masteryPct: number;
  readonly hasRecordedWeakness: boolean;
  readonly question: string;
  readonly keywords: readonly string[];
  readonly modelAnswer: string;
}

/**
 * Builds a Feynman 1-sentence intuition prompt targeting the learner's
 * lowest-BKT concept in the given Cram stage, anchored to its plain-English
 * explanation and #1 exam trap.
 */
export function buildAdaptiveFeynmanPrompt(
  stageId: string,
  bktStore?: CramBktStore
): AdaptiveFeynmanPrompt | null {
  const ordered = getBktOrderedStageConcepts(stageId, bktStore);
  if (ordered.length === 0) return null;
  const target = ordered.find((c) => !c.mastered) ?? ordered[0];
  const { family, record, masteryPct, mastered } = target;

  const rawText = `${family.title} ${family.lesson.plainEnglish} ${family.lesson.examTrap}`;
  const tokens = rawText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !FEYNMAN_STOPWORDS.has(w));
  const keywords = Array.from(new Set(tokens)).slice(0, 10);

  return {
    conceptId: family.conceptId,
    conceptTitle: family.title,
    masteryPct,
    hasRecordedWeakness: !mastered && record.attempts > 0,
    question: `In 1 short sentence, explain ${family.title} and the #1 exam trap to avoid:`,
    keywords,
    modelAnswer: `${family.lesson.plainEnglish} Exam trap: ${family.lesson.examTrap}`,
  };
}

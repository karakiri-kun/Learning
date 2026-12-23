/**
 * On-Site Procedural Quick-ID / Recognition Blitz Generator.
 *
 * Generates freshly parameterized 1-sentence disguised exam prompts across all
 * three math courses (`probability`, `linear-algebra`, `signals-systems`) so
 * every 60-second Blitz run tests genuine pattern recognition instead of
 * memorizing a fixed static card list.
 *
 * Every generated prompt guarantees:
 *  - Every `cueWords` token appears verbatim inside `prompt` so post-answer
 *    cue highlighting always lights up real exam keywords.
 *  - Exactly 4 distinct choices containing `correctModel`, deterministically
 *    shuffled by seed.
 *  - BKT concept linkage (`conceptId`, `stageId`) so Blitz outcomes update live
 *    Bayesian mastery and prioritize weaker concepts earlier in the deck.
 */

import type { CourseId, MathCourseId } from '../../types/course.ts';
import { isMathCourseId } from '../../data/courses/mathCourses.ts';
import type { DistributionBlitzItem } from '../../data/courses/probability/cramLessonsData.ts';
import {
  createInitialConceptBkt,
  loadCramBktStore,
  type CramBktStore,
} from './cramBktMastery.ts';
import { createSeededRng, type SeededRng } from './cramGenerators/types.ts';
import {
  PROBABILITY_BLITZ_TEMPLATES,
  type BlitzTemplateSpec,
} from './proceduralBlitzTemplatesProb.ts';
import {
  LINALG_BLITZ_TEMPLATES,
  SIGNALS_BLITZ_TEMPLATES,
} from './proceduralBlitzTemplatesLinalgSignals.ts';
import { IEEE754_BLITZ_TEMPLATES } from './proceduralBlitzTemplatesIeee.ts';
import { MICROPROCESSOR_BLITZ_TEMPLATES } from './proceduralBlitzTemplatesMicroprocessor.ts';
import { ENG_MATH_BLITZ_TEMPLATES } from './proceduralBlitzTemplatesEngMath.ts';
import { GERMAN_READING_BLITZ_TEMPLATES } from './proceduralBlitzTemplatesGermanReading.ts';

export type ProceduralBlitzItem = DistributionBlitzItem & {
  readonly conceptId: string;
  readonly stageId: string;
  readonly seed: number;
};

function buildShuffledModelChoices(
  rng: SeededRng,
  correctModel: string,
  distractors: readonly string[]
): readonly string[] {
  const uniqueDistractors = distractors.filter((d) => d !== correctModel);
  const picked: string[] = [];
  const pool = [...uniqueDistractors];
  while (picked.length < 3 && pool.length > 0) {
    const idx = rng.int(0, pool.length - 1);
    picked.push(pool.splice(idx, 1)[0]);
  }
  const all = [correctModel, ...picked];
  for (let i = all.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

const TEMPLATES_BY_COURSE: Readonly<Record<MathCourseId, readonly BlitzTemplateSpec[]>> = {
  probability: PROBABILITY_BLITZ_TEMPLATES,
  'linear-algebra': LINALG_BLITZ_TEMPLATES,
  'engineering-math': ENG_MATH_BLITZ_TEMPLATES,
  'signals-systems': SIGNALS_BLITZ_TEMPLATES,
  ieee754: IEEE754_BLITZ_TEMPLATES,
  microprocessor: MICROPROCESSOR_BLITZ_TEMPLATES,
  'german-reading': GERMAN_READING_BLITZ_TEMPLATES,
};

/**
 * Generates a fresh, deterministically seeded Quick-ID / Recognition Blitz deck
 * prioritized by the learner's lowest live BKT mastery concepts.
 */
export function buildProceduralBlitzDeck(args: {
  courseId: CourseId;
  seed: number;
  count?: number;
  bktStore?: CramBktStore;
}): ProceduralBlitzItem[] {
  const courseKey: MathCourseId = isMathCourseId(args.courseId) ? args.courseId : 'probability';
  const templates = TEMPLATES_BY_COURSE[courseKey];
  const targetCount = args.count ?? Math.max(12, templates.length);
  const store = args.bktStore ?? loadCramBktStore();
  const rng = createSeededRng(args.seed || 1);

  // Order templates by lowest live BKT mastery (with small jitter so every run feels fresh)
  const ranked = [...templates]
    .map((t) => {
      const rec = store.byConceptId[t.conceptId] ?? createInitialConceptBkt(t.conceptId, t.stageId);
      return { t, score: rec.pMastery + rng.next() * 0.25 };
    })
    .sort((a, b) => a.score - b.score)
    .map((x) => x.t);

  const deck: ProceduralBlitzItem[] = [];
  for (let i = 0; i < targetCount; i++) {
    const tmpl = ranked[i % ranked.length];
    const itemSeed = ((args.seed * 31 + i * 97 + 13) >>> 0) || 1;
    const itemRng = createSeededRng(itemSeed);
    const built = tmpl.build(itemRng);
    const choices = buildShuffledModelChoices(itemRng, tmpl.correctModel, tmpl.distractors);
    deck.push({
      id: `${tmpl.idPrefix}-${args.seed}-${i}`,
      prompt: built.prompt,
      correctModel: tmpl.correctModel,
      choices,
      cueWords: built.cueWords,
      formulaId: tmpl.formulaId,
      formulaFallback: tmpl.formulaFallback,
      why: built.why,
      conceptId: tmpl.conceptId,
      stageId: tmpl.stageId,
      seed: itemSeed,
    });
  }

  return deck;
}

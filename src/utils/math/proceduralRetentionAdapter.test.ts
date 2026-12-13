import test from 'node:test';
import assert from 'node:assert/strict';
import type { MathCourseId, MathCourseProgress, MathProblem } from '../../types/course.ts';
import { MATH_COURSE_IDS } from '../../data/courses/mathCourses.ts';
import {
  MATH_CRAM_PACK_LIST,
  PROBABILITY_CRAM_PACK,
} from '../../data/courses/mathCramPacks.ts';
import { ALL_PROCEDURAL_CONCEPT_FAMILIES } from './cramGenerators/index.ts';
import {
  createInitialConceptBkt,
  type ConceptBktRecord,
  type CramBktStore,
} from './cramBktMastery.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';
import { buildProceduralBlitzDeck } from './proceduralBlitzGenerator.ts';
import {
  buildProceduralDiagnosticProbes,
  buildProceduralRecallProblem,
  buildProceduralSurgicalVariant,
} from './proceduralRetentionAdapter.ts';
import { buildSurgicalDrillSet } from '../diagnostics/surgicalDrillEngine.ts';
import { sanitizeFsrsDeck } from '../fsrs/fsrsStorage.ts';

function makeEmptyProgress(): MathCourseProgress {
  return {
    activeModuleId: 'prob-m1',
    completedProblemIds: [],
    passedTrapIds: [],
    attemptsByItemId: {},
    masteryTierByItemId: {},
    confidenceByItemId: {},
  };
}

function makeEmptyBktStore(): CramBktStore {
  return { version: 1, byConceptId: {} };
}

function getCanonicalAnswer(problem: MathProblem): string {
  const spec = problem.answerSpec;
  if (spec.kind === 'numeric') return String(spec.expected);
  if (spec.kind === 'choice') return spec.correctChoiceId;
  return '';
}

test('buildProceduralDiagnosticProbes generates verifiable procedural probes across all registered math courses and rotates on re-roll', () => {
  for (const pack of MATH_CRAM_PACK_LIST) {
    const probesA = buildProceduralDiagnosticProbes(pack, makeEmptyProgress(), 101, makeEmptyBktStore());
    const probesB = buildProceduralDiagnosticProbes(pack, makeEmptyProgress(), 202, makeEmptyBktStore());
    assert.ok(probesA.length >= 3, `${pack.courseId} should produce at least 3 diagnostic probes`);

    let diffCount = 0;
    for (let i = 0; i < probesA.length; i++) {
      const p = probesA[i];
      assert.equal(p.autoVerified, false);
      assert.ok(p.proceduralMeta, `${pack.courseId} probe ${p.stageId} should carry proceduralMeta`);
      if (p.kind === 'trap') {
        assert.ok(p.trap && p.trap.choices.length >= 2, 'trap probe must have choices');
        assert.ok(
          p.trap.choices.some((c) => c.id === p.trap!.correctChoiceId),
          'trap probe correctChoiceId must exist in choices'
        );
      } else {
        assert.ok(p.problem, 'problem probe must carry a problem');
        const check = verifyMathProblemAnswer(p.problem, getCanonicalAnswer(p.problem));
        assert.equal(check.passed, true, `problem probe canonical answer must pass verifier: ${p.problem.id}`);
      }
      if (p.prompt !== probesB[i]?.prompt) diffCount++;
    }
    assert.ok(diffCount >= 1, `${pack.courseId} diagnostic re-roll seed must change generated prompts`);
  }
});

test('buildProceduralDiagnosticProbes preserves autoVerified status for already cold-verified stages', () => {
  const stage1 = PROBABILITY_CRAM_PACK.stages[0];
  const progress = makeEmptyProgress();
  const completedProblemIds: string[] = [];
  const passedTrapIds: string[] = [];
  const masteryTierByItemId: Record<string, 'verified'> = {};
  for (const anchor of stage1.anchors) {
    if (anchor.kind === 'problem') completedProblemIds.push(anchor.itemId);
    else passedTrapIds.push(anchor.itemId);
    masteryTierByItemId[anchor.itemId] = 'verified';
  }
  const verifiedProgress: MathCourseProgress = {
    ...progress,
    completedProblemIds,
    passedTrapIds,
    masteryTierByItemId,
  };
  const probes = buildProceduralDiagnosticProbes(PROBABILITY_CRAM_PACK, verifiedProgress, 77, makeEmptyBktStore());
  assert.equal(probes[0].autoVerified, true, 'Stage 1 should remain auto-verified when anchors are cold-verified');
  assert.equal(probes[1].autoVerified, false, 'Unverified Stage 2 should remain a live procedural probe');
  assert.ok(probes[1].proceduralMeta, 'Live Stage 2 probe should be procedural');
});

test('buildProceduralBlitzDeck generates valid decks with verbatim cueWords, valid BKT conceptIds, and seed variety across all registered math courses', () => {
  const knownConceptIds = new Set(ALL_PROCEDURAL_CONCEPT_FAMILIES.map((f) => f.conceptId));

  for (const courseId of MATH_COURSE_IDS) {
    const deckA = buildProceduralBlitzDeck({ courseId, seed: 42, count: 10, bktStore: makeEmptyBktStore() });
    const deckB = buildProceduralBlitzDeck({ courseId, seed: 999, count: 10, bktStore: makeEmptyBktStore() });

    assert.equal(deckA.length, 10, `${courseId} deck length must match requested count`);
    let promptDiffs = 0;

    for (let i = 0; i < deckA.length; i++) {
      const card = deckA[i];
      assert.ok(knownConceptIds.has(card.conceptId), `Blitz conceptId ${card.conceptId} must exist in ALL_PROCEDURAL_CONCEPT_FAMILIES`);
      assert.equal(card.choices.length, 4, `Blitz card ${card.id} must have 4 choices`);
      assert.equal(new Set(card.choices).size, 4, `Blitz card ${card.id} choices must be unique`);
      assert.ok(card.choices.includes(card.correctModel), `Blitz card ${card.id} choices must include correctModel`);
      assert.ok(card.cueWords.length >= 2, `Blitz card ${card.id} must have cueWords`);
      for (const cue of card.cueWords) {
        assert.ok(
          card.prompt.toLowerCase().includes(cue.toLowerCase()),
          `Cue word "${cue}" must appear verbatim in prompt: "${card.prompt}"`
        );
      }
      if (card.prompt !== deckB[i]?.prompt) promptDiffs++;
    }
    assert.ok(promptDiffs >= 5, `${courseId} Blitz deck should vary prompts across seeds`);
  }
});

test('buildProceduralBlitzDeck prioritizes lowest live BKT mastery concepts earlier in the deck', () => {
  const byConceptId: Record<string, ConceptBktRecord> = {};
  for (const fam of ALL_PROCEDURAL_CONCEPT_FAMILIES) {
    if (fam.courseId === 'probability') {
      byConceptId[fam.conceptId] = {
        ...createInitialConceptBkt(fam.conceptId, fam.stageId),
        pMastery: fam.conceptId === 'prob-s1-bayes-funnel' ? 0.05 : 0.95,
      };
    }
  }
  const store: CramBktStore = { version: 1, byConceptId };
  const deck = buildProceduralBlitzDeck({ courseId: 'probability', seed: 123, count: 10, bktStore: store });
  assert.equal(deck[0].conceptId, 'prob-s1-bayes-funnel', 'Lowest-BKT concept must surface first in procedural Blitz');
});

test('buildProceduralSurgicalVariant generates verifiable problem and trap variations across all registered math courses', () => {
  const mathProgressByCourse = Object.fromEntries(
    MATH_COURSE_IDS.map((cid) => [cid, makeEmptyProgress()])
  ) as Record<MathCourseId, MathCourseProgress>;

  for (const courseId of MATH_COURSE_IDS) {
    const items = buildSurgicalDrillSet({
      deck: sanitizeFsrsDeck({}),
      mathProgressByCourse,
      courseFilter: courseId,
      limit: 6,
    });
    assert.ok(items.length >= 2, `${courseId} should build surgical drill items`);

    for (const baseItem of items.slice(0, 4)) {
      const seenPrompts = new Set<string>();
      for (let v = 1; v <= 4; v++) {
        const variant = buildProceduralSurgicalVariant({
          baseItem,
          variationIndex: v,
          sessionSeed: 313,
          bktStore: makeEmptyBktStore(),
        });
        assert.ok(variant, `Surgical variant should resolve for ${courseId}:${baseItem.itemId}`);
        const item = variant.item;
        if (item.kind === 'problem') {
          seenPrompts.add(item.problem.prompt);
          const res = verifyMathProblemAnswer(item.problem, getCanonicalAnswer(item.problem));
          assert.equal(res.passed, true, `Surgical procedural problem must pass verifier (${baseItem.itemId}, v=${v})`);
        } else {
          seenPrompts.add(item.trap.statement);
          const correctId = item.trap.correctChoiceId;
          assert.ok(
            item.trap.choices.some((c) => c.id === correctId),
            `Surgical procedural trap must contain correctChoiceId (${baseItem.itemId}, v=${v})`
          );
        }
      }
      assert.ok(seenPrompts.size >= 2, `Surgical item ${baseItem.itemId} should yield >= 2 distinct variations`);
    }
  }
});

test('buildProceduralRecallProblem generates verifiable cold-recall variations across all registered math courses', () => {
  for (const pack of MATH_CRAM_PACK_LIST) {
    const firstProblem = pack.modules.flatMap((m) => m.problems)[0];
    assert.ok(firstProblem, `${pack.courseId} must have at least one problem`);

    const prompts = new Set<string>();
    for (let v = 1; v <= 3; v++) {
      const rec = buildProceduralRecallProblem({
        baseProblem: firstProblem,
        variationIndex: v,
        sessionSeed: 707,
        bktStore: makeEmptyBktStore(),
      });
      assert.ok(rec, `Cold-recall variant should resolve for ${pack.courseId}:${firstProblem.id}`);
      assert.ok(rec.bktMasteryPct >= 0 && rec.bktMasteryPct <= 100);
      prompts.add(rec.problem.prompt);
      const check = verifyMathProblemAnswer(rec.problem, getCanonicalAnswer(rec.problem));
      assert.equal(check.passed, true, `Cold-recall problem must pass verifier (${firstProblem.id}, v=${v})`);
    }
    assert.ok(prompts.size >= 2, `${pack.courseId} cold-recall variations should vary across rerolls`);
  }
});

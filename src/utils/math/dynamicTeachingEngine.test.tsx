import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GUIDED_STAGE_LESSONS } from '../../data/courses/probability/cramLessonsData.ts';
import {
  createInitialConceptBkt,
  type CramBktStore,
} from './cramBktMastery.ts';
import { getStageConceptFamilies } from './cramGenerators/index.ts';
import {
  buildDynamicConceptBrief,
  buildDynamicStagePredictCheck,
  getBktOrderedStageConcepts,
} from './dynamicTeachingEngine.ts';
import { CramConceptBriefCard } from '../../components/math/CramConceptBriefCard.tsx';
import { CramFormulaDecoderStep } from '../../components/math/CramFormulaDecoderStep.tsx';
import { MathLabProceduralBar } from '../../components/math/MathLabProceduralBar.tsx';

const ALL_STAGE_IDS = [
  'cram-s1',
  'cram-s2',
  'cram-s3',
  'cram-s4',
  'cram-s5',
  'la-cram-s1',
  'la-cram-s2',
  'la-cram-s3',
  'la-cram-s4',
  'la-cram-s5',
  'sns-cram-s1',
  'sns-cram-s2',
  'sns-cram-s3',
  'sns-cram-s4',
  'sns-cram-s5',
] as const;

test('buildDynamicConceptBrief covers all 4 BKT modes and respects recentMisconception + avoidSeed', () => {
  const family = getStageConceptFamilies('cram-s1')[0];
  assert.ok(family, 'cram-s1 should have at least one concept family');

  // 1. first-intro
  const introRec = createInitialConceptBkt(family.conceptId, family.stageId);
  const introBrief = buildDynamicConceptBrief({
    family,
    bktRecord: introRec,
    reason: 'first-intro',
    seed: 101,
  });
  assert.equal(introBrief.mode, 'first-intro');
  assert.equal(introBrief.statusLabel, 'First-Principles Guide');
  assert.ok(introBrief.symbolGlossary.length > 0);
  assert.ok(introBrief.liveExample.steps.length > 0);
  assert.ok(introBrief.liveExample.prompt.length > 10);

  // 2. sharpening
  const sharpRec = { ...introRec, attempts: 3, pMastery: 0.68 };
  const sharpBrief = buildDynamicConceptBrief({
    family,
    bktRecord: sharpRec,
    reason: 'review',
    seed: 101,
  });
  assert.equal(sharpBrief.mode, 'sharpening');
  assert.equal(sharpBrief.statusLabel, 'Sharpening Precision');
  assert.match(sharpBrief.adaptiveCoachNote, /68% mastery/);

  // 3. exam-ready
  const readyRec = { ...introRec, attempts: 5, correctCount: 3, pMastery: 0.94 };
  const readyBrief = buildDynamicConceptBrief({
    family,
    bktRecord: readyRec,
    reason: 'review',
    seed: 101,
  });
  assert.equal(readyBrief.mode, 'exam-ready');
  assert.equal(readyBrief.statusLabel, 'Exam-Ready Speed Check');

  // 4. remediation with misconception injection
  const bugText = 'Swapped P(A|B) with P(B|A) in Bayes denominator.';
  const remBrief = buildDynamicConceptBrief({
    family,
    bktRecord: { ...introRec, attempts: 2, consecutiveMisses: 2, pMastery: 0.19 },
    reason: 'struggle-remediation',
    seed: 101,
    recentMisconception: bugText,
  });
  assert.equal(remBrief.mode, 'remediation');
  assert.equal(remBrief.statusLabel, 'Targeted Reset');
  assert.ok(remBrief.adaptiveCoachNote.includes(bugText));
  assert.equal(remBrief.trapSpotlight.diagnosticBug, bugText);

  // 5. avoidSeed guarantees worked example does not collide with active problem seed
  const nonColliding = buildDynamicConceptBrief({
    family,
    bktRecord: introRec,
    reason: 'review',
    seed: 101,
    avoidSeed: introBrief.liveExample.seed,
  });
  assert.notEqual(nonColliding.liveExample.seed, introBrief.liveExample.seed);
});

test('buildDynamicConceptBrief generates varied worked examples across all 3 math courses', () => {
  const sampleStages = ['cram-s2', 'la-cram-s2', 'sns-cram-s2'] as const;
  for (const stageId of sampleStages) {
    const families = getStageConceptFamilies(stageId);
    assert.ok(families.length >= 2, `${stageId} should have concept families`);
    for (const family of families) {
      const prompts = new Set<string>();
      for (let seed = 1; seed <= 8; seed++) {
        const brief = buildDynamicConceptBrief({ family, seed });
        assert.ok(brief.liveExample.prompt.trim().length > 0);
        assert.ok(brief.liveExample.canonicalAnswer.trim().length > 0);
        assert.ok(brief.symbolGlossary.length > 0);
        prompts.add(brief.liveExample.prompt);
      }
      assert.ok(
        prompts.size >= 2,
        `Expected varied worked examples for ${family.conceptId}, saw only ${prompts.size}`
      );
    }
  }
});

test('buildDynamicStagePredictCheck produces valid varied checks across all 15 Cram stages', () => {
  const emptyStore: CramBktStore = { version: 1, byConceptId: {} };
  for (const stageId of ALL_STAGE_IDS) {
    const prompts = new Set<string>();
    for (let seed = 0; seed < 8; seed++) {
      const check = buildDynamicStagePredictCheck({ stageId, seed, bktStore: emptyStore });
      assert.ok(check, `${stageId} should yield a dynamic predict check`);
      assert.ok(check.choices.length >= 2, `${stageId} should have at least 2 choices`);
      assert.ok(
        check.choices.some((c) => c.id === check.correctChoiceId),
        `${stageId} choices must include correctChoiceId`
      );
      assert.ok(check.revealText.trim().length > 0);
      prompts.add(check.prompt);
    }
    assert.ok(prompts.size >= 2, `Expected varied predict prompts for ${stageId}`);
  }
});

test('getBktOrderedStageConcepts sorts weakest BKT mastery first and Predict prioritizes weakest', () => {
  const families = getStageConceptFamilies('cram-s1');
  assert.ok(families.length >= 3);
  const weakTarget = families[families.length - 1];
  const store: CramBktStore = {
    version: 1,
    byConceptId: Object.fromEntries(
      families.map((fam) => [
        fam.conceptId,
        {
          ...createInitialConceptBkt(fam.conceptId, fam.stageId),
          pMastery: fam.conceptId === weakTarget.conceptId ? 0.12 : 0.92,
          attempts: 4,
        },
      ])
    ),
  };

  const ordered = getBktOrderedStageConcepts('cram-s1', store);
  assert.equal(ordered[0].family.conceptId, weakTarget.conceptId);
  assert.equal(ordered[0].masteryPct, 12);

  const predict = buildDynamicStagePredictCheck({ stageId: 'cram-s1', seed: 0, bktStore: store });
  assert.ok(predict);
  assert.equal(predict.conceptId, weakTarget.conceptId);
});

test('SSR renders CramConceptBriefCard, CramFormulaDecoderStep, and MathLabProceduralBar cleanly', () => {
  const family = getStageConceptFamilies('cram-s1')[0];
  const rec = {
    ...createInitialConceptBkt(family.conceptId, family.stageId),
    attempts: 2,
    consecutiveMisses: 2,
    pMastery: 0.22,
  };

  const briefHtml = renderToStaticMarkup(
    createElement(CramConceptBriefCard, {
      family,
      reason: 'struggle-remediation',
      pMasteryPct: 22,
      bktRecord: rec,
      recentMisconception: 'Forgot to normalize by total probability P(B).',
      onReadyToDrill: () => {},
    })
  );
  assert.match(briefHtml, /data-testid="cram-concept-brief-card"/);
  assert.match(briefHtml, /data-testid="brief-adaptive-coach-note"/);
  assert.match(briefHtml, /data-testid="brief-fresh-example-btn"/);
  assert.match(briefHtml, /data-testid="brief-live-example-prompt"/);
  assert.match(briefHtml, /data-testid="brief-trap-spotlight"/);
  assert.match(briefHtml, /Forgot to normalize by total probability/);
  assert.match(briefHtml, /P\(B\)/);

  const lesson = GUIDED_STAGE_LESSONS['cram-s1'];
  const decoderHtml = renderToStaticMarkup(
    createElement(CramFormulaDecoderStep, { lesson })
  );
  assert.match(decoderHtml, /data-testid="cram-formula-decoder-step"/);
  assert.match(decoderHtml, /data-testid="decoder-live-walkthrough"/);
  assert.match(decoderHtml, /data-testid="decoder-fresh-numbers-btn"/);
  assert.match(decoderHtml, /data-testid="decoder-live-example-prompt"/);

  const barHtml = renderToStaticMarkup(
    createElement(MathLabProceduralBar, {
      kind: 'problem',
      family,
      isProceduralActive: true,
      variationCount: 1,
      activeSeed: 4242,
      bktMasteryPct: 45,
      isMastered: false,
      bktRecord: rec,
      onGenerateVariation: () => {},
      onResetToAnchor: () => {},
    })
  );
  assert.match(barHtml, /data-testid="math-lab-procedural-bar"/);
  assert.match(barHtml, /data-testid="lab-concept-brief-toggle"/);
  assert.match(barHtml, /data-testid="lab-fresh-variation-btn"/);
});

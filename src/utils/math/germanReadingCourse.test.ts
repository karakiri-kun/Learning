import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  COURSE_BY_ID,
  GERMAN_READING_MODULE_IDS,
  GERMAN_READING_PLANNER_MODULES,
  GERMAN_READING_TOTAL_ITEMS,
  hasMathCramPack,
} from '../../data/courseCatalog.ts';
import { GERMAN_READING_COURSE_SPEC } from '../../data/courses/germanReading/index.ts';
import { SYNTAX_SENTENCES } from '../../data/courses/germanReading/germanSyntaxLabData.ts';
import { getConceptSequenceForModule } from '../../data/courses/conceptSequenceRegistry.ts';
import { getFadedExampleCheck } from './fadedExampleChecks.ts';
import { resolveLessonChapterPlan } from './foundationsEngine.ts';
import { GermanSyntaxLab } from '../../components/visualizers/GermanSyntaxLab.tsx';
import { GERMAN_READING_CRAM_PACK } from '../../data/courses/mathCramPacks.ts';
import { getModuleConceptFamilies } from './cramGenerators/index.ts';
import { buildProceduralBlitzDeck } from './proceduralBlitzGenerator.ts';

test('GER-101 catalog & spec registration matches Topics 1–12 (60 problems + 24 traps)', () => {
  const entry = COURSE_BY_ID['german-reading'];
  assert.equal(entry.courseCode, 'GER-101');
  assert.equal(entry.epistemology, 'convergent');
  assert.equal(entry.labMode, 'math');
  assert.equal(entry.status, 'active');
  assert.equal(entry.accentColor, '#F59E0B');
  assert.equal(hasMathCramPack('german-reading'), true);

  assert.deepEqual(GERMAN_READING_MODULE_IDS, [
    'ger-m1',
    'ger-m2',
    'ger-m3',
    'ger-m4',
    'ger-m5',
    'ger-m6',
    'ger-m7',
    'ger-m8',
    'ger-m9',
    'ger-m10',
    'ger-m11',
    'ger-m12',
  ]);
  assert.equal(GERMAN_READING_COURSE_SPEC.modules.length, 12);
  assert.equal(GERMAN_READING_PLANNER_MODULES.length, 12);
  assert.equal(GERMAN_READING_TOTAL_ITEMS, 84);
  assert.equal(SYNTAX_SENTENCES.length, 12);

  let problemsCount = 0;
  let trapsCount = 0;
  for (const mod of GERMAN_READING_COURSE_SPEC.modules) {
    assert.equal(mod.visualizerKind, 'ger-syntax-lab');
    assert.equal(mod.problems.length, 5, `${mod.id} should have 5 problems`);
    assert.equal(mod.traps.length, 2, `${mod.id} should have 2 traps`);
    problemsCount += mod.problems.length;
    trapsCount += mod.traps.length;

    for (const prob of mod.problems) {
      assert.equal(prob.answerSpec.kind, 'choice');
      if (prob.answerSpec.kind === 'choice') {
        const spec = prob.answerSpec;
        assert.ok(
          spec.choices.some((c) => c.id === spec.correctChoiceId),
          `${prob.id} correctChoiceId must match a choice`
        );
      }
      assert.ok(prob.derivationSteps.length >= 2);
    }

    for (const trap of mod.traps) {
      assert.ok(trap.choices.some((c) => c.id === trap.correctChoiceId));
    }
  }
  assert.equal(problemsCount, 60);
  assert.equal(trapsCount, 24);
});

test('all 12 German modules have concept sequences, assembly pipelines, and faded checks', () => {
  for (const modId of GERMAN_READING_MODULE_IDS) {
    const seq = getConceptSequenceForModule(modId);
    assert.ok(seq, `Missing concept sequence for ${modId}`);
    assert.equal(seq.stages.length, 3, `${modId} should have 3 stages`);
    const pipeline = seq.stages.find((s) => s.visual.kind === 'assembly-pipeline');
    assert.ok(pipeline, `${modId} missing assembly-pipeline stage`);
    if (pipeline.visual.kind === 'assembly-pipeline') {
      assert.ok(pipeline.visual.presets.length >= 2);
      for (const preset of pipeline.visual.presets) {
        assert.ok(preset.steps.length >= 3);
        assert.ok(preset.finalChambers.length >= 2);
      }
    }

    const faded = getFadedExampleCheck(modId);
    assert.ok(faded, `Missing fadedExampleCheck for ${modId}`);
    assert.equal(faded.choices.filter((c) => c.isCorrect).length, 1);

    assert.ok(
      getModuleConceptFamilies(modId).length >= 1,
      `Missing procedural generator family for ${modId}`
    );
  }
});

test('foundationsEngine tailors Clause Lab / Grammar Pattern labels for ger-* modules', () => {
  const plan = resolveLessonChapterPlan({
    moduleId: 'ger-m10',
    moduleNumber: 10,
    moduleTitle: 'The Overloaded Adjective Construction',
    moduleShortTitle: 'Overloaded Adjectives',
    coreIdea: 'Jump Article → Head Noun → Participle → Middle.',
    isIeee: false,
    doneCount: 0,
  });
  const lab = plan.chapters.find((c) => c.id === 'lab');
  const formula = plan.chapters.find((c) => c.id === 'formula');
  assert.equal(lab?.label, 'Clause Lab');
  assert.equal(lab?.shortLabel, 'Clause Lab');
  assert.equal(formula?.label, 'Grammar Pattern');
  assert.equal(formula?.shortLabel, 'Pattern');
  assert.equal(formula?.headline, 'Putting It Into One Grammar Pattern');
});

test('GermanSyntaxLab renders authentic tokens and inspector cleanly for all 12 topics', () => {
  for (const modId of GERMAN_READING_MODULE_IDS) {
    const html = renderToStaticMarkup(createElement(GermanSyntaxLab, { moduleId: modId }));
    assert.ok(html.includes('german-syntax-lab'));
    assert.ok(html.includes('ger-token-inspector'));
    assert.ok(html.includes('Clause &amp; Case Decoder'));
  }
  const m10Html = renderToStaticMarkup(createElement(GermanSyntaxLab, { moduleId: 'ger-m10' }));
  assert.ok(m10Html.includes('Traumdeutung') && m10Html.includes('veröffentlichte'));
  const m12Html = renderToStaticMarkup(createElement(GermanSyntaxLab, { moduleId: 'ger-m12' }));
  assert.ok(m12Html.includes('erfülle') && m12Html.includes('Freud'));
});

test('German Reading cram pack and Blitz deck build without cross-course fallback', () => {
  assert.equal(GERMAN_READING_CRAM_PACK.courseId, 'german-reading');
  assert.equal(GERMAN_READING_CRAM_PACK.stages.length, 5);
  const deck = buildProceduralBlitzDeck({ courseId: 'german-reading', seed: 42, count: 6 });
  assert.equal(deck.length, 6);
  for (const card of deck) {
    assert.ok(card.conceptId.startsWith('ger-'), `Expected ger-* card, got ${card.conceptId}`);
    assert.equal(card.choices.length, 4);
    assert.ok(card.choices.includes(card.correctModel));
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COURSE_BY_ID, IEEE754_TOTAL_ITEMS } from '../../data/courseCatalog.ts';
import { IEEE754_MODULES } from '../../data/courses/ieee754/index.ts';
import { IEEE754_CRAM_PACK } from '../../data/courses/mathCramPacks.ts';
import { CURATED_BANK_BY_COURSE } from '../../data/unifiedProblemBankDb.ts';
import { getAllFormulaLatexOverrideIds } from './mathExpressionLatex.ts';
import { getConceptFamilyById } from './cramGenerators/index.ts';
import { buildProceduralBlitzDeck } from './proceduralBlitzGenerator.ts';
import { Ieee754VisualizerBundle } from '../../components/visualizers/Ieee754VisualizerBundle.tsx';

test('IEEE 754 course is a pure mathematical concepts track (labMode: math) with zero coding snippets', () => {
  const catalog = COURSE_BY_ID.ieee754;
  assert.equal(catalog.labMode, 'math');
  assert.equal(catalog.codeLessonIds, undefined);
  assert.equal(IEEE754_MODULES.length, 10);
  assert.equal(IEEE754_TOTAL_ITEMS, IEEE754_MODULES.reduce((total, module) => total + module.problems.length + module.traps.length, 0));
  assert.equal(CURATED_BANK_BY_COURSE.ieee754.length, IEEE754_TOTAL_ITEMS);

  const overrideIds = new Set(getAllFormulaLatexOverrideIds());
  const forbiddenCodeRe = /\bfn\s+main\b|\bprintln!|\.to_bits\(\)|f32::from_bits/;

  let formulaCount = 0;
  for (const mod of IEEE754_MODULES) {
    assert.ok(mod.visualizerKind.startsWith('ieee754-'), `Unexpected visualizer ${mod.visualizerKind}`);
    for (const f of mod.formulas) {
      formulaCount += 1;
      assert.ok(overrideIds.has(f.id), `Missing KaTeX override for ${f.id}`);
    }
    for (const p of mod.problems) {
      const combined = [p.prompt, p.formulaHint, ...p.derivationSteps, p.takeaway].join('\n');
      assert.equal(forbiddenCodeRe.test(combined), false, `Found Rust syntax in pure-math IEEE problem ${p.id}`);
    }
    for (const t of mod.traps) {
      const combined = [t.statement, t.explanation, t.examRule].join('\n');
      assert.equal(forbiddenCodeRe.test(combined), false, `Found Rust syntax in pure-math IEEE trap ${t.id}`);
    }
  }
  assert.equal(formulaCount, 50);
});

test('IEEE 754 visualizer bundle renders interactive bit lab without Rust code snippet footer', () => {
  const html = renderToStaticMarkup(React.createElement(Ieee754VisualizerBundle, { kind: 'ieee754-bits' }));
  assert.match(html, /data-testid="ieee754-bit-lab"/);
  assert.match(html, /binary32/);
  assert.equal(/to_bits\(\)/.test(html), false, 'Pure-math IEEE visualizer must hide Rust code snippets');
});

test('IEEE 754 1-Day Cram Pack, procedural problem generator, and procedural Quick-ID Blitz mutate cleanly across seeds', () => {
  assert.equal(IEEE754_CRAM_PACK.stages.length, 5);

  const family = getConceptFamilyById('ieee-s1-bias-encode');
  assert.ok(family, 'Expected ieee-s1-bias-encode concept family');
  const prompts = [101, 202, 303, 404, 505, 606].map((seed) => family.generate(seed, 1));
  assert.ok(new Set(prompts.map((p) => p.prompt)).size >= 3, 'Procedural IEEE 754 prompts should vary across seeds');
  assert.ok(prompts[0].stepByStepSolution.length >= 2);

  const b1 = buildProceduralBlitzDeck({ courseId: 'ieee754', seed: 11, count: 6 });
  const b2 = buildProceduralBlitzDeck({ courseId: 'ieee754', seed: 77, count: 6 });
  assert.equal(b1.length, 6);
  assert.equal(b2.length, 6);
  assert.notEqual(
    b1.map((i) => i.prompt).join('|'),
    b2.map((i) => i.prompt).join('|'),
    'Procedural IEEE 754 Blitz prompts should vary across seeds'
  );
});

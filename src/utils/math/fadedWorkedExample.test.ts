import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderHtml } from '../../testUtils/ssrRender.ts';
import { MATH_COURSE_REGISTRY } from '../../data/courses/mathCourses.ts';
import { MathCheckpointsPanel } from '../../components/math/MathCheckpointsPanel.tsx';
import {
  computeRevealedStepCount,
  describeFadeScaffoldState,
  recommendFadeLevel,
  type FadeLevel,
} from './fadedWorkedExample.ts';

test('recommendFadeLevel maps cold-start, developing, mastered, single-step, and exam states', () => {
  // Cold start (no BKT mastery, no prior attempts) -> guided
  assert.equal(recommendFadeLevel({ totalSteps: 3 }), 'guided');
  assert.equal(
    recommendFadeLevel({ totalSteps: 3, bktMasteryP: null, priorAttempts: 0 }),
    'guided'
  );
  assert.equal(
    recommendFadeLevel({ totalSteps: 4, bktMasteryP: 0.25, priorAttempts: 0 }),
    'guided'
  );

  // Developing (0.45 <= BKT < 0.78 OR priorAttempts >= 1) -> half
  assert.equal(
    recommendFadeLevel({ totalSteps: 3, bktMasteryP: 0.45, priorAttempts: 0 }),
    'half'
  );
  assert.equal(
    recommendFadeLevel({ totalSteps: 4, bktMasteryP: 0.77, priorAttempts: 0 }),
    'half'
  );
  assert.equal(
    recommendFadeLevel({ totalSteps: 3, bktMasteryP: 0.2, priorAttempts: 1 }),
    'half'
  );

  // Mastered (BKT >= 0.78) -> unassisted
  assert.equal(
    recommendFadeLevel({ totalSteps: 3, bktMasteryP: 0.78, priorAttempts: 2 }),
    'unassisted'
  );
  assert.equal(
    recommendFadeLevel({ totalSteps: 5, bktMasteryP: 0.92, priorAttempts: 4 }),
    'unassisted'
  );

  // Single-step or noHintsMode -> unassisted
  assert.equal(recommendFadeLevel({ totalSteps: 1, bktMasteryP: 0.1 }), 'unassisted');
  assert.equal(
    recommendFadeLevel({ totalSteps: 3, bktMasteryP: 0.1, noHintsMode: true }),
    'unassisted'
  );
});

test('computeRevealedStepCount handles N = 1..5 across all fade levels and always leaves >= 1 learner step', () => {
  const expected: Record<number, Record<FadeLevel, number>> = {
    1: { guided: 0, half: 0, unassisted: 0 },
    2: { guided: 1, half: 1, unassisted: 0 },
    3: { guided: 2, half: 1, unassisted: 0 },
    4: { guided: 3, half: 2, unassisted: 0 },
    5: { guided: 4, half: 2, unassisted: 0 },
  };

  for (const totalSteps of [1, 2, 3, 4, 5]) {
    for (const level of ['guided', 'half', 'unassisted'] as const) {
      const revealed = computeRevealedStepCount(totalSteps, level);
      assert.equal(
        revealed,
        expected[totalSteps][level],
        `Expected revealed count for N=${totalSteps}, level=${level}`
      );
      assert.ok(
        totalSteps - revealed >= 1,
        `At least 1 step must remain for learner when N=${totalSteps}, level=${level}`
      );
    }
  }

  assert.equal(computeRevealedStepCount(0, 'guided'), 0);
  assert.match(describeFadeScaffoldState(3, 'guided'), /Steps 1–2 worked/);
  assert.match(describeFadeScaffoldState(3, 'half'), /Step 1 worked/);
  assert.match(describeFadeScaffoldState(3, 'unassisted'), /Full solo/);
});

test('MathCheckpointsPanel SSR renders worked faded steps, scaffold selector, and respects exam/mastered modes', () => {
  const bayesProblem = MATH_COURSE_REGISTRY.probability.spec.modules
    .flatMap((m) => m.problems)
    .find((p) => p.id === 'prob-m1-p2');
  assert.ok(bayesProblem, 'Expected flagship 3-step problem prob-m1-p2 to exist');
  assert.equal(bayesProblem.checkpoints?.length, 3);

  // Cold-start expanded render: guided mode pre-reveals steps 1 & 2, learner solves step 3
  const guidedHtml = renderHtml(
    React.createElement(MathCheckpointsPanel, {
      problem: bayesProblem,
      bktMasteryP: 0.25,
      priorAttempts: 0,
      defaultOpen: true,
    })
  );
  assert.match(guidedHtml, /data-testid="fade-mode-selector"/);
  assert.match(guidedHtml, /Worked Fade/);
  assert.match(guidedHtml, /Half Fade/);
  assert.match(guidedHtml, /Full Solo/);
  assert.match(guidedHtml, /data-testid="checkpoint-worked-step-1"/);
  assert.match(guidedHtml, /data-testid="checkpoint-worked-step-2"/);
  assert.match(guidedHtml, /Worked Step \(Given\)/);
  assert.match(guidedHtml, /data-testid="checkpoint-input-3"/);
  assert.doesNotMatch(guidedHtml, /data-testid="checkpoint-input-1"/);

  // Developing BKT state -> half mode pre-reveals step 1, learner solves steps 2 & 3
  const halfHtml = renderHtml(
    React.createElement(MathCheckpointsPanel, {
      problem: bayesProblem,
      bktMasteryP: 0.55,
      defaultOpen: true,
    })
  );
  assert.match(halfHtml, /data-testid="checkpoint-worked-step-1"/);
  assert.match(halfHtml, /data-testid="checkpoint-input-2"/);
  assert.match(halfHtml, /data-testid="checkpoint-input-3"/);
  assert.doesNotMatch(halfHtml, /data-testid="checkpoint-worked-step-2"/);

  // Mastered BKT or noHintsMode -> Full Solo (0 worked steps, all 3 inputs active)
  const examHtml = renderHtml(
    React.createElement(MathCheckpointsPanel, {
      problem: bayesProblem,
      bktMasteryP: 0.2,
      noHintsMode: true,
      defaultOpen: true,
    })
  );
  assert.doesNotMatch(examHtml, /checkpoint-worked-step-1/);
  assert.doesNotMatch(examHtml, /fade-mode-selector/);
  assert.match(examHtml, /data-testid="checkpoint-input-1"/);
  assert.match(examHtml, /data-testid="checkpoint-input-2"/);
  assert.match(examHtml, /data-testid="checkpoint-input-3"/);
});

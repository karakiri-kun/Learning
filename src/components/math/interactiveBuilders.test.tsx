import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { noop, renderHtml, renderHtmlAsync } from '../../testUtils/ssrRender';

test('Phase 1 Parametric Design Engine: non-unique valid designs pass, flawed designs fail with itemized checks, and DesignWorkbenchForm SSRs cleanly', async () => {
  const { verifyMathProblemAnswer } = await import('../../utils/math/mathAnswerVerifier.ts');
  const { serializeDesignValues } = await import('../../utils/math/designConstraintVerifier.ts');
  const {
    MP_M3_RELAY_DRIVER_DESIGN,
    MP_M5_TIMER_PRESCALER_DESIGN,
    IEEE_M2_CUSTOM_FP8_DESIGN,
    SNS_M6_ADC_FRONTEND_DESIGN,
    LA_M9_RIDGE_PARETO_DESIGN,
  } = await import('../../data/courses/flagshipDesignProblems.ts');
  const { MathProblemPromptForm } = await import('./MathProblemPromptForm.tsx');
  const { MathProblemFeedbackBanner } = await import('./MathProblemFeedbackBanner.tsx');

  const all5 = [
    MP_M3_RELAY_DRIVER_DESIGN,
    MP_M5_TIMER_PRESCALER_DESIGN,
    IEEE_M2_CUSTOM_FP8_DESIGN,
    SNS_M6_ADC_FRONTEND_DESIGN,
    LA_M9_RIDGE_PARETO_DESIGN,
  ];
  for (const prob of all5) {
    assert.equal(prob.answerSpec.kind, 'design');
    const passRes = verifyMathProblemAnswer(prob, serializeDesignValues(prob.answerSpec.canonicalSolution));
    assert.equal(passRes.passed, true, `${prob.id} canonicalSolution should pass`);
    assert.ok((passRes.checks?.length ?? 0) >= 3);
    const failRes = verifyMathProblemAnswer(prob, serializeDesignValues(prob.answerSpec.canonicalFlawedAttempt));
    assert.equal(failRes.passed, false, `${prob.id} canonicalFlawedAttempt should fail`);
    assert.equal(failRes.errorCode, 'design-constraint');
  }

  // Non-unique design verification: two distinct ESP32 (P, N_alarm) pairs both pass!
  const altTimer = verifyMathProblemAnswer(
    MP_M5_TIMER_PRESCALER_DESIGN,
    serializeDesignValues({ prescaler: 800, nAlarm: 2500, isrStyle: 'volatile-flag' })
  );
  assert.equal(altTimer.passed, true);

  // SSR render of DesignWorkbenchForm + itemized checklist feedback banner
  const formHtml = await renderHtmlAsync(
    React.createElement(MathProblemPromptForm, {
      problem: MP_M3_RELAY_DRIVER_DESIGN,
      answerText: '',
      selectedChoiceId: null,
      isVerified: false,
      onChangeAnswerText: noop,
      onSelectChoice: noop,
      onSubmit: noop,
    })
  );
  assert.match(formHtml, /design-workbench-form/);
  assert.match(formHtml, /design-live-metrics/);

  const failRelay = verifyMathProblemAnswer(MP_M3_RELAY_DRIVER_DESIGN, '');
  const feedbackHtml = renderHtml(
    React.createElement(MathProblemFeedbackBanner, {
      verification: failRelay,
      itemId: MP_M3_RELAY_DRIVER_DESIGN.id,
      itemTitle: MP_M3_RELAY_DRIVER_DESIGN.title,
      tier: 'verified',
      hasProceduralFamily: false,
      hasNextItem: false,
      onGenerateVariation: noop,
      onNextItem: noop,
      onSoloRetry: noop,
    })
  );
  assert.match(feedbackHtml, /design-constraint-checklist/);
});

test('Phase 2 Interactive Flowchart / FSM Builder & Trace Simulator: all 4 flagship labs pass canonical traces, catch loops/flaws, and SSR cleanly', async () => {
  const { verifyMathProblemAnswer } = await import('../../utils/math/mathAnswerVerifier.ts');
  const { serializeFlowchartPayload } = await import('../../utils/math/flowchartSimulator.ts');
  const {
    MP_M7_DEBOUNCE_FSM_FLOWCHART,
    MP_M7_EXTENDED_FSM_BLINK,
    IEEE_M4_DECODER_FLOWCHART,
    PROB_M3_DISTRIBUTION_FLOWCHART,
  } = await import('../../data/courses/flagshipFlowchartProblems.ts');
  const { MathProblemPromptForm } = await import('./MathProblemPromptForm.tsx');

  const all4 = [
    MP_M7_DEBOUNCE_FSM_FLOWCHART,
    MP_M7_EXTENDED_FSM_BLINK,
    IEEE_M4_DECODER_FLOWCHART,
    PROB_M3_DISTRIBUTION_FLOWCHART,
  ];
  for (const prob of all4) {
    assert.equal(prob.answerSpec.kind, 'flowchart');
    const passRes = verifyMathProblemAnswer(
      prob,
      serializeFlowchartPayload(prob.answerSpec.canonicalSolution)
    );
    assert.equal(passRes.passed, true, `${prob.id} canonicalSolution should pass: ${passRes.feedback}`);
    assert.ok((passRes.checks?.length ?? 0) >= 2);
    const failRes = verifyMathProblemAnswer(
      prob,
      serializeFlowchartPayload(prob.answerSpec.canonicalFlawedAttempt)
    );
    assert.equal(failRes.passed, false, `${prob.id} canonicalFlawedAttempt should fail`);
    assert.equal(failRes.errorCode, 'flowchart-trace');
  }

  const formHtml = await renderHtmlAsync(
    React.createElement(MathProblemPromptForm, {
      problem: MP_M7_DEBOUNCE_FSM_FLOWCHART,
      answerText: '',
      selectedChoiceId: null,
      isVerified: false,
      onChangeAnswerText: noop,
      onSelectChoice: noop,
      onSubmit: noop,
    })
  );
  assert.match(formHtml, /flowchart-builder-form/);
  assert.match(formHtml, /flowchart-trace-player/);
  assert.match(formHtml, /<svg/);
});

test('Phase 3 Cross-Course Diagram Builders & Rust MasteryView Adapter: Bayes, Markov, FreeRTOS, and Rust L6/L8/L10 labs verify and SSR cleanly', async () => {
  const { verifyMathProblemAnswer } = await import('../../utils/math/mathAnswerVerifier.ts');
  const {
    PROB_M1_BAYES_TREE_DESIGN,
    PROB_M10_AUGMENTED_MARKOV_FLOWCHART,
    MP_M8_FREERTOS_ARCH_DESIGN,
  } = await import('../../data/courses/flagshipCrossCourseLabs.ts');
  const { RUST_DESIGN_FLOWCHART_LABS } = await import('../../data/lessons/rustDesignFlowchartLabs.ts');
  const { RustDesignFlowchartTab } = await import('../mastery/RustDesignFlowchartTab.tsx');

  const all6 = [
    PROB_M1_BAYES_TREE_DESIGN,
    PROB_M10_AUGMENTED_MARKOV_FLOWCHART,
    MP_M8_FREERTOS_ARCH_DESIGN,
    ...RUST_DESIGN_FLOWCHART_LABS.map((l) => l.problem),
  ];

  for (const prob of all6) {
    assert.ok(prob.answerSpec.kind === 'design' || prob.answerSpec.kind === 'flowchart');
    const passRes = verifyMathProblemAnswer(prob, JSON.stringify(prob.answerSpec.canonicalSolution));
    assert.equal(passRes.passed, true, `${prob.id} canonicalSolution should pass: ${passRes.feedback}`);
    const failRes = verifyMathProblemAnswer(prob, JSON.stringify(prob.answerSpec.canonicalFlawedAttempt));
    assert.equal(failRes.passed, false, `${prob.id} canonicalFlawedAttempt should fail`);
  }

  // Non-unique Rust L10 bitfield layout check (alternate permutation passes!)
  const l10Prob = RUST_DESIGN_FLOWCHART_LABS.find((l) => l.lessonId === 10)!.problem;
  const altBitfield = verifyMathProblemAnswer(
    l10Prob,
    JSON.stringify({ sValid: 0, sMode: 1, sId: 4, sReading: 8 })
  );
  assert.equal(altBitfield.passed, true);

  const rustTabHtml = await renderHtmlAsync(
    React.createElement(RustDesignFlowchartTab, { activeLessonId: 6 })
  );
  assert.match(rustTabHtml, /rust-design-flowchart-tab/);
  assert.match(rustTabHtml, /flowchart-builder-form/);
});

test('Phase 4 Signal-Flow & Structural Diagram Evaluator + Procedural Design Variations: DF-II, Pole-Zero, KKT, and seeded variations verify & SSR cleanly', async () => {
  const { verifyMathProblemAnswer } = await import('../../utils/math/mathAnswerVerifier.ts');
  const {
    SNS_M3_DIRECT_FORM_2_DIAGRAM,
    SNS_M4_POLE_ZERO_FILTER_DIAGRAM,
    LA_M10_KKT_BLOCKS_DIAGRAM,
  } = await import('../../data/courses/flagshipDiagramProblems.ts');
  const {
    MP_M5_TIMER_PRESCALER_DESIGN,
    MP_M3_RELAY_DRIVER_DESIGN,
    SNS_M6_ADC_FRONTEND_DESIGN,
    LA_M9_RIDGE_PARETO_DESIGN,
  } = await import('../../data/courses/flagshipDesignProblems.ts');
  const { generateProceduralDesignVariation } = await import('../../utils/math/cramGenerators/index.ts');
  const { MathProblemPromptForm } = await import('./MathProblemPromptForm.tsx');

  for (const prob of [
    SNS_M3_DIRECT_FORM_2_DIAGRAM,
    SNS_M4_POLE_ZERO_FILTER_DIAGRAM,
    LA_M10_KKT_BLOCKS_DIAGRAM,
  ]) {
    assert.equal(prob.answerSpec.kind, 'diagram');
    const passRes = verifyMathProblemAnswer(prob, JSON.stringify(prob.answerSpec.canonicalSolution));
    assert.equal(passRes.passed, true, `${prob.id} canonicalSolution should pass: ${passRes.feedback}`);
    const failRes = verifyMathProblemAnswer(prob, JSON.stringify(prob.answerSpec.canonicalFlawedAttempt));
    assert.equal(failRes.passed, false, `${prob.id} canonicalFlawedAttempt should fail`);
    assert.equal(failRes.errorCode, 'diagram-invariant');

    const html = await renderHtmlAsync(
      React.createElement(MathProblemPromptForm, {
        problem: prob,
        answerText: '',
        selectedChoiceId: null,
        isVerified: false,
        onChangeAnswerText: noop,
        onSelectChoice: noop,
        onSubmit: noop,
      })
    );
    assert.match(html, /diagram-workbench-form/);
  }

  for (const base of [
    MP_M5_TIMER_PRESCALER_DESIGN,
    MP_M3_RELAY_DRIVER_DESIGN,
    SNS_M6_ADC_FRONTEND_DESIGN,
    LA_M9_RIDGE_PARETO_DESIGN,
  ]) {
    for (const seed of [1, 2, 3]) {
      const generated = generateProceduralDesignVariation(base, seed);
      assert.ok(generated && generated.answerSpec.kind === 'design', `${base.id} seed ${seed} should generate a design spec`);
      const p = verifyMathProblemAnswer(generated, JSON.stringify(generated.answerSpec.canonicalSolution));
      assert.equal(p.passed, true, `${base.id} seed ${seed} canonicalSolution must pass`);
      const f = verifyMathProblemAnswer(generated, JSON.stringify(generated.answerSpec.canonicalFlawedAttempt));
      assert.equal(f.passed, false, `${base.id} seed ${seed} canonicalFlawedAttempt must fail`);
    }
  }
});

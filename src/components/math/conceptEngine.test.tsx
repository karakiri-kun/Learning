import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { noop, renderHtml } from '../../testUtils/ssrRender';

test('Phase 2: ConceptSequence chapters, LAB_MISSION_REGISTRY, and progressive visualizer disclosure work cleanly', async () => {
  const { resolveLessonChapterPlan } = await import('../../utils/math/foundationsEngine.ts');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceBridgeChapters } = await import(
    '../../data/courses/conceptSequenceRegistry.ts'
  );
  const { ConceptSequenceBridgeCard } = await import('./conceptEngine/ConceptSequenceBridgeCard.tsx');
  const { LAB_MISSION_REGISTRY, getGuidedLabMissionsForModule } = await import('./labMissionRegistry.ts');
  const { VectorGeometryLab } = await import('../visualizers/LinalgCoreLabs.tsx');
  const { DraggablePoleZeroBode } = await import('../visualizers/DraggablePoleZeroBode.tsx');

  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length, 74);
  for (const seq of CONCEPT_SEQUENCE_REGISTRY) {
    const plan = resolveLessonChapterPlan({
      moduleId: seq.moduleId,
      moduleNumber: 2,
      moduleTitle: seq.headline,
      moduleShortTitle: seq.shortLabel,
      coreIdea: seq.subtitle,
      isIeee: seq.moduleId.startsWith('ieee-'),
      doneCount: 0,
      bridgeChapters: getConceptSequenceBridgeChapters(seq.moduleId),
    });
    if (seq.moduleId === 'ieee-m1') {
      assert.ok(plan.chapters.some((c) => c.id === 'bridge' && c.shortLabel === 'Put It Together'));
      assert.equal(plan.defaultChapterId, 'found-bits');
    } else {
      assert.equal(plan.chapters[0].id, 'bridge');
      assert.equal(plan.defaultChapterId, 'bridge');
    }
    const html = renderHtml(
      React.createElement(ConceptSequenceBridgeCard, { sequence: seq, onComplete: () => {} })
    );
    assert.ok(html.includes(`concept-sequence-bridge-${seq.moduleId}`));
  }

  assert.ok(LAB_MISSION_REGISTRY.length >= 10);
  assert.ok(getGuidedLabMissionsForModule('la-m1').length >= 1);
  assert.ok(getGuidedLabMissionsForModule('sns-m3').length >= 1);
  assert.ok(getGuidedLabMissionsForModule('mp-m1').length >= 1);

  const laM1Html = renderHtml(React.createElement(VectorGeometryLab, { moduleId: 'la-m1' }));
  assert.ok(laM1Html.includes('la-vec-unlock-advanced'), 'la-m1 should gate Angle & Projection behind progressive toggle');

  const snsM3Html = renderHtml(
    React.createElement(DraggablePoleZeroBode, { domain: 'z', moduleId: 'sns-m3' })
  );
  assert.ok(snsM3Html.includes('zplane-unlock-full'), 'sns-m3 should gate ROC & Bode behind progressive toggle');

  const {
    IoDriverVisualizer,
    BilinearFsmVisualizer,
    RtosGanttTimeline,
  } = await import('../visualizers/MpDriverAndDspVisualizers.tsx');

  assert.ok(renderHtml(React.createElement(IoDriverVisualizer, {})).includes('mp-io-driver-visualizer'));
  assert.ok(renderHtml(React.createElement(BilinearFsmVisualizer, {})).includes('mp-bilinear-visualizer'));
  assert.ok(
    renderHtml(
      React.createElement(RtosGanttTimeline, { c1: 2, t1: 10, c2: 6, t2: 20, hyperperiod: 20 })
    ).includes('mp-rtos-gantt')
  );
});

test('LessonFormulaTheater renders all topic formulas visibly by default and ieee-m1 uses interactive Normal & Bias lab without Bridge label jargon', async () => {
  const { LessonFormulaTheater } = await import('./LessonFormulaTheater');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceBridgeChapters } = await import(
    '../../data/courses/conceptSequenceRegistry'
  );
  const { getFoundationChaptersForModule } = await import('./foundationLabRegistry');
  const {
    INITIAL_NORMAL_BIAS_STATE,
    NORMAL_BIAS_FOUNDATION_MISSIONS,
    NormalBiasFoundationsLab,
  } = await import('./NormalBiasFoundationsLab');
  const { resolveLessonChapterPlan } = await import('../../utils/math/foundationsEngine');
  const { getMathCourseSpec } = await import('../../data/courses/mathCourses');
  const { MATH_TOPIC_INTUITION_BY_MODULE } = await import('../../data/courses/mathTopicIntuitionData');

  const probCourse = getMathCourseSpec('probability');
  const sampleMod = probCourse.modules.find((m) => m.formulas.length >= 3) ?? probCourse.modules[0];
  assert.ok(sampleMod.formulas.length >= 2, 'Test module must have supporting formulas');

  const formulaHtml = renderHtml(
    React.createElement(LessonFormulaTheater, {
      module: sampleMod,
      intuition: MATH_TOPIC_INTUITION_BY_MODULE[sampleMod.id],
      mode: 'formula',
    })
  );
  assert.match(formulaHtml, /data-testid="lesson-supporting-formulas"/);
  assert.match(formulaHtml, /Key Formulas &amp; Rules for This Topic/);
  assert.doesNotMatch(formulaHtml, /Show \d+ supporting formulas/);
  for (const extra of sampleMod.formulas.slice(1)) {
    assert.match(formulaHtml, new RegExp(`data-testid="lesson-formula-card-${extra.id}"`));
  }

  // ieee-m1 has its "Put It Together" assembly-pipeline bridge right after found-normal-bias
  const ieeeM1Bridges = getConceptSequenceBridgeChapters('ieee-m1');
  assert.equal(ieeeM1Bridges.length, 1);
  assert.equal(ieeeM1Bridges[0].shortLabel, 'Put It Together');
  const ieeeMod1 = getMathCourseSpec('ieee754').modules.find((m) => m.id === 'ieee-m1');
  assert.ok(ieeeMod1);
  const ieeePlan = resolveLessonChapterPlan({
    moduleId: ieeeMod1.id,
    moduleNumber: ieeeMod1.number,
    moduleTitle: ieeeMod1.title,
    moduleShortTitle: ieeeMod1.shortTitle,
    coreIdea: 'IEEE 754 normal format',
    isIeee: true,
    doneCount: 0,
    foundationChapters: getFoundationChaptersForModule('ieee-m1'),
    bridgeChapters: ieeeM1Bridges,
  });
  const ieeeChapterIds = ieeePlan.chapters.map((c) => c.id);
  assert.equal(ieeeChapterIds.includes('found-hex'), false, 'found-hex must not detour inside ieee-m1');
  const normalBiasIdx = ieeeChapterIds.indexOf('found-normal-bias');
  const bridgeIdx = ieeeChapterIds.indexOf('bridge');
  assert.ok(normalBiasIdx >= 0, 'Expected found-normal-bias in ieee-m1 chapter plan');
  assert.equal(bridgeIdx, normalBiasIdx + 1, 'Expected Put It Together bridge right after found-normal-bias');
  assert.equal(ieeePlan.chapters[normalBiasIdx].shortLabel, 'Normal & Bias');
  assert.equal(ieeePlan.chapters[bridgeIdx].shortLabel, 'Put It Together');

  // No CONCEPT_SEQUENCE_REGISTRY entry should leak the word "Bridge" in shortLabel
  for (const entry of CONCEPT_SEQUENCE_REGISTRY) {
    assert.doesNotMatch(
      entry.shortLabel,
      /\bBridge\b/i,
      `Bridge jargon leaked in shortLabel for ${entry.moduleId}: "${entry.shortLabel}"`
    );
  }

  // Verify declarative 4-stage sequence & zero formula symbols in Stage 1 headline/subtitle
  const { IEEE_M1_NORMAL_BIAS_SEQUENCE } = await import(
    '../../data/courses/ieee754/ieeeM1ConceptSequence'
  );
  const { BitPartitionStrip } = await import('./conceptEngine/BitPartitionStrip');
  const { ZoneNumberLine } = await import('./conceptEngine/ZoneNumberLine');
  const { SwitchBarBuilder } = await import('./conceptEngine/SwitchBarBuilder');

  assert.equal(IEEE_M1_NORMAL_BIAS_SEQUENCE.length, 4);
  const stage1 = IEEE_M1_NORMAL_BIAS_SEQUENCE[0];
  for (const forbidden of ['2^', 'e_max', '2^(-t)']) {
    assert.ok(
      !stage1.headline.includes(forbidden) && !stage1.subtitle.includes(forbidden),
      `Stage 1 must not contain formula symbol "${forbidden}"`
    );
  }

  // Verify NormalBiasFoundationsLab SSR renders Stage 1 physical bit chambers & format switcher
  const labHtml = renderHtml(
    React.createElement(NormalBiasFoundationsLab, {
      moduleId: 'ieee-m1',
      ctrl: {
        value: INITIAL_NORMAL_BIAS_STATE,
        missionIdx: 0,
        totalMissions: NORMAL_BIAS_FOUNDATION_MISSIONS.length,
        missionSolved: false,
        allComplete: false,
        prompt: NORMAL_BIAS_FOUNDATION_MISSIONS[0].prompt,
        ahaText: NORMAL_BIAS_FOUNDATION_MISSIONS[0].ahaText,
        endlessMode: false,
        endlessStreak: 0,
        canStartEndless: false,
        activeRevealValue: NORMAL_BIAS_FOUNDATION_MISSIONS[0].revealValue,
        onChange: noop,
        onReveal: noop,
        onAdvance: noop,
        onReplay: noop,
        onStartEndless: noop,
      },
    })
  );
  assert.match(labHtml, /Sign/);
  assert.match(labHtml, /Exponent/);
  assert.match(labHtml, /Fraction/);
  assert.match(labHtml, /16-bit/);
  assert.match(labHtml, /32-bit/);
  assert.match(labHtml, /64-bit/);

  // Verify all 3 visual primitives render cleanly in SSR
  assert.equal(IEEE_M1_NORMAL_BIAS_SEQUENCE[0].visual.kind, 'bit-partition');
  const bitStripHtml = renderHtml(
    React.createElement(BitPartitionStrip, { spec: IEEE_M1_NORMAL_BIAS_SEQUENCE[0].visual })
  );
  assert.match(bitStripHtml, /data-testid="bit-partition-strip"/);

  assert.equal(IEEE_M1_NORMAL_BIAS_SEQUENCE[2].visual.kind, 'zone-number-line');
  const zoneLineHtml = renderHtml(
    React.createElement(ZoneNumberLine, { spec: IEEE_M1_NORMAL_BIAS_SEQUENCE[2].visual })
  );
  assert.match(zoneLineHtml, /data-testid="zone-number-line"/);
  assert.match(zoneLineHtml, /data-testid="zone-bias-shift-tracks"/);

  assert.equal(IEEE_M1_NORMAL_BIAS_SEQUENCE[3].visual.kind, 'switch-bar');
  const switchBarHtml = renderHtml(
    React.createElement(SwitchBarBuilder, { spec: IEEE_M1_NORMAL_BIAS_SEQUENCE[3].visual })
  );
  assert.match(switchBarHtml, /data-testid="switch-bar-builder"/);
  assert.match(switchBarHtml, /Turn All ON/);
});

test('Phase 2 Visual Concept Engine: DecisionFlowPrimitive, SymbolOverlayReveal, and IEEE 754 m2..m10 sequences render cleanly', async () => {
  const { DecisionFlowPrimitive } = await import('./conceptEngine/DecisionFlowPrimitive');
  const { SymbolOverlayReveal } = await import('./conceptEngine/SymbolOverlayReveal');
  const { ConceptSequenceBridgeCard } = await import('./conceptEngine/ConceptSequenceBridgeCard');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceForModule, getConceptSequenceBridgeChapters } =
    await import('../../data/courses/conceptSequenceRegistry');
  const { resolveLessonChapterPlan } = await import('../../utils/math/foundationsEngine');

  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length, 74);

  // Verify AssemblyPipelinePrimitive SSR renders cleanly for ieee-m1 Put It Together
  const { AssemblyPipelinePrimitive } = await import('./conceptEngine/AssemblyPipelinePrimitive');
  const m1AssemblySeq = getConceptSequenceForModule('ieee-m1');
  assert.ok(m1AssemblySeq);
  assert.equal(m1AssemblySeq.stages[0].visual.kind, 'assembly-pipeline');
  const assemblyHtml = renderHtml(
    React.createElement(AssemblyPipelinePrimitive, { spec: m1AssemblySeq.stages[0].visual })
  );
  assert.match(assemblyHtml, /data-testid="assembly-pipeline-primitive"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-neg-six-five"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-max-f16"/);
  assert.match(assemblyHtml, /data-testid="assembly-output-strip"/);

  const m4Seq = getConceptSequenceForModule('ieee-m4');
  assert.ok(m4Seq);
  assert.equal(m4Seq.stages[1].visual.kind, 'decision-flow');
  const flowHtml = renderHtml(
    React.createElement(DecisionFlowPrimitive, { spec: m4Seq.stages[1].visual })
  );
  assert.match(flowHtml, /data-testid="decision-flow-primitive"/);
  assert.match(flowHtml, /data-testid="decision-flow-callout"/);

  const m7Seq = getConceptSequenceForModule('ieee-m7');
  assert.ok(m7Seq);
  assert.equal(m7Seq.stages[0].visual.kind, 'bit-partition');
  const { BitPartitionStrip } = await import('./conceptEngine/BitPartitionStrip');
  const m7Html = renderHtml(
    React.createElement(BitPartitionStrip, { spec: m7Seq.stages[0].visual })
  );
  assert.match(m7Html, /data-testid="bit-partition-strip"/);

  const m8Seq = getConceptSequenceForModule('ieee-m8');
  assert.ok(m8Seq);
  assert.equal(m8Seq.stages[0].visual.kind, 'symbol-overlay');
  const overlayHtml = renderHtml(
    React.createElement(SymbolOverlayReveal, { spec: m8Seq.stages[0].visual })
  );
  assert.match(overlayHtml, /data-testid="symbol-overlay-reveal"/);
  assert.match(overlayHtml, /data-testid="symbol-overlay-card"/);

  const mp3Seq = getConceptSequenceForModule('mp-m3');
  assert.ok(mp3Seq);
  assert.equal(mp3Seq.stages[1].visual.kind, 'switch-bar');
  const { SwitchBarBuilder } = await import('./conceptEngine/SwitchBarBuilder');
  const mp3Html = renderHtml(
    React.createElement(SwitchBarBuilder, { spec: mp3Seq.stages[1].visual })
  );
  assert.match(mp3Html, /Average motor voltage/);
  assert.doesNotMatch(mp3Html, /Hidden .* is locked ON/);
  assert.doesNotMatch(mp3Html, /biggest normal jump/);

  const cardHtml = renderHtml(
    React.createElement(ConceptSequenceBridgeCard, { sequence: m4Seq, onComplete: noop })
  );
  assert.match(cardHtml, /data-testid="concept-sequence-bridge-ieee-m4"/);
  assert.match(cardHtml, /data-testid="concept-sequence-runner"/);

  for (const modId of ['ieee-m3', 'ieee-m4'] as const) {
    const chapters = getConceptSequenceBridgeChapters(modId);
    assert.equal(chapters.length, 1);
    assert.equal(chapters[0].id, 'bridge');
    const plan = resolveLessonChapterPlan({
      moduleId: modId,
      moduleNumber: modId === 'ieee-m3' ? 3 : 4,
      moduleTitle: modId,
      moduleShortTitle: modId,
      coreIdea: 'Core idea',
      isIeee: true,
      doneCount: 0,
      bridgeChapters: chapters,
    });
    assert.ok(plan.chapters.some((c) => c.id === 'bridge'), `Expected ${modId} plan to include 'bridge'`);
  }
});

test('Phase 3 Visual Concept Engine: OutcomeGridLab renders cleanly and Probability (10) + Microprocessor (9) sequences integrate', async () => {
  const { OutcomeGridLab } = await import('./conceptEngine/OutcomeGridLab');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceForModule, getConceptSequenceBridgeChapters } =
    await import('../../data/courses/conceptSequenceRegistry');
  const { resolveLessonChapterPlan } = await import('../../utils/math/foundationsEngine');

  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length, 74);

  // Verify AssemblyPipelinePrimitive SSR renders cleanly for ieee-m1 Put It Together
  const { AssemblyPipelinePrimitive } = await import('./conceptEngine/AssemblyPipelinePrimitive');
  const m1AssemblySeq = getConceptSequenceForModule('ieee-m1');
  assert.ok(m1AssemblySeq);
  assert.equal(m1AssemblySeq.stages[0].visual.kind, 'assembly-pipeline');
  const assemblyHtml = renderHtml(
    React.createElement(AssemblyPipelinePrimitive, { spec: m1AssemblySeq.stages[0].visual })
  );
  assert.match(assemblyHtml, /data-testid="assembly-pipeline-primitive"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-neg-six-five"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-max-f16"/);
  assert.match(assemblyHtml, /data-testid="assembly-output-strip"/);

  const prob1Seq = getConceptSequenceForModule('prob-m1');
  assert.ok(prob1Seq);
  assert.equal(prob1Seq.stages[0].visual.kind, 'outcome-grid');
  const gridHtml = renderHtml(
    React.createElement(OutcomeGridLab, { spec: prob1Seq.stages[0].visual })
  );
  assert.match(gridHtml, /data-testid="outcome-grid-lab"/);
  assert.match(gridHtml, /data-testid="outcome-grid-zoom-toggle"/);
  assert.match(gridHtml, /data-testid="outcome-grid-readout"/);
  assert.match(gridHtml, /data-testid="outcome-grid-callout"/);

  for (const modId of ['prob-m1', 'mp-m1'] as const) {
    const seq = getConceptSequenceForModule(modId);
    assert.ok(seq, `Expected sequence for ${modId}`);
    const chapters = getConceptSequenceBridgeChapters(modId);
    assert.ok(chapters.some((c) => c.id === 'bridge'), `Expected bridge chapter for ${modId}`);
    const plan = resolveLessonChapterPlan({
      moduleId: modId,
      moduleNumber: 1,
      moduleTitle: modId,
      moduleShortTitle: modId,
      coreIdea: 'Core idea',
      isIeee: false,
      doneCount: 0,
      bridgeChapters: chapters,
    });
    assert.ok(plan.chapters.some((c) => c.id === 'bridge'), `Expected ${modId} plan to include 'bridge'`);
    assert.ok(
      plan.chapters.findIndex((c) => c.id === 'bridge') < plan.chapters.findIndex((c) => c.id === 'lab'),
      `Expected ${modId} bridge chapter before lab`
    );
  }
});

test('Phase 4 Visual Concept Engine: TransformPlotPrimitive renders wave & vector-2d modes and completes 74/74 coverage', async () => {
  const { TransformPlotPrimitive } = await import('./conceptEngine/TransformPlotPrimitive');
  const { CONCEPT_SEQUENCE_REGISTRY, getConceptSequenceForModule, getConceptSequenceBridgeChapters } =
    await import('../../data/courses/conceptSequenceRegistry');
  const { resolveLessonChapterPlan } = await import('../../utils/math/foundationsEngine');

  assert.equal(CONCEPT_SEQUENCE_REGISTRY.length, 74);

  // Verify AssemblyPipelinePrimitive SSR renders cleanly for ieee-m1 Put It Together
  const { AssemblyPipelinePrimitive } = await import('./conceptEngine/AssemblyPipelinePrimitive');
  const m1AssemblySeq = getConceptSequenceForModule('ieee-m1');
  assert.ok(m1AssemblySeq);
  assert.equal(m1AssemblySeq.stages[0].visual.kind, 'assembly-pipeline');
  const assemblyHtml = renderHtml(
    React.createElement(AssemblyPipelinePrimitive, { spec: m1AssemblySeq.stages[0].visual })
  );
  assert.match(assemblyHtml, /data-testid="assembly-pipeline-primitive"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-neg-six-five"/);
  assert.match(assemblyHtml, /data-testid="assembly-preset-max-f16"/);
  assert.match(assemblyHtml, /data-testid="assembly-output-strip"/);

  const sns1Seq = getConceptSequenceForModule('sns-m1');
  assert.ok(sns1Seq);
  assert.equal(sns1Seq.stages[0].visual.kind, 'transform-plot');
  const waveHtml = renderHtml(
    React.createElement(TransformPlotPrimitive, { spec: sns1Seq.stages[0].visual })
  );
  assert.match(waveHtml, /data-testid="transform-plot-primitive"/);
  assert.match(waveHtml, /data-testid="transform-plot-svg"/);
  assert.match(waveHtml, /data-testid="transform-plot-slider"/);
  assert.match(waveHtml, /data-testid="transform-plot-callout"/);

  const la4Seq = getConceptSequenceForModule('la-m4');
  assert.ok(la4Seq);
  assert.equal(la4Seq.stages[0].visual.kind, 'transform-plot');
  const vecHtml = renderHtml(
    React.createElement(TransformPlotPrimitive, { spec: la4Seq.stages[0].visual })
  );
  assert.match(vecHtml, /data-testid="transform-plot-primitive"/);
  assert.match(vecHtml, /data-testid="transform-plot-area-readout"/);
  assert.match(vecHtml, /Area Scale:/);

  for (const modId of ['sns-m1', 'la-m1', 'em-m1'] as const) {
    const seq = getConceptSequenceForModule(modId);
    assert.ok(seq, `Expected sequence for ${modId}`);
    const chapters = getConceptSequenceBridgeChapters(modId);
    assert.ok(chapters.some((c) => c.id === 'bridge'), `Expected bridge chapter for ${modId}`);
    const plan = resolveLessonChapterPlan({
      moduleId: modId,
      moduleNumber: 1,
      moduleTitle: modId,
      moduleShortTitle: modId,
      coreIdea: 'Core idea',
      isIeee: false,
      doneCount: 0,
      bridgeChapters: chapters,
    });
    assert.ok(plan.chapters.some((c) => c.id === 'bridge'), `Expected ${modId} plan to include 'bridge'`);
    assert.ok(
      plan.chapters.findIndex((c) => c.id === 'bridge') < plan.chapters.findIndex((c) => c.id === 'lab'),
      `Expected ${modId} bridge chapter before lab`
    );
  }
});

test('computeZoneMarkerPct maps codes strictly inside their visual zone boxes', async () => {
  const { computeZoneMarkerPct } = await import('./conceptEngine/ZoneNumberLine');
  assert.equal(computeZoneMarkerPct(0, 31), 9);
  assert.equal(computeZoneMarkerPct(1, 31), 19);
  assert.equal(computeZoneMarkerPct(30, 31), 81);
  assert.equal(computeZoneMarkerPct(31, 31), 91);
});

test('ZoneNumberLine renders custom zoneCopy without IEEE hidden-1 copy for rust-2', async () => {
  const { ZoneNumberLine } = await import('./conceptEngine/ZoneNumberLine');
  const { getConceptSequenceForRustLesson } = await import('../../data/lessons/rustConceptRegistry');
  const rust2 = getConceptSequenceForRustLesson(2);
  assert.ok(rust2);
  const stage2 = rust2.stages[1];
  assert.equal(stage2.visual.kind, 'zone-number-line');
  const html = renderHtml(React.createElement(ZoneNumberLine, { spec: stage2.visual }));
  assert.match(html, /Lower Bound/);
  assert.match(html, /Safe In-Range Integers/);
  assert.match(html, /Upper Limit \/ Overflow/);
  assert.doesNotMatch(html, /hidden 1\./i);
  assert.doesNotMatch(html, /data-testid="zone-leading-bit-pill"/);
  assert.doesNotMatch(html, /256 ÷ 2 − 1/);
});

test('BitPartitionStrip renders custom unitLabel and chamberUnit without colored bit boxes leak', async () => {
  const { BitPartitionStrip } = await import('./conceptEngine/BitPartitionStrip');
  const { getConceptSequenceForModule } = await import('../../data/courses/conceptSequenceRegistry');
  const ger2 = getConceptSequenceForModule('ger-m2');
  assert.ok(ger2);
  const stage1 = ger2.stages[0];
  assert.equal(stage1.visual.kind, 'bit-partition');
  const html = renderHtml(React.createElement(BitPartitionStrip, { spec: stage1.visual }));
  assert.match(html, /Total: 14 clause slots/);
  assert.match(html, /3 slots/);
  assert.doesNotMatch(html, /colored bit boxes/i);
});

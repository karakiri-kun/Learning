import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { CourseHubProvider } from '../../context/courseHubContext';
import { WorkbenchProvider } from '../../context/WorkbenchContext';
import { DEFAULT_LESSONS } from '../../data/curriculum';
import { noop, renderHtml } from '../../testUtils/ssrRender';

test('Every topic across all registered courses renders a unique visual specimen (key + SVG markup)', async () => {
  const { getMathCourseSpec, MATH_COURSE_IDS } = await import('../../data/courses/mathCourses');
  const { renderTopicSpecimenSvg, resolveTopicSpecimenKey } = await import(
    './topicSpecimenSvgs'
  );
  const { resolveRustLessonSpecimenKey } = await import('../code/rustLessonSpecimenSvgs');
  const { RustCourseLobbyView } = await import('../code/RustCourseLobbyView');

  for (const courseId of MATH_COURSE_IDS) {
    const spec = getMathCourseSpec(courseId);
    const seenKeys = new Map<string, string>();
    const seenSvgs = new Map<string, string>();
    for (const mod of spec.modules) {
      const key = resolveTopicSpecimenKey(mod.visualizerKind, mod.id);
      assert.ok(
        !seenKeys.has(key),
        `Duplicate topic visual key "${key}" in ${courseId}: ${seenKeys.get(key)} and ${mod.id}`
      );
      seenKeys.set(key, mod.id);

      const svgHtml = renderHtml(renderTopicSpecimenSvg(mod.visualizerKind, mod.id));
      assert.ok(
        !seenSvgs.has(svgHtml),
        `Duplicate rendered SVG in ${courseId}: ${seenSvgs.get(svgHtml)} and ${mod.id}`
      );
      seenSvgs.set(svgHtml, mod.id);
    }
  }

  const rustSeen = new Set<string>();
  for (const lesson of DEFAULT_LESSONS) {
    const key = resolveRustLessonSpecimenKey(lesson.id);
    assert.ok(!rustSeen.has(key), `Duplicate Rust visual "${key}" for lesson ${lesson.id}`);
    rustSeen.add(key);
  }
  assert.equal(rustSeen.size, DEFAULT_LESSONS.length);

  const rustLobbyHtml = renderHtml(
    React.createElement(
      CourseHubProvider,
      null,
      React.createElement(
        WorkbenchProvider,
        null,
        React.createElement(RustCourseLobbyView, { onLaunchLesson: () => {} })
      )
    )
  );
  assert.match(rustLobbyHtml, /data-testid="rust-course-lobby"/);
  assert.match(rustLobbyHtml, /Choose a topic/);
  assert.match(rustLobbyHtml, /data-testid="rust-lesson-continue-btn"/);
  assert.match(rustLobbyHtml, /U\+03B1/);
  assert.match(rustLobbyHtml, />B1</);
  assert.doesNotMatch(rustLobbyHtml, />F9</);

  const { MathCoursePane } = await import('./MathCoursePane');
  const probSpec = getMathCourseSpec('probability');
  const probHtml = renderHtml(
    React.createElement(MathCoursePane, {
      course: probSpec,
      activeModule: probSpec.modules[0],
      activeItem: { kind: 'problem', problem: probSpec.modules[0].problems[0] },
      progress: {
        activeModuleId: probSpec.modules[0].id,
        completedProblemIds: [],
        passedTrapIds: [],
        attemptsByItemId: {},
      },
      onSelectModule: noop,
      onSelectProblem: noop,
      onSelectTrap: noop,
    })
  );
  assert.match(probHtml, /Unlock after Topic 1/);
  assert.match(probHtml, /Lesson \+ \d+ steps/);
  assert.match(probHtml, /disabled=""/);

  const { MathTopicLessonStage } = await import('./MathTopicLessonStage');
  const { computeModuleLessonSummary } = await import('./mathWorkspaceDirectives');
  const {
    formatIeeeHeroBreakdown,
    getBayesMissionsForModule,
    getIeeeMissionsForModule,
  } = await import('./lessonMissions');
  const { stripDirectionalVisualCue } = await import('./mathLessonFlow');
  const { decodeIeee754Bits, IEEE754_PRESETS } = await import('../../utils/visualizers/ieee754Bits');

  assert.equal(
    stripDirectionalVisualCue('Lower sampling rate f_s below 2 f_max in the ADC sampler below to watch.'),
    'Lower sampling rate f_s below 2 f_max in the ADC sampler to watch.'
  );

  const m1Missions = getIeeeMissionsForModule('ieee-m1');
  assert.equal(m1Missions.length, 3);
  assert.equal(m1Missions[0].check(decodeIeee754Bits(0xc0d0_0000n, 'f32')), false);
  assert.equal(m1Missions[0].check(decodeIeee754Bits(0x40d0_0000n, 'f32')), true);
  assert.equal(m1Missions[1].check(decodeIeee754Bits(0x4050_0000n, 'f32')), true);
  assert.equal(m1Missions[2].check(decodeIeee754Bits(0x40c0_0000n, 'f32')), true);

  const bayesMissions = getBayesMissionsForModule('prob-m1');
  assert.equal(bayesMissions.length, 2);
  assert.equal(
    bayesMissions[0].check({ prevalencePct: 1, sensitivityPct: 95, falsePosPct: 5, posterior: 0.16, tpCount: 10, fpCount: 50 }),
    true
  );

  const sixPreset = IEEE754_PRESETS.find((p) => p.id === 'six')!;
  const sixChambers = formatIeeeHeroBreakdown(decodeIeee754Bits(sixPreset.bits32, 'f32'));
  assert.equal(sixChambers.signSymbol, '+');
  assert.equal(sixChambers.expBits.length, 8);
  assert.equal(sixChambers.topFracBits[0].weightLabel, '½');
  assert.equal(sixChambers.topFracBits[0].value, 1);
  assert.equal(sixChambers.significandLabel, '1.5');

  const {
    BINARY_FOUNDATION_MISSIONS,
    FRACTION_FOUNDATION_MISSIONS,
    HEX_FOUNDATION_MISSIONS,
    decodeBinaryFraction,
    decodeHexByte,
    decodeUint8Binary,
    resolveLessonChapterPlan,
    stepUint8,
    toggleFractionBit,
    toggleUint8Bit,
  } = await import('../../utils/math/foundationsEngine');

  const b13 = decodeUint8Binary(13);
  assert.equal(b13.groupedBinary, '0000 1101');
  assert.deepEqual(b13.activeWeights, [8, 4, 1]);
  assert.equal(toggleUint8Bit(5, 3), 13);
  assert.equal(stepUint8(7, 1), 8);
  assert.equal(BINARY_FOUNDATION_MISSIONS[0].check(5), true);
  assert.equal(BINARY_FOUNDATION_MISSIONS[1].check(13), true);
  assert.equal(BINARY_FOUNDATION_MISSIONS[2].check(8), true);

  const f075 = decodeBinaryFraction(toggleFractionBit(toggleFractionBit(0, 1), 2));
  assert.equal(f075.value, 0.75);
  assert.equal(FRACTION_FOUNDATION_MISSIONS[0].check(f075.mask), true);
  assert.equal(FRACTION_FOUNDATION_MISSIONS[1].check(0b000110), true);

  const hex4c = decodeHexByte(0x4c);
  assert.equal(hex4c.hexCode, '0x4C');
  assert.equal(hex4c.high.hexChar, '4');
  assert.equal(hex4c.low.hexChar, 'C');
  assert.equal(HEX_FOUNDATION_MISSIONS[0].check(0x0a), true);
  assert.equal(HEX_FOUNDATION_MISSIONS[1].check(0x0f), true);
  assert.equal(HEX_FOUNDATION_MISSIONS[2].check(0x4c), true);

  const ieeeSpec = getMathCourseSpec('ieee754');
  const ieeeSummary = computeModuleLessonSummary(ieeeSpec.modules[0], [], []);
  assert.equal(ieeeSummary.nextPracticeLabel, 'Start Problem 1');

  const ieeePlanFresh = resolveLessonChapterPlan({
    moduleId: ieeeSpec.modules[0].id,
    moduleNumber: 1,
    moduleTitle: ieeeSpec.modules[0].title,
    moduleShortTitle: ieeeSpec.modules[0].shortTitle,
    coreIdea: ieeeSpec.modules[0].summary,
    isIeee: true,
    doneCount: 0,
  });
  assert.equal(ieeePlanFresh.defaultChapterId, 'found-bits');
  assert.equal(ieeePlanFresh.chapters.length, 7);

  // Fresh IEEE Topic 1 opens on ground-zero Bits & Binary with zero premature jargon, zero chapter choices, and no Practice link
  const ieeeBitsHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: ieeeSummary.totalCount,
      nextPracticeLabel: ieeeSummary.nextPracticeLabel,
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeBitsHtml, /data-testid="math-topic-lesson-stage"/);
  assert.match(ieeeBitsHtml, /data-testid="lesson-anchor-goal"/);
  assert.match(ieeeBitsHtml, /data-testid="binary-foundations-lab"/);
  assert.match(ieeeBitsHtml, /data-testid="lesson-mission-prompt"/);
  assert.match(ieeeBitsHtml, /data-testid="lesson-next-chapter-btn"/);
  assert.match(ieeeBitsHtml, />Skip to Fractions</);
  assert.match(ieeeBitsHtml, /data-testid="topic-mode-lesson-tab"/);
  assert.match(ieeeBitsHtml, /data-testid="topic-mode-practice-tab"/);
  assert.doesNotMatch(ieeeBitsHtml, /data-testid="lesson-start-practice-btn"/);
  assert.doesNotMatch(ieeeBitsHtml, /data-testid="lesson-quiet-practice-link"/);
  assert.doesNotMatch(ieeeBitsHtml, /data-testid="lesson-chapter-found-hex"/);
  assert.doesNotMatch(ieeeBitsHtml, /Before 32-bit|First:/);
  assert.doesNotMatch(ieeeBitsHtml, /data-testid="hero-ieee754-stage"/);
  assert.doesNotMatch(ieeeBitsHtml, /id="math-answer-input"/);

  // Returning learner (doneCount > 0) gets chapter jump rail & Practice link
  const ieeeReturningHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 2,
      totalCount: 5,
      nextPracticeLabel: 'Continue Problem 3',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeReturningHtml, /data-testid="hero-ieee754-stage"/);
  assert.match(ieeeReturningHtml, /data-testid="lesson-chapter-found-bits"/);
  assert.match(ieeeReturningHtml, /data-testid="topic-mode-lesson-tab"/);
  assert.match(ieeeReturningHtml, /data-testid="topic-mode-practice-tab"/);
  assert.match(ieeeReturningHtml, /2\/5/);

  // Chapter 2 (Binary Fractions) & Chapter 3 (Hexadecimal)
  const ieeeFracHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'found-fractions',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeFracHtml, /data-testid="fraction-foundations-lab"/);
  assert.match(ieeeFracHtml, /Skip to /);

  const ieeeHexHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[1],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'found-hex',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeHexHtml, /data-testid="hex-foundations-lab"/);
  assert.match(ieeeHexHtml, /data-testid="lesson-anchor-goal"/);
  assert.match(ieeeHexHtml, /Skip to /);

  // Chapter 4 (32-Bit Float Stage)
  const ieeeLabHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'lab',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeLabHtml, /data-testid="hero-ieee754-stage"/);
  assert.match(ieeeLabHtml, /Skip to /);
  assert.doesNotMatch(ieeeLabHtml, /data-testid="lesson-start-practice-btn"/);

  // Chapter 5 (Formula Theater)
  const ieeeFormulaHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'formula',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeFormulaHtml, /data-testid="lesson-formula-theater"/);
  assert.match(ieeeFormulaHtml, /data-testid="lesson-active-variable"/);
  assert.match(ieeeFormulaHtml, />Continue</);
  assert.doesNotMatch(ieeeFormulaHtml, /data-testid="lesson-start-practice-btn"/);

  // Chapter 6 (Worked Example -> earned practice CTA appears here!)
  const ieeeExampleHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: ieeeSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'example',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(ieeeExampleHtml, /data-testid="lesson-worked-case"/);
  assert.match(ieeeExampleHtml, /data-testid="lesson-reveal-example-btn"/);
  assert.match(ieeeExampleHtml, /data-testid="lesson-load-worked-preset-btn"/);
  assert.match(ieeeExampleHtml, /data-testid="lesson-faded-check"/);
  assert.match(ieeeExampleHtml, /data-testid="lesson-start-practice-btn"/);

  // Ground-zero foundation engines for Probability, Linear Algebra, and Signals
  const {
    LA_COMBINE_MISSIONS,
    PROB_CHANCE_MISSIONS,
    PROB_COMBINE_MISSIONS,
    SNS_SHIFT_MISSIONS,
    computeMarbleChance,
    computeVectorCombination,
    computeWeatherOverlap,
    describeTimeTransform,
  } = await import('../../utils/math/courseFoundationLabs');
  const { buildMathGuideQuickPrompts } = await import('./mathWorkspaceDirectives');

  assert.equal(computeMarbleChance(5, 10).pct, 50);
  assert.equal(PROB_CHANCE_MISSIONS[0].check(5), true);
  assert.equal(computeWeatherOverlap(3).eitherCount, 11);
  assert.equal(PROB_COMBINE_MISSIONS[0].check({ filterMode: 'and', overlapCount: 3 }), true);
  assert.equal(computeVectorCombination(2, 1).hitTarget, true);
  assert.equal(LA_COMBINE_MISSIONS[0].check({ a: 1, b: 1 }), true);
  assert.equal(LA_COMBINE_MISSIONS[1].check({ a: 2, b: 1 }), true);
  assert.equal(describeTimeTransform(2, false).formulaText, 'x(t − 2)');
  assert.equal(SNS_SHIFT_MISSIONS[0].check({ shift: 2, reversed: false }), true);

  const lessonPrompts = buildMathGuideQuickPrompts(
    probSpec.modules[0],
    { kind: 'problem', problem: probSpec.modules[0].problems[0] },
    { isLessonView: true }
  );
  assert.equal(lessonPrompts[0].label, 'Explain this simply');

  // Probability Topic 1 opens from true ground-zero (Marbles Chance -> AND vs OR -> 100-Tile Conditioning)
  const probChanceHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: probSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(probChanceHtml, /data-testid="prob-chance-lab"/);
  assert.match(probChanceHtml, /Skip to /);
  assert.doesNotMatch(probChanceHtml, /Before Bayes/);
  assert.doesNotMatch(probChanceHtml, /data-testid="lesson-start-practice-btn"/);

  const probCombineHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: probSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'found-prob-combine',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(probCombineHtml, /data-testid="prob-combine-lab"/);

  const probPrimerHtml = renderHtml(
    React.createElement(MathTopicLessonStage, {
      module: probSpec.modules[0],
      doneCount: 0,
      totalCount: 5,
      nextPracticeLabel: 'Start Problem 1',
      initialChapter: 'found-primer',
      onBackToTopics: noop,
      onStartPractice: noop,
    })
  );
  assert.match(probPrimerHtml, /data-testid="prob-foundations-primer"/);
});

test('Phase 3: FOUNDATION_LAB_REGISTRY drives chapter order, mission flags, and single-hook MathFoundationsStage SSR cleanly', async () => {
  const {
    FOUNDATION_LAB_REGISTRY,
    getFoundationChaptersForModule,
    isMissionBackedFoundationChapter,
  } = await import('./foundationLabRegistry.tsx');
  const { MathFoundationsStage } = await import('./MathFoundationsStage.tsx');

  assert.ok(FOUNDATION_LAB_REGISTRY.length >= 9);
  assert.deepEqual(
    getFoundationChaptersForModule('mp-m2').map((c) => c.id),
    ['found-mp-bitmask']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('ieee-m1').map((c) => c.id),
    ['found-bits', 'found-fractions', 'found-sci2', 'found-normal-bias']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('ieee-m2').map((c) => c.id),
    ['found-hex']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('prob-m1').map((c) => c.id),
    ['found-prob-chance', 'found-prob-combine', 'found-primer']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('la-m1').map((c) => c.id),
    ['found-primer', 'found-la-combine']
  );
  assert.deepEqual(
    getFoundationChaptersForModule('sns-m1').map((c) => c.id),
    ['found-primer', 'found-sns-shift']
  );

  assert.equal(isMissionBackedFoundationChapter('found-primer'), false);
  assert.equal(isMissionBackedFoundationChapter('lab'), false);

  for (const entry of FOUNDATION_LAB_REGISTRY) {
    assert.equal(isMissionBackedFoundationChapter(entry.id), true);
    const html = renderHtml(
      React.createElement(MathFoundationsStage, {
        moduleId: entry.moduleId,
        chapterId: entry.id,
        onChapterComplete: noop,
      })
    );
    assert.ok(html.length > 100, `Expected non-empty SSR render for foundation lab "${entry.id}"`);
  }
});

test('NormalBiasFoundationsLab hides ConceptSequenceRunner footer bar to avoid duplicate discovery bar', async () => {
  const {
    NormalBiasFoundationsLab,
    INITIAL_NORMAL_BIAS_STATE,
    NORMAL_BIAS_FOUNDATION_MISSIONS,
  } = await import('./NormalBiasFoundationsLab');

  const html = renderHtml(
    React.createElement(NormalBiasFoundationsLab, {
      moduleId: 'ieee-m1',
      ctrl: {
        value: INITIAL_NORMAL_BIAS_STATE,
        missionIdx: 0,
        missionSolved: false,
        allComplete: false,
        totalMissions: NORMAL_BIAS_FOUNDATION_MISSIONS.length,
        prompt: NORMAL_BIAS_FOUNDATION_MISSIONS[0].prompt,
        ahaText: NORMAL_BIAS_FOUNDATION_MISSIONS[0].ahaText,
        activeRevealValue: NORMAL_BIAS_FOUNDATION_MISSIONS[0].revealValue,
        endlessMode: false,
        endlessStreak: 0,
        canStartEndless: false,
        onChange: noop,
        onReveal: noop,
        onAdvance: noop,
        onReplay: noop,
        onStartEndless: noop,
      },
    })
  );

  assert.match(html, /data-testid="normal-bias-foundations-lab"/);
  assert.match(html, /data-testid="concept-sequence-runner"/);
  assert.doesNotMatch(html, /data-testid="concept-stage-next-btn"/);
  assert.doesNotMatch(html, /data-testid="concept-stage-prev-btn"/);
  assert.doesNotMatch(html, /data-testid="concept-stage-guidance"/);
});

test('BinarySciFoundationsLab full stage omits duplicate Bias +127 panel (owned by Normal & Bias)', async () => {
  const { BinarySciFoundationsLab } = await import('./BinarySciFoundationsLab');
  const html = renderHtml(
    React.createElement(BinarySciFoundationsLab, {
      value: { fracMask: 4, exp: -2, slideStep: 2 },
      progressiveStage: 'full',
      onChange: noop,
    })
  );

  assert.match(html, /data-testid="binary-sci-foundations-lab"/);
  assert.match(html, /Step 2 of 2 · Scaling \(1\.fff\)₂ by Powers of 2/);
  assert.match(html, /data-testid="sci2-exp-inc"/);
  assert.match(html, /data-testid="sci2-exp-dec"/);
  assert.doesNotMatch(html, /Why We Add \+127/);
  assert.doesNotMatch(html, /data-testid="sci2-stage2-bias"/);
  assert.doesNotMatch(html, /data-testid="sci2-bias-readout"/);
});

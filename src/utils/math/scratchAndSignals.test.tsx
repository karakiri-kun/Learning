import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderHtml } from '../../testUtils/ssrRender.ts';

test('Math Scratch Engine Phase 1: multi-line variables, ans, $1 refs, CDFs, complex phasors, and SSR render', async () => {
  const { evaluateScratchSheet } = await import('./scratch/scratchCalcEngine.ts');
  const { makeScratchKey, loadScratchDoc } = await import('./scratch/scratchStorage.ts');
  const { MathScratchEngine } = await import('../../components/math/scratch/MathScratchEngine.tsx');

  const probLines = evaluateScratchSheet(
    [
      '# Binomial + Poisson CDF check',
      'p = 0.25',
      'q = 1 - p',
      'binom_cdf(2, 5, p)',
      '1 - ans',
      '$2 + $3',
      'poisson_cdf(0, 2)',
      'geom_cdf(2, 0.5)',
    ].join('\n'),
    { isProbability: true }
  );
  assert.equal(probLines[0].status, 'comment');
  assert.equal(probLines[1].displayValue, '0.25');
  assert.equal(probLines[2].displayValue, '0.75');
  assert.equal(probLines[3].status, 'ok');
  assert.ok(Math.abs(Number(probLines[3].pasteValue) - 0.896484375) < 1e-4);
  assert.ok(Math.abs(Number(probLines[4].pasteValue) - (1 - 0.896484375)) < 1e-4);
  assert.equal(probLines[5].displayValue, '1');
  assert.ok(Math.abs(Number(probLines[6].pasteValue) - Math.exp(-2)) < 1e-4);
  assert.equal(probLines[7].displayValue, '0.75');

  const sigLines = evaluateScratchSheet('z1 = 3 + 4j\nz1 * 2', { isProbability: false });
  assert.equal(sigLines[0].status, 'ok');
  assert.equal(sigLines[1].status, 'ok');
  assert.match(sigLines[1].displayValue ?? '', /6\s*\+\s*8j/);

  const ieeeLines = evaluateScratchSheet('bias(8) - 2', { courseId: 'ieee754' });
  assert.equal(ieeeLines[0].status, 'ok');
  assert.equal(ieeeLines[0].displayValue, '125');
  assert.equal(ieeeLines[0].secondaryDisplay, '0x7D · 0b1111101');

  assert.equal(makeScratchKey('probability', 'prob-m1-p1'), 'probability:prob-m1-p1');
  assert.equal(makeScratchKey('probability', null), 'probability:__global__');
  assert.equal(loadScratchDoc('probability', 'prob-m1-p1').calcText, '');

  const html = renderHtml(
    React.createElement(MathScratchEngine, {
      courseId: 'probability',
      activeItemId: 'prob-m1-p1',
      onUseResult: () => {},
    })
  );
  assert.match(html, /math-scratchpad/);
  assert.match(html, /math-scratchpad-input/);
  assert.match(html, /scratch-scope-problem/);
  assert.match(html, /scratch-calc-keypad/);
  assert.match(html, /Use in Answer/);

  const ieeeHtml = renderHtml(
    React.createElement(MathScratchEngine, {
      courseId: 'ieee754',
      activeItemId: 'ieee-m1-p1',
      onUseResult: () => {},
    })
  );
  assert.match(ieeeHtml, /\+ Bias B/);
  assert.doesNotMatch(ieeeHtml, /Phasor Sum/);
});

test('Math Scratch Engine Phase 2: ScratchLatexNotepad normalizes bare LaTeX, renders live KaTeX preview, and respects noHintsMode', async () => {
  const { normalizeScratchLatexLine, ScratchLatexNotepad } = await import(
    '../../components/math/scratch/ScratchLatexNotepad.tsx'
  );

  assert.equal(normalizeScratchLatexLine('\\frac{1}{2}'), '$\\frac{1}{2}$');
  assert.equal(normalizeScratchLatexLine('Already $x^2$ wrapped'), 'Already $x^2$ wrapped');
  assert.equal(normalizeScratchLatexLine('Plain note'), 'Plain note');

  const html = renderHtml(
    React.createElement(ScratchLatexNotepad, {
      courseId: 'probability',
      notesText: 'Step 1: $\\frac{P(B\\mid A)P(A)}{P(B)}$\n\\int_0^1 2x dx = 1',
      noHintsMode: false,
      onChangeNotes: () => {},
    })
  );
  assert.match(html, /scratch-latex-notepad/);
  assert.match(html, /scratch-check-step-0/);
  assert.match(html, /Check Step/);

  const examHtml = renderHtml(
    React.createElement(ScratchLatexNotepad, {
      courseId: 'probability',
      notesText: '\\frac{1}{2}',
      noHintsMode: true,
      onChangeNotes: () => {},
    })
  );
  assert.ok(!examHtml.includes('scratch-check-step-0'), 'Check Step must be hidden during noHintsMode');
});

test('Math Scratch Engine Phase 3: Joint PMF moments/independence, Matrix power/det/inv, Markov stationary vector, and ScratchTablesLab SSR', async () => {
  const {
    analyzeJointPmfTable,
    matrixDeterminant,
    matrixInverse,
    matrixPower,
    solveMarkovStationary,
  } = await import('./scratch/scratchTablesEngine.ts');
  const { ScratchTablesLab } = await import('../../components/math/scratch/ScratchTablesLab.tsx');

  // Joint PMF: independent Bernoulli(0.5) x Bernoulli(0.5)
  const indep = analyzeJointPmfTable([0, 1], [0, 1], [
    [0.25, 0.25],
    [0.25, 0.25],
  ]);
  assert.equal(indep.isNormalized, true);
  assert.equal(indep.isIndependent, true);
  assert.ok(Math.abs(indep.meanX - 0.5) < 1e-6);
  assert.ok(Math.abs(indep.varX - 0.25) < 1e-6);
  assert.ok(Math.abs(indep.covXY) < 1e-6);

  // Matrix & Markov: P = [[0.7, 0.3], [0.4, 0.6]] -> det = 0.3, pi = [4/7, 3/7]
  const P = [
    [0.7, 0.3],
    [0.4, 0.6],
  ];
  assert.ok(Math.abs(matrixDeterminant(P) - 0.3) < 1e-9);
  const P2 = matrixPower(P, 2);
  assert.ok(Math.abs(P2[0][0] - 0.61) < 1e-9);
  const inv = matrixInverse(P);
  assert.ok(inv !== null && Math.abs(inv[0][0] - 2) < 1e-9);
  const st = solveMarkovStationary(P);
  assert.equal(st.ok, true);
  if (st.ok) {
    assert.ok(Math.abs(st.pi[0] - 4 / 7) < 1e-6);
    assert.ok(Math.abs(st.pi[1] - 3 / 7) < 1e-6);
  }

  const html = renderHtml(React.createElement(ScratchTablesLab, { onUseResult: () => {} }));
  assert.match(html, /scratch-tables-lab/);
  assert.match(html, /Valid Joint PMF/);
  assert.match(html, /Cov\(X,Y\)/);
});

test('Math Scratch Engine Phase 4: Bayes Tree math, SVG diagram SSR, and Freehand Sketch canvas SSR', async () => {
  const { evaluateBayesTree } = await import('./scratch/bayesTreeMath.ts');
  const { ScratchDiagramsLab } = await import('../../components/math/scratch/ScratchDiagramsLab.tsx');
  const { ScratchFreehandCanvas } = await import('../../components/math/scratch/ScratchFreehandCanvas.tsx');

  const res = evaluateBayesTree([
    { label: 'D', priorStr: '0.01', likelihoodStr: '0.95' },
    { label: 'Dc', priorStr: '0.99', likelihoodStr: '0.05' },
  ]);
  assert.equal(res.priorsNormalized, true);
  assert.ok(Math.abs(res.totalProbB - 0.059) < 1e-6);
  assert.ok(res.branches[0].posteriorGivenB !== null);
  assert.ok(Math.abs(res.branches[0].posteriorGivenB! - 0.0095 / 0.059) < 1e-6);

  const diagHtml = renderHtml(React.createElement(ScratchDiagramsLab, { onUseResult: () => {} }));
  assert.match(diagHtml, /scratch-diagrams-lab/);
  assert.match(diagHtml, /Bayes Tree/);
  assert.match(diagHtml, /P\(D\|B\)/);

  const canvasHtml = renderHtml(React.createElement(ScratchFreehandCanvas));
  assert.match(canvasHtml, /scratch-freehand-canvas/);
  assert.match(canvasHtml, /<canvas/);
});

test('Signals Phase 1: db/mag/phase_deg/db2mag/alias/twiddle evaluators, unit-suffix verifier & no σ² bleed-over, DFT/Conv/ROC engine & SSR', async () => {
  const { evaluateScratchSheet } = await import('./scratch/scratchCalcEngine.ts');
  const { verifyMathProblemAnswer, stripTrailingUnitSuffix } = await import('./mathAnswerVerifier.ts');
  const {
    computeDft,
    computeLinearConvolution,
    computeCircularConvolution,
    analyzeRocPlane,
  } = await import('./scratch/signalsScratchEngine.ts');
  const { ScratchTablesLab } = await import('../../components/math/scratch/ScratchTablesLab.tsx');
  const { ScratchDiagramsLab } = await import('../../components/math/scratch/ScratchDiagramsLab.tsx');

  // 1) Signals Scratch Calc functions on complex variables and real inputs
  const calcLines = evaluateScratchSheet(
    [
      'H = 1 / (1 + 1j)',
      'db(H)',
      'mag(H)',
      'phase_deg(H)',
      'db2mag(-6.0206)',
      'alias(700, 1000)',
      'twiddle(4, 1)',
    ].join('\n'),
    { isProbability: false }
  );
  assert.equal(calcLines[0].status, 'ok');
  assert.ok(Math.abs(Number(calcLines[1].pasteValue) - (-3.0103)) < 1e-3);
  assert.equal(calcLines[1].secondaryDisplay, undefined); // scalar dB has no noisy polar angle
  assert.ok(Math.abs(Number(calcLines[2].pasteValue) - Math.SQRT1_2) < 1e-4);
  assert.ok(Math.abs(Number(calcLines[3].pasteValue) - (-45)) < 1e-4);
  assert.ok(Math.abs(Number(calcLines[4].pasteValue) - 0.5) < 1e-3);
  assert.equal(calcLines[5].displayValue, '300');
  assert.equal(calcLines[6].displayValue, '-j');

  // 2) Unit suffix stripping & no false σ² Probability bleed-over on Signals problems
  assert.equal(stripTrailingUnitSuffix('-3.01 dB').cleaned, '-3.01');
  assert.equal(stripTrailingUnitSuffix('45°').cleaned, '45');
  assert.equal(stripTrailingUnitSuffix('2.5 kHz').cleaned, '2.5');
  assert.equal(stripTrailingUnitSuffix('1.5 rad/s').cleaned, '1.5');

  const { SIGNALS_CRAM_PACK } = await import('../../data/courses/mathCramPacks.ts');
  const realSnsProblem = SIGNALS_CRAM_PACK.modules
    .flatMap((m) => m.problems)
    .find((p) => p.id === 'sns-m9-p3') ?? SIGNALS_CRAM_PACK.modules[0].problems[0];
  const snsProblem = {
    ...realSnsProblem,
    id: 'sns-m9-p3',
    answerSpec: {
      kind: 'numeric' as const,
      expected: Math.SQRT1_2,
      tolerance: 0.01,
      canonicalDisplay: '0.7071',
      scale: 'plain' as const,
    },
  };
  const passWithUnit = verifyMathProblemAnswer(
    {
      ...snsProblem,
      answerSpec: { ...snsProblem.answerSpec, expected: -3.01, canonicalDisplay: '-3.01 dB' },
    },
    '-3.01 dB'
  );
  assert.equal(passWithUnit.passed, true);

  const sqMiss = verifyMathProblemAnswer(snsProblem, '0.5');
  assert.equal(sqMiss.passed, false);
  assert.ok(!/variance|σ²/i.test(sqMiss.feedback), 'Signals problem must never show Probability variance bleed-over');
  assert.match(sqMiss.feedback, /\|H\|²|squared magnitude/i);

  // 3) DFT Parseval + Linear vs Circular Conv + ROC stability checker
  const dft = computeDft([1, 2, 3, 4]);
  assert.ok(Math.abs(dft.bins[0].re - 10) < 1e-9);
  assert.ok(Math.abs(dft.bins[1].re - (-2)) < 1e-9);
  assert.ok(Math.abs(dft.bins[1].im - 2) < 1e-9);
  assert.ok(Math.abs(dft.timeEnergy - dft.freqEnergyNormalized) < 1e-9);

  assert.deepEqual(computeLinearConvolution([1, 2, 1], [1, -1, 2]), [1, 1, 1, 3, 2]);
  assert.deepEqual(computeCircularConvolution([1, 2, 1], [1, -1, 2], 4), [3, 1, 1, 3]);
  assert.deepEqual(computeCircularConvolution([1, 2, 1], [1, -1, 2], 5), [1, 1, 1, 3, 2]);

  const zStripStable = analyzeRocPlane({ plane: 'z', rocMode: 'strip', pole1: 0.5, pole2: 2 });
  assert.equal(zStripStable.valid, true);
  assert.equal(zStripStable.isStable, true);
  assert.equal(zStripStable.isCausal, false);
  assert.match(zStripStable.rocText, /0\.5 < \|z\| < 2/);

  const sCausalUnstable = analyzeRocPlane({ plane: 's', rocMode: 'causal', pole1: -1, pole2: 0.5 });
  assert.equal(sCausalUnstable.isStable, false);
  assert.equal(sCausalUnstable.isCausal, true);

  // 4) Signals ScratchTablesLab & ScratchDiagramsLab courseId routing SSR
  const sigTablesHtml = renderHtml(
    React.createElement(ScratchTablesLab, { courseId: 'signals-systems', onUseResult: () => {} })
  );
  assert.match(sigTablesHtml, /signals-tables-lab/);
  assert.match(sigTablesHtml, /N-pt DFT/);
  assert.ok(!sigTablesHtml.includes('Joint PMF'));

  const sigDiagHtml = renderHtml(
    React.createElement(ScratchDiagramsLab, { courseId: 'signals-systems', onUseResult: () => {} })
  );
  assert.match(sigDiagHtml, /signals-roc-lab/);
  assert.match(sigDiagHtml, /s\/z ROC Plane/);
  assert.ok(!sigDiagHtml.includes('Bayes Tree'));
});

test('Signals Phase 2: 18-item Blitz, Stage 5 trap labels, FFT/sinc consistency, commonMistakes, and Cram visualizer tabs', async () => {
  const { SIGNALS_CRAM_STAGES } = await import('../../data/courses/signals/cramData.ts');
  const { SIGNALS_BLITZ_ITEMS, SIGNALS_GUIDED_STAGE_LESSONS } = await import(
    '../../data/courses/signals/cramLessonsData.ts'
  );
  const { ALL_SIGNALS_PROBLEMS } = await import('../../data/courses/signals/index.ts');
  const { verifyMathProblemAnswer } = await import('./mathAnswerVerifier.ts');
  const { ProbabilityGuidedStageLesson } = await import('../../components/math/ProbabilityGuidedStageLesson.tsx');

  // 1) 18 unique Blitz items with valid choices and unnormalized sinc in blitz-6
  assert.equal(SIGNALS_BLITZ_ITEMS.length, 18);
  const ids = new Set(SIGNALS_BLITZ_ITEMS.map((b) => b.id));
  assert.equal(ids.size, 18);
  for (const item of SIGNALS_BLITZ_ITEMS) {
    assert.ok(item.choices.includes(item.correctModel), `${item.id} must include correctModel in choices`);
  }
  const blitz6 = SIGNALS_BLITZ_ITEMS.find((b) => b.id === 'sns-blitz-6')!;
  assert.match(blitz6.formulaFallback, /sinc\(ωT \/ 2\)/);

  // 2) Stage 5 trap labels fixed & FFT 204.8x consistent
  const stage5Labels = SIGNALS_CRAM_STAGES[4].anchors.map((a) => a.label).join(' | ');
  assert.match(stage5Labels, /Bilateral Z-Transform ROC Ambiguity/);
  assert.match(stage5Labels, /Aliasing vs\. 24-Bit Quantization Noise/);
  assert.match(stage5Labels, /Impulse Sifting vs\. Time-Shifting/);

  const s4Tokens = SIGNALS_GUIDED_STAGE_LESSONS['sns-cram-s4'].decoderTokens.map((t) => t.examTrap).join(' ');
  assert.match(s4Tokens, /204\.8×/);
  assert.ok(!s4Tokens.includes('102×'));

  // 3) All 3 previously unmounted visualizers are wired into Cram Stages 3-4
  const mountedVis = new Set<string>();
  for (const lesson of Object.values(SIGNALS_GUIDED_STAGE_LESSONS)) {
    mountedVis.add(lesson.visualizerKind);
    lesson.visualizerTabs?.forEach((t) => mountedVis.add(t.kind));
  }
  assert.ok(mountedVis.has('sns-adc-sampling'));
  assert.ok(mountedVis.has('sns-laplace-splane'));
  assert.ok(mountedVis.has('sns-ctft-sinc'));

  const s3Html = renderHtml(
    React.createElement(ProbabilityGuidedStageLesson, {
      stage: SIGNALS_CRAM_STAGES[2],
      lesson: SIGNALS_GUIDED_STAGE_LESSONS['sns-cram-s3'],
      firstAnchor: null,
      firstTrap: null,
      onBack: () => {},
      onLaunchAnchor: () => {},
      onLaunchTrap: () => {},
      onLaunchMock: () => {},
    })
  );
  assert.match(s3Html, /guided-lesson-visualizer-tabs/);
  assert.match(s3Html, /Nyquist &amp; ADC/);
  assert.match(s3Html, /Laplace s-Plane/);

  // 4) commonMistakes fire accurately on high-trap Signals problems
  const pFftSpeedup = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m11-p3')!;
  const speedupMistake = verifyMathProblemAnswer(pFftSpeedup, '102.4');
  assert.equal(speedupMistake.passed, false);
  assert.equal(speedupMistake.errorCode, 'common-trap');
  assert.match(speedupMistake.feedback, /204\.8×/);

  const pFftLen = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m11-p5')!;
  const lenMistake = verifyMathProblemAnswer(pFftLen, '128');
  assert.equal(lenMistake.passed, false);
  assert.equal(lenMistake.errorCode, 'common-trap');
  assert.match(lenMistake.feedback, /64-point FFT/);
});

test('Signals Phase 3: s-plane Strip & z-plane Annular ROC, Log-Frequency Asymptotic Bode math & SSR', async () => {
  const { evaluateSPlaneSystem, evaluateZPlaneSystem } = await import(
    '../visualizers/signalsDspMath.ts'
  );
  const { evaluateAsymptoticBode } = await import('../visualizers/bodeSketchMath.ts');
  const { DraggablePoleZeroBode } = await import(
    '../../components/visualizers/DraggablePoleZeroBode.tsx'
  );
  const { SignalsVisualizerBundle } = await import(
    '../../components/visualizers/SignalsVisualizerBundle.tsx'
  );

  // 1) z-plane annular ROC & s-plane strip ROC stability
  const zAnnStable = evaluateZPlaneSystem({
    radius: 0.6,
    angleDeg: 45,
    causal: false,
    zeroMode: 'none',
    rocMode: 'annular',
    outerRadius: 1.4,
  });
  assert.equal(zAnnStable.isBiboStable, true);
  assert.equal(zAnnStable.rocLabel, '0.60 < |z| < 1.40');

  const zAnnUnstable = evaluateZPlaneSystem({
    radius: 0.4,
    angleDeg: 45,
    causal: false,
    zeroMode: 'none',
    rocMode: 'annular',
    outerRadius: 0.85,
  });
  assert.equal(zAnnUnstable.isBiboStable, false);

  const sStripStable = evaluateSPlaneSystem({
    sigma0: -1.2,
    omega0: 2,
    rocMode: 'strip',
    secondSigma: 0.8,
  });
  assert.equal(sStripStable.isBiboStable, true);
  assert.equal(sStripStable.rocLabel, '-1.20 < Re(s) < 0.80');

  // 2) DraggablePoleZeroBode SSR exposes ROC mode buttons
  const zHtml = renderHtml(React.createElement(DraggablePoleZeroBode, { domain: 'z' }));
  assert.match(zHtml, /zplane-roc-annular/);
  const sHtml = renderHtml(React.createElement(DraggablePoleZeroBode, { domain: 's' }));
  assert.match(sHtml, /splane-roc-strip/);

  // 3) True Log-Frequency Asymptotic Bode math
  const rcBode = evaluateAsymptoticBode({
    gainDb: 0,
    originOrder: 0,
    hasRealPole: true,
    realPoleOmega: 10,
    hasRealZero: false,
    realZeroOmega: 1,
    hasSecondOrder: false,
    omegaN: 20,
    zeta: 0.5,
  });
  assert.equal(rcBode.highFreqSlopeDbPerDec, -20);
  assert.ok(rcBode.cutoff3DbOmega !== null && Math.abs(rcBode.cutoff3DbOmega - 10) < 0.3);
  assert.ok(rcBode.phaseAtCutoffDeg !== null && Math.abs(rcBode.phaseAtCutoffDeg - (-45)) < 1.5);

  const rlcBode = evaluateAsymptoticBode({
    gainDb: 0,
    originOrder: 0,
    hasRealPole: false,
    realPoleOmega: 10,
    hasRealZero: false,
    realZeroOmega: 1,
    hasSecondOrder: true,
    omegaN: 20,
    zeta: 0.25,
  });
  assert.equal(rlcBode.highFreqSlopeDbPerDec, -40);
  assert.ok(rlcBode.resonantPeakDb !== null && rlcBode.resonantPeakDb > 6);

  // 4) SignalsVisualizerBundle defaults to Harmonics on sns-fourier-filter and opens AsymptoticBodeLab on Bode problems
  const bundleHtml = renderHtml(
    React.createElement(SignalsVisualizerBundle, { kind: 'sns-fourier-filter' })
  );
  assert.match(bundleHtml, /sns-m9-tab-bode/);
  assert.match(bundleHtml, /sns-m9-tab-harmonics/);
  const bodeBundleHtml = renderHtml(
    React.createElement(SignalsVisualizerBundle, {
      kind: 'sns-fourier-filter',
      activeProblem: {
        id: 'sns-m9-bode-test',
        moduleId: 'sns-m9',
        stepNumber: 1,
        title: 'RC Bode Cutoff',
        category: 'guided',
        prompt: 'Find the Bode magnitude slope in dB/decade above the cutoff frequency.',
        formulaHint: '20 log10 |H|',
        inputLabel: 'Slope',
        inputPlaceholder: '-20',
        answerSpec: { kind: 'numeric', expected: -20, tolerance: 0.1, canonicalDisplay: '-20' },
        derivationSteps: ['First-order pole rolls off at -20 dB/decade.'],
        takeaway: '-20 dB/decade per pole.',
      },
    })
  );
  assert.match(bodeBundleHtml, /asymptotic-bode-lab/);
});

test('Signals Phase 4: Spectral-Replica ADC, Window/Zero-Pad DFT/FFT SSR, and FVT RHP / Folding / Parseval / AM / Direct Form I-II items', async () => {
  const { AdcSamplingVisualizer } = await import('../../components/math/SignalsCoreVisualizers.tsx');
  const { DftFftVisualizer } = await import('../../components/math/SignalsTransformVisualizers.tsx');
  const { ALL_SIGNALS_PROBLEMS, ALL_SIGNALS_TRAPS } = await import('../../data/courses/signals/index.ts');
  const { verifyMathProblemAnswer } = await import('./mathAnswerVerifier.ts');

  // 1) Upgraded visualizers render new mode tabs cleanly
  const adcHtml = renderHtml(React.createElement(AdcSamplingVisualizer));
  assert.match(adcHtml, /adc-tab-replicas/);
  assert.match(adcHtml, /Spectral Replicas/);

  const dftHtml = renderHtml(React.createElement(DftFftVisualizer));
  assert.match(dftHtml, /dft-tab-leakage/);
  assert.match(dftHtml, /Window &amp; Zero-Pad/);

  // 2) New high-yield traps exist and are valid
  const directFormTrap = ALL_SIGNALS_TRAPS.find((t) => t.id === 'sns-m3-t3');
  const fvtRhpTrap = ALL_SIGNALS_TRAPS.find((t) => t.id === 'sns-m7-t3');
  assert.ok(directFormTrap, 'sns-m3-t3 Direct Form I/II trap must exist');
  assert.ok(fvtRhpTrap, 'sns-m7-t3 FVT RHP pole trap must exist');

  // 3) New high-yield problems pass with unit suffixes and catch commonMistakes
  const pFold = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m6-p4')!;
  assert.equal(verifyMathProblemAnswer(pFold, '300 Hz').passed, true);
  assert.equal(verifyMathProblemAnswer(pFold, '700').errorCode, 'common-trap');

  const pParseval = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m9-p5')!;
  assert.equal(verifyMathProblemAnswer(pParseval, '9').passed, true);
  assert.equal(verifyMathProblemAnswer(pParseval, '6.5').errorCode, 'common-trap');

  const pAm = ALL_SIGNALS_PROBLEMS.find((p) => p.id === 'sns-m10-p4')!;
  assert.equal(verifyMathProblemAnswer(pAm, '104 kHz').passed, true);
  assert.equal(verifyMathProblemAnswer(pAm, '96').errorCode, 'common-trap');
});

test('Phase 2 Calculator Shift-Block & Smart-Parentheses: mathInputEditor, bitwise/cbrt/hypot evaluator, EL3012 hex readout & SSR', async () => {
  const { applyMathEdit } = await import('./mathInputEditor.ts');
  const { evaluateMathExpression } = await import('./safeMathEvaluator.ts');
  const { evaluateScratchSheet } = await import('./scratch/scratchCalcEngine.ts');
  const { ScratchCalculatorTab } = await import('../../components/math/scratch/ScratchCalculatorTab.tsx');
  const { MathExpressionInput } = await import('../../components/math/MathExpressionInput.tsx');

  // 1) Smart wrap & fraction & backspace & CE/AC
  const wrapped = applyMathEdit('3 + 4', 0, 5, { kind: 'wrap', open: '(', close: ')' });
  assert.equal(wrapped.value, '(3 + 4)');
  assert.equal(wrapped.nextStart, 7);

  const emptyParens = applyMathEdit('2*', 2, 2, { kind: 'wrap', open: '(', close: ')' });
  assert.equal(emptyParens.value, '2*()');
  assert.equal(emptyParens.nextStart, 3);

  const deletedPair = applyMathEdit('2*()', 3, 3, { kind: 'backspace' });
  assert.equal(deletedPair.value, '2*');

  const fracSel = applyMathEdit('a + b', 0, 5, { kind: 'fraction' });
  assert.equal(fracSel.value, '(a + b)/');

  const clearLine = applyMathEdit('x = 2\ny = 9', 8, 8, { kind: 'clear-line' });
  assert.equal(clearLine.value, 'x = 2\n');

  // 2) Evaluator bitwise shifts, bitand/bitor, cbrt, hypot + EL3012 0x/0b readout
  const shlRes = evaluateMathExpression('(1 << 2) + (1 << 5)');
  assert.equal(shlRes.ok && shlRes.value, 36);
  const shrRes = evaluateMathExpression('64 >> 2');
  assert.equal(shrRes.ok && shrRes.value, 16);
  const bitRes = evaluateMathExpression('bitor(4, 32) + bitand(0x0F, 0x3A) + cbrt(27) + hypot(3, 4)');
  assert.equal(bitRes.ok && bitRes.value, 36 + 10 + 3 + 5);

  const mpSheet = evaluateScratchSheet('1 << 5', { courseId: 'microprocessor' });
  assert.equal(mpSheet[0].status, 'ok');
  assert.equal(mpSheet[0].displayValue, '32');
  assert.match(mpSheet[0].secondaryDisplay ?? '', /0x20.*0b100000/);

  // 3) SSR render of dual-layer keypad & MathExpressionInput symbol bar
  const calcHtml = renderHtml(
    React.createElement(ScratchCalculatorTab, {
      courseId: 'microprocessor',
      calcText: '1 << 5',
      onChangeCalcText: () => {},
    })
  );
  assert.match(calcHtml, /calc-key-shift/);
  assert.match(calcHtml, /calc-key-parens/);
  assert.match(calcHtml, /calc-key-frac/);

  const inputHtml = renderHtml(
    React.createElement(MathExpressionInput, {
      value: '(3+4)/2',
      onChange: () => {},
    })
  );
  assert.match(inputHtml, /math-expression-symbol-bar/);
});

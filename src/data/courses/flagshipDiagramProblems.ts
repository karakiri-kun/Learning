import type { MathProblem } from '../../types/course.ts';
import {
  evaluateDirectForm2Impulse,
  evaluateKktBlockAssembly,
  evaluatePoleZeroMagnitude,
} from '../../utils/math/signalFlowEvaluator.ts';

/**
 * Phase 4 Flagship Structural Diagram Labs (`kind: 'diagram'`):
 * - Signals Direct Form II Canonical Block Diagram (`sns-m3-p4`)
 * - Signals z-Plane Conjugate Pole-Zero Resonator Design (`sns-m4-p4`)
 * - Linear Algebra KKT Block-Matrix Assembly (`la-m10-p5`)
 */
export const SNS_M3_DIRECT_FORM_2_DIAGRAM: MathProblem = {
  id: 'sns-m3-p4',
  moduleId: 'sns-m3',
  stepNumber: 4,
  title: 'Diagram Lab: Canonical Direct Form II Block Diagram',
  category: 'case-study',
  caseStudyTitle: 'Minimum-Delay Realization of H(z)',
  prompt:
    'Realize the 2nd-order filter H(z) = (1 + 0.5 z⁻¹) / (1 − 0.8 z⁻¹ + 0.15 z⁻²) in canonical Direct Form II using the minimum number of unit-delay elements (z⁻¹) and zero delay-free algebraic loops. Remember that feedback taps enter with the NEGATED denominator sign (−a₁, −a₂)!',
  givenBullets: [
    'Target transfer function: H(z) = (1 + 0.5 z⁻¹) / (1 − 0.8 z⁻¹ + 0.15 z⁻²)',
    'Difference equation: w[n] = x[n] + 0.8 w[n−1] − 0.15 w[n−2],  y[n] = w[n] + 0.5 w[n−1]',
    'Canonical Direct Form II shares one delay spine, needing only max(M, N) = 2 unit delays',
  ],
  formulaHint: 'Match denominator a₁ = −0.8, a₂ = +0.15 (feedback gains +0.8, −0.15) and numerator b₀ = 1, b₁ = 0.5 with 2 delays.',
  inputLabel: 'Configure your Direct Form II signal-flow diagram',
  inputPlaceholder: 'Use the Direct Form II Signal-Flow Builder',
  answerSpec: {
    kind: 'diagram',
    diagramType: 'direct-form-2',
    params: [
      { id: 'delayCount', kind: 'number', label: 'Unit Delay Blocks (z⁻¹)', unit: 'delays', min: 1, max: 4, step: 1, defaultValue: 3 },
      { id: 'a1', kind: 'number', label: 'Denominator Coeff a₁ (in 1 + a₁z⁻¹ + a₂z⁻²)', min: -1.5, max: 1.5, step: 0.1, defaultValue: 0.8 },
      { id: 'a2', kind: 'number', label: 'Denominator Coeff a₂', min: -1.0, max: 1.0, step: 0.05, defaultValue: -0.15 },
      { id: 'b0', kind: 'number', label: 'Feedforward Tap b₀', min: 0, max: 2, step: 0.5, defaultValue: 1 },
      { id: 'b1', kind: 'number', label: 'Feedforward Tap b₁', min: -1, max: 1.5, step: 0.1, defaultValue: 0.0 },
      { id: 'hasDelayFreeLoop', kind: 'boolean', label: 'Delay-Free Algebraic Loop Present?', trueLabel: 'Yes (Invalid)', falseLabel: 'No (Realizable)', defaultValue: true },
    ],
    evaluate: (values) => {
      const delayCount = Math.trunc(Number(values.delayCount ?? 3));
      const a1 = Number(values.a1 ?? 0.8);
      const a2 = Number(values.a2 ?? -0.15);
      const b0 = Number(values.b0 ?? 1);
      const b1 = Number(values.b1 ?? 0);
      const hasLoop = Boolean(values.hasDelayFreeLoop);

      const hStudent = evaluateDirectForm2Impulse({ b0, b1, b2: 0, a1, a2 }, 16);
      const hTarget = evaluateDirectForm2Impulse({ b0: 1, b1: 0.5, b2: 0, a1: -0.8, a2: 0.15 }, 16);
      const maxErr = hStudent.reduce((acc, v, i) => Math.max(acc, Math.abs(v - hTarget[i])), 0);

      return {
        impulseSamples: hStudent,
        metrics: [
          { label: 'h[0], h[1], h[2]', value: `${hStudent[0].toFixed(2)}, ${hStudent[1].toFixed(2)}, ${hStudent[2].toFixed(2)}`, tone: 'accent' },
          { label: 'Impulse Error L∞', value: maxErr.toFixed(3), tone: maxErr > 0.02 ? 'warn' : 'accent' },
          { label: 'Delay Budget', value: `${delayCount} z⁻¹ blocks`, tone: delayCount === 2 ? 'neutral' : 'warn' },
        ],
        checks: [
          {
            id: 'canonical-delays',
            label: 'Uses canonical Direct Form II minimum of 2 delay blocks (max(M, N) = 2)',
            passed: delayCount === 2,
            detail: `${delayCount} delays`,
            hint: 'Direct Form I uses 3 delays (1 + 2), whereas canonical Direct Form II shares the spine and uses only 2.',
          },
          {
            id: 'no-alg-loop',
            label: 'Contains zero delay-free algebraic loops (physically realizable)',
            passed: !hasLoop,
            detail: hasLoop ? 'Algebraic loop!' : 'Causal / Realizable',
            hint: 'Every feedback path must pass through at least one z⁻¹ delay element.',
          },
          {
            id: 'impulse-match',
            label: 'Impulse response h[0..15] matches H(z) = (1 + 0.5z⁻¹)/(1 − 0.8z⁻¹ + 0.15z⁻²)',
            passed: maxErr <= 0.02,
            detail: `max |Δh[n]| = ${maxErr.toFixed(3)}`,
            hint: 'Set a₁ = −0.8, a₂ = +0.15, b₀ = 1.0, b₁ = 0.5.',
          },
        ],
        summary: `DF-II (${delayCount} delays, a₁=${a1}, a₂=${a2}, b₁=${b1})`,
      };
    },
    canonicalSolution: { delayCount: 2, a1: -0.8, a2: 0.15, b0: 1, b1: 0.5, hasDelayFreeLoop: false },
    canonicalFlawedAttempt: { delayCount: 3, a1: 0.8, a2: -0.15, b0: 1, b1: 0, hasDelayFreeLoop: true },
    canonicalDisplay: '2 delays, no algebraic loop, a₁ = −0.8, a₂ = +0.15, b₀ = 1, b₁ = 0.5',
  },
  derivationSteps: [
    'Match denominator 1 + a₁z⁻¹ + a₂z⁻² = 1 − 0.8z⁻¹ + 0.15z⁻² ⇒ a₁ = −0.8, a₂ = +0.15.',
    'Match numerator b₀ + b₁z⁻¹ = 1 + 0.5z⁻¹ ⇒ b₀ = 1, b₁ = 0.5.',
    'Direct Form II shares a single delay spine of length max(1, 2) = 2 with zero delay-free loops.',
  ],
  takeaway: 'Comparing impulse responses h[0..15] guarantees structural transfer-function equivalence regardless of diagram layout.',
};

export const SNS_M4_POLE_ZERO_FILTER_DIAGRAM: MathProblem = {
  id: 'sns-m4-p4',
  moduleId: 'sns-m4',
  stepNumber: 4,
  title: 'Diagram Lab: z-Plane Conjugate Resonator Filter Design',
  category: 'case-study',
  caseStudyTitle: 'Pole-Zero Placement for Frequency Selectivity & Stability',
  prompt:
    'Design a BIBO-stable discrete-time resonator tuned to Ω₀ = π/2 (90°) by placing a conjugate pole pair at p = r·e^(±jθ) and a DC-blocking zero at z = +1. Meet ALL constraints: strictly inside the unit circle (r ≤ 0.92), strong resonance |H(e^(jπ/2))| ≥ 4.0, and zero DC response |H(e^(j0))| = 0.',
  givenBullets: [
    'Conjugate poles: p₁,₂ = r·cos(θ) ± j·r·sin(θ) — stable iff r < 1',
    'Resonance frequency matches pole angle θ (90° = π/2 rad/sample)',
    'Placing a zero on the unit circle at z = +1 (0°) notches DC (Ω = 0) completely to 0',
  ],
  formulaHint: 'Place poles near θ = 90° with 0.80 ≤ r ≤ 0.92 and put the zero at z = +1.',
  inputLabel: 'Place conjugate poles (r, ±θ) and zero location on the z-plane',
  inputPlaceholder: 'Use the z-Plane Pole-Zero Designer',
  answerSpec: {
    kind: 'diagram',
    diagramType: 'pole-zero',
    params: [
      { id: 'poleRadius', kind: 'number', label: 'Pole Radius r (|p|)', min: 0.2, max: 1.15, step: 0.02, defaultValue: 0.5 },
      { id: 'poleAngleDeg', kind: 'number', label: 'Pole Angle ±θ', unit: 'deg', min: 15, max: 165, step: 5, defaultValue: 45 },
      {
        id: 'zeroPos',
        kind: 'select',
        label: 'Real Zero Placement',
        defaultValue: 'z0',
        options: [
          { id: 'z1', label: 'z = +1 (Notches DC Ω = 0)' },
          { id: 'z0', label: 'z = 0 (Origin — no DC notch)' },
          { id: 'zm1', label: 'z = −1 (Notches Nyquist Ω = π)' },
        ],
      },
    ],
    evaluate: (values) => {
      const r = Number(values.poleRadius ?? 0.5);
      const deg = Number(values.poleAngleDeg ?? 45);
      const zeroPos = String(values.zeroPos ?? 'z0');
      const rad = (deg * Math.PI) / 180;
      const poles = [
        { re: r * Math.cos(rad), im: r * Math.sin(rad) },
        { re: r * Math.cos(rad), im: -r * Math.sin(rad) },
      ];
      const zeros =
        zeroPos === 'z1'
          ? [{ re: 1, im: 0 }]
          : zeroPos === 'zm1'
            ? [{ re: -1, im: 0 }]
            : [{ re: 0, im: 0 }];

      const magTarget = evaluatePoleZeroMagnitude({ poles, zeros, omegaRad: Math.PI / 2 });
      const magDc = evaluatePoleZeroMagnitude({ poles, zeros, omegaRad: 0 });
      const stable = r < 1 && r <= 0.92;

      return {
        poleZeroPlot: { poles, zeros },
        metrics: [
          { label: 'Stability |p|', value: `r = ${r.toFixed(2)}`, tone: r >= 1 ? 'warn' : 'accent' },
          { label: 'Gain |H(e^(jπ/2))|', value: magTarget.toFixed(2), tone: 'accent' },
          { label: 'DC Gain |H(1)|', value: magDc.toFixed(3), tone: magDc > 0.01 ? 'warn' : 'neutral' },
        ],
        checks: [
          {
            id: 'bibo-stable',
            label: 'Causal BIBO stability with margin (r ≤ 0.92 inside |z| = 1)',
            passed: stable,
            detail: `r = ${r.toFixed(2)}`,
            hint: 'Keep pole radius strictly inside the unit circle (r ≤ 0.92).',
          },
          {
            id: 'peak-res',
            label: 'Strong resonant peak at Ω₀ = π/2 (|H(e^(jπ/2))| ≥ 4.0)',
            passed: magTarget >= 4.0,
            detail: `|H(π/2)| = ${magTarget.toFixed(2)}`,
            hint: 'Move pole angle θ near 90° and push radius r toward 0.84–0.92 to boost resonance.',
          },
          {
            id: 'dc-notch',
            label: 'Blocks DC completely (|H(e^(j0))| = 0 via zero at z = +1)',
            passed: magDc <= 0.01,
            detail: `|H(0)| = ${magDc.toFixed(3)}`,
            hint: 'Place the zero right on the unit circle at z = +1 (angle 0°) to zero out DC.',
          },
        ],
        summary: `p=${r.toFixed(2)}∠±${deg}°, zero=${zeroPos} → |H(π/2)|=${magTarget.toFixed(2)}`,
      };
    },
    canonicalSolution: { poleRadius: 0.88, poleAngleDeg: 90, zeroPos: 'z1' },
    canonicalFlawedAttempt: { poleRadius: 0.5, poleAngleDeg: 45, zeroPos: 'z0' },
    canonicalDisplay: 'Any conjugate pair with θ ≈ 90°, 0.82 ≤ r ≤ 0.92, and zero at z = +1',
  },
  derivationSteps: [
    'Distance from z = e^(jπ/2) = j to the pole r·j is (1 − r); pushing r to 0.86–0.92 makes |H(j)| ≈ √2 / ((1−r)(1+r)) ≥ 4.',
    'Keeping r ≤ 0.92 preserves causal BIBO stability inside the unit circle.',
    'A zero at z = +1 forces |H(e^(j0))| = |1 − 1| / … = 0 exactly.',
  ],
  takeaway: 'Pole-zero geometry turns filter design into pure distance ratios on the unit circle: closer poles boost gain, unit-circle zeros carve notches.',
};

export const LA_M10_KKT_BLOCKS_DIAGRAM: MathProblem = {
  id: 'la-m10-p5',
  moduleId: 'la-m10',
  stepNumber: 5,
  title: 'Diagram Lab: KKT Block-Matrix Assembler',
  category: 'case-study',
  caseStudyTitle: 'Assembling the Constrained Least-Squares KKT System',
  prompt:
    'Assemble the exact symmetric KKT block system for minimizing ‖Ax − b‖² subject to Cx = d, where x has n = 5 primal unknowns and C enforces p = 2 hard linear equality constraints. Place all 4 matrix blocks, both RHS vectors, and the total square dimension.',
  givenBullets: [
    'Lagrangian: L(x, z) = ‖Ax − b‖² + zᵀ(Cx − d)',
    'Stationarity ∇_x L = 0 ⇒ 2AᵀAx + Cᵀz = 2Aᵀb',
    'Primal feasibility ∇_z L = 0 ⇒ Cx + 0·z = d',
  ],
  formulaHint: '[ 2AᵀA   Cᵀ ;  C   0 ] [ x̂ ; z ] = [ 2Aᵀb ; d ], with total square size (n + p) × (n + p).',
  inputLabel: 'Assemble the 2×2 KKT block matrix and RHS',
  inputPlaceholder: 'Use the KKT Block-Matrix Assembler',
  answerSpec: {
    kind: 'diagram',
    diagramType: 'kkt-blocks',
    params: [
      {
        id: 'tl',
        kind: 'select',
        label: 'Top-Left Block (n × n)',
        defaultValue: 'AtA',
        options: [
          { id: '2AtA', label: '2 AᵀA' },
          { id: 'AtA', label: 'AᵀA (missing factor of 2)' },
          { id: 'I', label: 'I (identity)' },
        ],
      },
      {
        id: 'tr',
        kind: 'select',
        label: 'Top-Right Block (n × p)',
        defaultValue: 'C',
        options: [
          { id: 'Ct', label: 'Cᵀ' },
          { id: 'C', label: 'C' },
          { id: '0', label: '0' },
        ],
      },
      {
        id: 'bl',
        kind: 'select',
        label: 'Bottom-Left Block (p × n)',
        defaultValue: 'Ct',
        options: [
          { id: 'C', label: 'C' },
          { id: 'Ct', label: 'Cᵀ' },
          { id: '0', label: '0' },
        ],
      },
      {
        id: 'br',
        kind: 'select',
        label: 'Bottom-Right Block (p × p)',
        defaultValue: 'I',
        options: [
          { id: '0', label: '0 (zero matrix)' },
          { id: 'I', label: 'I (identity)' },
          { id: 'CtC', label: 'CᵀC' },
        ],
      },
      {
        id: 'rhsTop',
        kind: 'select',
        label: 'Top RHS Vector',
        defaultValue: 'Atb',
        options: [
          { id: '2Atb', label: '2 Aᵀb' },
          { id: 'Atb', label: 'Aᵀb' },
          { id: 'b', label: 'b' },
        ],
      },
      {
        id: 'rhsBot',
        kind: 'select',
        label: 'Bottom RHS Vector',
        defaultValue: '0',
        options: [
          { id: 'd', label: 'd' },
          { id: '0', label: '0' },
          { id: 'b', label: 'b' },
        ],
      },
      {
        id: 'declaredDim',
        kind: 'number',
        label: 'Total Square KKT Size (for n=5, p=2)',
        unit: 'rows',
        min: 3,
        max: 12,
        step: 1,
        defaultValue: 5,
      },
    ],
    evaluate: (values) => {
      const tl = String(values.tl ?? 'AtA');
      const tr = String(values.tr ?? 'C');
      const bl = String(values.bl ?? 'Ct');
      const br = String(values.br ?? 'I');
      const rhsTop = String(values.rhsTop ?? 'Atb');
      const rhsBot = String(values.rhsBot ?? '0');
      const declaredDim = Math.trunc(Number(values.declaredDim ?? 5));

      const labelMap: Record<string, string> = {
        '2AtA': '2AᵀA',
        AtA: 'AᵀA',
        I: 'I',
        Ct: 'Cᵀ',
        C: 'C',
        '0': '0',
        CtC: 'CᵀC',
        '2Atb': '2Aᵀb',
        Atb: 'Aᵀb',
        b: 'b',
        d: 'd',
      };

      const { checks } = evaluateKktBlockAssembly({
        tl,
        tr,
        bl,
        br,
        rhsTop,
        rhsBot,
        n: 5,
        p: 2,
        declaredDim,
      });

      return {
        kktBlocks: {
          tl: labelMap[tl] ?? tl,
          tr: labelMap[tr] ?? tr,
          bl: labelMap[bl] ?? bl,
          br: labelMap[br] ?? br,
          rhsTop: labelMap[rhsTop] ?? rhsTop,
          rhsBot: labelMap[rhsBot] ?? rhsBot,
          dimLabel: `${declaredDim} × ${declaredDim}`,
        },
        metrics: [
          { label: 'Primal + Dual Unknowns', value: `n + p = 5 + 2 = 7`, tone: 'neutral' },
          { label: 'Declared Size', value: `${declaredDim} × ${declaredDim}`, tone: declaredDim === 7 ? 'accent' : 'warn' },
          { label: 'Block Symmetry', value: tr === 'Ct' && bl === 'C' ? 'Symmetric' : 'Asymmetric', tone: tr === 'Ct' && bl === 'C' ? 'accent' : 'warn' },
        ],
        checks,
        summary: `[${labelMap[tl]} ${labelMap[tr]} ; ${labelMap[bl]} ${labelMap[br]}] (${declaredDim}×${declaredDim})`,
      };
    },
    canonicalSolution: { tl: '2AtA', tr: 'Ct', bl: 'C', br: '0', rhsTop: '2Atb', rhsBot: 'd', declaredDim: 7 },
    canonicalFlawedAttempt: { tl: 'AtA', tr: 'C', bl: 'Ct', br: 'I', rhsTop: 'Atb', rhsBot: '0', declaredDim: 5 },
    canonicalDisplay: '[2AᵀA  Cᵀ ; C  0] [x̂ ; z] = [2Aᵀb ; d], size 7 × 7',
  },
  derivationSteps: [
    'Setting ∇_x L = 2Aᵀ(Ax − b) + Cᵀz = 0 gives top block row [2AᵀA  Cᵀ] and RHS 2Aᵀb.',
    'Setting ∇_z L = Cx − d = 0 gives bottom block row [C  0] and RHS d.',
    'Stacking n = 5 primal variables and p = 2 multipliers produces a 7 × 7 symmetric KKT system.',
  ],
  takeaway: 'Every equality-constrained least-squares problem reduces to one symmetric (n + p) × (n + p) KKT linear system.',
};

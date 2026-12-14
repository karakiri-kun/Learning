import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const ENG_MATH_GENERATORS_B: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'em-m5-weighted-rhkd',
    stageId: 'em-cram-s2',
    courseId: 'engineering-math',
    relatedItemId: 'em-m5-p1',
    title: 'Weighted Inner Product Norm (RHKD)',
    shortTag: 'Weighted RHKD',
    lesson: {
      plainEnglish: 'Compute ⟨w, w⟩ using the given weights wᵢ > 0, then take √⟨w, w⟩ for norm ‖w‖.',
      formula: '‖u‖ = √(w₁u₁² + w₂u₂²)',
      symbolGlossary: [
        { symbol: 'wᵢ > 0', meaning: 'Required positive weights' },
        { symbol: '‖u‖_w', meaning: 'Weighted norm √⟨u, u⟩' },
      ],
      workedExample: '⟨u, v⟩ = 2u₁v₁ + 5u₂v₂ on w = (1, 2) ⇒ ‖w‖² = 2(1) + 5(4) = 22.',
      examTrap: 'Forgetting to take the square root or using unweighted Euclidean norm.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const w1 = rng.int(1, 4);
      const w2 = rng.int(2, 5);
      const x = rng.int(1, 3);
      const y = rng.int(1, 3);
      const normSq = w1 * x * x + w2 * y * y;
      const prompt = `Under weighted inner product ⟨u, v⟩ = ${w1}u₁v₁ + ${w2}u₂v₂, compute ‖w‖² = ⟨w, w⟩ for w = (${x}, ${y})ᵀ.`;
      const steps = [
        `Apply the weighted definition: ⟨w, w⟩ = ${w1}(${x})² + ${w2}(${y})².`,
        `Evaluate: ${w1 * x * x} + ${w2 * y * y} = ${normSq}.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · RHKD', prompt, expectedNumeric: normSq, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${normSq}`, stepByStepSolution: steps,
          why: `Weighted norm squared is ${normSq}.`,
        };
      }
      const euclidSq = x * x + y * y;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${normSq}`, isCorrect: true },
        { label: `${euclidSq !== normSq ? euclidSq : normSq + 3}`, isCorrect: false, diagnosticBug: 'Used unweighted Euclidean norm instead of weights.' },
        { label: `${w1 * x + w2 * y}`, isCorrect: false, diagnosticBug: 'Forgot to square w₁ and w₂ components.' },
        { label: `${roundTo(Math.sqrt(normSq), 2)}`, isCorrect: false, diagnosticBug: 'Prompt asks for ‖w‖², not ‖w‖.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Weighted RHKD', prompt, choices, correctChoiceId, canonicalAnswer: `${normSq}`,
        stepByStepSolution: steps, why: `⟨w, w⟩ = ${normSq}.`,
      };
    },
  },
  {
    conceptId: 'em-m5-linear-map-matrix',
    stageId: 'em-cram-s2',
    courseId: 'engineering-math',
    relatedItemId: 'em-m5-p3',
    title: 'Linear Transformation Matrix From Basis',
    shortTag: 'Matrix of T',
    lesson: {
      plainEnglish: 'Express target x in terms of the given basis vectors vᵢ first, then apply T(αv₁ + βv₂) = αT(v₁) + βT(v₂).',
      formula: 'T(αv₁ + βv₂) = αT(v₁) + βT(v₂)',
      symbolGlossary: [
        { symbol: 'A', meaning: 'Columns are T(e₁), …, T(eₙ)' },
        { symbol: 'T(x)', meaning: 'Evaluates via matrix-vector product Ax' },
      ],
      workedExample: 'T(1,0) = (2,3), T(0,1) = (−1,4) ⇒ T(2, 1) = 2(2,3) + ( −1,4) = (3, 10).',
      examTrap: 'Using T(vᵢ) directly as columns of standard matrix A when vᵢ ≠ eᵢ.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.int(1, 4);
      const b = rng.int(-3, 3);
      const x1 = rng.int(1, 4);
      const x2 = rng.int(1, 3);
      // T(e2) = (b, 2), T(e1 + e2) = (a + b, 5) => T(x1, x2) first component = x1*a + x2*b
      const firstComp = x1 * a + x2 * b;
      const prompt = `Linear map T: R² → R² satisfies T((1, 0)ᵀ) = (${a}, 1)ᵀ and T((0, 1)ᵀ) = (${b}, 2)ᵀ. Compute the first component of T((${x1}, ${x2})ᵀ).`;
      const steps = [`T(${x1}, ${x2}) = ${x1}·T(e₁) + ${x2}·T(e₂).`, `First component = ${x1}(${a}) + ${x2}(${b}) = ${firstComp}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · Linear Map', prompt, expectedNumeric: firstComp, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${firstComp}`, stepByStepSolution: steps,
          why: `First component is ${firstComp}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${firstComp}`, isCorrect: true },
        { label: `${x1 * 1 + x2 * 2}`, isCorrect: false, diagnosticBug: 'Computed second component instead of first.' },
        { label: `${a + b}`, isCorrect: false, diagnosticBug: 'Forgot to multiply by coordinates x₁ and x₂.' },
        { label: `${x1 * b + x2 * a}`, isCorrect: false, diagnosticBug: 'Swapped columns of the standard matrix A.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Linear Map Image', prompt, choices, correctChoiceId, canonicalAnswer: `${firstComp}`,
        stepByStepSolution: steps, why: `First component = ${firstComp}.`,
      };
    },
  },
  {
    conceptId: 'em-m6-eigen-shift',
    stageId: 'em-cram-s2',
    courseId: 'engineering-math',
    relatedItemId: 'em-m6-p1',
    title: 'Eigenvalue Shift A + sI',
    shortTag: 'Shift A+sI',
    lesson: {
      plainEnglish: 'If λ is an eigenvalue of A with eigenvector x, then λ + s is an eigenvalue of A + sI with the same x.',
      formula: '(A + sI)x = (λ + s)x',
      symbolGlossary: [
        { symbol: 's', meaning: 'Scalar diagonal shift' },
        { symbol: 'λ + s', meaning: 'Shifted eigenvalue keeping the same eigenvector x' },
      ],
      workedExample: 'Eigenvalues of A are 4, −1 ⇒ eigenvalues of A + 3I are 7, 2.',
      examTrap: 'Multiplying λ by s instead of adding s.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const lam = rng.int(2, 7);
      const s = rng.pick([-3, -2, 2, 3, 4]);
      const ans = lam + s;
      const prompt = `Matrix A has eigenvalue λ = ${lam} with eigenvector x. What is the corresponding eigenvalue of A ${s >= 0 ? `+ ${s}I` : `− ${Math.abs(s)}I`}?`;
      const steps = [
        `Distribute (A + (${s})I)x = Ax + (${s})x.`,
        `Substitute Ax = ${lam}x ⇒ (${lam} + ${s})x = ${ans}x.`,
      ];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Shift · Eigenvalue', prompt, expectedNumeric: ans, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${ans}`, stepByStepSolution: steps,
          why: `Shifting by sI adds s = ${s} to λ.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        { label: `${lam * s}`, isCorrect: false, diagnosticBug: 'Adding sI shifts λ by +s, not ×s.' },
        { label: `${lam - s}`, isCorrect: false, diagnosticBug: 'Check the sign of shift s.' },
        { label: `${lam}`, isCorrect: false, diagnosticBug: 'Eigenvector stays unchanged, but eigenvalue shifts by s.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Eigenvalue Shift', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `Eigenvalue becomes ${ans}.`,
      };
    },
  },
  {
    conceptId: 'em-m6-diag-power',
    stageId: 'em-cram-s2',
    courseId: 'engineering-math',
    relatedItemId: 'em-m6-p2',
    title: 'Diagonalization Power Aⁿ = P Dⁿ P⁻¹',
    shortTag: 'Aⁿ = PDⁿP⁻¹',
    lesson: {
      plainEnglish: 'Once A = PDP⁻¹, raising A to power n simply raises each diagonal eigenvalue λᵢ to power n.',
      formula: 'Aⁿ = P diag(λ₁ⁿ, …, λ_kⁿ) P⁻¹',
      symbolGlossary: [
        { symbol: 'P', meaning: 'Columns are eigenvectors of A' },
        { symbol: 'Dⁿ', meaning: 'Diagonal matrix with entries λᵢⁿ' },
      ],
      workedExample: 'D = diag(1, −1) ⇒ D²⁰²⁵ = diag(1, −1) because 2025 is odd.',
      examTrap: 'Putting P⁻¹ on the left (P⁻¹ Dⁿ P) instead of the right.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const lam1 = rng.pick([2, 3]);
      const lam2 = -1;
      const exp = rng.pick([4, 5, 6]);
      const tracePow = lam1 ** exp + lam2 ** exp;
      const prompt = `A 2×2 diagonalizable matrix A has eigenvalues λ₁ = ${lam1} and λ₂ = ${lam2}. Using tr(A^k) = λ₁^k + λ₂^k, compute tr(A^${exp}).`;
      const steps = [`λ₁^${exp} = ${lam1 ** exp} and (${lam2})^${exp} = ${lam2 ** exp}.`, `tr(A^${exp}) = ${lam1 ** exp} + (${lam2 ** exp}) = ${tracePow}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Power · Diagonalization', prompt, expectedNumeric: tracePow, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${tracePow}`, stepByStepSolution: steps,
          why: `Eigenvalues of A^k are λᵢ^k, summing to ${tracePow}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${tracePow}`, isCorrect: true },
        { label: `${(lam1 + lam2) ** exp}`, isCorrect: false, diagnosticBug: 'tr(A^k) = λ₁^k + λ₂^k, NOT (λ₁ + λ₂)^k.' },
        { label: `${lam1 ** exp - lam2 ** exp}`, isCorrect: false, diagnosticBug: `Check parity of (−1)^${exp}.` },
        { label: `${exp * (lam1 + lam2)}`, isCorrect: false, diagnosticBug: 'Raise eigenvalues to power k, do not multiply by k.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Matrix Power Eigenvalues', prompt, choices, correctChoiceId, canonicalAnswer: `${tracePow}`,
        stepByStepSolution: steps, why: `tr(A^${exp}) = ${tracePow}.`,
      };
    },
  },
  {
    conceptId: 'em-m7-dir-deriv',
    stageId: 'em-cram-s3',
    courseId: 'engineering-math',
    relatedItemId: 'em-m7-p2',
    title: 'Directional Derivative Normalization',
    shortTag: 'D_u f',
    lesson: {
      plainEnglish: 'Divide direction vector v by its length ‖v‖ first, then dot unit u with gradient ∇f.',
      formula: 'D_u f = ∇f · (v / ‖v‖)',
      symbolGlossary: [
        { symbol: 'u', meaning: 'Unit direction vector v / ‖v‖' },
        { symbol: '∇f', meaning: 'Gradient vector of partial derivatives' },
      ],
      workedExample: '∇f = (4, 3), v = (3, 4) (‖v‖ = 5) ⇒ D_u f = (12 + 12)/5 = 4.8.',
      examTrap: 'Forgetting to divide by ‖v‖.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const gx = rng.int(1, 5);
      const gy = rng.int(1, 5);
      // Pythagorean triple (3, 4) -> norm 5
      const ans = roundTo((gx * 3 + gy * 4) / 5, 4);
      const prompt = `At point P, gradient ∇f(P) = (${gx}, ${gy}). Find the directional derivative D_u f in the direction of v = (3, 4).`;
      const steps = ['Normalize v: ‖v‖ = √(3² + 4²) = 5 ⇒ u = (3/5, 4/5).', `D_u f = (${gx}·3 + ${gy}·4) / 5 = ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · D_u f', prompt, expectedNumeric: ans, tolerance: 0.01,
          numericPlaceholder: 'Enter decimal or fraction', canonicalAnswer: `${ans}`, stepByStepSolution: steps,
          why: `Always divide ∇f·v by ‖v‖ = 5.`,
        };
      }
      const unnorm = gx * 3 + gy * 4;
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        { label: `${unnorm}`, isCorrect: false, diagnosticBug: 'Forgot to normalize v by ‖v‖ = 5.' },
        { label: `${roundTo((gx * 4 + gy * 3) / 5, 4)}`, isCorrect: false, diagnosticBug: 'Swapped x and y components of v.' },
        { label: `${roundTo(Math.hypot(gx, gy), 2)}`, isCorrect: false, diagnosticBug: '‖∇f‖ is maximum directional derivative, not along v.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Directional Derivative', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `D_u f = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'em-m7-arc-length',
    stageId: 'em-cram-s3',
    courseId: 'engineering-math',
    relatedItemId: 'em-m7-p1',
    title: 'Parametric Curve Arc Length',
    shortTag: 'Arc Length',
    lesson: {
      plainEnglish: 'Speed along parametric curve r(t) is ‖r′(t)‖; integrate speed over [a, b] to get arc length.',
      formula: 'L = ∫_a^b ‖r′(t)‖ dt',
      symbolGlossary: [
        { symbol: '‖r′(t)‖', meaning: 'Instantaneous speed' },
        { symbol: 'a, b', meaning: 'Parameter start and end bounds' },
      ],
      workedExample: 'r(t) = (4 cos t, 4 sin t, 3t) on [0, 2] ⇒ speed 5 ⇒ L = 10.',
      examTrap: 'Integrating ‖r(t)‖ instead of ‖r′(t)‖.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const R = rng.pick([3, 6]);
      const vz = R === 3 ? 4 : 8;
      const speed = Math.hypot(R, vz);
      const tmax = rng.int(2, 4);
      const L = speed * tmax;
      const prompt = `Compute the arc length of helix r(t) = (${R} cos t, ${R} sin t, ${vz}t) for 0 ≤ t ≤ ${tmax}.`;
      const steps = [`r′(t) = (−${R} sin t, ${R} cos t, ${vz}) ⇒ ‖r′(t)‖ = √(${R}² + ${vz}²) = ${speed}.`, `L = ∫₀^${tmax} ${speed} dt = ${L}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · Arc Length', prompt, expectedNumeric: L, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${L}`, stepByStepSolution: steps,
          why: `Constant speed ${speed} times Δt = ${tmax} gives ${L}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${L}`, isCorrect: true },
        { label: `${speed}`, isCorrect: false, diagnosticBug: 'Forgot to integrate over t ∈ [0, tmax].' },
        { label: `${(R + vz) * tmax}`, isCorrect: false, diagnosticBug: 'Use Pythagorean norm √(R² + v_z²), not R + v_z.' },
        { label: `${R * tmax}`, isCorrect: false, diagnosticBug: 'Forgot the vertical z-component velocity.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Parametric Arc Length', prompt, choices, correctChoiceId, canonicalAnswer: `${L}`,
        stepByStepSolution: steps, why: `L = ${L}.`,
      };
    },
  },
  {
    conceptId: 'em-m8-div-eval',
    stageId: 'em-cram-s3',
    courseId: 'engineering-math',
    relatedItemId: 'em-m8-p1',
    title: 'Divergence Evaluation ∇ · F',
    shortTag: 'div(F)',
    lesson: {
      plainEnglish: 'Divergence differentiates the i-component by x, j-component by y, k-component by z, and adds them into a scalar.',
      formula: 'div(F) = ∂F₁/∂x + ∂F₂/∂y + ∂F₃/∂z',
      symbolGlossary: [
        { symbol: 'div(F)', meaning: 'Scalar outflow rate per unit volume' },
        { symbol: '∇·F', meaning: '∂F₁/∂x + ∂F₂/∂y + ∂F₃/∂z' },
      ],
      workedExample: 'F = ⟨3xy, 4, −2xz⟩ at (1, 2, 0) ⇒ 3y − 2x = 6 − 2 = 4.',
      examTrap: 'Differentiating with respect to the wrong coordinate or returning a vector.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.int(2, 5);
      const b = rng.int(1, 4);
      const x = rng.int(1, 3);
      const y = rng.int(1, 3);
      const ans = a * y - b * x;
      const prompt = `Evaluate div(F) at (x, y, z) = (${x}, ${y}, 1) for F(x, y, z) = ${a}xy i + 5 j − ${b}xz k.`;
      const steps = [`div(F) = ${a}y + 0 − ${b}x.`, `At (${x}, ${y}, 1): ${a}(${y}) − ${b}(${x}) = ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · div(F)', prompt, expectedNumeric: ans, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${ans}`, stepByStepSolution: steps,
          why: `div(F) = ${ans}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        { label: `${a * y + b * x}`, isCorrect: false, diagnosticBug: 'Sign error on ∂(−bxz)/∂z = −bx.' },
        { label: `${a * x - b * 1}`, isCorrect: false, diagnosticBug: 'Check which variable each component differentiates by.' },
        { label: `${ans + 5}`, isCorrect: false, diagnosticBug: '∂(5)/∂y = 0, not 5.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Vector Divergence', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `div(F) = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'em-m8-conservative-param',
    stageId: 'em-cram-s3',
    courseId: 'engineering-math',
    relatedItemId: 'em-m8-p2',
    title: 'Conservative Field Curl Test',
    shortTag: 'Conservative Test',
    lesson: {
      plainEnglish: 'A smooth 2D field ⟨M, N⟩ on R² is conservative iff ∂M/∂y = ∂N/∂x.',
      formula: '∂M/∂y = ∂N/∂x',
      symbolGlossary: [
        { symbol: 'F = ∇f', meaning: 'Exact gradient field' },
        { symbol: 'curl(F) = 0', meaning: 'Necessary and sufficient on simply connected domains' },
      ],
      workedExample: '⟨2xy, px²⟩ conservative ⇒ ∂(2xy)/∂y = 2x = ∂(px²)/∂x = 2px ⇒ p = 1.',
      examTrap: 'Checking ∂M/∂x + ∂N/∂y = 0 (which is divergence, not curl!).',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const k = rng.pick([-4, -2, 2, 4, 6]);
      const p = k / 2;
      const prompt = `Find constant p so the planar field F(x, y) = (${k}xy + 3) i + (p x² − 5y) j is conservative on R².`;
      const steps = [`∂M/∂y = ${k}x and ∂N/∂x = 2px.`, `Equating ${k}x = 2px gives p = ${p}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · Conservative p', prompt, expectedNumeric: p, tolerance: 0.01,
          numericPlaceholder: 'Enter number', canonicalAnswer: `${p}`, stepByStepSolution: steps,
          why: `∂M/∂y = ∂N/∂x forces p = ${p}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${p}`, isCorrect: true },
        { label: `${k}`, isCorrect: false, diagnosticBug: 'Forgot the factor of 2 from ∂(px²)/∂x = 2px.' },
        { label: `${-p}`, isCorrect: false, diagnosticBug: 'Check the sign of ∂M/∂y.' },
        { label: '5', isCorrect: false, diagnosticBug: '−5y differentiates to 0 with respect to x.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Conservative Test', prompt, choices, correctChoiceId, canonicalAnswer: `${p}`,
        stepByStepSolution: steps, why: `p = ${p}.`,
      };
    },
  },
];

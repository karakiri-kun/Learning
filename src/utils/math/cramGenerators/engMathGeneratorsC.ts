import {
  buildShuffledChoices,
  createSeededRng,
  roundTo,
  type ProceduralConceptFamily,
} from './types.ts';

export const ENG_MATH_GENERATORS_C: readonly ProceduralConceptFamily[] = [
  {
    conceptId: 'em-m9-jacobian-uv',
    stageId: 'em-cram-s3',
    courseId: 'engineering-math',
    relatedItemId: 'em-m9-p2',
    title: 'Jacobian Change-of-Variables |J|',
    shortTag: 'Jacobian |J|',
    lesson: {
      plainEnglish: 'When u, v are given in terms of x, y, compute det(∂(u,v)/∂(x,y)) then invert and take absolute value.',
      formula: 'dx dy = |1 / det(∂(u,v)/∂(x,y))| du dv',
      symbolGlossary: [
        { symbol: '|J|', meaning: 'Always non-negative area scaling factor' },
        { symbol: '∂(u,v)/∂(x,y)', meaning: 'Forward Jacobian determinant to invert' },
      ],
      workedExample: 'u = y − 2x, v = y + 2x ⇒ det = −4 ⇒ |∂(x,y)/∂(u,v)| = 0.25.',
      examTrap: 'Forgetting to invert det(∂(u,v)/∂(x,y)) or keeping a negative sign.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.pick([1, 2, 4]);
      const detUv = -2 * a;
      const ans = roundTo(1 / Math.abs(detUv), 4);
      const prompt = `Under linear transform u = y − ${a}x and v = y + ${a}x, compute the positive Jacobian factor |∂(x, y) / ∂(u, v)|.`;
      const steps = [`∂(u, v)/∂(x, y) = det [[−${a}, 1], [${a}, 1]] = ${detUv}.`, `|∂(x, y)/∂(u, v)| = |1 / (${detUv})| = ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · Jacobian', prompt, expectedNumeric: ans, tolerance: 0.005,
          numericPlaceholder: 'Enter decimal or fraction', canonicalAnswer: `${ans}`, stepByStepSolution: steps,
          why: `Take positive reciprocal of |∂(u,v)/∂(x,y)| = ${Math.abs(detUv)}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        { label: `${Math.abs(detUv)}`, isCorrect: false, diagnosticBug: 'Forgot to take the reciprocal 1/|det|.' },
        { label: `${-ans}`, isCorrect: false, diagnosticBug: 'Area scaling takes absolute value |J| > 0.' },
        { label: `${a}`, isCorrect: false, diagnosticBug: 'Compute the 2×2 Jacobian determinant first.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Jacobian Scaling', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `|J| = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'em-m9-spherical-vol',
    stageId: 'em-cram-s3',
    courseId: 'engineering-math',
    relatedItemId: 'em-m9-p3',
    title: 'Spherical Shell Integral (ρ² sin φ)',
    shortTag: 'Spherical dV',
    lesson: {
      plainEnglish: 'In spherical coordinates, dV = ρ² sin φ dρ dφ dθ; angular integrals over a full shell always give 4π.',
      formula: '∭_shell f(ρ) dV = 4π ∫_{r₁}^{r₂} f(ρ) ρ² dρ',
      symbolGlossary: [
        { symbol: '4π', meaning: '∫₀²π dθ ∫₀^π sin φ dφ' },
        { symbol: 'ρ² sin φ', meaning: 'Spherical coordinate Jacobian volume factor' },
      ],
      workedExample: 'f(ρ) = 1/ρ on 1 ≤ ρ ≤ 2 ⇒ 4π ∫₁² ρ dρ = 6π.',
      examTrap: 'Dropping ρ² from dV = ρ² sin φ dρ dφ dθ.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const r1 = rng.int(1, 2);
      const r2 = r1 + rng.int(1, 2);
      // Integrate f(rho) = rho over shell r1 <= rho <= r2: 4pi * [rho^4 / 4]_r1^r2 = pi * (r2^4 - r1^4)
      const coeff = r2 ** 4 - r1 ** 4;
      const ans = roundTo(coeff * Math.PI, 3);
      const prompt = `Evaluate ∭_B √(x² + y² + z²) dV over spherical shell ${r1} ≤ √(x²+y²+z²) ≤ ${r2}. (Divide by π or enter decimal.)`;
      const steps = [`Integrand ρ × (ρ² sin φ) = ρ³ sin φ.`, `4π ∫_${r1}^${r2} ρ³ dρ = π(${r2}⁴ − ${r1}⁴) = ${coeff}π ≈ ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · Spherical', prompt: `Evaluate ∭_B √(x² + y² + z²) dV over ${r1} ≤ ρ ≤ ${r2}.`,
          expectedNumeric: ans, tolerance: 0.1, numericPlaceholder: 'Enter decimal or expression',
          canonicalAnswer: `${coeff}π ≈ ${ans}`, stepByStepSolution: steps,
          why: `Spherical dV includes ρ² sin φ, giving ${coeff}π.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${coeff}π`, isCorrect: true },
        { label: `${2 * (r2 ** 2 - r1 ** 2)}π`, isCorrect: false, diagnosticBug: 'Forgot ρ² in spherical dV.' },
        { label: `${Math.round((coeff * 4) / 3)}π`, isCorrect: false, diagnosticBug: 'Verify power of ρ after multiplying by ρ².' },
        { label: `${r2 ** 3 - r1 ** 3}π`, isCorrect: false, diagnosticBug: 'Integrand ρ multiplies ρ² to give ρ³.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Spherical Shell Integral', prompt, choices, correctChoiceId, canonicalAnswer: `${coeff}π`,
        stepByStepSolution: steps, why: `Result = ${coeff}π.`,
      };
    },
  },
  {
    conceptId: 'em-m10-ftli-work',
    stageId: 'em-cram-s4',
    courseId: 'engineering-math',
    relatedItemId: 'em-m10-p2',
    title: 'FTLI Endpoint Difference f(B) − f(A)',
    shortTag: 'FTLI Work',
    lesson: {
      plainEnglish: 'When F = ∇f, ignore the curve shape completely and compute f(end) − f(start).',
      formula: '∫_C ∇f · dr = f(B) − f(A)',
      symbolGlossary: [
        { symbol: 'B, A', meaning: 'End and start points of C' },
        { symbol: 'f', meaning: 'Scalar potential satisfying F = ∇f' },
      ],
      workedExample: 'f = x² + y², A = (1, 0), B = (2, 1) ⇒ 5 − 1 = 4.',
      examTrap: 'Computing f(A) − f(B) backward.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const ax = rng.int(1, 3);
      const ay = rng.int(0, 2);
      const bx = rng.int(0, 2);
      const by = rng.int(2, 4);
      const fA = 2 * ax * ax + ay * ay;
      const fB = 2 * bx * bx + by * by;
      const ans = fB - fA;
      const prompt = `Conservative field F = ∇f has potential f(x, y) = 2x² + y². Evaluate ∫_C F · dr from A(${ax}, ${ay}) to B(${bx}, ${by}).`;
      const steps = [`f(B) = ${fB}, f(A) = ${fA}.`, `FTLI: f(B) − f(A) = ${fB} − ${fA} = ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · FTLI', prompt, expectedNumeric: ans, tolerance: 0.01,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${ans}`, stepByStepSolution: steps,
          why: `f(B) − f(A) = ${ans}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        { label: `${-ans}`, isCorrect: false, diagnosticBug: 'Reversed endpoints f(A) − f(B).' },
        { label: `${fB + fA}`, isCorrect: false, diagnosticBug: 'Subtract f(A) from f(B), do not add.' },
        { label: `${ans + 2}`, isCorrect: false, diagnosticBug: 'Re-evaluate 2x² + y² at both endpoints.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'FTLI Path Independence', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `∫_C F·dr = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'em-m10-green-circ',
    stageId: 'em-cram-s4',
    courseId: 'engineering-math',
    relatedItemId: 'em-m10-p3',
    title: 'Green’s Theorem Constant Circulation',
    shortTag: 'Green Loop',
    lesson: {
      plainEnglish: 'Around a positively oriented loop C = ∂D, ∮ M dx + N dy = ∬_D (∂N/∂x − ∂M/∂y) dA.',
      formula: '∮_C M dx + N dy = ∬_D (N_x − M_y) dA',
      symbolGlossary: [
        { symbol: 'N_x − M_y', meaning: '2D scalar curl' },
        { symbol: '∮_C', meaning: 'Counterclockwise closed boundary circulation' },
      ],
      workedExample: '∮ (−3y dx + 5x dy) on disk R=2 ⇒ (5 − (−3)) · 4π = 32π.',
      examTrap: 'Adding instead of subtracting negative M_y.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.int(2, 6);
      const b = rng.int(3, 8);
      const R = rng.pick([1, 2, 3]);
      // M = -a*y, N = b*x => N_x - M_y = b - (-a) = b + a
      const curl2d = b + a;
      const coeff = curl2d * R * R;
      const ans = roundTo(coeff * Math.PI, 3);
      const prompt = `Use Green’s Theorem to compute ∮_C (−${a}y) dx + (${b}x) dy counterclockwise around circle x² + y² = ${R * R}.`;
      const steps = [`∂N/∂x − ∂M/∂y = ${b} − (−${a}) = ${curl2d}.`, `Multiply by disk area π(${R}²) = ${R * R}π ⇒ ${coeff}π ≈ ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · Green Loop', prompt, expectedNumeric: ans, tolerance: 0.1,
          numericPlaceholder: 'Enter decimal or pi expr', canonicalAnswer: `${coeff}π ≈ ${ans}`,
          stepByStepSolution: steps, why: `Circulation = (${b} − (−${a})) · πR² = ${coeff}π.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${coeff}π`, isCorrect: true },
        { label: `${Math.abs(b - a) * R * R}π`, isCorrect: false, diagnosticBug: 'Subtracted |b − a| instead of b − (−a) = b + a.' },
        { label: `${curl2d * R}π`, isCorrect: false, diagnosticBug: 'Area of disk is πR², not πR.' },
        { label: `${-coeff}π`, isCorrect: false, diagnosticBug: 'Counterclockwise orientation gives positive sign.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Green’s Theorem', prompt, choices, correctChoiceId, canonicalAnswer: `${coeff}π`,
        stepByStepSolution: steps, why: `Circulation = ${coeff}π.`,
      };
    },
  },
  {
    conceptId: 'em-m11-surface-area',
    stageId: 'em-cram-s4',
    courseId: 'engineering-math',
    relatedItemId: 'em-m11-p1',
    title: 'Plane Surface Area Factor √(f_x² + f_y² + 1)',
    shortTag: 'Surface Area',
    lesson: {
      plainEnglish: 'Tilted graph z = f(x, y) scales flat shadow area dA by √(f_x² + f_y² + 1).',
      formula: 'dS = √(f_x² + f_y² + 1) dA',
      symbolGlossary: [
        { symbol: 'R', meaning: 'Shadow region in xy-plane' },
        { symbol: '√(f_x²+f_y²+1)', meaning: 'Surface stretch factor dS / dA' },
      ],
      workedExample: 'z = 6 − 2x − 2y over R of area 4 ⇒ √(4 + 4 + 1) × 4 = 12.',
      examTrap: 'Forgetting +1 inside the square root.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const [fx, fy, tilt] = rng.pick([[2, 2, 3], [1, 2, Math.sqrt(6)], [2, 3, Math.sqrt(14)]] as const);
      const areaR = rng.int(2, 6);
      const ans = roundTo(tilt * areaR, 3);
      const prompt = `A planar patch z = 10 − ${fx}x − ${fy}y sits over an xy-shadow region R of area ${areaR}. Compute the surface area ∬_G dS.`;
      const steps = [`f_x = −${fx}, f_y = −${fy} ⇒ √(f_x² + f_y² + 1) = √${fx * fx + fy * fy + 1}.`, `Area = ${roundTo(tilt, 3)} × ${areaR} = ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · Surface Area', prompt, expectedNumeric: ans, tolerance: 0.05,
          numericPlaceholder: 'Enter value', canonicalAnswer: `${ans}`, stepByStepSolution: steps,
          why: `Surface area = √(f_x² + f_y² + 1) · Area(R).`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${ans}`, isCorrect: true },
        { label: `${areaR}`, isCorrect: false, diagnosticBug: 'Forgot surface tilt factor √(f_x² + f_y² + 1).' },
        { label: `${roundTo(Math.hypot(fx, fy) * areaR, 3)}`, isCorrect: false, diagnosticBug: 'Forgot the +1 inside √(f_x² + f_y² + 1).' },
        { label: `${roundTo(tilt + areaR, 2)}`, isCorrect: false, diagnosticBug: 'Multiply tilt factor by Area(R), do not add.' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Surface Area dS', prompt, choices, correctChoiceId, canonicalAnswer: `${ans}`,
        stepByStepSolution: steps, why: `Area = ${ans}.`,
      };
    },
  },
  {
    conceptId: 'em-m11-plane-flux',
    stageId: 'em-cram-s4',
    courseId: 'engineering-math',
    relatedItemId: 'em-m11-p2',
    title: 'Upward Vector Flux Cancellation',
    shortTag: 'Plane Flux',
    lesson: {
      plainEnglish: 'For explicit surface z = f(x, y) with upward normal, dot F directly with ⟨−f_x, −f_y, 1⟩ over shadow R.',
      formula: '∬_S F · n dS = ∬_R F · ⟨−f_x, −f_y, 1⟩ dA',
      symbolGlossary: [
        { symbol: 'N', meaning: '⟨−f_x, −f_y, 1⟩ upward normal' },
        { symbol: 'dA', meaning: 'Projected planar area element in R' },
      ],
      workedExample: 'z = 4 − x − 2y ⇒ N = ⟨1, 2, 1⟩; dot with F = ⟨3, 0, 5⟩ gives 8 dA.',
      examTrap: 'Dividing by √(f_x² + f_y² + 1) without canceling dS.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const a = rng.int(1, 3);
      const b = rng.int(1, 3);
      const fxVal = rng.int(1, 4);
      const fzVal = rng.int(2, 5);
      const areaR = rng.int(2, 5);
      // z = c - ax - by => N = <a, b, 1>; F = <fxVal, 0, fzVal> => F·N = a*fxVal + fzVal
      const fDotN = a * fxVal + fzVal;
      const flux = fDotN * areaR;
      const prompt = `Compute upward flux ∬_S F · n dS of constant field F = ⟨${fxVal}, 0, ${fzVal}⟩ across plane z = 8 − ${a}x − ${b}y above xy-region R of area ${areaR}.`;
      const steps = [`Unnormalized upward normal N = ⟨−f_x, −f_y, 1⟩ = ⟨${a}, ${b}, 1⟩.`, `F · N = ${a}(${fxVal}) + ${fzVal} = ${fDotN}, times Area(R) = ${areaR} ⇒ ${flux}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Compute · Flux', prompt, expectedNumeric: flux, tolerance: 0.05,
          numericPlaceholder: 'Enter integer', canonicalAnswer: `${flux}`, stepByStepSolution: steps,
          why: `Flux = (F · ⟨${a}, ${b}, 1⟩) · Area(R) = ${flux}.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${flux}`, isCorrect: true },
        { label: `${roundTo(flux / Math.sqrt(a * a + b * b + 1), 2)}`, isCorrect: false, diagnosticBug: 'Divided by ‖N‖ without canceling dS = ‖N‖ dA.' },
        { label: `${(-a * fxVal + fzVal) * areaR}`, isCorrect: false, diagnosticBug: 'Sign error on ⟨−f_x, −f_y, 1⟩.' },
        { label: `${fDotN}`, isCorrect: false, diagnosticBug: 'Forgot to multiply by Area(R).' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Vector Flux', prompt, choices, correctChoiceId, canonicalAnswer: `${flux}`,
        stepByStepSolution: steps, why: `Flux = ${flux}.`,
      };
    },
  },
  {
    conceptId: 'em-m12-gauss-flux',
    stageId: 'em-cram-s5',
    courseId: 'engineering-math',
    relatedItemId: 'em-m12-p1',
    title: 'Gauss Divergence Closed-Ball Flux',
    shortTag: 'Gauss Div',
    lesson: {
      plainEnglish: 'For any closed 3D boundary ∂W, outward flux equals the volume integral of div(F).',
      formula: '∬_{∂W} F·n dS = ∭_W div(F) dV',
      symbolGlossary: [
        { symbol: '∂W', meaning: 'Closed 3D surface boundary' },
        { symbol: 'div(F)', meaning: 'Source density integrated inside volume W' },
      ],
      workedExample: 'div(F) = 3 on sphere R = 2 ⇒ 3 × (32π/3) = 32π.',
      examTrap: 'Using (2/3)πR³ hemisphere volume on a full sphere or vice versa.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const c1 = rng.int(2, 5);
      const c2 = rng.int(1, 3);
      const R = rng.pick([1, 2, 3]);
      // F = <c1 x, -c2 y, 3 z> => div = c1 - c2 + 3
      const divVal = c1 - c2 + 3;
      const volCoeffNum = 4 * R ** 3;
      const exactFlux = (divVal * volCoeffNum * Math.PI) / 3;
      const prompt = `Use Gauss’s Divergence Theorem to find outward flux ∬_S F · n dS of F = ⟨${c1}x, −${c2}y, 3z⟩ across closed sphere x² + y² + z² = ${R * R}.`;
      const steps = [`div(F) = ${c1} − ${c2} + 3 = ${divVal}.`, `Flux = ${divVal} × (4/3)π(${R}³) ≈ ${roundTo(exactFlux, 2)}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · Gauss', prompt, expectedNumeric: roundTo(exactFlux, 3), tolerance: 0.1,
          numericPlaceholder: 'Enter decimal', canonicalAnswer: `${roundTo((divVal * volCoeffNum) / 3, 2)}π ≈ ${roundTo(exactFlux, 2)}`,
          stepByStepSolution: steps, why: `Gauss gives div(F) × Volume(sphere).`,
        };
      }
      const piMult = roundTo((divVal * volCoeffNum) / 3, 2);
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${piMult}π`, isCorrect: true },
        { label: `${roundTo(piMult / 2, 2)}π`, isCorrect: false, diagnosticBug: 'Used hemisphere volume instead of full sphere.' },
        { label: `${roundTo(divVal * 4 * R * R, 2)}π`, isCorrect: false, diagnosticBug: 'Multiplied by surface area 4πR² instead of volume (4/3)πR³.' },
        { label: `${-piMult}π`, isCorrect: false, diagnosticBug: 'Check sign of div(F).' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Gauss Divergence', prompt, choices, correctChoiceId, canonicalAnswer: `${piMult}π`,
        stepByStepSolution: steps, why: `Flux = ${piMult}π.`,
      };
    },
  },
  {
    conceptId: 'em-m12-stokes-cap',
    stageId: 'em-cram-s5',
    courseId: 'engineering-math',
    relatedItemId: 'em-m12-p3',
    title: 'Stokes Surface-Cap Replacement',
    shortTag: 'Stokes Cap',
    lesson: {
      plainEnglish: 'Swap any curved dome S with a flat planar cap D sharing the exact same boundary loop ∂S and orientation.',
      formula: '∬_S (∇×F)·n dS = ∬_D (∇×F)·n_D dA',
      symbolGlossary: [
        { symbol: '∂S', meaning: 'Shared boundary rim' },
        { symbol: 'n_D', meaning: 'Unit normal on replacement planar cap D' },
      ],
      workedExample: 'Rim circle radius √2 on x = −2 with n = +i and (curl F)_x = −1 ⇒ −2π.',
      examTrap: 'Forgetting to match right-hand-rule normal direction on the replacement cap.',
    },
    generate(seed, tier) {
      const rng = createSeededRng(seed);
      const k = rng.pick([-3, -2, -1, 2, 3]);
      const rSq = rng.pick([2, 4, 9]);
      const coeff = k * rSq;
      const ans = roundTo(coeff * Math.PI, 3);
      const prompt = `By Stokes’ Theorem, a curved dome S shares circular rim y² + z² = ${rSq} on x = 0 (normal +i) with a flat disk D where (curl F)_x = ${k}. Compute ∬_S curl(F) · dS.`;
      const steps = [`Replace S by flat disk D of area π(${rSq}) = ${rSq}π with normal +i.`, `∬_D (${k}) dA = ${coeff}π ≈ ${ans}.`];
      if (tier === 3) {
        return {
          seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'numeric',
          tag: 'Cold Solve · Stokes Cap', prompt, expectedNumeric: ans, tolerance: 0.1,
          numericPlaceholder: 'Enter decimal', canonicalAnswer: `${coeff}π ≈ ${ans}`, stepByStepSolution: steps,
          why: `Flat cap replacement gives (curl F)_x × Area(D) = ${coeff}π.`,
        };
      }
      const { choices, correctChoiceId } = buildShuffledChoices(rng, [
        { label: `${coeff}π`, isCorrect: true },
        { label: `${-coeff}π`, isCorrect: false, diagnosticBug: 'Check sign of (curl F)_x · (+i).' },
        { label: `${k * rSq * rSq}π`, isCorrect: false, diagnosticBug: `y² + z² = ${rSq} means r² = ${rSq}, not R = ${rSq}!` },
        { label: `${2 * coeff}π`, isCorrect: false, diagnosticBug: 'Disk area is πr², not 2πr².' },
      ]);
      return {
        seed, conceptId: this.conceptId, stageId: this.stageId, tier, inputMode: 'choice',
        tag: 'Stokes Cap Replacement', prompt, choices, correctChoiceId, canonicalAnswer: `${coeff}π`,
        stepByStepSolution: steps, why: `Curl flux = ${coeff}π.`,
      };
    },
  },
];

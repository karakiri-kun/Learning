import type { BlitzTemplateSpec } from './proceduralBlitzTemplatesProb.ts';

export const ENG_MATH_BLITZ_TEMPLATES: readonly BlitzTemplateSpec[] = [
  {
    idPrefix: 'emblitz-rref',
    courseId: 'engineering-math',
    conceptId: 'em-m1-obe-consistency',
    stageId: 'em-cram-s1',
    correctModel: 'Rouché–Capelli',
    distractors: ['Cramer Determinant Rule', 'Weighted RHKD Norm', 'Stokes Curl Theorem', 'Gauss Divergence Law'],
    formulaId: 'em-m1-f2',
    formulaFallback: 'rank(A) = rank([A | b])',
    build: (rng) => {
      const k = rng.int(2, 7);
      return {
        prompt: `Row reducing [A | b] yields bottom row [0 0 0 | c − ${k}]. Which rule isolates the valid constant c?`,
        cueWords: ['bottom row', '0 0 0'],
        why: 'A zero row on the left forces the augmented RHS entry to vanish for consistency.',
      };
    },
  },
  {
    idPrefix: 'emblitz-det-scale',
    courseId: 'engineering-math',
    conceptId: 'em-m2-det-scaling',
    stageId: 'em-cram-s1',
    correctModel: 'Det Scaling kⁿ',
    distractors: ['Adjugate Transpose', 'Rank–Nullity', 'FTLI Endpoints', 'Green’s Theorem'],
    formulaId: 'em-m2-f1',
    formulaFallback: 'det(kA) = kⁿ det(A)',
    build: (rng) => {
      const n = rng.pick([3, 4]);
      const k = rng.pick([2, 3]);
      return {
        prompt: `Given det(A) for an ${n}×${n} matrix, you must evaluate det(${k}A) after a row swap.`,
        cueWords: ['det(A)', 'row swap'],
        why: 'Scaling all n rows multiplies det by kⁿ while a swap flips sign.',
      };
    },
  },
  {
    idPrefix: 'emblitz-adj',
    courseId: 'engineering-math',
    conceptId: 'em-m2-cofactor-cramer',
    stageId: 'em-cram-s1',
    correctModel: 'Adjugate Cᵀ/det(A)',
    distractors: ['Rouché–Capelli Check', 'Weighted RHKD', 'Stokes’ Theorem', 'Jacobian |J|'],
    formulaId: 'em-m2-f2',
    formulaFallback: 'A⁻¹ = Cᵀ / det(A)',
    build: (rng) => {
      const n = rng.pick([3, 4]);
      return {
        prompt: `You are handed column 1 of an ${n}×${n} matrix A and its entire cofactor matrix C to solve Ax = b.`,
        cueWords: ['cofactor matrix C', 'solve Ax = b'],
        why: 'Expand det(A) along column 1, then compute A⁻¹ = Cᵀ / det(A).',
      };
    },
  },
  {
    idPrefix: 'emblitz-nullity',
    courseId: 'engineering-math',
    conceptId: 'em-m4-rank-nullity',
    stageId: 'em-cram-s1',
    correctModel: 'Rank–Nullity',
    distractors: ['Determinant kⁿ Rule', 'Eigenvalue Shift', 'Green’s Theorem', 'Jacobian |J|'],
    formulaId: 'em-m4-f2',
    formulaFallback: 'rank(A) + nullity(A) = n',
    build: (rng) => {
      const m = rng.int(3, 4);
      const n = rng.int(5, 7);
      const p = rng.int(1, 2);
      return {
        prompt: `A ${m}×${n} matrix system Ax = b has ${p} free parameters in its solution set; find rank(A).`,
        cueWords: ['free parameters', 'rank(A)'],
        why: 'Rank–Nullity ties pivot rank + free-parameter nullity to column count n.',
      };
    },
  },
  {
    idPrefix: 'emblitz-rhkd',
    courseId: 'engineering-math',
    conceptId: 'em-m5-weighted-rhkd',
    stageId: 'em-cram-s2',
    correctModel: 'Weighted RHKD',
    distractors: ['Matrix Diagonalization', 'Jacobian |J|', 'Gauss Divergence', 'FTLI Endpoints'],
    formulaId: 'em-m5-f2',
    formulaFallback: '⟨u, v⟩ = Σ wᵢuᵢvᵢ (wᵢ > 0)',
    build: (rng) => {
      const w = rng.int(2, 5);
      return {
        prompt: `Find all unit vectors orthogonal to x under ⟨u, v⟩ = u₁v₁ + ${w}u₂v₂.`,
        cueWords: ['orthogonal', '⟨u, v⟩'],
        why: 'Solve ⟨x, y⟩ = 0 and normalize with √⟨y, y⟩ under the weighted inner product.',
      };
    },
  },
  {
    idPrefix: 'emblitz-eigen-pow',
    courseId: 'engineering-math',
    conceptId: 'em-m6-diag-power',
    stageId: 'em-cram-s2',
    correctModel: 'PDⁿP⁻¹ Form',
    distractors: ['Adjugate Cᵀ/det(A)', 'Subspace Test', 'Green’s Theorem', 'Surface Flux'],
    formulaId: 'em-m6-f3',
    formulaFallback: 'Aⁿ = P Dⁿ P⁻¹',
    build: (rng) => {
      const exp = rng.pick([2024, 2025, 2026]);
      return {
        prompt: `Given two eigenpairs (λᵢ, vᵢ) of a 2×2 matrix A, compute the exact matrix A^${exp}.`,
        cueWords: ['eigenpairs', `A^${exp}`],
        why: 'Form P from eigenvectors and compute P D^n P⁻¹.',
      };
    },
  },
  {
    idPrefix: 'emblitz-grad-dir',
    courseId: 'engineering-math',
    conceptId: 'em-m7-dir-deriv',
    stageId: 'em-cram-s3',
    correctModel: 'Unit Slope D_u f',
    distractors: ['Conservative Curl Test', 'Jacobian |J|', 'Gauss Divergence', 'Rank–Nullity'],
    formulaId: 'em-m7-f2',
    formulaFallback: 'D_u f = ∇f · (v / ‖v‖)',
    build: (rng) => {
      const a = rng.int(2, 6);
      return {
        prompt: `Find the climb slope of scalar surface f(x, y, z) in the direction of vector v = (−2, ${a}, 3).`,
        cueWords: ['climb slope', 'direction of vector'],
        why: 'Normalize v to unit u = v/‖v‖ and take ∇f · u.',
      };
    },
  },
  {
    idPrefix: 'emblitz-cons-test',
    courseId: 'engineering-math',
    conceptId: 'em-m8-conservative-param',
    stageId: 'em-cram-s3',
    correctModel: 'Curl = 0 Potential',
    distractors: ['Gauss Divergence Law', 'Det Scaling kⁿ Rule', 'Weighted RHKD Norm', 'Spherical dV Form'],
    formulaId: 'em-m8-f3',
    formulaFallback: '∂N/∂x = ∂M/∂y',
    build: (rng) => {
      const p = rng.int(2, 6);
      return {
        prompt: `Choose constant p so planar vector field F = (6 − ${p}xy) i + (px² − 8y) j has a scalar potential.`,
        cueWords: ['constant p', 'scalar potential'],
        why: 'Match cross-partials ∂M/∂y = ∂N/∂x to make curl(F) = 0.',
      };
    },
  },
  {
    idPrefix: 'emblitz-jacobian',
    courseId: 'engineering-math',
    conceptId: 'em-m9-jacobian-uv',
    stageId: 'em-cram-s3',
    correctModel: 'Inverse Jacobian |J|',
    distractors: ['Green’s Loop Theorem', 'FTLI Endpoints Rule', 'Diagonalization PDⁿP⁻¹', 'Rouché–Capelli Check'],
    formulaId: 'em-m9-f1',
    formulaFallback: 'dx dy = |1 / det(∂(u,v)/∂(x,y))| du dv',
    build: (rng) => {
      const a = rng.int(1, 3);
      return {
        prompt: `Transform a diamond region D into rectangle D* using u = y − ${a}x and v = y + ${a}x inside a double integral.`,
        cueWords: ['diamond region', 'double integral'],
        why: 'Compute |1 / det(∂(u,v)/∂(x,y))| to transform dx dy into du dv.',
      };
    },
  },
  {
    idPrefix: 'emblitz-ftli',
    courseId: 'engineering-math',
    conceptId: 'em-m10-ftli-work',
    stageId: 'em-cram-s4',
    correctModel: 'FTLI f(B) − f(A)',
    distractors: ['Green’s Loop Theorem', 'Gauss Divergence Law', 'Jacobian |J| Scale', 'Weighted RHKD Norm'],
    formulaId: 'em-m10-f2',
    formulaFallback: '∫_C ∇f · dr = f(B) − f(A)',
    build: (rng) => {
      const n = rng.int(2, 4);
      return {
        prompt: `Compute work ∫_C F · dr along r(t) = (cos^${n} t, sin t, 1) when F = ∇f has known potential f.`,
        cueWords: ['work', 'known potential f'],
        why: 'Conservative fields depend only on endpoints: f(end) − f(start).',
      };
    },
  },
  {
    idPrefix: 'emblitz-green',
    courseId: 'engineering-math',
    conceptId: 'em-m10-green-circ',
    stageId: 'em-cram-s4',
    correctModel: 'Green’s Theorem',
    distractors: ['FTLI Path Independence', 'Gauss Divergence', 'Determinant kⁿ Rule', 'Eigenvalue Shift'],
    formulaId: 'em-m10-f3',
    formulaFallback: '∮_C M dx + N dy = ∬_D (N_x − M_y) dA',
    build: (rng) => {
      const r = rng.int(2, 5);
      return {
        prompt: `Evaluate closed counterclockwise loop ∮ (4x − 6y) dx + (8x + 5y) dy around circle x² + y² = ${r * r}.`,
        cueWords: ['closed counterclockwise', 'around circle'],
        why: 'Green’s Theorem turns closed 2D loops into ∬_D (∂N/∂x − ∂M/∂y) dA.',
      };
    },
  },
  {
    idPrefix: 'emblitz-stokes',
    courseId: 'engineering-math',
    conceptId: 'em-m12-stokes-cap',
    stageId: 'em-cram-s4',
    correctModel: 'Stokes’ Theorem',
    distractors: ['Gauss Divergence', 'FTLI Path Independence', 'Rank–Nullity', 'Conservative Curl Test'],
    formulaId: 'em-m12-f3',
    formulaFallback: '∬_S (∇×F)·n dS = ∮_{∂S} F·dr',
    build: (rng) => {
      const k = rng.int(2, 6);
      return {
        prompt: `Evaluate ∬_S curl(F)·dS over open paraboloid x = ${k} − 4y² − 4z² bounded by rim x = −2.`,
        cueWords: ['curl(F)', 'open paraboloid', 'bounded by rim'],
        why: 'Stokes’ Theorem allows replacing the curved paraboloid with a flat disk cap sharing rim ∂S.',
      };
    },
  },
];

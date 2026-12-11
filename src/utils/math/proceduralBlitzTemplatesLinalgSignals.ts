/**
 * Linear Algebra & Signals & Systems Procedural Quick-ID / Recognition Blitz Templates.
 *
 * All template `conceptId` / `stageId` keys match `ALL_PROCEDURAL_CONCEPT_FAMILIES`
 * so Blitz outcomes synchronize cleanly with live BKT mastery across courses.
 */

import type { BlitzTemplateSpec } from './proceduralBlitzTemplatesProb.ts';

export const LINALG_BLITZ_TEMPLATES: readonly BlitzTemplateSpec[] = [
  {
    idPrefix: 'lablitz-rank-nullity',
    courseId: 'linear-algebra',
    conceptId: 'la-s1-dot-product',
    stageId: 'la-cram-s1',
    correctModel: 'Rank–Nullity Theorem',
    distractors: ['Determinant Test', 'SVD Low-Rank', 'Gram–Schmidt', 'Spectral Theorem'],
    formulaId: 'la-m3-f1',
    formulaFallback: '\\operatorname{rank}(A) + \\operatorname{nullity}(A) = n',
    build: (rng) => {
      const m = rng.int(3, 6);
      const n = rng.int(4, 8);
      const r = rng.int(2, Math.min(m, n) - 1);
      return {
        prompt: `An ${m}×${n} matrix A reduces to ${r} pivot columns in RREF. How many free variables span the nullspace N(A)?`,
        cueWords: ['pivot columns', 'free variables', 'nullspace'],
        why: 'Rank–Nullity immediately gives dim N(A) = (# columns n) − (# pivots r).',
      };
    },
  },
  {
    idPrefix: 'lablitz-det-inv',
    courseId: 'linear-algebra',
    conceptId: 'la-s1-rms-pythagoras',
    stageId: 'la-cram-s1',
    correctModel: 'Determinant & Invertibility',
    distractors: ['Least Squares', 'Rank–Nullity Theorem', 'Orthogonal Projection', 'Jacobian'],
    formulaId: 'la-m4-f1',
    formulaFallback: '\\det(A) \\neq 0 \\iff A\\text{ invertible},\\quad \\det(kA) = k^n \\det(A)',
    build: (rng) => {
      const n = rng.pick([2, 3, 4]);
      const k = rng.pick([2, 3, -2]);
      return {
        prompt: `You scale every entry of an invertible ${n}×${n} matrix A by ${k} and want the new volume scaling factor det(${k}A).`,
        cueWords: ['scale every entry', 'volume scaling factor'],
        why: 'Scaling every row of an n×n matrix multiplies the determinant by k^n (not k!).',
      };
    },
  },
  {
    idPrefix: 'lablitz-proj',
    courseId: 'linear-algebra',
    conceptId: 'la-s3-1d-ls',
    stageId: 'la-cram-s3',
    correctModel: 'Orthogonal Projection / Least Squares',
    distractors: ['Eigenvalue Equation', 'Determinant Test', 'LU Factorization', 'Chain Rule Jacobian'],
    formulaId: 'la-m5-f2',
    formulaFallback: 'A^T A \\hat{x} = A^T b,\\quad e = b - A\\hat{x} \\perp C(A)',
    build: (rng) => {
      const m = rng.pick([6, 8, 10, 12]);
      const n = rng.pick([2, 3]);
      return {
        prompt: `An overdetermined ${m}×${n} sensor system Ax = b has no exact solution, so you need the closest vector in C(A) minimizing ||Ax − b||².`,
        cueWords: ['overdetermined', 'no exact solution', 'closest vector'],
        why: 'Minimizing ||Ax − b||² projects b orthogonally onto C(A) via the Normal Equations AᵀA x̂ = Aᵀb.',
      };
    },
  },
  {
    idPrefix: 'lablitz-eigen',
    courseId: 'linear-algebra',
    conceptId: 'la-s4-ridge',
    stageId: 'la-cram-s4',
    correctModel: 'Eigenvalue Trace & Det Shortcuts',
    distractors: ['Rank–Nullity Theorem', 'Gram–Schmidt', 'Orthogonal Projection', 'SVD Low-Rank'],
    formulaId: 'la-m7-f2',
    formulaFallback: '\\sum \\lambda_i = \\operatorname{tr}(A),\\quad \\prod \\lambda_i = \\det(A)',
    build: (rng) => {
      const n = rng.pick([2, 3]);
      return {
        prompt: `You need the eigenvalues of a ${n}×${n} matrix A quickly by checking how they add to the diagonal sum and multiply to the determinant.`,
        cueWords: ['eigenvalues', 'diagonal sum', 'determinant'],
        why: 'Trace = sum of eigenvalues and det(A) = product of eigenvalues catch algebra mistakes in 2 seconds.',
      };
    },
  },
  {
    idPrefix: 'lablitz-svd',
    courseId: 'linear-algebra',
    conceptId: 'la-s4-kkt-size',
    stageId: 'la-cram-s4',
    correctModel: 'SVD / Eckart–Young Low-Rank',
    distractors: ['LU Factorization', 'Rank–Nullity Theorem', 'Determinant Test', 'Jacobian'],
    formulaId: 'la-m8-f1',
    formulaFallback: 'A = U \\Sigma V^T,\\quad \\sigma_i = \\sqrt{\\lambda_i(A^T A)}',
    build: (rng) => {
      const m = rng.pick([100, 256, 512]);
      const n = rng.pick([60, 120, 200]);
      const k = rng.pick([2, 3, 5]);
      return {
        prompt: `To compress a rectangular ${m}×${n} image matrix keeping only the top ${k} singular components with smallest Frobenius error, which decomposition applies?`,
        cueWords: ['rectangular', 'compress', 'singular components'],
        why: 'SVD works on ANY rectangular m×n matrix, and keeping the top-k σᵢ uᵢ vᵢᵀ gives the optimal rank-k approximation.',
      };
    },
  },
  {
    idPrefix: 'lablitz-psd',
    courseId: 'linear-algebra',
    conceptId: 'la-s5-splines-inverse',
    stageId: 'la-cram-s5',
    correctModel: 'Symmetric Positive Definite (SPD)',
    distractors: ['Orthogonal Matrix', 'Rank–Nullity Theorem', 'LU Factorization', 'SVD Low-Rank'],
    formulaId: 'la-m9-f1',
    formulaFallback: 'x^T A x > 0 \\;\\forall x\\neq 0 \\iff \\text{all } \\lambda_i > 0',
    build: (rng) => {
      const n = rng.pick([2, 3]);
      return {
        prompt: `A symmetric ${n}×${n} Hessian matrix defines an energy bowl E(x) = xᵀAx. You need to guarantee a strict global minimum with strictly positive curvature in every direction.`,
        cueWords: ['symmetric', 'energy bowl', 'strictly positive'],
        why: 'Symmetric Positive Definite (all eigenvalues > 0 / all leading principal minors > 0) guarantees xᵀAx > 0 for every nonzero x.',
      };
    },
  },
  {
    idPrefix: 'lablitz-jacobian',
    courseId: 'linear-algebra',
    conceptId: 'la-s2-jacobian-shape',
    stageId: 'la-cram-s2',
    correctModel: 'Jacobian Matrix (Multivariable Chain Rule)',
    distractors: ['Eigenvalue Equation', 'Gram–Schmidt', 'Symmetric Positive Definite (SPD)', 'Rank–Nullity Theorem'],
    formulaId: 'la-m10-f1',
    formulaFallback: 'J_f \\in \\mathbb{R}^{m \\times n},\\quad (J_f)_{ij} = \\frac{\\partial f_i}{\\partial x_j}',
    build: (rng) => {
      const n = rng.int(2, 5);
      const m = rng.int(2, 5);
      return {
        prompt: `A smooth neural layer maps inputs in R^${n} to outputs in R^${m}. What matrix packs all first partial derivatives ∂f_i/∂x_j for local linear approximation?`,
        cueWords: [`R^${n}`, `R^${m}`, 'partial derivatives'],
        why: 'A map Rⁿ → Rᵐ has an m×n Jacobian matrix (rows = outputs, columns = inputs).',
      };
    },
  },
  {
    idPrefix: 'lablitz-gram-schmidt',
    courseId: 'linear-algebra',
    conceptId: 'la-s5-qr-scaling',
    stageId: 'la-cram-s5',
    correctModel: 'Gram–Schmidt / QR Factorization',
    distractors: ['SVD / Eckart–Young Low-Rank', 'Determinant & Invertibility', 'Symmetric Positive Definite (SPD)', 'Jacobian Matrix'],
    formulaId: 'la-m6-f1',
    formulaFallback: 'A = Q R \\quad (Q^T Q = I,\\; R\\text{ upper triangular})',
    build: (rng) => {
      const k = rng.pick([2, 3, 4]);
      return {
        prompt: `You have ${k} linearly independent basis vectors and need to subtract their overlapping shadows one by one to form an orthonormal basis Q.`,
        cueWords: ['subtract their overlapping shadows', 'orthonormal basis'],
        why: 'Gram–Schmidt orthogonalizes columns sequentially into orthonormal Q and upper-triangular R (A = QR).',
      };
    },
  },
];

export const SIGNALS_BLITZ_TEMPLATES: readonly BlitzTemplateSpec[] = [
  {
    idPrefix: 'sblitz-conv',
    courseId: 'signals-systems',
    conceptId: 'sns-s1-shift-scale',
    stageId: 'sns-cram-s1',
    correctModel: 'LTI Convolution',
    distractors: ['Nyquist Sampling', 'Laplace ROC', 'Bode Asymptote', 'Parseval Energy'],
    formulaId: 'sns-m2-f1',
    formulaFallback: 'y[n] = \\sum_k x[k]\\,h[n-k],\\quad L_y = L_x + L_h - 1',
    build: (rng) => {
      const lx = rng.int(3, 6);
      const lh = rng.int(2, 5);
      return {
        prompt: `An input sequence of length ${lx} passes through a discrete LTI filter whose impulse response h[n] has length ${lh}. Find the exact output sequence and its length.`,
        cueWords: ['LTI filter', 'impulse response', 'length'],
        why: 'Any LTI system output is x[n] * h[n] (flip-and-slide convolution), with total length L_x + L_h − 1.',
      };
    },
  },
  {
    idPrefix: 'sblitz-nyquist',
    courseId: 'signals-systems',
    conceptId: 'sns-s3-nyquist',
    stageId: 'sns-cram-s3',
    correctModel: 'Nyquist Sampling & Aliasing',
    distractors: ['LTI Convolution', 'Laplace Final Value Theorem', 'Bode Corner Slope', 'Z-Transform ROC'],
    formulaId: 'sns-m7-f1',
    formulaFallback: 'f_s > 2 f_{\\max},\\quad f_{\\text{alias}} = |f_0 - k f_s|',
    build: (rng) => {
      const f0 = rng.pick([600, 700, 850, 900]);
      const fs = rng.pick([800, 1000, 1200]);
      return {
        prompt: `A continuous cosine at ${f0} Hz is sampled by an ADC at ${fs} Hz without an anti-aliasing filter. Find the apparent folded baseband frequency.`,
        cueWords: ['sampled by an ADC', 'anti-aliasing', 'folded'],
        why: 'When f_s ≤ 2 f_max, spectral replicas overlap and fold f₀ into |f₀ − k·f_s| inside [0, f_s/2].',
      };
    },
  },
  {
    idPrefix: 'sblitz-laplace-roc',
    courseId: 'signals-systems',
    conceptId: 'sns-s2-roc-stability',
    stageId: 'sns-cram-s2',
    correctModel: 'Laplace s-Plane ROC & Stability',
    distractors: ['Nyquist Sampling & Aliasing', 'DFT Bin Resolution', 'LTI Convolution', 'AM Modulation'],
    formulaId: 'sns-m9-f2',
    formulaFallback: '\\text{Causal \\& BIBO stable} \\iff \\forall k\\; \\operatorname{Re}(p_k) < 0',
    build: (rng) => {
      const p = rng.pick([-3, -2, 1, 2]);
      return {
        prompt: `A causal continuous-time transfer function H(s) has a pole at s = ${p}. Determine its right-half-plane ROC and whether it is BIBO stable.`,
        cueWords: ['causal', 'pole at s =', 'BIBO stable'],
        why: 'Causal systems have ROC to the right of the rightmost pole; BIBO stability requires the jω-axis (Re(s)=0) to lie inside the ROC.',
      };
    },
  },
  {
    idPrefix: 'sblitz-z-roc',
    courseId: 'signals-systems',
    conceptId: 'sns-s1-bibo-even',
    stageId: 'sns-cram-s1',
    correctModel: 'Z-Transform Unit-Circle Stability',
    distractors: ['Laplace s-Plane ROC & Stability', 'Nyquist Sampling & Aliasing', 'Parseval Energy', 'Bode Asymptote'],
    formulaId: 'sns-m10-f2',
    formulaFallback: '\\text{Causal DT stable} \\iff \\forall k\\; |p_k| < 1',
    build: (rng) => {
      const r = rng.pick(['0.6', '0.8', '1.2', '1.5']);
      return {
        prompt: `A causal discrete-time IIR filter has its outermost pole at |z| = ${r}. Determine whether the ROC includes the unit circle so the filter is BIBO stable.`,
        cueWords: ['causal discrete-time', 'pole at |z|', 'unit circle'],
        why: 'Causal DT filters have exterior ROC |z| > max|p_k|; BIBO stability requires every pole strictly INSIDE the unit circle (|p_k| < 1).',
      };
    },
  },
  {
    idPrefix: 'sblitz-bode',
    courseId: 'signals-systems',
    conceptId: 'sns-s4-bode-slope',
    stageId: 'sns-cram-s4',
    correctModel: 'Bode Magnitude & Corner Slope',
    distractors: ['Z-Transform Unit-Circle Stability', 'LTI Convolution', 'Nyquist Sampling & Aliasing', 'DFT Bin Resolution'],
    formulaId: 'sns-m6-f2',
    formulaFallback: '|H|_{\\text{dB}} = 20\\log_{10}|H|,\\quad -3\\text{ dB at }\\omega_c,\\; -20\\text{ dB/dec}',
    build: (rng) => {
      const wc = rng.pick([10, 50, 100, 1000]);
      return {
        prompt: `A first-order RC low-pass filter has cutoff ω_c = ${wc} rad/s. Find the gain drop in dB at the corner frequency and its high-frequency roll-off per decade.`,
        cueWords: ['cutoff', 'in dB', 'roll-off per decade'],
        why: 'A single real pole drops −3 dB at ω = ω_c and rolls off at −20 dB/decade above ω_c.',
      };
    },
  },
  {
    idPrefix: 'sblitz-parseval',
    courseId: 'signals-systems',
    conceptId: 'sns-s5-dc-area',
    stageId: 'sns-cram-s5',
    correctModel: 'Parseval’s Energy Theorem',
    distractors: ['Bode Magnitude & Corner Slope', 'Laplace s-Plane ROC & Stability', 'Nyquist Sampling & Aliasing', 'LTI Convolution'],
    formulaId: 'sns-m4-f3',
    formulaFallback: 'E = \\int |x(t)|^2\\,dt = \\frac{1}{2\\pi}\\int |X(j\\omega)|^2\\,d\\omega',
    build: (rng) => {
      const bw = rng.pick([5, 10, 20, 40]);
      return {
        prompt: `You are given only the spectrum X(jω) over |ω| ≤ ${bw} rad/s and asked for the total time-domain signal energy ∫|x(t)|² dt without taking an inverse transform.`,
        cueWords: ['spectrum', 'total time-domain signal energy', 'without taking an inverse'],
        why: 'Parseval’s Theorem lets you integrate squared magnitude directly in frequency (remembering the 1/(2π) factor in ω!).',
      };
    },
  },
  {
    idPrefix: 'sblitz-dft',
    courseId: 'signals-systems',
    conceptId: 'sns-s4-fft-pad',
    stageId: 'sns-cram-s4',
    correctModel: 'DFT / FFT Frequency Bin Spacing',
    distractors: ['Parseval’s Energy Theorem', 'Laplace s-Plane ROC & Stability', 'LTI Convolution', 'Bode Magnitude & Corner Slope'],
    formulaId: 'sns-m8-f1',
    formulaFallback: '\\Delta f = \\frac{f_s}{N},\\quad f_k = k \\cdot \\frac{f_s}{N}',
    build: (rng) => {
      const fs = rng.pick([1000, 2000, 4000, 8000]);
      const N = rng.pick([64, 128, 256, 512]);
      const k = rng.int(4, 15);
      return {
        prompt: `You compute an ${N}-point FFT of audio sampled at ${fs} Hz and see a spectral peak at bin index k = ${k}. What analog frequency in Hz does bin ${k} represent?`,
        cueWords: [`${N}-point FFT`, `bin index k = ${k}`, 'analog frequency'],
        why: 'DFT bin spacing is Δf = f_s / N, so bin k maps directly to k · f_s / N Hz.',
      };
    },
  },
  {
    idPrefix: 'sblitz-modulation',
    courseId: 'signals-systems',
    conceptId: 'sns-s2-dc-gain',
    stageId: 'sns-cram-s2',
    correctModel: 'Cosine Modulation (Frequency Shift)',
    distractors: ['DFT / FFT Frequency Bin Spacing', 'Z-Transform Unit-Circle Stability', 'LTI Convolution', 'Parseval’s Energy Theorem'],
    formulaId: 'sns-m5-f2',
    formulaFallback: 'x(t)\\cos(\\omega_c t) \\leftrightarrow \\tfrac{1}{2}[X(j(\\omega-\\omega_c)) + X(j(\\omega+\\omega_c))]',
    build: (rng) => {
      const fc = rng.pick([10, 25, 50, 100]);
      return {
        prompt: `A baseband message m(t) is multiplied in time by cos(2π·${fc}t). Where do the two half-amplitude copies of its spectrum move?`,
        cueWords: ['multiplied in time', 'cos(', 'copies of its spectrum'],
        why: 'Multiplying by cos(ω_c t) splits the spectrum into two ½-scaled copies shifted to +ω_c and −ω_c.',
      };
    },
  },
];

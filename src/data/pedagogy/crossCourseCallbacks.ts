import { getMathPlannerModules } from '../courseModuleCatalog.ts';
import type { MathCourseId, MathCourseProgress } from '../../types/course.ts';

export interface CrossCourseCallbackSpec {
  readonly id: string;
  readonly targetModuleId: string;
  readonly sourceCourseId: MathCourseId;
  readonly sourceCourseLabel: string;
  readonly sourceModuleIds: readonly string[];
  readonly jumpModuleId: string;
  readonly title: string;
  readonly message: string;
}

export const CROSS_COURSE_CALLBACKS: readonly CrossCourseCallbackSpec[] = [
  {
    id: 'cb-em5-from-la',
    targetModuleId: 'em-m5',
    sourceCourseId: 'linear-algebra',
    sourceCourseLabel: 'Linear Algebra (VMLS)',
    sourceModuleIds: ['la-m1', 'la-m3'],
    jumpModuleId: 'la-m3',
    title: 'Connection from Linear Algebra (VMLS)',
    message:
      'You already used Euclidean dot products aᵀb and angles in VMLS—here we generalize that inner product with positive weights wᵢ > 0 (RHKD).',
  },
  {
    id: 'cb-em6-from-la6',
    targetModuleId: 'em-m6',
    sourceCourseId: 'linear-algebra',
    sourceCourseLabel: 'Linear Algebra (VMLS)',
    sourceModuleIds: ['la-m6'],
    jumpModuleId: 'la-m6',
    title: 'Connection from VMLS Dynamical Systems',
    message:
      'Remember simulating x_{t+1} = Ax_t step-by-step in VMLS? Dominant eigenvalue λ₁ predicts that asymptotic growth rate in closed form.',
  },
  {
    id: 'cb-em9-from-la5',
    targetModuleId: 'em-m9',
    sourceCourseId: 'linear-algebra',
    sourceCourseLabel: 'Linear Algebra (VMLS)',
    sourceModuleIds: ['la-m5'],
    jumpModuleId: 'la-m5',
    title: 'Connection from VMLS Jacobians',
    message:
      'In VMLS you used the Jacobian matrix Df(z) for 1st-order Taylor linearization—here |det Df| measures how a uv-transform stretches integral area.',
  },
  {
    id: 'cb-la5-from-em7',
    targetModuleId: 'la-m5',
    sourceCourseId: 'engineering-math',
    sourceCourseLabel: 'Engineering Math IA (MA2072)',
    sourceModuleIds: ['em-m7', 'em-m9'],
    jumpModuleId: 'em-m7',
    title: 'Connection from Engineering Math IA',
    message:
      'You already computed partial slopes ∇f and Jacobian determinants in MA2072—here Df(z) packages all partial derivatives for multivariable Taylor linearization.',
  },
  {
    id: 'cb-la7-from-em',
    targetModuleId: 'la-m7',
    sourceCourseId: 'engineering-math',
    sourceCourseLabel: 'Engineering Math IA (MA2072)',
    sourceModuleIds: ['em-m1', 'em-m4'],
    jumpModuleId: 'em-m1',
    title: 'Connection from MA2072 Exact Systems',
    message:
      'In MA2072 you solved exact Ax = b systems via RREF—when tall noisy systems have no exact solution, Least Squares projects b orthogonally onto Col(A).',
  },
  {
    id: 'cb-prob5-from-em9',
    targetModuleId: 'prob-m5',
    sourceCourseId: 'engineering-math',
    sourceCourseLabel: 'Engineering Math IA (MA2072)',
    sourceModuleIds: ['em-m9'],
    jumpModuleId: 'em-m9',
    title: 'Connection from MA2072 Multiple Integrals',
    message:
      'Same 2D region-sweeping and integration-order reversal mechanics you practiced in MA2072 M9—now applied to joint probability density volume.',
  },
  {
    id: 'cb-mp4-from-sns6',
    targetModuleId: 'mp-m4',
    sourceCourseId: 'signals-systems',
    sourceCourseLabel: 'Signals & Systems',
    sourceModuleIds: ['sns-m6'],
    jumpModuleId: 'sns-m6',
    title: 'Connection from Signals & Systems ADC / Sampling',
    message:
      'You already derived PCM uniform quantization Δ = V_FSR/2^B and Nyquist bounds in Signals & Systems—here those exact limits govern ESP32 SAR/Flash ADCs and conditioning.',
  },
  {
    id: 'cb-mp7-from-sns',
    targetModuleId: 'mp-m7',
    sourceCourseId: 'signals-systems',
    sourceCourseLabel: 'Signals & Systems',
    sourceModuleIds: ['sns-m3', 'sns-m7'],
    jumpModuleId: 'sns-m3',
    title: 'Connection from Signals & Systems (PSD → Sismik)',
    message:
      'Remember deriving difference equations and Laplace pole stability in Signals (PSD)? In EL3012 (Sismik), we turn that exact filter math into deterministic T_s C code.',
  },
  {
    id: 'cb-mp7-from-ieee6',
    targetModuleId: 'mp-m7',
    sourceCourseId: 'ieee754',
    sourceCourseLabel: 'IEEE Std 754-2019',
    sourceModuleIds: ['ieee-m6', 'ieee-m10'],
    jumpModuleId: 'ieee-m6',
    title: 'Connection from IEEE 754-2019 (FMA & Reproducibility)',
    message:
      'You already saw how single-rounded FMA prevents cancellation and why Clause 10.4 bans value-changing reassociation—the same rules govern bit-reproducible Bilinear filter implementations on embedded targets.',
  },
  {
    id: 'cb-la7-from-ieee5',
    targetModuleId: 'la-m7',
    sourceCourseId: 'ieee754',
    sourceCourseLabel: 'IEEE Std 754-2019',
    sourceModuleIds: ['ieee-m5', 'ieee-m6'],
    jumpModuleId: 'ieee-m5',
    title: 'Connection from IEEE 754-2019 (NaN, totalOrder & FMA)',
    message:
      'In IEEE 754 you studied NaN trichotomy failures, canonical totalOrder, and FMA residual precision—those exact properties explain why QR avoids catastrophic cancellation in normal equations AᵀA.',
  },
];

function hasStudiedAnyModule(
  courseId: MathCourseId,
  moduleIds: readonly string[],
  progress?: MathCourseProgress
): boolean {
  if (!progress) return false;
  const completedSet = new Set([...progress.completedProblemIds, ...progress.passedTrapIds]);
  if (completedSet.size === 0) return false;
  const catalogMods = getMathPlannerModules(courseId);
  return moduleIds.some((modId) => {
    const mod = catalogMods.find((m) => m.id === modId);
    if (!mod) return false;
    return (
      mod.problemIds.some((id) => completedSet.has(id)) ||
      mod.trapIds.some((id) => completedSet.has(id))
    );
  });
}

/**
 * Recall-Only Conditional Cross-Course Callbacks:
 * Returns callbacks ONLY when the learner has completed >= 1 item in the referenced
 * source module(s) of the other course, preventing lock-outs and first-timer noise.
 */
export function resolveActiveCrossCourseCallbacks(
  targetModuleId: string,
  mathProgressByCourse: Partial<Record<MathCourseId, MathCourseProgress>>
): CrossCourseCallbackSpec[] {
  return CROSS_COURSE_CALLBACKS.filter(
    (cb) =>
      cb.targetModuleId === targetModuleId &&
      hasStudiedAnyModule(cb.sourceCourseId, cb.sourceModuleIds, mathProgressByCourse[cb.sourceCourseId])
  );
}

import type { DesignConstraintCheck, DesignMetricReadout, DesignParamSpec, DesignValues } from './designConstraintVerifier.ts';

export type DiagramKind = 'direct-form-2' | 'pole-zero' | 'kkt-blocks';

export interface DiagramEvaluation {
  readonly metrics: readonly DesignMetricReadout[];
  readonly checks: readonly DesignConstraintCheck[];
  readonly summary: string;
  /** Optional impulse samples for Direct Form II sparkline preview. */
  readonly impulseSamples?: readonly number[];
  /** Optional pole/zero coordinates for z-Plane SVG preview. */
  readonly poleZeroPlot?: {
    readonly poles: ReadonlyArray<{ re: number; im: number }>;
    readonly zeros: ReadonlyArray<{ re: number; im: number }>;
  };
  /** Optional 2x2 KKT block labels for KKT SVG preview. */
  readonly kktBlocks?: {
    readonly tl: string;
    readonly tr: string;
    readonly bl: string;
    readonly br: string;
    readonly rhsTop: string;
    readonly rhsBot: string;
    readonly dimLabel: string;
  };
}

export interface DiagramAnswerSpec {
  readonly kind: 'diagram';
  readonly diagramType: DiagramKind;
  readonly params: readonly DesignParamSpec[];
  readonly evaluate: (values: DesignValues) => DiagramEvaluation;
  readonly canonicalSolution: DesignValues;
  readonly canonicalFlawedAttempt: DesignValues;
  readonly canonicalDisplay: string;
}

/**
 * Computes exact N-sample impulse response h[0..N-1] of a Direct Form II IIR filter:
 *   H(z) = (b0 + b1*z^-1 + b2*z^-2) / (1 + a1*z^-1 + a2*z^-2)
 *   w[n] = x[n] - a1*w[n-1] - a2*w[n-2]
 *   y[n] = b0*w[n] + b1*w[n-1] + b2*w[n-2]
 */
export function evaluateDirectForm2Impulse(
  coeffs: { b0: number; b1: number; b2: number; a1: number; a2: number },
  length = 16
): number[] {
  const w: number[] = new Array(length).fill(0);
  const h: number[] = new Array(length).fill(0);
  for (let n = 0; n < length; n++) {
    const x = n === 0 ? 1 : 0;
    const w1 = n >= 1 ? w[n - 1] : 0;
    const w2 = n >= 2 ? w[n - 2] : 0;
    w[n] = x - coeffs.a1 * w1 - coeffs.a2 * w2;
    h[n] = coeffs.b0 * w[n] + coeffs.b1 * w1 + coeffs.b2 * w2;
  }
  return h;
}

/**
 * Evaluates discrete-time transfer function magnitude |H(e^{j*omega})| for
 * conjugate poles at r*e^{±j*theta} and conjugate/real zeros.
 */
export function evaluatePoleZeroMagnitude(params: {
  poles: ReadonlyArray<{ re: number; im: number }>;
  zeros: ReadonlyArray<{ re: number; im: number }>;
  omegaRad: number;
}): number {
  const zRe = Math.cos(params.omegaRad);
  const zIm = Math.sin(params.omegaRad);
  let num = 1;
  for (const z of params.zeros) {
    num *= Math.hypot(zRe - z.re, zIm - z.im);
  }
  let den = 1;
  for (const p of params.poles) {
    den *= Math.hypot(zRe - p.re, zIm - p.im);
  }
  return den < 1e-9 ? 1e6 : num / den;
}

/**
 * Deterministic structural evaluator for a KKT constrained-LS block system:
 *   [ 2 A^T A   C^T ] [ x_hat ] = [ 2 A^T b ]
 *   [   C        0  ] [   z   ]   [    d    ]
 */
export function evaluateKktBlockAssembly(input: {
  tl: string;
  tr: string;
  bl: string;
  br: string;
  rhsTop: string;
  rhsBot: string;
  n: number;
  p: number;
  declaredDim: number;
}): {
  checks: readonly DesignConstraintCheck[];
  allBlocksValid: boolean;
} {
  const expectedDim = input.n + input.p;
  const checks: DesignConstraintCheck[] = [
    {
      id: 'kkt-tl',
      label: 'Top-left Hessian block is 2AᵀA (n × n)',
      passed: input.tl === '2AtA',
      detail: input.tl === '2AtA' ? '2AᵀA' : input.tl,
      hint: 'Differentiating ‖Ax − b‖² + zᵀ(Cx − d) w.r.t. x produces 2AᵀAx + Cᵀz = 2Aᵀb.',
    },
    {
      id: 'kkt-symmetry',
      label: 'Off-diagonal constraint blocks are symmetric transposes (Cᵀ top-right, C bottom-left)',
      passed: input.tr === 'Ct' && input.bl === 'C',
      detail: `TR=${input.tr}, BL=${input.bl}`,
      hint: 'Place Cᵀ (n × p) in top-right and C (p × n) in bottom-left so the KKT matrix is symmetric.',
    },
    {
      id: 'kkt-br-zero',
      label: 'Bottom-right block is 0 (p × p zero block)',
      passed: input.br === '0',
      detail: `BR=${input.br}`,
      hint: 'Equality constraint Cx = d has no z term, so the bottom-right block is strictly 0.',
    },
    {
      id: 'kkt-rhs',
      label: 'Right-hand side stacks [2Aᵀb ; d]',
      passed: input.rhsTop === '2Atb' && input.rhsBot === 'd',
      detail: `[${input.rhsTop} ; ${input.rhsBot}]`,
      hint: 'Top RHS is 2Aᵀb and bottom RHS is constraint target vector d.',
    },
    {
      id: 'kkt-dim',
      label: `Square KKT dimension equals (n + p) × (n + p) = ${expectedDim} × ${expectedDim}`,
      passed: input.declaredDim === expectedDim,
      detail: `${input.declaredDim} × ${input.declaredDim}`,
      hint: `With n = ${input.n} primal unknowns and p = ${input.p} multipliers, total size is ${expectedDim} × ${expectedDim}.`,
    },
  ];
  return { checks, allBlocksValid: checks.every((c) => c.passed) };
}

export function getDefaultDiagramValues(spec: DiagramAnswerSpec): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {};
  for (const p of spec.params) out[p.id] = p.defaultValue;
  return out;
}

export function serializeDiagramValues(values: DesignValues): string {
  return JSON.stringify(values);
}

export function parseDiagramValues(
  rawInput: string,
  spec: DiagramAnswerSpec
): Record<string, number | string | boolean> {
  const defaults = getDefaultDiagramValues(spec);
  if (!rawInput || !rawInput.trim()) return defaults;
  try {
    const parsed = JSON.parse(rawInput) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    for (const p of spec.params) {
      const val = parsed[p.id];
      if ((p.kind === 'number' || p.kind === 'bitmask') && typeof val === 'number' && Number.isFinite(val)) {
        defaults[p.id] = val;
      } else if (p.kind === 'select' && typeof val === 'string' && p.options.some((o) => o.id === val)) {
        defaults[p.id] = val;
      } else if (p.kind === 'boolean' && typeof val === 'boolean') {
        defaults[p.id] = val;
      }
    }
  } catch {
    return defaults;
  }
  return defaults;
}

export function verifyDiagramAnswer(spec: DiagramAnswerSpec, rawInput: string) {
  const values = parseDiagramValues(rawInput, spec);
  const evaluation = spec.evaluate(values);
  const total = evaluation.checks.length;
  const passedCount = evaluation.checks.filter((c) => c.passed).length;
  const passed = total > 0 && passedCount === total;
  const firstFailed = evaluation.checks.find((c) => !c.passed);

  return {
    passed,
    evaluatedDisplay: evaluation.summary,
    checks: evaluation.checks,
    feedback: passed
      ? `Structural diagram verified (${passedCount}/${total} invariants met)! ${evaluation.summary}`
      : `${passedCount}/${total} structural invariants met. Fix: ${firstFailed?.label ?? 'check failed invariants below'}.`,
    formatTip: !passed && firstFailed?.hint ? firstFailed.hint : undefined,
  };
}

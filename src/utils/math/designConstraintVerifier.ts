export type DesignParamValue = number | string | boolean;
export type DesignValues = Readonly<Record<string, DesignParamValue>>;

export type DesignParamSpec =
  | {
      id: string;
      kind: 'number';
      label: string;
      unit?: string;
      min: number;
      max: number;
      step: number;
      defaultValue: number;
      helper?: string;
    }
  | {
      id: string;
      kind: 'select';
      label: string;
      options: ReadonlyArray<{ id: string; label: string }>;
      defaultValue: string;
      helper?: string;
    }
  | {
      id: string;
      kind: 'boolean';
      label: string;
      trueLabel?: string;
      falseLabel?: string;
      defaultValue: boolean;
      helper?: string;
    }
  | {
      id: string;
      kind: 'bitmask';
      label: string;
      bits: number;
      bitPrefix?: string;
      defaultValue: number;
      helper?: string;
    };

export interface DesignMetricReadout {
  label: string;
  value: string;
  tone?: 'neutral' | 'accent' | 'warn';
}

export interface DesignConstraintCheck {
  id: string;
  label: string;
  passed: boolean;
  detail?: string;
  hint?: string;
}

export interface DesignEvaluation {
  metrics: readonly DesignMetricReadout[];
  checks: readonly DesignConstraintCheck[];
  summary: string;
}

export interface DesignAnswerSpec {
  kind: 'design';
  params: readonly DesignParamSpec[];
  evaluate: (values: DesignValues) => DesignEvaluation;
  /** Verified passing reference design used by Curriculum Doctor self-check. */
  canonicalSolution: DesignValues;
  /** Verified failing design used by Curriculum Doctor to guard against vacuously passing specs. */
  canonicalFlawedAttempt: DesignValues;
  /** Human-readable example valid design shown in worked solutions. */
  canonicalDisplay: string;
}

export function getDefaultDesignValues(spec: DesignAnswerSpec): Record<string, DesignParamValue> {
  const out: Record<string, DesignParamValue> = {};
  for (const p of spec.params) {
    out[p.id] = p.defaultValue;
  }
  return out;
}

export function serializeDesignValues(values: DesignValues): string {
  return JSON.stringify(values);
}

export function parseDesignValues(
  rawInput: string,
  spec: DesignAnswerSpec
): Record<string, DesignParamValue> {
  const defaults = getDefaultDesignValues(spec);
  if (!rawInput || !rawInput.trim()) return defaults;
  try {
    const parsed = JSON.parse(rawInput) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    for (const p of spec.params) {
      const val = parsed[p.id];
      if (p.kind === 'number' || p.kind === 'bitmask') {
        if (typeof val === 'number' && Number.isFinite(val)) {
          defaults[p.id] = val;
        }
      } else if (p.kind === 'select') {
        if (typeof val === 'string' && p.options.some((o) => o.id === val)) {
          defaults[p.id] = val;
        }
      } else if (p.kind === 'boolean') {
        if (typeof val === 'boolean') {
          defaults[p.id] = val;
        }
      }
    }
  } catch {
    return defaults;
  }
  return defaults;
}

export interface DesignVerificationOutcome {
  passed: boolean;
  evaluatedDisplay: string;
  feedback: string;
  formatTip?: string;
  checks: readonly DesignConstraintCheck[];
}

export function verifyDesignAnswer(
  spec: DesignAnswerSpec,
  rawInput: string
): DesignVerificationOutcome {
  const values = parseDesignValues(rawInput, spec);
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
      ? `Design verified (${passedCount}/${total} constraints met)! ${evaluation.summary}`
      : `${passedCount}/${total} engineering constraints met. Fix: ${firstFailed?.label ?? 'check failed constraints below'}.`,
    formatTip: !passed && firstFailed?.hint ? firstFailed.hint : undefined,
  };
}

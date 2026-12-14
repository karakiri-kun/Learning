import type { DesignConstraintCheck } from './designConstraintVerifier.ts';

export type FlowchartMode = 'fsm' | 'decision';

export interface FlowchartNodeSpec {
  readonly id: string;
  readonly label: string;
  readonly shape: 'state' | 'decision' | 'terminal';
  readonly x: number;
  readonly y: number;
  /** Output emitted in FSM mode (Moore state output) or terminal classification in decision mode. */
  readonly output?: string;
  /** For decision diamonds: key in `testCase.predicates` evaluated as `'yes'` or `'no'`. */
  readonly predicateKey?: string;
}

export interface FlowchartTransitionSlot {
  readonly id: string;
  readonly from: string;
  /** Human-readable branch label shown on the SVG edge and wiring dropdown (e.g. "btn=1", "Yes", "cnt ≥ T"). */
  readonly conditionLabel: string;
  /** For FSM mode: input symbol matched (e.g. `'1'`, `'0'`, `'*'`). For decision mode: `'yes'` or `'no'`. */
  readonly matchInput: string;
  /** Optional counter guard (for Extended FSMs): branch fires when `cnt >= threshold`. */
  readonly guardThreshold?: number;
  /** Optional editable threshold range for Extended FSM counter guards. */
  readonly editableThreshold?: {
    readonly label: string;
    readonly min: number;
    readonly max: number;
    readonly step: number;
    readonly defaultValue: number;
  };
  /** Optional counter update when this transition fires. */
  readonly counterOp?: 'inc' | 'reset';
  readonly defaultTarget: string;
  readonly allowedTargets?: readonly string[];
  readonly locked?: boolean;
}

export interface FlowchartTestCase {
  readonly id: string;
  readonly label: string;
  /** For FSM mode: ordered input symbols per clock tick. */
  readonly fsmInputs?: readonly string[];
  /** For FSM mode: expected Moore output sequence (same length as `fsmInputs`). */
  readonly expectedOutputs?: readonly string[];
  /** For decision mode: map of predicateKey -> `'yes' | 'no'`. */
  readonly predicates?: Readonly<Record<string, 'yes' | 'no'>>;
  /** For decision mode: expected terminal node output/id. */
  readonly expectedTerminal?: string;
  readonly hint?: string;
}

export interface FlowchartPayload {
  readonly edges: Readonly<Record<string, string>>;
  readonly thresholds?: Readonly<Record<string, number>>;
}

export interface FlowchartAnswerSpec {
  readonly kind: 'flowchart';
  readonly mode: FlowchartMode;
  readonly initialNodeId: string;
  readonly maxStates?: number;
  readonly nodes: readonly FlowchartNodeSpec[];
  readonly slots: readonly FlowchartTransitionSlot[];
  readonly testCases: readonly FlowchartTestCase[];
  readonly canonicalSolution: FlowchartPayload;
  readonly canonicalFlawedAttempt: FlowchartPayload;
  readonly canonicalDisplay: string;
}

export interface FlowchartTraceStep {
  readonly step: number;
  readonly from: string;
  readonly to: string;
  readonly slotId: string;
  readonly input: string;
  readonly output?: string;
  readonly cnt?: number;
}

export interface FlowchartTraceResult {
  readonly passed: boolean;
  readonly steps: readonly FlowchartTraceStep[];
  readonly finalNodeId: string;
  readonly finalOutput?: string;
  readonly error?: 'loop' | 'dead-end';
  readonly detail: string;
}

export function getDefaultFlowchartPayload(spec: FlowchartAnswerSpec): FlowchartPayload {
  const edges: Record<string, string> = {};
  const thresholds: Record<string, number> = {};
  for (const slot of spec.slots) {
    edges[slot.id] = slot.defaultTarget;
    if (slot.editableThreshold) {
      thresholds[slot.id] = slot.editableThreshold.defaultValue;
    }
  }
  return Object.keys(thresholds).length > 0 ? { edges, thresholds } : { edges };
}

export function serializeFlowchartPayload(payload: FlowchartPayload): string {
  return JSON.stringify(payload);
}

export function parseFlowchartPayload(
  rawInput: string,
  spec: FlowchartAnswerSpec
): FlowchartPayload {
  const defaults = getDefaultFlowchartPayload(spec);
  if (!rawInput || !rawInput.trim()) return defaults;
  try {
    const parsed = JSON.parse(rawInput) as Partial<FlowchartPayload>;
    const validNodeIds = new Set(spec.nodes.map((n) => n.id));
    const edges: Record<string, string> = { ...defaults.edges };
    if (parsed.edges && typeof parsed.edges === 'object') {
      for (const slot of spec.slots) {
        if (slot.locked) continue;
        const candidate = parsed.edges[slot.id];
        if (typeof candidate === 'string' && validNodeIds.has(candidate)) {
          edges[slot.id] = candidate;
        }
      }
    }
    const thresholds: Record<string, number> = { ...(defaults.thresholds ?? {}) };
    if (parsed.thresholds && typeof parsed.thresholds === 'object') {
      for (const slot of spec.slots) {
        if (!slot.editableThreshold) continue;
        const candidate = parsed.thresholds[slot.id];
        if (typeof candidate === 'number' && Number.isFinite(candidate)) {
          thresholds[slot.id] = candidate;
        }
      }
    }
    return Object.keys(thresholds).length > 0 ? { edges, thresholds } : { edges };
  } catch {
    return defaults;
  }
}

export function simulateFlowchartTestCase(
  spec: FlowchartAnswerSpec,
  payload: FlowchartPayload,
  tc: FlowchartTestCase
): FlowchartTraceResult {
  const nodeById = new Map(spec.nodes.map((n) => [n.id, n] as const));
  const steps: FlowchartTraceStep[] = [];
  let currentId = spec.initialNodeId;

  if (spec.mode === 'decision') {
    const visited = new Set<string>([currentId]);
    const maxHops = spec.nodes.length + 2;
    for (let hop = 0; hop < maxHops; hop++) {
      const node = nodeById.get(currentId);
      if (!node) {
        return { passed: false, steps, finalNodeId: currentId, error: 'dead-end', detail: `Unknown node "${currentId}"` };
      }
      if (node.shape === 'terminal') {
        const out = node.output ?? node.id;
        const passed = out === tc.expectedTerminal;
        return {
          passed,
          steps,
          finalNodeId: currentId,
          finalOutput: out,
          detail: passed ? `Routed → ${out}` : `Routed → ${out} (expected ${tc.expectedTerminal})`,
        };
      }
      const answer = node.predicateKey ? tc.predicates?.[node.predicateKey] : undefined;
      const slot = spec.slots.find((s) => s.from === currentId && s.matchInput === answer);
      if (!slot) {
        return { passed: false, steps, finalNodeId: currentId, error: 'dead-end', detail: `No "${answer ?? '?'}" branch from ${node.label}` };
      }
      const nextId = payload.edges[slot.id] ?? slot.defaultTarget;
      steps.push({ step: hop + 1, from: currentId, to: nextId, slotId: slot.id, input: answer ?? '?' });
      if (!nodeById.has(nextId)) {
        return { passed: false, steps, finalNodeId: nextId, error: 'dead-end', detail: `Broken target "${nextId}"` };
      }
      if (visited.has(nextId)) {
        return { passed: false, steps, finalNodeId: nextId, error: 'loop', detail: `Infinite cycle back to ${nodeById.get(nextId)?.label ?? nextId}` };
      }
      visited.add(nextId);
      currentId = nextId;
    }
    return { passed: false, steps, finalNodeId: currentId, error: 'loop', detail: 'Exceeded max flowchart hops (loop detected)' };
  }

  // FSM / Extended FSM mode
  const inputs = tc.fsmInputs ?? [];
  const outputs: string[] = [];
  let cnt = 0;

  for (let i = 0; i < inputs.length; i++) {
    const inp = inputs[i];
    const outgoing = spec.slots.filter(
      (s) => s.from === currentId && (s.matchInput === inp || s.matchInput === '*')
    );
    // Guarded transitions (counter threshold) take priority over unguarded fallback transitions
    const guarded = outgoing.filter(
      (s) => s.guardThreshold !== undefined || s.editableThreshold !== undefined
    );
    const chosen =
      guarded.find((s) => {
        const thresh =
          s.editableThreshold !== undefined
            ? (payload.thresholds?.[s.id] ?? s.editableThreshold.defaultValue)
            : (s.guardThreshold ?? 0);
        return cnt >= thresh;
      }) ??
      outgoing.find((s) => s.guardThreshold === undefined && s.editableThreshold === undefined);

    if (!chosen) {
      return {
        passed: false,
        steps,
        finalNodeId: currentId,
        error: 'dead-end',
        detail: `Tick ${i + 1}: no transition from ${currentId} on "${inp}"`,
      };
    }

    const nextId = payload.edges[chosen.id] ?? chosen.defaultTarget;
    const nextNode = nodeById.get(nextId);
    if (!nextNode) {
      return { passed: false, steps, finalNodeId: nextId, error: 'dead-end', detail: `Invalid target "${nextId}"` };
    }
    if (chosen.counterOp === 'reset') cnt = 0;
    else if (chosen.counterOp === 'inc') cnt += 1;

    const out = nextNode.output ?? nextNode.id;
    outputs.push(out);
    steps.push({ step: i + 1, from: currentId, to: nextId, slotId: chosen.id, input: inp, output: out, cnt });
    currentId = nextId;
  }

  const expected = tc.expectedOutputs ?? [];
  const mismatchIdx = expected.findIndex((exp, idx) => outputs[idx] !== exp);
  const passed = outputs.length === expected.length && mismatchIdx === -1;

  return {
    passed,
    steps,
    finalNodeId: currentId,
    finalOutput: outputs.join(''),
    detail: passed
      ? `Trace [${outputs.join(',')}] matched (${outputs.length} ticks)`
      : `Tick ${mismatchIdx + 1}: got "${outputs[mismatchIdx] ?? 'none'}" (expected "${expected[mismatchIdx]}")`,
  };
}

export interface FlowchartVerificationOutcome {
  readonly passed: boolean;
  readonly evaluatedDisplay: string;
  readonly feedback: string;
  readonly formatTip?: string;
  readonly checks: readonly DesignConstraintCheck[];
}

export function verifyFlowchartAnswer(
  spec: FlowchartAnswerSpec,
  rawInput: string
): FlowchartVerificationOutcome {
  const payload = parseFlowchartPayload(rawInput, spec);
  const checks: DesignConstraintCheck[] = [];

  if (spec.maxStates !== undefined) {
    const stateCount = spec.nodes.filter((n) => n.shape === 'state').length;
    checks.push({
      id: 'state-budget',
      label: `State budget respected (${stateCount} ≤ ${spec.maxStates} states)`,
      passed: stateCount <= spec.maxStates,
      detail: `${stateCount} states`,
    });
  }

  for (const tc of spec.testCases) {
    const res = simulateFlowchartTestCase(spec, payload, tc);
    checks.push({
      id: tc.id,
      label: tc.label,
      passed: res.passed,
      detail: res.detail,
      hint: !res.passed ? tc.hint : undefined,
    });
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const passed = checks.length > 0 && passedCount === checks.length;
  const firstFailed = checks.find((c) => !c.passed);

  return {
    passed,
    evaluatedDisplay: `${passedCount}/${checks.length} traces passed`,
    checks,
    feedback: passed
      ? `Flowchart verified (${passedCount}/${checks.length} traces passed)!`
      : `${passedCount}/${checks.length} traces passed. Fix: ${firstFailed?.label ?? 'check failed traces below'}.`,
    formatTip: !passed && firstFailed?.hint ? firstFailed.hint : undefined,
  };
}

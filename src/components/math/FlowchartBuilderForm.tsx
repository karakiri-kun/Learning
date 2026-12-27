import { memo, useMemo, useState } from 'react';
import { GitBranch, Play, RotateCcw, StepForward } from 'lucide-react';
import {
  getDefaultFlowchartPayload,
  parseFlowchartPayload,
  serializeFlowchartPayload,
  simulateFlowchartTestCase,
  type FlowchartAnswerSpec,
} from '../../utils/math/flowchartSimulator';
import { MathInlineText } from './MathInlineText';

interface FlowchartBuilderFormProps {
  spec: FlowchartAnswerSpec;
  serializedPayload: string;
  isVerified: boolean;
  onChangeSerialized: (next: string) => void;
}

/**
 * Interactive SVG Flowchart / FSM Builder with live step-through trace player (`kind: 'flowchart'`).
 * Reuses pure SVG Bezier edges, arrowheads, and self-loop geometry (zero third-party graph libraries).
 */
export const FlowchartBuilderForm = memo(function FlowchartBuilderForm({
  spec,
  serializedPayload,
  isVerified,
  onChangeSerialized,
}: FlowchartBuilderFormProps) {
  const payload = useMemo(
    () => parseFlowchartPayload(serializedPayload, spec),
    [serializedPayload, spec]
  );

  const [activeTraceIdx, setActiveTraceIdx] = useState(0);
  const [traceStepCursor, setTraceStepCursor] = useState(0);

  const safeTraceIdx = Math.min(activeTraceIdx, Math.max(0, spec.testCases.length - 1));
  const activeTrace = spec.testCases[safeTraceIdx];

  const simResult = useMemo(
    () => (activeTrace ? simulateFlowchartTestCase(spec, payload, activeTrace) : null),
    [spec, payload, activeTrace]
  );

  const activeStep =
    simResult && traceStepCursor > 0 ? simResult.steps[traceStepCursor - 1] ?? null : null;
  const highlightedNodeId = activeStep ? activeStep.to : spec.initialNodeId;
  const highlightedSlotId = activeStep?.slotId ?? null;

  const nodeById = useMemo(
    () => new Map(spec.nodes.map((n) => [n.id, n] as const)),
    [spec.nodes]
  );

  const updateEdge = (slotId: string, targetId: string) => {
    setTraceStepCursor(0);
    onChangeSerialized(
      serializeFlowchartPayload({
        ...payload,
        edges: { ...payload.edges, [slotId]: targetId },
      })
    );
  };

  const updateThreshold = (slotId: string, nextVal: number) => {
    setTraceStepCursor(0);
    onChangeSerialized(
      serializeFlowchartPayload({
        ...payload,
        thresholds: { ...(payload.thresholds ?? {}), [slotId]: nextVal },
      })
    );
  };

  const handleReset = () => {
    setTraceStepCursor(0);
    onChangeSerialized(serializeFlowchartPayload(getDefaultFlowchartPayload(spec)));
  };

  const totalSteps = simResult?.steps.length ?? 0;

  return (
    <div
      data-testid="flowchart-builder-form"
      className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
          <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{spec.mode === 'fsm' ? 'Interactive FSM & Trace Builder' : 'Decision Flowchart Builder'}</span>
        </div>
        <button
          type="button"
          data-testid="flowchart-reset-btn"
          onClick={handleReset}
          className="inline-flex items-center gap-1 text-[11px] font-mono text-ink-muted hover:text-white transition-colors"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Reset Wires</span>
        </button>
      </div>

      {/* Live SVG Directed Graph (Curved Bezier Edges + Self-Loops + Typed Nodes) */}
      <div className="rounded-lg bg-black/35 border border-white/[0.07] p-2 overflow-x-auto">
        <svg
          viewBox="0 0 540 270"
          className="w-full min-w-[380px] h-auto max-h-[270px]"
          role="img"
          aria-label="Interactive state machine and flowchart diagram"
        >
          <defs>
            <marker id="fc-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--text-muted)" />
            </marker>
            <marker id="fc-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--tone-info)" />
            </marker>
          </defs>

          {/* Edges */}
          {spec.slots.map((slot, slotIdx) => {
            const from = nodeById.get(slot.from);
            const targetId = payload.edges[slot.id] ?? slot.defaultTarget;
            const to = nodeById.get(targetId);
            if (!from || !to) return null;

            const isHighlighted = highlightedSlotId === slot.id;
            const stroke = isHighlighted ? 'var(--tone-info)' : slot.locked ? 'var(--border-strong)' : 'var(--text-muted)';
            const marker = isHighlighted ? 'url(#fc-arrow-active)' : 'url(#fc-arrow)';
            const threshVal =
              slot.editableThreshold !== undefined
                ? (payload.thresholds?.[slot.id] ?? slot.editableThreshold.defaultValue)
                : slot.guardThreshold;
            const edgeText =
              threshVal !== undefined
                ? slot.conditionLabel.replace('{T}', String(threshVal))
                : slot.conditionLabel;

            if (from.id === to.id) {
              const loopTop = from.y - 54;
              return (
                <g key={slot.id}>
                  <path
                    d={`M ${from.x - 16} ${from.y - 18} C ${from.x - 36} ${loopTop}, ${from.x + 36} ${loopTop}, ${from.x + 16} ${from.y - 18}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 2.4 : 1.5}
                    markerEnd={marker}
                  />
                  <text
                    x={from.x}
                    y={loopTop + 2}
                    textAnchor="middle"
                    fill={isHighlighted ? 'var(--tone-info)' : 'var(--text-secondary)'}
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {edgeText}
                  </text>
                </g>
              );
            }

            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const ux = dx / dist;
            const uy = dy / dist;
            const padFrom = from.shape === 'decision' ? 36 : 42;
            const padTo = to.shape === 'decision' ? 38 : 44;
            const sx = from.x + ux * padFrom;
            const sy = from.y + uy * padFrom;
            const ex = to.x - ux * padTo;
            const ey = to.y - uy * padTo;
            const bend = (slotIdx % 2 === 0 ? 1 : -1) * 18;
            const cx = (sx + ex) / 2 - uy * bend;
            const cy = (sy + ey) / 2 + ux * bend;

            return (
              <g key={slot.id}>
                <path
                  d={`M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isHighlighted ? 2.4 : 1.5}
                  markerEnd={marker}
                />
                <rect
                  x={cx - Math.max(18, edgeText.length * 3.1)}
                  y={cy - 8}
                  width={Math.max(36, edgeText.length * 6.2)}
                  height={15}
                  rx={4}
                  fill="var(--surface-canvas)"
                  stroke={isHighlighted ? 'var(--tone-info)' : 'var(--border-strong)'}
                  strokeWidth="0.8"
                />
                <text
                  x={cx}
                  y={cy + 3}
                  textAnchor="middle"
                  fill={isHighlighted ? 'var(--tone-info)' : 'var(--text-primary)'}
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {edgeText}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {spec.nodes.map((node) => {
            const isActive = node.id === highlightedNodeId;
            const isStart = node.id === spec.initialNodeId;
            const fill =
              node.shape === 'terminal'
                ? 'color-mix(in srgb, var(--tone-ok) 14%, var(--surface-panel))'
                : node.shape === 'decision'
                  ? 'color-mix(in srgb, var(--tone-info) 14%, var(--surface-panel))'
                  : 'var(--surface-panel)';
            const stroke = isActive
              ? 'var(--tone-info)'
              : node.shape === 'terminal'
                ? 'var(--tone-ok)'
                : node.shape === 'decision'
                  ? 'var(--course-accent)'
                  : 'var(--border-strong)';

            return (
              <g key={node.id}>
                {node.shape === 'decision' ? (
                  <polygon
                    points={`${node.x},${node.y - 24} ${node.x + 48},${node.y} ${node.x},${node.y + 24} ${node.x - 48},${node.y}`}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isActive ? 2.5 : 1.5}
                  />
                ) : (
                  <rect
                    x={node.x - 44}
                    y={node.y - 19}
                    width={88}
                    height={38}
                    rx={node.shape === 'terminal' ? 18 : 8}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isActive ? 2.5 : 1.5}
                  />
                )}
                {isStart && (
                  <text
                    x={node.x}
                    y={node.y - 25}
                    textAnchor="middle"
                    fill="var(--tone-ok)"
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    START
                  </text>
                )}
                <text
                  x={node.x}
                  y={node.output && node.shape === 'state' ? node.y - 2 : node.y + 3}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  {node.label}
                </text>
                {node.output && node.shape === 'state' && (
                  <text
                    x={node.x}
                    y={node.y + 11}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    out={node.output}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Step-Through Trace Debugger */}
      {activeTrace && simResult && (
        <div
          data-testid="flowchart-trace-player"
          className="rounded-lg bg-white/[0.02] border border-white/[0.08] p-3 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300 font-semibold">
              <Play className="w-3 h-3" aria-hidden="true" />
              <span>Trace Debugger</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {spec.testCases.map((tc, idx) => (
                <button
                  key={tc.id}
                  type="button"
                  onClick={() => {
                    setActiveTraceIdx(idx);
                    setTraceStepCursor(0);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                    idx === safeTraceIdx
                      ? 'bg-sky-500/25 border border-sky-400/60 text-sky-100'
                      : 'bg-surface-elevated border border-subtle text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  #{idx + 1}
                </button>
              ))}
              <button
                type="button"
                data-testid="flowchart-step-btn"
                onClick={() =>
                  setTraceStepCursor((c) => (c >= totalSteps ? 0 : c + 1))
                }
                className="px-2.5 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[11px] font-mono text-emerald-200 inline-flex items-center gap-1"
              >
                <StepForward className="w-3 h-3" aria-hidden="true" />
                <span>
                  {traceStepCursor === 0
                    ? 'Step'
                    : traceStepCursor >= totalSteps
                      ? 'Restart'
                      : `Step ${traceStepCursor}/${totalSteps}`}
                </span>
              </button>
            </div>
          </div>
          <div className="text-xs font-mono text-ink-secondary">
            <span className="text-ink-primary">{activeTrace.label}: </span>
            {activeStep
              ? `Step ${activeStep.step} · ${nodeById.get(activeStep.from)?.label} → ${nodeById.get(activeStep.to)?.label} (input=${activeStep.input}${activeStep.output !== undefined ? `, out=${activeStep.output}` : ''}${activeStep.cnt !== undefined ? `, cnt=${activeStep.cnt}` : ''})`
              : `Ready at START (${nodeById.get(spec.initialNodeId)?.label}) — click Step to walk your diagram.`}
          </div>
        </div>
      )}

      {/* Structured Slot-and-Wire Transition Controls */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
          Wire Transitions &amp; Guards
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {spec.slots
            .filter((s) => !s.locked)
            .map((slot) => {
              const fromNode = nodeById.get(slot.from);
              const currentTarget = payload.edges[slot.id] ?? slot.defaultTarget;
              const targetOptions = slot.allowedTargets
                ? spec.nodes.filter((n) => slot.allowedTargets?.includes(n.id))
                : spec.nodes;
              const threshVal = slot.editableThreshold
                ? (payload.thresholds?.[slot.id] ?? slot.editableThreshold.defaultValue)
                : null;

              return (
                <div
                  key={slot.id}
                  className="rounded-lg bg-white/[0.025] border border-white/[0.08] p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-ink-primary">
                      {fromNode?.label ?? slot.from}
                    </span>
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-200">
                      <MathInlineText
                        text={
                          threshVal !== null
                            ? slot.conditionLabel.replace('{T}', String(threshVal))
                            : slot.conditionLabel
                        }
                      />
                    </span>
                  </div>
                  <select
                    aria-label={`${fromNode?.label ?? slot.from} on ${slot.conditionLabel}`}
                    data-testid={`flowchart-wire-${slot.id}`}
                    value={currentTarget}
                    onChange={(e) => updateEdge(slot.id, e.target.value)}
                    className="w-full rounded-md bg-black/50 border border-white/[0.12] px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-sky-400"
                  >
                    {targetOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        → {opt.label}
                        {opt.output && opt.shape === 'state' ? ` (out=${opt.output})` : ''}
                      </option>
                    ))}
                  </select>
                  {slot.editableThreshold && threshVal !== null && (
                    <label className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-secondary">
                      <span>{slot.editableThreshold.label}:</span>
                      <input
                        type="number"
                        data-testid={`flowchart-thresh-${slot.id}`}
                        min={slot.editableThreshold.min}
                        max={slot.editableThreshold.max}
                        step={slot.editableThreshold.step}
                        value={threshVal}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) updateThreshold(slot.id, v);
                        }}
                        className="w-20 px-2 py-0.5 rounded bg-black/40 border border-white/[0.12] text-right text-white tabular-nums"
                      />
                    </label>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      <div className="pt-2 border-t border-white/[0.07]">
        <button
          type="submit"
          data-testid="math-verify-btn"
          disabled={isVerified}
          style={
            isVerified
              ? undefined
              : {
                  backgroundColor: 'var(--course-accent)',
                  color: 'var(--course-accent-fg)',
                }
          }
          className={
            isVerified
              ? 'px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium whitespace-nowrap'
              : 'tactile-primary px-5 py-2.5 rounded-lg hover:brightness-110 disabled:opacity-45 text-xs font-semibold whitespace-nowrap transition-all'
          }
        >
          {isVerified ? 'Flowchart Verified ✓' : 'Verify Flowchart & Traces'}
        </button>
      </div>
    </div>
  );
});

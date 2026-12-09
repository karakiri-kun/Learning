import { memo } from 'react';

interface MarkovTransitionGraphProps {
  matrix: readonly (readonly number[])[];
  stateProbs: readonly number[];
  labels: readonly string[];
  stepN: number;
}

export const MarkovTransitionGraph = memo(function MarkovTransitionGraph({
  matrix,
  stateProbs,
  labels,
  stepN,
}: MarkovTransitionGraphProps) {
  const n = matrix.length;
  const cx = 140;
  const cy = 76;
  const layoutR = n === 2 ? 68 : 50;

  const nodes = labels.map((label, idx) => {
    const angle =
      n === 2
        ? idx === 0
          ? Math.PI
          : 0
        : -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return {
      idx,
      label,
      x: cx + layoutR * Math.cos(angle),
      y: cy + layoutR * Math.sin(angle),
      prob: stateProbs[idx] ?? 0,
    };
  });

  return (
    <div
      data-testid="markov-transition-graph"
      className="rounded border border-[var(--border-strong)] bg-[var(--surface-panel)] p-2 space-y-1"
    >
      <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
        <span>State-Transition Graph (from {labels[0]})</span>
        <span className="text-emerald-300">π⁽{stepN}⁾ node glow</span>
      </div>
      <svg viewBox="0 0 280 152" className="w-full h-36" role="img" aria-label="Markov chain directed state-transition graph">
        <defs>
          <marker
            id="markov-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
          </marker>
        </defs>

        {/* Directed edges i -> j */}
        {matrix.map((row, i) =>
          row.map((p, j) => {
            if (p <= 0.001) return null;
            const from = nodes[i];
            const to = nodes[j];
            const strokeWidth = 0.8 + p * 2.4;
            const opacity = 0.3 + p * 0.7;

            if (i === j) {
              // Self-loop arc pointing outward from center
              const dx = from.x - cx;
              const dy = from.y - cy;
              const norm = Math.max(1, Math.hypot(dx, dy));
              const ux = dx / norm;
              const uy = dy / norm;
              const lx = from.x + ux * 26;
              const ly = from.y + uy * 26;
              return (
                <g key={`${i}-${j}`} opacity={opacity}>
                  <circle
                    cx={lx}
                    cy={ly}
                    r={11}
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth={strokeWidth}
                    strokeDasharray="2 2"
                  />
                  <text
                    x={from.x + ux * 40}
                    y={from.y + uy * 40 + 3}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize={8}
                    fontFamily="monospace"
                  >
                    {p.toFixed(2)}
                  </text>
                </g>
              );
            }

            // Curved quadratic edge offset perpendicular to i->j so bidirectional edges separate cleanly
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const ux = dx / dist;
            const uy = dy / dist;
            const perpX = -uy;
            const perpY = ux;
            const nodePad = 21;
            const sx = from.x + ux * nodePad + perpX * 4;
            const sy = from.y + uy * nodePad + perpY * 4;
            const ex = to.x - ux * nodePad + perpX * 4;
            const ey = to.y - uy * nodePad + perpY * 4;
            const mx = (sx + ex) / 2 + perpX * 16;
            const my = (sy + ey) / 2 + perpY * 16;

            return (
              <g key={`${i}-${j}`} opacity={opacity}>
                <path
                  d={`M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={strokeWidth}
                  markerEnd="url(#markov-arrow)"
                />
                <text
                  x={mx.toFixed(1)}
                  y={(my - 2).toFixed(1)}
                  textAnchor="middle"
                  fill="#7dd3fc"
                  fontSize={8}
                  fontFamily="monospace"
                >
                  {p.toFixed(2)}
                </text>
              </g>
            );
          })
        )}

        {/* State Nodes */}
        {nodes.map((node) => {
          const r = 15 + node.prob * 7;
          return (
            <g key={node.idx}>
              <circle
                cx={node.x}
                cy={node.y}
                r={r + 4}
                fill={`rgba(16,185,129,${(0.08 + node.prob * 0.35).toFixed(2)})`}
              />
              <circle
                cx={node.x}
                cy={node.y}
                r={r}
                fill="#0f172a"
                stroke={node.prob >= 0.4 ? '#34d399' : '#64748b'}
                strokeWidth={node.prob >= 0.4 ? 2 : 1.3}
              />
              <text
                x={node.x}
                y={node.y - 2}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize={8.5}
                fontFamily="monospace"
                fontWeight="bold"
              >
                {node.label.slice(0, 6)}
              </text>
              <text
                x={node.x}
                y={node.y + 9}
                textAnchor="middle"
                fill="#6ee7b7"
                fontSize={8}
                fontFamily="monospace"
              >
                {Math.round(node.prob * 100)}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});

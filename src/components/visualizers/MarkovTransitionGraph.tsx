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
  const cx = 180;
  const cy = 106;
  const layoutR = n === 2 ? 96 : 62;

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
      className="rounded-lg border border-white/[0.07] bg-[#0B0E14] p-3 space-y-1.5"
    >
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="text-[#F5F7FA] font-semibold">State-Transition Graph (from {labels[0]})</span>
        <span className="text-emerald-300">π⁽{stepN}⁾ probability glow</span>
      </div>
      <svg viewBox="0 -14 360 222" className="w-full h-52" role="img" aria-label="Markov chain directed state-transition graph">
        <defs>
          <marker
            id="markov-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8" />
          </marker>
        </defs>

        {/* Directed edges i -> j */}
        {matrix.map((row, i) =>
          row.map((p, j) => {
            if (p <= 0.001) return null;
            const from = nodes[i];
            const to = nodes[j];
            const strokeWidth = 1.0 + p * 2.5;
            const opacity = 0.35 + p * 0.65;

            if (i === j) {
              const dx = from.x - cx;
              const dy = from.y - cy;
              const norm = Math.max(1, Math.hypot(dx, dy));
              const ux = dx / norm;
              const uy = dy / norm;
              const lx = from.x + ux * 34;
              const ly = from.y + uy * 34;
              const tx = from.x + ux * 52;
              const ty = from.y + uy * 52;
              return (
                <g key={`${i}-${j}`} opacity={opacity}>
                  <circle
                    cx={lx}
                    cy={ly}
                    r={14}
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth={strokeWidth}
                    strokeDasharray="3 2"
                  />
                  <rect x={tx - 15} y={ty - 7} width={30} height={13} rx={3} fill="#0B0E14" opacity={0.9} />
                  <text
                    x={tx}
                    y={ty + 3}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize={9}
                    fontFamily="monospace"
                  >
                    {p.toFixed(2)}
                  </text>
                </g>
              );
            }

            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const ux = dx / dist;
            const uy = dy / dist;
            const perpX = -uy;
            const perpY = ux;
            const nodePad = 28;
            const sx = from.x + ux * nodePad + perpX * 6;
            const sy = from.y + uy * nodePad + perpY * 6;
            const ex = to.x - ux * nodePad + perpX * 6;
            const ey = to.y - uy * nodePad + perpY * 6;
            const mx = (sx + ex) / 2 + perpX * 22;
            const my = (sy + ey) / 2 + perpY * 22;
            // Point on quadratic Bezier at t = 0.5 for crisp label placement
            const lx = 0.25 * sx + 0.5 * mx + 0.25 * ex;
            const ly = 0.25 * sy + 0.5 * my + 0.25 * ey;

            return (
              <g key={`${i}-${j}`} opacity={opacity}>
                <path
                  d={`M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth={strokeWidth}
                  markerEnd="url(#markov-arrow)"
                />
                <rect x={lx - 15} y={ly - 7} width={30} height={13} rx={3} fill="#0B0E14" opacity={0.92} />
                <text
                  x={lx.toFixed(1)}
                  y={(ly + 3).toFixed(1)}
                  textAnchor="middle"
                  fill="#7DD3FC"
                  fontSize={9}
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {p.toFixed(2)}
                </text>
              </g>
            );
          })
        )}

        {/* State Nodes */}
        {nodes.map((node) => {
          const r = 20 + node.prob * 7;
          return (
            <g key={node.idx}>
              <circle
                cx={node.x}
                cy={node.y}
                r={r + 5}
                fill={`rgba(16,185,129,${(0.08 + node.prob * 0.35).toFixed(2)})`}
              />
              <circle
                cx={node.x}
                cy={node.y}
                r={r}
                fill="#111827"
                stroke={node.prob >= 0.4 ? '#34D399' : '#64748B'}
                strokeWidth={node.prob >= 0.4 ? 2.2 : 1.5}
              />
              <text
                x={node.x}
                y={node.y - 3}
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize={9.5}
                fontFamily="monospace"
                fontWeight="bold"
              >
                {node.label.slice(0, 7)}
              </text>
              <text
                x={node.x}
                y={node.y + 10}
                textAnchor="middle"
                fill="#6EE7B7"
                fontSize={9.5}
                fontFamily="monospace"
                fontWeight="bold"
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

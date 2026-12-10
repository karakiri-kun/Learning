import { useState } from 'react';

interface DiscreteSupportPreset {
  id: 'die' | 'coin' | 'nonuniform';
  label: string;
  points: Array<{ x: number; p: number }>;
}

const DISCRETE_CDF_PRESETS: DiscreteSupportPreset[] = [
  {
    id: 'nonuniform',
    label: 'Skewed {0,1,3,4}',
    points: [
      { x: 0, p: 0.15 },
      { x: 1, p: 0.35 },
      { x: 3, p: 0.3 },
      { x: 4, p: 0.2 },
    ],
  },
  {
    id: 'die',
    label: 'Fair Die {1..6}',
    points: [1, 2, 3, 4, 5, 6].map((x) => ({ x, p: 1 / 6 })),
  },
  {
    id: 'coin',
    label: 'Biased {0,1}',
    points: [
      { x: 0, p: 0.3 },
      { x: 1, p: 0.7 },
    ],
  },
];

/** Week 2: Discrete PMF Bars & Right-Continuous CDF Step Jumps */
export function DiscreteCdfVisualizer() {
  const [presetId, setPresetId] = useState<DiscreteSupportPreset['id']>('nonuniform');
  const [queryX, setQueryX] = useState(1.5);

  const preset = DISCRETE_CDF_PRESETS.find((p) => p.id === presetId) ?? DISCRETE_CDF_PRESETS[0];
  const maxSupportX = preset.points[preset.points.length - 1].x;
  const minX = -0.5;
  const maxX = maxSupportX + 1.0;
  const clampedQueryX = Math.max(minX, Math.min(maxX, queryX));

  const expected = preset.points.reduce((acc, pt) => acc + pt.x * pt.p, 0);
  const variance = preset.points.reduce((acc, pt) => acc + (pt.x - expected) ** 2 * pt.p, 0);
  const cdfAtQuery = preset.points
    .filter((pt) => pt.x <= clampedQueryX + 1e-9)
    .reduce((acc, pt) => acc + pt.p, 0);
  const exactJump = preset.points.find((pt) => Math.abs(pt.x - clampedQueryX) < 1e-6)?.p ?? 0;

  const W = 200;
  const H = 122;
  const mapX = (v: number) => 24 + ((v - minX) / (maxX - minX)) * (W - 36);
  const maxPmf = Math.max(0.4, ...preset.points.map((pt) => pt.p));

  const steps: Array<{ x0: number; x1: number; y: number; jumpX?: number; prevY?: number }> = [];
  let cum = 0;
  let prevX = minX;
  for (const pt of preset.points) {
    steps.push({ x0: prevX, x1: pt.x, y: cum });
    const nextCum = Math.min(1, cum + pt.p);
    steps.push({ x0: pt.x, x1: pt.x, y: nextCum, jumpX: pt.x, prevY: cum });
    cum = nextCum;
    prevX = pt.x;
  }
  steps.push({ x0: prevX, x1: maxX, y: 1 });

  const xTicks: number[] = [];
  for (let t = 0; t <= Math.ceil(maxSupportX); t++) xTicks.push(t);

  return (
    <div data-testid="discrete-cdf-visualizer" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            PMF Bars vs. Right-Continuous CDF Staircase F(x) = P(X ≤ x)
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            Each emerald bar on the left adds a vertical step of exact height p(x) on the right. Filled dots (●) mean the jump is INCLUDED at x; open dots (○) are approached from the left.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {DISCRETE_CDF_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPresetId(item.id);
                setQueryX(item.points[Math.min(1, item.points.length - 1)].x);
              }}
              className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                presetId === item.id
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#111214] border-[#262A34] text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block p-2 rounded-lg bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
        <div className="flex justify-between font-mono tabular-nums">
          <span>Slide query cutoff x (amber vertical line)</span>
          <span className="text-amber-300 font-semibold">
            x = {clampedQueryX.toFixed(1)} → F({clampedQueryX.toFixed(1)}) = {cdfAtQuery.toFixed(3)}
            {exactJump > 0 ? ` (hits jump +${exactJump.toFixed(2)}!)` : ' (flat plateau)'}
          </span>
        </div>
        <input
          type="range"
          min={minX}
          max={maxX}
          step={0.5}
          value={clampedQueryX}
          onChange={(e) => setQueryX(Number(e.target.value))}
          className="w-full accent-amber-500"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="rounded-lg bg-[#111214] border border-[#262A34] p-2 space-y-1">
          <div className="flex justify-between text-[10.5px] font-mono">
            <span className="text-emerald-300 font-semibold">PMF p(x) = P(X = x)</span>
            <span className="text-[#9CA3AF]">Emerald = counted (≤ x)</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 rounded bg-[#0B0C0E]" role="img" aria-label="Discrete PMF bar chart">
            <line x1={22} y1={96} x2={W - 10} y2={96} stroke="#374151" strokeWidth="1" />
            <line x1={mapX(clampedQueryX)} y1={14} x2={mapX(clampedQueryX)} y2={98} stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 2" />
            {preset.points.map((pt) => {
              const x = mapX(pt.x);
              const h = (pt.p / maxPmf) * 66;
              const active = pt.x <= clampedQueryX + 1e-9;
              return (
                <g key={pt.x}>
                  <line x1={x} y1={96} x2={x} y2={96 - h} stroke={active ? '#10B981' : '#4B5563'} strokeWidth="5" />
                  <circle cx={x} cy={96 - h} r={3.2} fill={active ? '#34D399' : '#6B7280'} />
                  <text x={x} y={Math.max(12, 90 - h)} textAnchor="middle" className="fill-[#C5CBD6] text-[8px] font-mono">
                    {pt.p.toFixed(2)}
                  </text>
                  <text x={x} y={111} textAnchor="middle" className="fill-[#8B92A0] text-[9px] font-mono">{pt.x}</text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="rounded-lg bg-[#111214] border border-[#262A34] p-2 space-y-1">
          <div className="flex justify-between text-[10.5px] font-mono">
            <span className="text-sky-300 font-semibold">CDF F(x) = P(X ≤ x)</span>
            <span className="text-[#9CA3AF]">● included · ○ left-limit</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 rounded bg-[#0B0C0E]" role="img" aria-label="Right-continuous discrete CDF step function">
            {[0, 0.5, 1].map((yv) => (
              <g key={yv}>
                <line x1={22} y1={96 - yv * 72} x2={W - 10} y2={96 - yv * 72} stroke="rgba(255,255,255,0.08)" />
                <text x={18} y={99 - yv * 72} textAnchor="end" className="fill-[#6B7280] text-[8px] font-mono">
                  {yv}
                </text>
              </g>
            ))}
            <line x1={mapX(clampedQueryX)} y1={14} x2={mapX(clampedQueryX)} y2={98} stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 2" />
            {steps.map((s, idx) =>
              s.jumpX === undefined ? (
                <line key={idx} x1={mapX(s.x0)} y1={96 - s.y * 72} x2={mapX(s.x1)} y2={96 - s.y * 72} stroke="#38BDF8" strokeWidth="2.1" />
              ) : (
                <g key={idx}>
                  <line x1={mapX(s.jumpX)} y1={96 - (s.prevY ?? 0) * 72} x2={mapX(s.jumpX)} y2={96 - s.y * 72} stroke="#38BDF8" strokeWidth="1.1" strokeDasharray="2 2" />
                  <circle cx={mapX(s.jumpX)} cy={96 - (s.prevY ?? 0) * 72} r={2.8} fill="#0B0C0E" stroke="#38BDF8" strokeWidth="1.5" />
                  <circle cx={mapX(s.jumpX)} cy={96 - s.y * 72} r={3} fill="#38BDF8" />
                </g>
              ),
            )}
            <circle cx={mapX(clampedQueryX)} cy={96 - cdfAtQuery * 72} r={3.6} fill="#F59E0B" stroke="#0B0C0E" strokeWidth="1" />
            {xTicks.map((t) => (
              <text key={t} x={mapX(t)} y={111} textAnchor="middle" className="fill-[#8B92A0] text-[9px] font-mono">
                {t}
              </text>
            ))}
          </svg>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">F({clampedQueryX.toFixed(1)}) / Jump p(x)</div>
          <div className="text-sky-300 font-semibold">{cdfAtQuery.toFixed(3)} (+{exactJump.toFixed(2)})</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Mean E[X]</div>
          <div className="text-emerald-300 font-semibold">{expected.toFixed(3)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Var[X]</div>
          <div className="text-[#ECEEF2] font-semibold">{variance.toFixed(3)}</div>
        </div>
      </div>
    </div>
  );
}

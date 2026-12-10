import { useState } from 'react';

function baseTriPulse(t: number): number {
  if (t < 0 || t > 2) return 0;
  if (t <= 1) return t;
  return 2 - t;
}

export function SignalOpsVisualizer() {
  const [mode, setMode] = useState<'transform' | 'evenodd'>('transform');
  const [scaleA, setScaleA] = useState(2);
  const [shiftB, setShiftB] = useState(4);
  const [showWrongOrder, setShowWrongOrder] = useState(true);

  const tMin = -4.5;
  const tMax = 6.5;
  const samples = 221;
  const W = 420;
  const H = 166;
  const xMap = (t: number) => 22 + ((t - tMin) / (tMax - tMin)) * (W - 44);
  const yMap = (v: number) => H - 26 - v * 92;

  const buildPath = (fn: (t: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i < samples; i++) {
      const t = tMin + (i / (samples - 1)) * (tMax - tMin);
      pts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMap(fn(t)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const origPath = buildPath(baseTriPulse);
  const shiftedOnlyPath = buildPath((t) => baseTriPulse(t - shiftB));
  const finalPath = buildPath((t) => baseTriPulse(scaleA * t - shiftB));
  const wrongOrderPath = buildPath((t) => baseTriPulse(scaleA * (t - shiftB)));
  const evenPath = buildPath((t) => 0.5 * (baseTriPulse(t) + baseTriPulse(-t)));
  const oddPath = buildPath((t) => 0.5 * (baseTriPulse(t) - baseTriPulse(-t)));

  const shiftedPeakT = 1 + shiftB;
  const startT = shiftB / scaleA;
  const peakT = (1 + shiftB) / scaleA;
  const endT = (2 + shiftB) / scaleA;
  const netShift = shiftB / scaleA;
  const wrongPeakT = shiftB + 1 / scaleA;

  const bSignStr = shiftB === 0 ? '' : shiftB > 0 ? ` − ${shiftB}` : ` + ${Math.abs(shiftB)}`;
  const netSignStr =
    netShift === 0
      ? 't'
      : netShift > 0
        ? `t − ${Number(netShift.toFixed(2))}`
        : `t + ${Number(Math.abs(netShift).toFixed(2))}`;
  const scaleDesc =
    scaleA > 1
      ? `Compresses width by ${scaleA}× toward t = 0`
      : scaleA < 1
        ? `Stretches width by ${(1 / scaleA).toFixed(1)}× away from t = 0`
        : 'No time scaling (1×)';
  const shiftDesc =
    shiftB > 0
      ? `Delays / shifts RIGHT by +${shiftB}`
      : shiftB < 0
        ? `Advances / shifts LEFT by ${shiftB}`
        : 'No time shift (0)';

  return (
    <div data-testid="signal-ops-visualizer" className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            {mode === 'transform'
              ? `y(t) = x(${scaleA}t${bSignStr}) = x(${scaleA}(${netSignStr}))`
              : 'Even & Odd Decomposition: x(t) = xₑ(t) + xₒ(t)'}
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            {mode === 'transform'
              ? 'Step 1: Shift x(t) by b to get v(t) = x(t − b). Step 2: Divide every time coordinate by a to get y(t) = v(at).'
              : 'Any signal splits into a symmetric even part xₑ(t) = ½[x(t)+x(−t)] and anti-symmetric odd part xₒ(t) = ½[x(t)−x(−t)].'}
          </p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setMode('transform')}
            className={`px-2.5 py-1 text-[11px] rounded border transition-colors ${
              mode === 'transform'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Shift &amp; Scale (2-Step)
          </button>
          <button
            type="button"
            onClick={() => setMode('evenodd')}
            className={`px-2.5 py-1 text-[11px] rounded border transition-colors ${
              mode === 'evenodd'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Even / Odd Split
          </button>
        </div>
      </div>

      {mode === 'transform' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#8B92A0] mr-1">
                Presets:
              </span>
              <button
                type="button"
                data-testid="preset-x-2t-minus-4"
                onClick={() => {
                  setScaleA(2);
                  setShiftB(4);
                }}
                className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                  scaleA === 2 && shiftB === 4
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-[#111214] border-[#262A34] text-[#C5CBD6] hover:border-sky-400/40'
                }`}
              >
                Question: x(2t − 4)
              </button>
              <button
                type="button"
                onClick={() => {
                  setScaleA(2);
                  setShiftB(1);
                }}
                className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                  scaleA === 2 && shiftB === 1
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-[#111214] border-[#262A34] text-[#C5CBD6] hover:border-sky-400/40'
                }`}
              >
                x(2t − 1)
              </button>
              <button
                type="button"
                onClick={() => {
                  setScaleA(0.5);
                  setShiftB(-1);
                }}
                className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                  scaleA === 0.5 && shiftB === -1
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-[#111214] border-[#262A34] text-[#C5CBD6] hover:border-sky-400/40'
                }`}
              >
                Stretch: x(0.5t + 1)
              </button>
            </div>
            <button
              type="button"
              data-testid="signal-ops-wrong-order-toggle"
              onClick={() => setShowWrongOrder((v) => !v)}
              className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                showWrongOrder
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                  : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
              }`}
            >
              {showWrongOrder ? 'Hide Wrong-Order Trap' : 'Show Wrong-Order Trap'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
            <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Step 1 · Shift b in x(at − b)</span>
                <span className="text-amber-300 font-semibold">
                  b = {shiftB >= 0 ? `+${shiftB.toFixed(1)}` : shiftB.toFixed(1)}
                </span>
              </div>
              <div className="text-[10.5px] text-[#9CA3AF]">{shiftDesc}</div>
              <input
                type="range"
                min={-3}
                max={4}
                step={0.5}
                value={shiftB}
                onChange={(e) => setShiftB(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>
            <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Step 2 · Time-Scale a</span>
                <span className="text-sky-300 font-semibold">a = {scaleA.toFixed(1)}×</span>
              </div>
              <div className="text-[10.5px] text-[#9CA3AF]">{scaleDesc}</div>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.5}
                value={scaleA}
                onChange={(e) => setScaleA(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </label>
          </div>
        </>
      )}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-44 rounded bg-[#111214] border border-[#262A34]"
        role="img"
        aria-label="Signal transformation step-by-step shift and scale waveform plot"
      >
        <line x1={22} y1={yMap(0)} x2={W - 22} y2={yMap(0)} stroke="#374151" strokeWidth="1" />
        <line x1={xMap(0)} y1={14} x2={xMap(0)} y2={H - 18} stroke="#4B5563" strokeWidth="1" strokeDasharray="2 2" />
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((tick) => (
          <g key={tick}>
            <line x1={xMap(tick)} y1={yMap(0) - 3} x2={xMap(tick)} y2={yMap(0) + 3} stroke="#4B5563" strokeWidth="1" />
            <text
              x={xMap(tick)}
              y={H - 7}
              textAnchor="middle"
              className="fill-[#8B92A0] text-[9.5px] font-mono"
            >
              {tick}
            </text>
          </g>
        ))}

        {/* Step 0: Base signal x(t) on [0, 2] */}
        <path d={origPath} fill="none" stroke="#94A3B8" strokeWidth="1.6" strokeDasharray="4 3" />

        {mode === 'transform' ? (
          <>
            {/* Step 1: Intermediate shifted signal v(t) = x(t - b) */}
            {shiftB !== 0 && (
              <path
                d={shiftedOnlyPath}
                fill="none"
                stroke="#FBBF24"
                strokeWidth="1.7"
                strokeDasharray="5 3"
              />
            )}

            {/* Wrong order trap: scaling first then shifting by b -> x(a(t - b)) */}
            {showWrongOrder && Math.abs(wrongPeakT - peakT) > 1e-3 && (
              <g>
                <path
                  d={wrongOrderPath}
                  fill="none"
                  stroke="#FB7185"
                  strokeWidth="1.6"
                  strokeDasharray="3 3"
                />
                <circle cx={xMap(wrongPeakT)} cy={yMap(1)} r={3} fill="#FB7185" />
                <text
                  x={Math.min(W - 48, Math.max(48, xMap(wrongPeakT)))}
                  y={yMap(1) - 7}
                  textAnchor="middle"
                  className="fill-rose-300 text-[9px] font-mono"
                >
                  Wrong: t={wrongPeakT.toFixed(1)}
                </text>
              </g>
            )}

            {/* Step 2: Final transformed signal y(t) = x(at - b) */}
            <path d={finalPath} fill="rgba(56, 189, 248, 0.14)" stroke="#38BDF8" strokeWidth="2.4" />

            {/* Peak markers & step arrows */}
            <circle cx={xMap(1)} cy={yMap(1)} r={2.8} fill="#94A3B8" />
            {shiftB !== 0 && (
              <>
                <circle cx={xMap(shiftedPeakT)} cy={yMap(1)} r={3} fill="#FBBF24" />
                <line
                  x1={xMap(1)}
                  y1={24}
                  x2={xMap(shiftedPeakT)}
                  y2={24}
                  stroke="#FBBF24"
                  strokeWidth="1.4"
                />
                <text
                  x={(xMap(1) + xMap(shiftedPeakT)) / 2}
                  y={18}
                  textAnchor="middle"
                  className="fill-amber-300 text-[9px] font-mono"
                >
                  ① Shift {shiftB > 0 ? `+${shiftB}` : shiftB}
                </text>
              </>
            )}
            <circle cx={xMap(peakT)} cy={yMap(1)} r={3.6} fill="#38BDF8" />
            {scaleA !== 1 && (
              <>
                <line
                  x1={xMap(shiftedPeakT)}
                  y1={39}
                  x2={xMap(peakT)}
                  y2={39}
                  stroke="#38BDF8"
                  strokeWidth="1.5"
                />
                <text
                  x={(xMap(shiftedPeakT) + xMap(peakT)) / 2}
                  y={34}
                  textAnchor="middle"
                  className="fill-sky-300 text-[9px] font-mono"
                >
                  ② ÷a (÷{scaleA})
                </text>
              </>
            )}
            <text
              x={Math.min(W - 45, Math.max(45, xMap(peakT)))}
              y={yMap(1) + 14}
              textAnchor="middle"
              className="fill-sky-200 text-[9.5px] font-mono font-semibold"
            >
              Peak t={peakT.toFixed(2)}
            </text>
          </>
        ) : (
          <>
            <path d={evenPath} fill="none" stroke="#34D399" strokeWidth="2.1" />
            <path d={oddPath} fill="none" stroke="#FBBF24" strokeWidth="1.9" />
          </>
        )}
      </svg>

      {mode === 'transform' ? (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#C5CBD6] px-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 border-b border-dashed border-slate-400" />
              <span className="font-mono text-slate-300">Base x(t)</span> on [0, 2]
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 border-b border-dashed border-amber-400" />
              <span className="font-mono text-amber-300">① Shifted x(t − {shiftB})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-sky-400" />
              <span className="font-mono text-sky-300">
                ② Final x({scaleA}t{bSignStr})
              </span>
            </span>
            {showWrongOrder && (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-0.5 border-b border-dashed border-rose-400" />
                <span className="font-mono text-rose-300">
                  Wrong order x({scaleA}(t − {shiftB}))
                </span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10.5px] text-amber-300">① Shift by b = {shiftB}</div>
              <div className="text-[#ECEEF2]">
                [0, 2] → [{shiftB.toFixed(1)}, {(2 + shiftB).toFixed(1)}]
              </div>
              <div className="text-[10px] text-[#9CA3AF]">Peak moves 1 → {shiftedPeakT.toFixed(1)}</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10.5px] text-sky-300">② Compress/Scale by ÷{scaleA}</div>
              <div className="text-sky-200 font-semibold">
                Support [{startT.toFixed(2)}, {endT.toFixed(2)}]
              </div>
              <div className="text-[10px] text-[#9CA3AF]">
                Peak at t = (1+b)/a = {peakT.toFixed(2)}
              </div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10.5px] text-rose-300">Net Shift &amp; Trap Check</div>
              <div className="text-[#ECEEF2]">Net shift = b/a = {netShift.toFixed(2)}</div>
              <div className="text-[10px] text-[#9CA3AF]">
                Scale-first trap peak: t = {wrongPeakT.toFixed(2)}
              </div>
            </div>
          </div>
        </>
      ) : (
        <p className="text-[11px] text-[#9CA3AF]">
          Dashed gray: <span className="font-mono text-[#ECEEF2]">x(t)</span> on [0, 2] · Emerald:{' '}
          <span className="font-mono text-emerald-300">xₑ(t)</span> (mirror-symmetric across t = 0) ·
          Amber: <span className="font-mono text-amber-300">xₒ(t)</span> (anti-symmetric, always
          passes through xₒ(0) = 0).
        </p>
      )}
    </div>
  );
}

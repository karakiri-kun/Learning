import { memo, useState } from 'react';

export const BayesAreaVisualizer = memo(function BayesAreaVisualizer() {
  const [prevalencePct, setPrevalencePct] = useState(2);
  const [sensitivityPct, setSensitivityPct] = useState(95);
  const [falsePosPct, setFalsePosPct] = useState(8);

  const pD = prevalencePct / 100;
  const pPosGivenD = sensitivityPct / 100;
  const pPosGivenNotD = falsePosPct / 100;

  const tp = pD * pPosGivenD;
  const fn = pD * (1 - pPosGivenD);
  const fp = (1 - pD) * pPosGivenNotD;
  const tn = (1 - pD) * (1 - pPosGivenNotD);
  const pPos = tp + fp;
  const posterior = pPos > 0 ? tp / pPos : 0;

  // 2D mosaic dimensions (220x140 unit square; clamp minimum left column width slightly for visual clarity)
  const W = 220;
  const H = 140;
  const rawLeftW = pD * W;
  const leftW = Math.max(14, Math.min(W - 14, rawLeftW));
  const rightW = W - leftW;
  const tpH = pPosGivenD * H;
  const fpH = pPosGivenNotD * H;

  return (
    <div
      data-testid="bayes-area-visualizer"
      className="rounded-xl bg-[#10131C] border border-white/[0.08] p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            2D Bayes Area Square — Base-Rate Fallacy Explorer
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            Column width = prior P(D) vs P(¬D); shaded top height = positive test rate. Posterior P(D|+) is simply green area ÷ (green + amber areas).
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => { setPrevalencePct(1); setSensitivityPct(95); setFalsePosPct(5); }}
            className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-gray-200"
          >
            Rare Disease (1%)
          </button>
          <button
            type="button"
            onClick={() => { setPrevalencePct(20); setSensitivityPct(92); setFalsePosPct(4); }}
            className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-gray-200"
          >
            Spam (20%)
          </button>
          <button
            type="button"
            onClick={() => { setPrevalencePct(40); setSensitivityPct(90); setFalsePosPct(10); }}
            className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-gray-200"
          >
            High Risk (40%)
          </button>
        </div>
      </div>

      {/* 3 Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] font-mono text-gray-300">
        <label className="space-y-1">
          <div className="flex justify-between">
            <span>Prevalence P(D)</span>
            <span className="text-emerald-300">{prevalencePct.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={50}
            step={0.5}
            value={prevalencePct}
            onChange={(e) => setPrevalencePct(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between">
            <span>Sensitivity P(+|D)</span>
            <span className="text-sky-300">{sensitivityPct.toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min={50}
            max={99}
            step={1}
            value={sensitivityPct}
            onChange={(e) => setSensitivityPct(Number(e.target.value))}
            className="w-full accent-sky-400"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between">
            <span>False Pos P(+|¬D)</span>
            <span className="text-amber-300">{falsePosPct.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={30}
            step={0.5}
            value={falsePosPct}
            onChange={(e) => setFalsePosPct(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
      </div>

      {/* 2D Unit Square Mosaic + Posterior Readout */}
      <div className="grid grid-cols-1 sm:grid-cols-[240px_1fr] gap-3 items-center">
        <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2">
          <svg viewBox="0 0 240 164" className="w-full h-40">
            <g transform="translate(10, 14)">
              {/* True Positive (top-left) */}
              <rect x={0} y={0} width={leftW} height={tpH} fill="rgba(16,185,129,0.55)" stroke="#10b981" strokeWidth={1} />
              {/* False Negative (bottom-left) */}
              <rect x={0} y={tpH} width={leftW} height={H - tpH} fill="rgba(16,185,129,0.12)" stroke="rgba(255,255,255,0.12)" />
              {/* False Positive (top-right) */}
              <rect x={leftW} y={0} width={rightW} height={fpH} fill="rgba(245,158,11,0.48)" stroke="#f59e0b" strokeWidth={1} />
              {/* True Negative (bottom-right) */}
              <rect x={leftW} y={fpH} width={rightW} height={H - fpH} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)" />

              {/* Labels */}
              {tpH > 18 && leftW > 24 && (
                <text x={leftW / 2} y={tpH / 2 + 3} textAnchor="middle" fill="#ecfdf5" fontSize={9} fontFamily="monospace" fontWeight="bold">
                  TP
                </text>
              )}
              {fpH > 16 && rightW > 45 && (
                <text x={leftW + rightW / 2} y={fpH / 2 + 3} textAnchor="middle" fill="#fef3c7" fontSize={9} fontFamily="monospace" fontWeight="bold">
                  FP ({(fp * 100).toFixed(1)}%)
                </text>
              )}
              {H - fpH > 22 && rightW > 60 && (
                <text x={leftW + rightW / 2} y={fpH + (H - fpH) / 2 + 3} textAnchor="middle" fill="#6b7280" fontSize={9} fontFamily="monospace">
                  True Neg ({(tn * 100).toFixed(1)}%)
                </text>
              )}
            </g>
            <text x={10 + leftW / 2} y={10} textAnchor="middle" fill="#6ee7b7" fontSize={8} fontFamily="monospace">
              D
            </text>
            <text x={10 + leftW + rightW / 2} y={10} textAnchor="middle" fill="#9ca3af" fontSize={8} fontFamily="monospace">
              ¬D ({(100 - prevalencePct).toFixed(1)}%)
            </text>
          </svg>
        </div>

        <div className="space-y-2 text-xs font-mono">
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3">
            <div className="text-[10px] uppercase text-emerald-300/80">Posterior P(D | +)</div>
            <div className="text-xl font-bold text-emerald-200 tabular-nums">
              {(posterior * 100).toFixed(1)}%
            </div>
            <div className="text-[10px] text-gray-300 mt-0.5">
              = TP / (TP + FP) = {(tp * 100).toFixed(2)}% / {(pPos * 100).toFixed(2)}%
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
            <div className="rounded-lg bg-black/25 border border-white/[0.07] p-2">
              <div className="text-[10px] text-emerald-300">True Pos (TP)</div>
              <div className="text-white font-semibold">{(tp * 100).toFixed(2)}%</div>
            </div>
            <div className="rounded-lg bg-black/25 border border-white/[0.07] p-2">
              <div className="text-[10px] text-amber-300">False Pos (FP)</div>
              <div className="text-white font-semibold">{(fp * 100).toFixed(2)}%</div>
            </div>
          </div>
          <p className="text-[11px] font-sans text-gray-400 leading-relaxed">
            Compare the <span className="text-emerald-300 font-medium">green TP area</span> vs. the{' '}
            <span className="text-amber-300 font-medium">amber FP area</span>: even tiny false-positive rates dominate when <span className="font-mono">P(D)</span> is small. (FN = {(fn * 100).toFixed(2)}%)
          </p>
        </div>
      </div>
    </div>
  );
});

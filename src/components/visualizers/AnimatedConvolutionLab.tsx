import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  evaluateCtConvolution,
  evaluateDtConvolution,
} from '../../utils/visualizers/signalsDspMath';

export const AnimatedConvolutionLab = memo(function AnimatedConvolutionLab() {
  const [domain, setDomain] = useState<'ct' | 'dt'>('ct');
  const [preset, setPreset] = useState<'box' | 'exp'>('exp');
  const [tShift, setTShift] = useState(1.2);
  const [nShift, setNShift] = useState(2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const lastFrameRef = useRef<number | null>(null);
  const dtPhaseRef = useRef<number>(2);

  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (ts: number) => {
      const prev = lastFrameRef.current ?? ts;
      const dtSec = Math.min(0.1, (ts - prev) / 1000);
      lastFrameRef.current = ts;

      if (domain === 'ct') {
        setTShift((curr) => {
          const next = curr + dtSec * 1.15 * speed;
          return next > 5.8 ? -0.8 : next;
        });
      } else {
        dtPhaseRef.current += dtSec * 1.6 * speed;
        if (dtPhaseRef.current > 8) dtPhaseRef.current = -1;
        setNShift(Math.round(dtPhaseRef.current));
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [domain, isPlaying, speed]);

  const ct = useMemo(
    () => (domain === 'ct' ? evaluateCtConvolution(preset, tShift) : null),
    [domain, preset, tShift]
  );
  const dt = useMemo(
    () => (domain === 'dt' ? evaluateDtConvolution(preset, nShift) : null),
    [domain, nShift, preset]
  );

  // Coordinate helpers for CT plots
  const tauToX = (tau: number) => 16 + ((tau + 1.5) / 7.5) * 328;
  const valToY = (v: number, maxV = 1.2) => 96 - (v / maxV) * 78;
  const tOutToX = (t: number) => 16 + ((t + 1) / 7) * 328;
  const maxY = preset === 'box' ? 2.2 : 0.35;

  const currentOutput = domain === 'ct' ? ct!.currentY : dt!.currentY;

  return (
    <div
      data-testid="animated-convolution-lab"
      className="space-y-3"
    >
      <div>
        <span className="text-xs font-semibold text-[#ECEEF2]">
          Interactive Flip &amp; Slide Convolution Lab ({domain === 'ct' ? 'Continuous y(t) = ∫ x(τ)h(t−τ) dτ' : 'Discrete y[n] = Σ x[k]h[n−k]'})
        </span>
      </div>

      {/* Controls Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="conv-play-toggle"
            onClick={() => setIsPlaying((p) => !p)}
            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setTShift(-0.5);
              setNShift(-1);
            }}
            aria-label="Reset convolution"
            className="p-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-ink-secondary"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center gap-0.5 bg-black/30 rounded-md p-0.5 border border-white/[0.08]">
            {([0.5, 1, 2] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                  speed === s ? 'bg-white/[0.15] text-white' : 'text-ink-muted'
                }`}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['ct', 'dt'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setDomain(d);
                setIsPlaying(false);
              }}
              className={`px-2 py-1 rounded text-[11px] font-mono border ${
                domain === d
                  ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                  : 'bg-white/[0.04] text-ink-muted border-white/[0.08]'
              }`}
            >
              {d === 'ct' ? 'CT: x(τ)*h(t-τ)' : 'DT: x[k]*h[n-k]'}
            </button>
          ))}
          {(['box', 'exp'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreset(p)}
              className={`px-2 py-1 rounded text-[11px] font-mono border ${
                preset === p
                  ? 'bg-violet-500/20 text-violet-200 border-violet-500/40'
                  : 'bg-white/[0.04] text-ink-muted border-white/[0.08]'
              }`}
            >
              {p === 'box' ? 'Box * Box' : 'Exp * Exp'}
            </button>
          ))}
        </div>
      </div>

      {/* Plain-English τ vs t / k vs n bridge */}
      <p className="text-[11px] text-[#9CA3AF]">
        {domain === 'ct'
          ? 'τ = fixed timeline axis; drag t below to slide the time-reversed amber impulse response h(t−τ) across input x(τ) — the green overlap integral is called convolution y(t) = (x * h)(t).'
          : 'k = fixed sample index; drag n below to slide the time-reversed amber impulse response h[n−k] across input x[k] — the summed overlap is called discrete convolution y[n] = (x * h)[n].'}
      </p>

      {/* Scrubber Slider */}
      <div className="flex items-center gap-3 text-[11px] font-mono text-ink-secondary">
        <span>{domain === 'ct' ? `t = ${tShift.toFixed(2)}` : `n = ${nShift}`}</span>
        <input
          type="range"
          min={domain === 'ct' ? -0.8 : -1}
          max={domain === 'ct' ? 5.8 : 8}
          step={domain === 'ct' ? 0.05 : 1}
          value={domain === 'ct' ? tShift : nShift}
          onChange={(e) => {
            setIsPlaying(false);
            const v = Number(e.target.value);
            if (domain === 'ct') {
              setTShift(v);
            } else {
              dtPhaseRef.current = v;
              setNShift(v);
            }
          }}
          className="flex-1 accent-emerald-400"
        />
        <span className="text-emerald-300 font-semibold tabular-nums">
          {domain === 'ct' ? `y(t) = ${currentOutput.toFixed(3)}` : `y[n] = ${currentOutput.toFixed(3)}`}
        </span>
      </div>

      {/* Dual SVG Panels */}
      {domain === 'ct' && ct ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Flip & Slide + Overlap Area */}
          <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
              <span>Sky: x(τ) · Amber: h(t−τ)</span>
              <span className="text-emerald-300">Shaded = overlap</span>
            </div>
            <svg viewBox="0 0 360 116" className="w-full h-30">
              <line x1={14} y1={96} x2={346} y2={96} stroke="rgba(255,255,255,0.2)" />
              {/* Shaded overlap polygon */}
              <polygon
                fill="rgba(16,185,129,0.35)"
                points={[
                  `${tauToX(ct.samples[0].tau).toFixed(1)},96`,
                  ...ct.samples.map((s) => `${tauToX(s.tau).toFixed(1)},${valToY(s.overlap).toFixed(1)}`),
                  `${tauToX(ct.samples[ct.samples.length - 1].tau).toFixed(1)},96`,
                ].join(' ')}
              />
              {/* x(τ) */}
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth={1.8}
                points={ct.samples.map((s) => `${tauToX(s.tau).toFixed(1)},${valToY(s.x).toFixed(1)}`).join(' ')}
              />
              {/* h(t - τ) */}
              <polyline
                fill="none"
                stroke="#fbbf24"
                strokeWidth={1.8}
                strokeDasharray="4 2"
                points={ct.samples
                  .map((s) => `${tauToX(s.tau).toFixed(1)},${valToY(s.hShifted).toFixed(1)}`)
                  .join(' ')}
              />
              {[-1, 0, 1, 2, 3, 4, 5].map((tk) => (
                <text key={tk} x={tauToX(tk)} y={110} textAnchor="middle" fill="#8B92A0" fontSize={8.5} fontFamily="monospace">
                  {tk}
                </text>
              ))}
            </svg>
          </div>

          {/* Output y(t) trace */}
          <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
              <span>Output y(t) = ∫ x(τ)h(t−τ) dτ</span>
              <span className="text-emerald-300">
                {preset === 'exp' ? 'e⁻ᵗ − e⁻²ᵗ' : 'Triangle'}
              </span>
            </div>
            <svg viewBox="0 0 360 116" className="w-full h-30">
              <line x1={14} y1={96} x2={346} y2={96} stroke="rgba(255,255,255,0.2)" />
              <polyline
                fill="none"
                stroke="rgba(16,185,129,0.35)"
                strokeWidth={1.5}
                points={ct.outputCurve
                  .map((pt) => `${tOutToX(pt.t).toFixed(1)},${valToY(pt.y, maxY).toFixed(1)}`)
                  .join(' ')}
              />
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth={2.2}
                points={ct.outputCurve
                  .filter((pt) => pt.t <= tShift + 0.05)
                  .map((pt) => `${tOutToX(pt.t).toFixed(1)},${valToY(pt.y, maxY).toFixed(1)}`)
                  .join(' ')}
              />
              <circle
                cx={tOutToX(tShift)}
                cy={valToY(ct.currentY, maxY)}
                r={4}
                fill="#10b981"
                stroke="#fff"
                strokeWidth={1.2}
              />
              {[0, 1, 2, 3, 4, 5].map((tk) => (
                <text key={tk} x={tOutToX(tk)} y={110} textAnchor="middle" fill="#8B92A0" fontSize={8.5} fontFamily="monospace">
                  t={tk}
                </text>
              ))}
            </svg>
          </div>
        </div>
      ) : dt ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
            <div className="text-[11px] font-mono text-ink-muted">DT Overlap: x[k] (sky) &amp; h[n−k] (amber) · emerald = product</div>
            <svg viewBox="0 0 360 116" className="w-full h-30">
              <line x1={14} y1={96} x2={346} y2={96} stroke="rgba(255,255,255,0.2)" />
              {dt.kRange.map((k, idx) => {
                const x = 28 + idx * 30;
                const yX = valToY(dt.xVals[idx], 1.2);
                const yH = valToY(dt.hShiftedVals[idx], 1.2);
                const ov = dt.overlapVals[idx];
                return (
                  <g key={k}>
                    {ov > 0 && <rect x={x - 7} y={valToY(ov, 1.2)} width={14} height={96 - valToY(ov, 1.2)} fill="rgba(16,185,129,0.28)" />}
                    <line x1={x - 3} y1={96} x2={x - 3} y2={yX} stroke="#38bdf8" strokeWidth={2} />
                    <circle cx={x - 3} cy={yX} r={2.5} fill="#38bdf8" />
                    <line x1={x + 3} y1={96} x2={x + 3} y2={yH} stroke="#fbbf24" strokeWidth={2} />
                    <circle cx={x + 3} cy={yH} r={2.5} fill="#fbbf24" />
                    <text x={x} y={110} textAnchor="middle" fill="#8B92A0" fontSize={8} fontFamily="monospace">
                      {k}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
            <div className="text-[11px] font-mono text-ink-muted">Output y[n] = Σ x[k]h[n − k]</div>
            <svg viewBox="0 0 360 116" className="w-full h-30">
              <line x1={14} y1={96} x2={346} y2={96} stroke="rgba(255,255,255,0.2)" />
              {dt.yCurve.map((pt, idx) => {
                const x = 28 + idx * 32;
                const y = valToY(pt.y, preset === 'box' ? 3.2 : 1.6);
                const active = pt.n === nShift;
                return (
                  <g key={pt.n}>
                    <line x1={x} y1={96} x2={x} y2={y} stroke={active ? '#34d399' : 'rgba(52,211,153,0.45)'} strokeWidth={active ? 2.6 : 1.8} />
                    <circle cx={x} cy={y} r={active ? 4 : 2.5} fill={active ? '#34d399' : '#10b981'} />
                    <text x={x} y={110} textAnchor="middle" fill={active ? '#34d399' : '#8B92A0'} fontSize={8} fontFamily="monospace">
                      {pt.n}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      ) : null}
    </div>
  );
});

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Move } from 'lucide-react';
import type { MathProblem } from '../../types/course';
import {
  evaluateSPlaneSystem,
  evaluateZPlaneSystem,
  type BodePoint,
} from '../../utils/visualizers/signalsDspMath';
import { extractPoleParam } from '../../utils/visualizers/problemParamSync';

interface DraggablePoleZeroBodeProps {
  domain: 'z' | 's';
  moduleId?: string;
  activeProblem?: MathProblem;
}

const PLANE_SIZE = 160;
const PLANE_CENTER = PLANE_SIZE / 2;

function buildBodePolyline(
  points: readonly BodePoint[],
  w: number,
  h: number,
  maxOmega: number,
  mode: 'mag' | 'phase'
): string {
  return points
    .map((pt) => {
      const x = 18 + (pt.omega / maxOmega) * (w - 26);
      const y =
        mode === 'mag'
          ? h - 14 - ((pt.magDb + 40) / 76) * (h - 24)
          : h - 14 - ((pt.phaseDeg + 180) / 360) * (h - 24);
      return `${x.toFixed(1)},${Math.max(6, Math.min(h - 6, y)).toFixed(1)}`;
    })
    .join(' ');
}

export const DraggablePoleZeroBode = memo(function DraggablePoleZeroBode({
  domain,
  moduleId,
  activeProblem,
}: DraggablePoleZeroBodeProps) {
  const effectiveMod = moduleId ?? activeProblem?.moduleId;
  const isIntroPoleMod = domain === 'z' && effectiveMod === 'sns-m3';
  const [unlockFull, setUnlockFull] = useState(!isIntroPoleMod);
  const showRocAndBode = !isIntroPoleMod || unlockFull;
  // z-plane state
  const [radius, setRadius] = useState(0.84);
  const [angleDeg, setAngleDeg] = useState(48);
  const [zRocMode, setZRocMode] = useState<'causal' | 'anticausal' | 'annular'>('causal');
  const [outerRadius, setOuterRadius] = useState(1.35);
  const [zeroMode, setZeroMode] = useState<'none' | 'dc-notch' | 'nyquist-notch'>('none');

  // s-plane state
  const [sigma0, setSigma0] = useState(-0.45);
  const [omega0, setOmega0] = useState(3.2);
  const [rocMode, setRocMode] = useState<'causal' | 'anticausal' | 'strip'>('causal');
  const [secondSigma, setSecondSigma] = useState(0.8);

  useEffect(() => {
    const parsed = extractPoleParam(activeProblem?.prompt, domain);
    if (!parsed) return;
    if (domain === 'z' && parsed.radius !== undefined) setRadius(parsed.radius);
    if (domain === 's' && parsed.sigma0 !== undefined) setSigma0(parsed.sigma0);
  }, [activeProblem?.id, activeProblem?.prompt, domain]);

  const [bodeView, setBodeView] = useState<'mag' | 'phase'>('mag');
  const [isDragging, setIsDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const zAnalysis = useMemo(
    () =>
      domain === 'z'
        ? evaluateZPlaneSystem({
            radius,
            angleDeg,
            causal: zRocMode === 'causal',
            zeroMode,
            rocMode: zRocMode,
            outerRadius,
          })
        : null,
    [angleDeg, domain, outerRadius, radius, zRocMode, zeroMode]
  );

  const sAnalysis = useMemo(
    () =>
      domain === 's'
        ? evaluateSPlaneSystem({ sigma0, omega0, rocMode, secondSigma })
        : null,
    [domain, omega0, rocMode, secondSigma, sigma0]
  );

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const xSvg = ((clientX - rect.left) / rect.width) * PLANE_SIZE;
      const ySvg = ((clientY - rect.top) / rect.height) * PLANE_SIZE;

      if (domain === 'z') {
        const unitR = 50;
        const re = (xSvg - PLANE_CENTER) / unitR;
        const im = (PLANE_CENTER - ySvg) / unitR;
        const nextR = Math.round(Math.min(1.25, Math.max(0.1, Math.hypot(re, im))) * 100) / 100;
        const nextDeg = Math.round(
          Math.min(175, Math.max(5, (Math.atan2(Math.abs(im), re) * 180) / Math.PI))
        );
        setRadius(nextR);
        setAngleDeg(nextDeg);
      } else {
        // s-plane: sigma in [-3, 1.2], omega in [0, 6]
        const originX = 112;
        const scaleX = 32;
        const scaleY = 12;
        const nextSigma = Math.round(Math.min(1.2, Math.max(-3.0, (xSvg - originX) / scaleX)) * 20) / 20;
        const nextOmega =
          Math.round(Math.min(6.0, Math.max(0, Math.abs(PLANE_CENTER - ySvg) / scaleY)) * 10) / 10;
        setSigma0(nextSigma);
        setOmega0(nextOmega);
      }
    },
    [domain]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
  };

  const bode = domain === 'z' ? zAnalysis!.bode : sAnalysis!.bode;
  const maxOmega = domain === 'z' ? Math.PI : 8;
  const peakDb = domain === 'z' ? zAnalysis!.peakDb : sAnalysis!.peakDb;
  const isStable = domain === 'z' ? zAnalysis!.isBiboStable : sAnalysis!.isBiboStable;
  const rocLabel = domain === 'z' ? zAnalysis!.rocLabel : sAnalysis!.rocLabel;
  const secondSigmaSvgX = Math.max(8, Math.min(PLANE_SIZE - 8, 112 + secondSigma * 32));

  // Pole coordinates on SVG
  const poleSvg =
    domain === 'z'
      ? {
          x: PLANE_CENTER + radius * 50 * Math.cos((angleDeg * Math.PI) / 180),
          yTop: PLANE_CENTER - radius * 50 * Math.sin((angleDeg * Math.PI) / 180),
          yBot: PLANE_CENTER + radius * 50 * Math.sin((angleDeg * Math.PI) / 180),
        }
      : {
          x: 112 + sigma0 * 32,
          yTop: PLANE_CENTER - omega0 * 12,
          yBot: PLANE_CENTER + omega0 * 12,
        };

  return (
    <div
      data-testid={domain === 'z' ? 'draggable-zplane-bode' : 'draggable-splane-bode'}
      className="space-y-3"
    >
      {/* Header + Presets */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Move className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
          <span className="text-xs font-semibold text-[#ECEEF2]">
            {domain === 'z'
              ? 'Draggable z-Plane Poles → Live h[n] & Bode'
              : 'Draggable s-Plane Poles → Live h(t) & Bode'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${
              isStable
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
            }`}
          >
            {isStable ? 'BIBO Stable' : 'Unstable'}
            {showRocAndBode ? ` · ${rocLabel}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {domain === 'z' ? (
            <>
              <button type="button" onClick={() => { setRadius(0.92); setAngleDeg(55); setZRocMode('causal'); }} className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-ink-primary">Resonant</button>
              <button type="button" onClick={() => { setRadius(0.55); setAngleDeg(25); setZRocMode('causal'); }} className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-ink-primary">Damped</button>
              {showRocAndBode ? (
                <>
                  <button type="button" onClick={() => { setRadius(0.6); setOuterRadius(1.35); setZRocMode('annular'); }} className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-ink-primary">Annulus</button>
                  <div className="inline-flex rounded bg-white/[0.04] border border-white/[0.08] p-0.5">
                    {(['causal', 'anticausal', 'annular'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        data-testid={`zplane-roc-${m}`}
                        onClick={() => setZRocMode(m)}
                        className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                          zRocMode === m ? 'bg-violet-500/25 text-violet-200 font-semibold' : 'text-ink-muted hover:text-white'
                        }`}
                      >
                        {m === 'causal' ? 'Causal (n≥0)' : m === 'anticausal' ? 'Anti-causal (n≤0)' : '2-Sided Ring'}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <button type="button" data-testid="zplane-unlock-full" onClick={() => setUnlockFull(true)} className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-ink-secondary">+ ROC &amp; Bode (Topics 5–9)</button>
              )}
            </>
          ) : (
            <>
              <button type="button" onClick={() => { setSigma0(-0.2); setOmega0(4.2); setRocMode('causal'); }} className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-ink-primary">Sharp Peak</button>
              <button type="button" onClick={() => { setSigma0(-1.2); setSecondSigma(0.8); setRocMode('strip'); }} className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-ink-primary">2-Sided Strip</button>
              <div className="inline-flex rounded bg-white/[0.04] border border-white/[0.08] p-0.5">
                {(['causal', 'anticausal', 'strip'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-testid={`splane-roc-${m}`}
                    onClick={() => setRocMode(m)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                      rocMode === m ? 'bg-violet-500/25 text-violet-200 font-semibold' : 'text-ink-muted hover:text-white'
                    }`}
                  >
                    {m === 'causal' ? 'Causal (t≥0)' : m === 'anticausal' ? 'Anti-causal (t≤0)' : '2-Sided Strip'}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <p className="text-[11px] text-[#9CA3AF]">
        {domain === 'z'
          ? showRocAndBode
            ? 'Drag × poles: radius r controls decay/growth (rⁿ); angle θ sets oscillation frequency. BIBO stable iff the green unit circle |z| = 1 lies inside the shaded Region of Convergence (ROC).'
            : 'Drag × poles: radius r controls decay/growth (rⁿ); angle θ sets oscillation speed. Keep r < 1 (inside the green circle) so the impulse response h[n] decays safely to 0.'
          : 'Drag × poles: attenuation σ₀ = Re(s) controls exponential decay (left of jω decays, right explodes); oscillation frequency ω₀ = Im(s) sets spin speed. BIBO stable iff the jω-axis lies inside the shaded Region of Convergence (ROC).'}
      </p>

      {/* 3-Panel Coupled Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Panel 1: Draggable Pole-Zero Plane */}
        <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
            <span>{domain === 'z' ? 'z-Plane (drag ×)' : 's-Plane (drag ×)'}</span>
            <span className="text-violet-300">
              {domain === 'z'
                ? `decay r=${radius.toFixed(2)}, spin θ=${angleDeg}°`
                : `decay σ=${sigma0.toFixed(2)}, spin ω=${omega0.toFixed(1)}`}
            </span>
          </div>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${PLANE_SIZE} ${PLANE_SIZE}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="w-full h-36 select-none cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
          >
            {domain === 'z' ? (
              <>
                {/* ROC shading */}
                {zRocMode === 'causal' && (
                  <>
                    <rect x={0} y={0} width={PLANE_SIZE} height={PLANE_SIZE} fill={isStable ? 'rgba(16,185,129,0.1)' : 'rgba(244,63,94,0.08)'} />
                    <circle cx={PLANE_CENTER} cy={PLANE_CENTER} r={radius * 50} fill="#0a0d14" stroke="rgba(244,63,94,0.4)" strokeDasharray="3 2" />
                  </>
                )}
                {zRocMode === 'anticausal' && (
                  <circle cx={PLANE_CENTER} cy={PLANE_CENTER} r={radius * 50} fill={isStable ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.12)'} stroke="rgba(244,63,94,0.4)" strokeDasharray="3 2" />
                )}
                {zRocMode === 'annular' && (
                  <>
                    <circle cx={PLANE_CENTER} cy={PLANE_CENTER} r={Math.max(radius, outerRadius) * 50} fill={isStable ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.12)'} stroke="rgba(251,191,36,0.5)" strokeDasharray="3 2" />
                    <circle cx={PLANE_CENTER} cy={PLANE_CENTER} r={Math.min(radius, outerRadius) * 50} fill="#0a0d14" stroke="rgba(244,63,94,0.45)" strokeDasharray="3 2" />
                    {/* Outer 2nd pole marker on real axis */}
                    <g>
                      <line x1={PLANE_CENTER + outerRadius * 50 - 4} y1={PLANE_CENTER - 4} x2={PLANE_CENTER + outerRadius * 50 + 4} y2={PLANE_CENTER + 4} stroke="#fbbf24" strokeWidth={2} />
                      <line x1={PLANE_CENTER + outerRadius * 50 + 4} y1={PLANE_CENTER - 4} x2={PLANE_CENTER + outerRadius * 50 - 4} y2={PLANE_CENTER + 4} stroke="#fbbf24" strokeWidth={2} />
                    </g>
                  </>
                )}
                {/* Unit circle */}
                <circle
                  cx={PLANE_CENTER}
                  cy={PLANE_CENTER}
                  r={50}
                  fill="none"
                  stroke={isStable ? 'rgba(16,185,129,0.85)' : 'rgba(244,63,94,0.75)'}
                  strokeWidth={1.4}
                />
                <line x1={8} y1={PLANE_CENTER} x2={PLANE_SIZE - 8} y2={PLANE_CENTER} stroke="rgba(255,255,255,0.15)" />
                <line x1={PLANE_CENTER} y1={8} x2={PLANE_CENTER} y2={PLANE_SIZE - 8} stroke="rgba(255,255,255,0.15)" />
                {zeroMode !== 'none' && (
                  <circle
                    cx={zeroMode === 'dc-notch' ? PLANE_CENTER + 50 : PLANE_CENTER - 50}
                    cy={PLANE_CENTER}
                    r={4}
                    fill="#0a0d14"
                    stroke="#38bdf8"
                    strokeWidth={1.8}
                  />
                )}
              </>
            ) : (
              <>
                {/* ROC shading for causal / anticausal / strip */}
                {rocMode === 'causal' && (
                  <rect x={poleSvg.x} y={0} width={Math.max(0, PLANE_SIZE - poleSvg.x)} height={PLANE_SIZE} fill={isStable ? 'rgba(16,185,129,0.11)' : 'rgba(244,63,94,0.1)'} />
                )}
                {rocMode === 'anticausal' && (
                  <rect x={0} y={0} width={Math.max(0, poleSvg.x)} height={PLANE_SIZE} fill={isStable ? 'rgba(16,185,129,0.11)' : 'rgba(244,63,94,0.1)'} />
                )}
                {rocMode === 'strip' && (
                  <>
                    <rect
                      x={Math.min(poleSvg.x, secondSigmaSvgX)}
                      y={0}
                      width={Math.abs(secondSigmaSvgX - poleSvg.x)}
                      height={PLANE_SIZE}
                      fill={isStable ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.12)'}
                    />
                    <line x1={secondSigmaSvgX} y1={6} x2={secondSigmaSvgX} y2={PLANE_SIZE - 6} stroke="rgba(251,191,36,0.55)" strokeDasharray="3 2" />
                    <line x1={secondSigmaSvgX - 4} y1={PLANE_CENTER - 4} x2={secondSigmaSvgX + 4} y2={PLANE_CENTER + 4} stroke="#fbbf24" strokeWidth={2} />
                    <line x1={secondSigmaSvgX + 4} y1={PLANE_CENTER - 4} x2={secondSigmaSvgX - 4} y2={PLANE_CENTER + 4} stroke="#fbbf24" strokeWidth={2} />
                  </>
                )}
                {/* jω stability axis */}
                <line x1={112} y1={6} x2={112} y2={PLANE_SIZE - 6} stroke={isStable ? 'rgba(16,185,129,0.85)' : 'rgba(244,63,94,0.75)'} strokeWidth={1.5} />
                <line x1={6} y1={PLANE_CENTER} x2={PLANE_SIZE - 6} y2={PLANE_CENTER} stroke="rgba(255,255,255,0.15)" />
                <line x1={poleSvg.x} y1={6} x2={poleSvg.x} y2={PLANE_SIZE - 6} stroke="rgba(244,63,94,0.4)" strokeDasharray="3 2" />
              </>
            )}

            {/* Draggable Conjugate Poles */}
            {[poleSvg.yTop, poleSvg.yBot].map((py, idx) => (
              <g key={idx}>
                <circle cx={poleSvg.x} cy={py} r={11} fill="rgba(244,63,94,0.16)" />
                <line x1={poleSvg.x - 4.5} y1={py - 4.5} x2={poleSvg.x + 4.5} y2={py + 4.5} stroke="#fb7185" strokeWidth={2} />
                <line x1={poleSvg.x + 4.5} y1={py - 4.5} x2={poleSvg.x - 4.5} y2={py + 4.5} stroke="#fb7185" strokeWidth={2} />
              </g>
            ))}
            <text x={PLANE_SIZE - 6} y={PLANE_CENTER - 4} textAnchor="end" fill="#6b7280" fontSize={8} fontFamily="monospace">Re</text>
            <text x={domain === 'z' ? PLANE_CENTER + 4 : 116} y={14} fill="#6b7280" fontSize={8} fontFamily="monospace">
              {domain === 'z' ? 'Im' : 'jω'}
            </text>
          </svg>
        </div>

        {/* Panel 2: Impulse Response */}
        <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
            <span>{domain === 'z' ? 'Impulse h[n]' : 'Impulse h(t)'}</span>
            <span className="text-emerald-300">
              {domain === 's' && sAnalysis && sAnalysis.zeta !== null
                ? `ζ=${sAnalysis.zeta.toFixed(2)}`
                : showRocAndBode
                  ? `Peak ${peakDb.toFixed(1)} dB`
                  : `r=${radius.toFixed(2)}`}
            </span>
          </div>
          <svg viewBox="0 0 180 120" className="w-full h-36">
            <line x1={12} y1={60} x2={172} y2={60} stroke="rgba(255,255,255,0.18)" />
            <text x={2} y={14} fill="#6b7280" fontSize={7.5} fontFamily="monospace">{domain === 'z' ? '+6' : '+4'}</text>
            <text x={2} y={62} fill="#6b7280" fontSize={7.5} fontFamily="monospace">0</text>
            <text x={2} y={108} fill="#6b7280" fontSize={7.5} fontFamily="monospace">{domain === 'z' ? '−6' : '−4'}</text>
            {domain === 'z'
              ? zAnalysis!.impulse.map((val, n) => {
                  const x = 16 + (n / 24) * 152;
                  const y = 60 - (val / 6) * 48;
                  return (
                    <g key={n}>
                      <line x1={x} y1={60} x2={x} y2={y} stroke="#38bdf8" strokeWidth={1.6} />
                      <circle cx={x} cy={y} r={2.1} fill="#7dd3fc" />
                    </g>
                  );
                })
              : (
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  points={sAnalysis!.impulse
                    .map((pt) => {
                      const x = 14 + (pt.t / 6) * 156;
                      const y = 60 - (pt.h / 4) * 48;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              )}
            <text x={14} y={116} fill="#6b7280" fontSize={8} fontFamily="monospace">{domain === 'z' ? 'n=0' : 't=0'}</text>
            <text x={168} y={116} textAnchor="end" fill="#6b7280" fontSize={8} fontFamily="monospace">{domain === 'z' ? 'n=24' : 't=6s'}</text>
          </svg>
        </div>

        {/* Panel 3: Coupled Live Bode Plot (gated for sns-m3) */}
        {showRocAndBode && (
        <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
            <span>{bodeView === 'mag' ? 'Bode |H| (dB)' : 'Phase ∠H (deg)'}</span>
            <button
              type="button"
              onClick={() => setBodeView((v) => (v === 'mag' ? 'phase' : 'mag'))}
              className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[11px] text-amber-200"
            >
              {bodeView === 'mag' ? 'Show Phase' : 'Show Mag'}
            </button>
          </div>
          <svg viewBox="0 0 180 120" className="w-full h-36">
            {/* 0 dB / 0 deg reference line */}
            <line
              x1={18}
              y1={bodeView === 'mag' ? 106 - (40 / 76) * 96 : 58}
              x2={172}
              y2={bodeView === 'mag' ? 106 - (40 / 76) * 96 : 58}
              stroke="rgba(255,255,255,0.16)"
              strokeDasharray="3 2"
            />
            <polyline
              fill="none"
              stroke={bodeView === 'mag' ? '#fbbf24' : '#a78bfa'}
              strokeWidth={2}
              points={buildBodePolyline(bode, 180, 120, maxOmega, bodeView)}
            />
            <text x={18} y={116} fill="#6b7280" fontSize={8} fontFamily="monospace">ω=0</text>
            <text x={152} y={116} fill="#6b7280" fontSize={8} fontFamily="monospace">{domain === 'z' ? 'ω=π' : 'ω=8'}</text>
          </svg>
        </div>)}
      </div>

      {/* Fine-tune Controls */}
      {domain === 'z' ? (
        <div className="flex items-center gap-3 flex-wrap text-[11px] font-mono text-ink-secondary">
          <label className="flex items-center gap-2 flex-1 min-w-[140px]">
            <span>r={radius.toFixed(2)}</span>
            <input type="range" min={0.1} max={1.25} step={0.01} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="flex-1 accent-rose-400" />
          </label>
          <label className="flex items-center gap-2 flex-1 min-w-[140px]">
            <span>θ={angleDeg}°</span>
            <input type="range" min={5} max={175} step={1} value={angleDeg} onChange={(e) => setAngleDeg(Number(e.target.value))} className="flex-1 accent-violet-400" />
          </label>
          {zRocMode === 'annular' && (
            <label className="flex items-center gap-2 flex-1 min-w-[140px]">
              <span className="text-amber-300">r₂={outerRadius.toFixed(2)}</span>
              <input type="range" min={0.2} max={1.5} step={0.05} value={outerRadius} onChange={(e) => setOuterRadius(Number(e.target.value))} className="flex-1 accent-amber-400" />
            </label>
          )}
          {showRocAndBode && (
            <div className="flex items-center gap-1">
              {(['none', 'dc-notch', 'nyquist-notch'] as const).map((zm) => (
                <button key={zm} type="button" onClick={() => setZeroMode(zm)} className={`px-2 py-0.5 rounded text-[11px] border ${zeroMode === zm ? 'bg-sky-500/20 text-sky-200 border-sky-500/40' : 'bg-white/[0.04] text-ink-muted border-white/[0.08]'}`}>
                  {zm === 'none' ? 'No Zero' : zm === 'dc-notch' ? 'Zero z=1' : 'Zero z=-1'}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-3 flex-wrap text-[11px] font-mono text-ink-secondary">
          <label className="flex items-center gap-2 flex-1 min-w-[140px]">
            <span>σ₀={sigma0.toFixed(2)}</span>
            <input type="range" min={-3.0} max={1.2} step={0.05} value={sigma0} onChange={(e) => setSigma0(Number(e.target.value))} className="flex-1 accent-rose-400" />
          </label>
          <label className="flex items-center gap-2 flex-1 min-w-[140px]">
            <span>ω₀={omega0.toFixed(1)}</span>
            <input type="range" min={0} max={6} step={0.1} value={omega0} onChange={(e) => setOmega0(Number(e.target.value))} className="flex-1 accent-violet-400" />
          </label>
          {rocMode === 'strip' && (
            <label className="flex items-center gap-2 flex-1 min-w-[140px]">
              <span className="text-amber-300">σ₂={secondSigma.toFixed(2)}</span>
              <input type="range" min={-2.5} max={1.4} step={0.05} value={secondSigma} onChange={(e) => setSecondSigma(Number(e.target.value))} className="flex-1 accent-amber-400" />
            </label>
          )}
        </div>
      )}
    </div>
  );
});

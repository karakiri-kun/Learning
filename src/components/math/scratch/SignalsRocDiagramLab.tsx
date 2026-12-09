import { memo, useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2 } from 'lucide-react';
import { formatEvalNumber } from '../../../utils/math/safeMathEvaluator';
import {
  analyzeRocPlane,
  type RocPlaneKind,
  type RocRegionMode,
} from '../../../utils/math/scratch/signalsScratchEngine';

interface SignalsRocDiagramLabProps {
  onUseResult?: (formatted: string) => void;
}

export const SignalsRocDiagramLab = memo(function SignalsRocDiagramLab({
  onUseResult,
}: SignalsRocDiagramLabProps) {
  const [plane, setPlane] = useState<RocPlaneKind>('s');
  const [rocMode, setRocMode] = useState<RocRegionMode>('causal');
  const [pole1, setPole1] = useState<number>(-1.5);
  const [useSecondPole, setUseSecondPole] = useState<boolean>(true);
  const [pole2, setPole2] = useState<number>(1.0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const switchPlane = (next: RocPlaneKind) => {
    setPlane(next);
    if (next === 's') {
      setPole1(-1.5);
      setPole2(1.0);
    } else {
      setPole1(0.6);
      setPole2(1.5);
    }
  };

  const analysis = useMemo(
    () =>
      analyzeRocPlane({
        plane,
        rocMode,
        pole1,
        pole2: useSecondPole ? pole2 : null,
      }),
    [plane, rocMode, pole1, useSecondPole, pole2]
  );

  const sendVal = (key: string, val: number) => {
    onUseResult?.(formatEvalNumber(val));
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1100);
  };

  // SVG coordinate helpers (viewBox 0 0 320 200, center (160, 100))
  const cx = 160;
  const cy = 100;
  const sScale = 36; // 1 unit = 36px in s-plane (-4..4)
  const zScale = 44; // 1 unit = 44px in z-plane (unit circle r = 44px)
  const rocFill = analysis.isStable ? 'rgba(52, 211, 153, 0.18)' : 'rgba(251, 191, 36, 0.16)';
  const rocStroke = analysis.isStable ? '#34d399' : '#fbbf24';

  const minP = analysis.sortedPoles[0] ?? 0;
  const maxP = analysis.sortedPoles[analysis.sortedPoles.length - 1] ?? 0;

  const sToX = (sigma: number) => Math.max(8, Math.min(312, cx + sigma * sScale));

  return (
    <div data-testid="signals-roc-lab" className="space-y-3">
      {/* Plane & ROC Mode Selectors */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[10.5px] font-mono">
          <button
            type="button"
            data-testid="roc-plane-s"
            onClick={() => switchPlane('s')}
            className={`px-2 py-0.5 rounded ${
              plane === 's' ? 'bg-white/[0.14] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            s-Plane
          </button>
          <button
            type="button"
            data-testid="roc-plane-z"
            onClick={() => switchPlane('z')}
            className={`px-2 py-0.5 rounded ${
              plane === 'z' ? 'bg-white/[0.14] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            z-Plane
          </button>
        </div>

        <div className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[10.5px] font-mono">
          {(
            [
              ['causal', 'Causal'],
              ['anticausal', 'Anti-Causal'],
              ['strip', 'Strip'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`roc-mode-${id}`}
              onClick={() => setRocMode(id)}
              className={`px-2 py-0.5 rounded ${
                rocMode === id ? 'bg-white/[0.14] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive SVG Complex Plane */}
      <div className="rounded-lg bg-[#0d1016] border border-[var(--border-subtle)] p-2">
        <svg
          viewBox="0 0 320 200"
          className="w-full h-auto block"
          role="img"
          aria-label={`Interactive ${plane}-plane ROC and BIBO stability diagram`}
        >
          {/* ROC Shaded Region */}
          {analysis.valid && plane === 's' && (
            <>
              {rocMode === 'causal' && (
                <rect x={sToX(maxP)} y={4} width={316 - sToX(maxP)} height={192} fill={rocFill} />
              )}
              {rocMode === 'anticausal' && (
                <rect x={4} y={4} width={Math.max(0, sToX(minP) - 4)} height={192} fill={rocFill} />
              )}
              {rocMode === 'strip' && (
                <rect
                  x={sToX(minP)}
                  y={4}
                  width={Math.max(0, sToX(maxP) - sToX(minP))}
                  height={192}
                  fill={rocFill}
                />
              )}
            </>
          )}

          {analysis.valid && plane === 'z' && (
            <>
              {rocMode === 'causal' && (
                <>
                  <rect x={4} y={4} width={312} height={192} fill={rocFill} />
                  <circle cx={cx} cy={cy} r={Math.min(92, maxP * zScale)} fill="#0d1016" stroke={rocStroke} strokeDasharray="4 3" />
                </>
              )}
              {rocMode === 'anticausal' && (
                <circle cx={cx} cy={cy} r={Math.min(92, minP * zScale)} fill={rocFill} stroke={rocStroke} strokeDasharray="4 3" />
              )}
              {rocMode === 'strip' && (
                <>
                  <circle cx={cx} cy={cy} r={Math.min(92, maxP * zScale)} fill={rocFill} stroke={rocStroke} strokeDasharray="4 3" />
                  <circle cx={cx} cy={cy} r={Math.min(92, minP * zScale)} fill="#0d1016" stroke={rocStroke} strokeDasharray="4 3" />
                </>
              )}
            </>
          )}

          {/* Axes */}
          <line x1={8} y1={cy} x2={312} y2={cy} stroke="#475569" strokeWidth={1} />
          <line
            x1={cx}
            y1={6}
            x2={cx}
            y2={194}
            stroke={plane === 's' ? (analysis.isStable ? '#34d399' : '#f43f5e') : '#475569'}
            strokeWidth={plane === 's' ? 1.8 : 1}
          />

          {/* Unit circle for z-plane */}
          {plane === 'z' && (
            <circle
              cx={cx}
              cy={cy}
              r={zScale}
              fill="none"
              stroke={analysis.isStable ? '#34d399' : '#f43f5e'}
              strokeWidth={1.8}
            />
          )}

          {/* Axis Labels */}
          <text x={306} y={cy - 6} fill="#94a3b8" fontSize={9.5} textAnchor="end">
            {plane === 's' ? 'Re(s) = σ' : 'Re(z)'}
          </text>
          <text x={cx + 6} y={16} fill="#94a3b8" fontSize={9.5}>
            {plane === 's' ? 'jω' : 'Im(z)'}
          </text>
          {plane === 'z' && (
            <text x={cx + zScale + 4} y={cy + 11} fill={analysis.isStable ? '#34d399' : '#fb7185'} fontSize={8.5}>
              |z|=1
            </text>
          )}

          {/* Pole Boundary Lines (s-plane) + Pole X Markers */}
          {analysis.sortedPoles.map((p, idx) => {
            const px = plane === 's' ? sToX(p) : Math.min(308, cx + p * zScale);
            return (
              <g key={idx}>
                {plane === 's' && (
                  <line x1={px} y1={6} x2={px} y2={194} stroke="#38bdf8" strokeWidth={1} strokeDasharray="3 3" opacity={0.6} />
                )}
                <line x1={px - 5} y1={cy - 5} x2={px + 5} y2={cy + 5} stroke="#f43f5e" strokeWidth={2} />
                <line x1={px - 5} y1={cy + 5} x2={px + 5} y2={cy - 5} stroke="#f43f5e" strokeWidth={2} />
                <text x={px} y={cy - 10} fill="#fda4af" fontSize={9} textAnchor="middle">
                  p{idx + 1}={formatEvalNumber(p)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Pole Controls */}
      <div className="space-y-2 text-[11px] font-mono">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[var(--text-muted)]">
            {plane === 's' ? 'Pole 1 Re(p₁)' : 'Pole 1 |p₁|'}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={plane === 's' ? -3.5 : 0.1}
              max={plane === 's' ? 3.5 : 2.0}
              step={0.1}
              value={pole1}
              onChange={(e) => setPole1(Number(e.target.value))}
              className="w-28 accent-sky-400"
            />
            <button
              type="button"
              onClick={() => sendVal('p1', pole1)}
              className="w-12 text-right text-sky-300 hover:underline"
              title="Click to use Pole 1 value"
            >
              {copiedKey === 'p1' ? <Check className="w-3 h-3 inline" /> : formatEvalNumber(pole1)}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-[var(--text-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={useSecondPole}
              onChange={(e) => setUseSecondPole(e.target.checked)}
              className="accent-sky-400"
            />
            <span>{plane === 's' ? 'Pole 2 Re(p₂)' : 'Pole 2 |p₂|'}</span>
          </label>
          {useSecondPole && (
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={plane === 's' ? -3.5 : 0.1}
                max={plane === 's' ? 3.5 : 2.0}
                step={0.1}
                value={pole2}
                onChange={(e) => setPole2(Number(e.target.value))}
                className="w-28 accent-sky-400"
              />
              <button
                type="button"
                onClick={() => sendVal('p2', pole2)}
                className="w-12 text-right text-sky-300 hover:underline"
                title="Click to use Pole 2 value"
              >
                {copiedKey === 'p2' ? <Check className="w-3 h-3 inline" /> : formatEvalNumber(pole2)}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Live Stability & Causality Verdict */}
      <div className="rounded-lg bg-white/[0.04] border border-[var(--border-subtle)] p-2.5 space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between gap-2 flex-wrap font-mono">
          <span className="text-[var(--text-muted)]">ROC:</span>
          <span className="text-white font-semibold">{analysis.rocText}</span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-medium ${
              analysis.isStable
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
            }`}
          >
            {analysis.isStable ? (
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
            )}
            <span>{analysis.isStable ? 'BIBO Stable' : 'Unstable'}</span>
          </span>
          <span className="px-2 py-0.5 rounded border border-white/15 bg-white/[0.05] text-[10.5px] text-[var(--text-secondary)]">
            {analysis.isCausal ? 'Causal' : 'Non-Causal'}
          </span>
        </div>
        <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">{analysis.summary}</p>
      </div>
    </div>
  );
});

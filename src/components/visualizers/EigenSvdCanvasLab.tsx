import { memo, useMemo, useState } from 'react';
import type { EigenSvdCanvasSpec } from '../math/conceptEngine/types';

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface Matrix2x2Analysis {
  readonly det: number;
  readonly trace: number;
  readonly discriminant: number;
  readonly rank: 0 | 1 | 2;
  readonly sigma1: number;
  readonly sigma2: number;
  readonly conditionNumber: number | null;
  readonly hasRealEigen: boolean;
  readonly eigenvalues: readonly [number, number] | null;
  readonly eigenvectors: readonly [Vec2, Vec2] | null;
  readonly svdAxis1: Vec2;
  readonly svdAxis2: Vec2;
}

function normalizeVec(x: number, y: number): Vec2 {
  const n = Math.hypot(x, y);
  return n > 1e-8 ? { x: x / n, y: y / n } : { x: 1, y: 0 };
}

function computeEigenvector(a: number, b: number, c: number, d: number, lambda: number): Vec2 {
  const m00 = a - lambda;
  const m11 = d - lambda;
  if (Math.hypot(b, m00) >= Math.hypot(m11, c)) {
    if (Math.hypot(b, m00) > 1e-8) return normalizeVec(-b, m00);
  } else if (Math.hypot(m11, c) > 1e-8) {
    return normalizeVec(m11, -c);
  }
  return { x: 1, y: 0 };
}

export function analyzeMatrix2x2(
  a: number,
  b: number,
  c: number,
  d: number
): Matrix2x2Analysis {
  const det = a * d - b * c;
  const trace = a + d;
  const discriminant = trace * trace - 4 * det;

  // SVD via symmetric 2x2 A^T A = [[p, q], [q, r]]
  const p = a * a + c * c;
  const q = a * b + c * d;
  const r = b * b + d * d;
  const halfSum = (p + r) / 2;
  const diff = (p - r) / 2;
  const rad = Math.hypot(diff, q);
  const s1Sq = Math.max(0, halfSum + rad);
  const s2Sq = Math.max(0, halfSum - rad);
  const sigma1 = Math.sqrt(s1Sq);
  const sigma2 = Math.sqrt(s2Sq);

  const rank: 0 | 1 | 2 = sigma1 < 1e-4 ? 0 : sigma2 < 1e-4 ? 1 : 2;
  const conditionNumber = sigma2 > 1e-4 ? sigma1 / sigma2 : null;

  // Right singular vectors v1, v2 from angle of A^T A
  const theta = 0.5 * Math.atan2(2 * q, p - r);
  const v1 = { x: Math.cos(theta), y: Math.sin(theta) };
  const v2 = { x: -Math.sin(theta), y: Math.cos(theta) };
  const svdAxis1 = { x: a * v1.x + b * v1.y, y: c * v1.x + d * v1.y };
  const svdAxis2 = { x: a * v2.x + b * v2.y, y: c * v2.x + d * v2.y };

  let hasRealEigen = false;
  let eigenvalues: readonly [number, number] | null = null;
  let eigenvectors: readonly [Vec2, Vec2] | null = null;

  if (discriminant >= -1e-7) {
    hasRealEigen = true;
    const sq = Math.sqrt(Math.max(0, discriminant));
    const l1 = (trace + sq) / 2;
    const l2 = (trace - sq) / 2;
    eigenvalues = [l1, l2];
    const e1 = computeEigenvector(a, b, c, d, l1);
    const e2 =
      Math.abs(l1 - l2) < 1e-5 && Math.abs(b) < 1e-5 && Math.abs(c) < 1e-5
        ? { x: 0, y: 1 }
        : computeEigenvector(a, b, c, d, l2);
    eigenvectors = [e1, e2];
  }

  return {
    det,
    trace,
    discriminant,
    rank,
    sigma1,
    sigma2,
    conditionNumber,
    hasRealEigen,
    eigenvalues,
    eigenvectors,
    svdAxis1,
    svdAxis2,
  };
}

interface EigenSvdCanvasLabProps {
  spec?: EigenSvdCanvasSpec;
  onInteract?: () => void;
}

const PRESETS = [
  { id: 'stretch', label: 'Stretch + Shear', m: [1.6, 0.7, 0.2, 1.1] as const },
  { id: 'sym', label: 'Symmetric (Orthogonal)', m: [1.5, 0.6, 0.6, 1.0] as const },
  { id: 'rot', label: 'Rotation 45° (Complex λ)', m: [0.7, -0.7, 0.7, 0.7] as const },
  { id: 'sing', label: 'Rank-1 Collapse', m: [1.4, 0.7, 0.8, 0.4] as const },
] as const;

const CX = 150;
const CY = 110;
const UNIT = 38;

const toSvg = (x: number, y: number): [number, number] => [
  Math.max(8, Math.min(292, CX + x * UNIT)),
  Math.max(8, Math.min(212, CY - y * UNIT)),
];

export const EigenSvdCanvasLab = memo(function EigenSvdCanvasLab({
  spec,
  onInteract,
}: EigenSvdCanvasLabProps) {
  const initial = spec?.defaultMatrix ?? [1.6, 0.7, 0.2, 1.1];
  const [a, setA] = useState(initial[0]);
  const [b, setB] = useState(initial[1]);
  const [c, setC] = useState(initial[2]);
  const [d, setD] = useState(initial[3]);

  const info = useMemo(() => analyzeMatrix2x2(a, b, c, d), [a, b, c, d]);

  const ellipsePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 64; i += 1) {
      const ang = (i / 64) * Math.PI * 2;
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const [sx, sy] = toSvg(a * ux + b * uy, c * ux + d * uy);
      pts.push(`${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return `${pts.join(' ')} Z`;
  }, [a, b, c, d]);

  const touch = () => onInteract?.();
  const [ax1X, ax1Y] = toSvg(info.svdAxis1.x, info.svdAxis1.y);
  const [ax2X, ax2Y] = toSvg(info.svdAxis2.x, info.svdAxis2.y);

  return (
    <div
      data-testid="eigen-svd-canvas-lab"
      className="rounded-xl bg-surface-panel border border-subtle p-4 space-y-3.5"
    >
      {/* Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setA(p.m[0]); setB(p.m[1]); setC(p.m[2]); setD(p.m[3]);
                touch();
              }}
              className="px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:bg-surface-interactive text-[11px] font-mono text-ink-secondary hover:text-ink-primary transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>
        <span
          data-testid="eigen-svd-rank-badge"
          className={`px-2.5 py-1 rounded-full border text-xs font-mono font-semibold ${
            info.rank === 2
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
          }`}
        >
          Rank {info.rank} · {info.det < -1e-4 ? 'Flipped' : info.rank < 2 ? 'Singular' : 'Invertible'}
        </span>
      </div>

      {/* Main SVG + 2x2 Matrix Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
        <div className="rounded-lg bg-surface-elevated border border-subtle p-2.5">
          <div className="text-[11px] font-mono text-ink-muted mb-1">
            Unit Circle → SVD Ellipse (A = UΣVᵀ) &amp; Real Eigenvectors
          </div>
          <svg viewBox="0 0 300 220" className="w-full h-52" role="img" aria-label="2x2 Matrix SVD and Eigenvalue Canvas">
            <line x1="12" y1={CY} x2="288" y2={CY} className="stroke-ink-muted/35" strokeWidth="1" />
            <line x1={CX} y1="10" x2={CX} y2="210" className="stroke-ink-muted/35" strokeWidth="1" />
            <circle cx={CX} cy={CY} r={UNIT} fill="none" className="stroke-ink-muted/50" strokeWidth="1.2" strokeDasharray="4 3" />
            <path d={ellipsePath} className="fill-sky-500/15 stroke-sky-400" strokeWidth="2" />

            {/* SVD principal axes */}
            <line x1={CX} y1={CY} x2={ax1X} y2={ax1Y} className="stroke-amber-400" strokeWidth="2.4" />
            <circle cx={ax1X} cy={ax1Y} r="3.5" className="fill-amber-400" />
            <line x1={CX} y1={CY} x2={ax2X} y2={ax2Y} className="stroke-violet-400" strokeWidth="2.2" />
            <circle cx={ax2X} cy={ax2Y} r="3.2" className="fill-violet-400" />

            {/* Real eigenvectors */}
            {info.hasRealEigen && info.eigenvectors && info.eigenvalues && (
              <>
                {info.eigenvectors.map((ev, idx) => {
                  const scale = Math.max(0.55, Math.min(2.2, Math.abs(info.eigenvalues![idx])));
                  const [ex, ey] = toSvg(ev.x * scale, ev.y * scale);
                  return (
                    <g key={idx}>
                      <line x1={CX} y1={CY} x2={ex} y2={ey} className="stroke-emerald-400" strokeWidth="1.8" strokeDasharray="3 2" />
                      <circle cx={ex} cy={ey} r="3" className="fill-emerald-300" />
                    </g>
                  );
                })}
              </>
            )}

            <text x="12" y="20" className="fill-amber-300 text-[11px] font-mono">σ₁u₁</text>
            <text x="52" y="20" className="fill-violet-300 text-[11px] font-mono">σ₂u₂</text>
            <text x="92" y="20" className="fill-emerald-300 text-[11px] font-mono">
              {info.hasRealEigen ? 'eigenvectors' : 'complex λ'}
            </text>
          </svg>
        </div>

        {/* 2x2 Matrix Controls */}
        <div className="space-y-3">
          <div className="rounded-lg bg-surface-elevated border border-subtle p-3">
            <div className="text-[11px] font-mono text-ink-muted mb-2">Matrix A = [[a, b], [c, d]]</div>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              {[
                { key: 'a', val: a, set: setA },
                { key: 'b', val: b, set: setB },
                { key: 'c', val: c, set: setC },
                { key: 'd', val: d, set: setD },
              ].map((entry) => (
                <label key={entry.key} className="space-y-1">
                  <div className="flex justify-between text-ink-secondary">
                    <span>{entry.key}</span>
                    <span className="text-ink-primary font-semibold">{entry.val.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={-2.2}
                    max={2.2}
                    step={0.1}
                    value={entry.val}
                    onChange={(e) => { entry.set(Number(e.target.value)); touch(); }}
                    className="w-full accent-sky-400"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
              <div className="text-[11px] text-ink-muted">det(A) (Area ×)</div>
              <div className="text-ink-primary font-semibold">{info.det.toFixed(2)}</div>
            </div>
            <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
              <div className="text-[11px] text-ink-muted">Trace tr(A)</div>
              <div className="text-ink-primary font-semibold">{info.trace.toFixed(2)}</div>
            </div>
            <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
              <div className="text-[11px] text-ink-muted">Singular σ₁, σ₂</div>
              <div className="text-amber-200 font-semibold">
                {info.sigma1.toFixed(2)}, {info.sigma2.toFixed(2)}
              </div>
            </div>
            <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
              <div className="text-[11px] text-ink-muted">Eigenvalues λ</div>
              <div className="text-emerald-200 font-semibold">
                {info.eigenvalues
                  ? `${info.eigenvalues[0].toFixed(2)}, ${info.eigenvalues[1].toFixed(2)}`
                  : 'Complex ±j'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {spec?.focusCaption && (
        <p className="text-xs text-ink-secondary leading-relaxed">{spec.focusCaption}</p>
      )}
    </div>
  );
});

export default EigenSvdCanvasLab;

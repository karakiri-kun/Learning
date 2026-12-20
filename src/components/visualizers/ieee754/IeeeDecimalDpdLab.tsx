import { memo, useMemo, useState } from 'react';

type DecimalFormatId = 'decimal32' | 'decimal64' | 'decimal128';

const DECIMAL_FORMATS: readonly { id: DecimalFormatId; p: number; eMax: number; bias: number }[] = [
  { id: 'decimal32', p: 7, eMax: 96, bias: 101 },
  { id: 'decimal64', p: 16, eMax: 384, bias: 398 },
  { id: 'decimal128', p: 34, eMax: 6144, bias: 6176 },
];

interface DpdResult {
  readonly bits: readonly number[];
  readonly caseCode: string;
  readonly ruleNote: string;
}

/**
 * Exact IEEE Std 754-2019 Table 3.4 Densely Packed Decimal (DPD) encoder.
 * Maps 3 decimal digits (d1, d2, d3) -> 10-bit declet (b0..b9).
 */
function encodeDpd(d1: number, d2: number, d3: number): DpdResult {
  const [a, b, c, d] = [(d1 >> 3) & 1, (d1 >> 2) & 1, (d1 >> 1) & 1, d1 & 1];
  const [e, f, g, h] = [(d2 >> 3) & 1, (d2 >> 2) & 1, (d2 >> 1) & 1, d2 & 1];
  const [i, j, k, m] = [(d3 >> 3) & 1, (d3 >> 2) & 1, (d3 >> 1) & 1, d3 & 1];
  const key = `${a}${e}${i}`;
  switch (key) {
    case '000': return { bits: [b, c, d, f, g, h, 0, j, k, m], caseCode: '000 (all 0–7)', ruleNote: 'b6 = 0: direct 3+3+3 bits' };
    case '001': return { bits: [b, c, d, f, g, h, 1, 0, 0, m], caseCode: '001 (d₃ ∈ {8,9})', ruleNote: 'b6b7b8 = 100' };
    case '010': return { bits: [b, c, d, j, k, h, 1, 0, 1, m], caseCode: '010 (d₂ ∈ {8,9})', ruleNote: 'b6b7b8 = 101' };
    case '100': return { bits: [j, k, d, f, g, h, 1, 1, 0, m], caseCode: '100 (d₁ ∈ {8,9})', ruleNote: 'b6b7b8 = 110' };
    case '110': return { bits: [j, k, d, 0, 0, h, 1, 1, 1, m], caseCode: '110 (d₁,d₂ ∈ {8,9})', ruleNote: 'b3b4 = 00, b6b7b8 = 111' };
    case '101': return { bits: [f, g, d, 0, 1, h, 1, 1, 1, m], caseCode: '101 (d₁,d₃ ∈ {8,9})', ruleNote: 'b3b4 = 01, b6b7b8 = 111' };
    case '011': return { bits: [b, c, d, 1, 0, h, 1, 1, 1, m], caseCode: '011 (d₂,d₃ ∈ {8,9})', ruleNote: 'b3b4 = 10, b6b7b8 = 111' };
    default: return { bits: [0, 0, d, 1, 1, h, 1, 1, 1, m], caseCode: '111 (all ∈ {8,9})', ruleNote: 'b0b1 = 00, b3b4 = 11, b6b7b8 = 111' };
  }
}

function toBcd4(digit: number): string {
  return digit.toString(2).padStart(4, '0');
}

function formatCohortMember(q: number): { cStr: string; display: string } {
  const zeros = Math.max(0, -q - 1);
  const cVal = 12 * Math.pow(10, zeros);
  if (q === 0) {
    return { cStr: '1', display: '1 (rounded from 1.2)' };
  }
  const frac = '2' + '0'.repeat(zeros);
  return { cStr: String(cVal), display: `1.${frac}` };
}

export const IeeeDecimalDpdLab = memo(function IeeeDecimalDpdLab() {
  const [d1, setD1] = useState(1);
  const [d2, setD2] = useState(2);
  const [d3, setD3] = useState(9);
  const [q, setQ] = useState(-2);
  const [fmtId, setFmtId] = useState<DecimalFormatId>('decimal32');

  const dpd = useMemo(() => encodeDpd(d1, d2, d3), [d1, d2, d3]);
  const fmt = DECIMAL_FORMATS.find((f) => f.id === fmtId) ?? DECIMAL_FORMATS[0];
  const cohortValue = formatCohortMember(q);
  const cohortSteps = [-1, -2, -3, -4] as const;
  const maxCohortSize = fmt.p - 2 + 1;
  const bits = dpd.bits;
  const hexDeclet = parseInt(bits.join(''), 2).toString(16).toUpperCase().padStart(3, '0');
  const isQuantizeExact = q <= -1;

  return (
    <div data-testid="ieee754-decimal-dpd-lab" className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 text-xs">
      {/* Section 1: 3-Digit <-> 10-Bit DPD Declet Encoder */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
            Table 3.4 · 3-Digit ↔ 10-Bit DPD Declet Encoder
          </span>
          <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
            1000 canonical + 24 non-canonical = 1024 patterns
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
          {([
            ['d₁', d1, setD1, 'accent-sky-400'],
            ['d₂', d2, setD2, 'accent-amber-400'],
            ['d₃', d3, setD3, 'accent-emerald-400'],
          ] as const).map(([label, val, setter, accent]) => (
            <div key={label} className="rounded-lg border border-[var(--border-subtle)] bg-black/20 p-2 flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">{label} = <strong className="text-[var(--text-primary)]">{val}</strong></span>
                <span className="text-[10px] text-sky-200 tabular-nums">BCD {toBcd4(val)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={9}
                step={1}
                value={val}
                onChange={(e) => setter(Number(e.target.value))}
                aria-label={`Decimal digit ${label} slider`}
                className={`w-full cursor-pointer ${accent}`}
              />
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-black/25 p-2.5 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px]">
            <span className="text-[var(--text-secondary)]">
              Declet for <strong className="text-sky-200 tabular-nums">{d1}{d2}{d3}</strong> · aei = {dpd.caseCode}
            </span>
            <span className="text-amber-200">{dpd.ruleNote}</span>
          </div>
          <div className="grid grid-cols-10 gap-1 font-mono text-center">
            {dpd.bits.map((bit, idx) => {
              const isIndicator = idx === 6;
              return (
                <div
                  key={idx}
                  className={`rounded border py-1 ${
                    isIndicator
                      ? 'border-amber-400/70 bg-amber-500/25 text-amber-100 font-bold'
                      : 'border-[var(--border-subtle)] bg-white/[0.04] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="text-[9px] text-[var(--text-muted)]">b{idx}</div>
                  <div className="text-xs font-bold tabular-nums">{bit}</div>
                </div>
              );
            })}
          </div>
          <div className="font-mono text-[10px] text-[var(--text-muted)]">
            Highlighted bit <strong className="text-amber-200">b6 = {bits[6]}</strong> indicates whether all 3 digits are in 0–7 (0) or at least one is 8–9 (1). Hex: <strong className="text-sky-200 tabular-nums">0x{hexDeclet}</strong>.
          </div>
        </div>
      </div>

      {/* Section 2: Decimal Cohort & quantize(x, y) Explorer */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-black/20 p-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10.5px] uppercase tracking-wider text-emerald-300">
            Clause 3.5.1 &amp; 5.3.2 · Decimal Cohort &amp; quantize(1.2, 10^q)
          </span>
          <div className="flex items-center gap-1 font-mono text-[10px]">
            {DECIMAL_FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFmtId(f.id)}
                className={`rounded border px-1.5 py-0.5 ${
                  fmtId === f.id
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                    : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {f.id}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="text-[var(--text-muted)]">Target quantum exponent q in quantize(1.2, 10^q)</span>
            <strong className="text-emerald-200 tabular-nums">q = {q} (quantum 10^{q})</strong>
          </div>
          <input
            type="range"
            min={-4}
            max={0}
            step={1}
            value={q}
            onChange={(e) => setQ(Number(e.target.value))}
            aria-label="Decimal quantum exponent q slider"
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10.5px]">
          {cohortSteps.map((exp) => {
            const mem = formatCohortMember(exp);
            const active = exp === q;
            return (
              <div
                key={exp}
                className={`rounded border px-2 py-1.5 ${
                  active
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                    : 'border-[var(--border-subtle)] bg-white/[0.02] text-[var(--text-muted)]'
                }`}
              >
                <div className="font-bold text-xs tabular-nums">{mem.display}</div>
                <div className="text-[9.5px]">c = {mem.cStr}, q = {exp}</div>
              </div>
            );
          })}
        </div>

        <div className="rounded border border-[var(--border-subtle)] bg-black/30 px-2.5 py-1.5 font-mono text-[10.5px] flex flex-wrap items-center justify-between gap-2">
          <span className={isQuantizeExact ? 'text-emerald-200' : 'text-amber-200'}>
            quantize(1.2, 10^{q}) → <strong>{cohortValue.display}</strong> (c = {cohortValue.cStr}, {isQuantizeExact ? 'exact' : 'inexact rounded'})
          </span>
          <span className="text-[var(--text-muted)]">
            {fmt.id}: p = {fmt.p}, eₘₐₓ = {fmt.eMax}, bias = {fmt.bias}, max cohort(n=2) = {maxCohortSize}
          </span>
        </div>
      </div>
    </div>
  );
});

export default IeeeDecimalDpdLab;

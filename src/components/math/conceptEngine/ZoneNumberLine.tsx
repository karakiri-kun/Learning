import { memo, useState } from 'react';
import type { ZoneNumberLineSpec } from './types';

interface ZoneNumberLineProps {
  spec: ZoneNumberLineSpec;
  onInteract?: () => void;
}

type ZoneKind = 'zero-tiny' | 'normal' | 'inf-error';

function classifyCode(code: number, maxCode: number): ZoneKind {
  if (code <= 0) return 'zero-tiny';
  if (code >= maxCode) return 'inf-error';
  return 'normal';
}

export function computeZoneMarkerPct(code: number, maxCode: number): number {
  const safeMax = Math.max(2, Math.trunc(maxCode));
  const clamped = Math.min(safeMax, Math.max(0, Math.trunc(code)));
  if (clamped <= 0) return 9;
  if (clamped >= safeMax) return 91;
  const maxNormal = safeMax - 1;
  return 19 + ((clamped - 1) / Math.max(1, maxNormal - 1)) * 62;
}

export const ZoneNumberLine = memo(function ZoneNumberLine({
  spec,
  onInteract,
}: ZoneNumberLineProps) {
  const [presetId, setPresetId] = useState(spec.defaultPresetId);
  const preset = spec.presets.find((p) => p.id === presetId) ?? spec.presets[0];
  const [code, setCode] = useState(preset.defaultCode);

  const clampedCode = Math.min(preset.maxCode, Math.max(0, Math.trunc(code)));
  const zone = classifyCode(clampedCode, preset.maxCode);
  const pct = (clampedCode / preset.maxCode) * 100;
  const markerPct = computeZoneMarkerPct(clampedCode, preset.maxCode);
  const maxNormal = preset.maxCode - 1;
  const shiftedExp = clampedCode - preset.bias;
  const totalSlots = preset.maxCode + 1;
  const bits = preset.bitWidth <= 11 ? clampedCode.toString(2).padStart(preset.bitWidth, '0').split('') : [];

  const handleSelectPreset = (nextId: string) => {
    const nextPreset = spec.presets.find((p) => p.id === nextId) ?? spec.presets[0];
    setPresetId(nextPreset.id);
    if (clampedCode === 0) setCode(0);
    else if (clampedCode === preset.maxCode) setCode(nextPreset.maxCode);
    else if (clampedCode === preset.maxCode - 1) setCode(nextPreset.maxCode - 1);
    else setCode(nextPreset.bias);
    onInteract?.();
  };

  const handleSetCode = (nextCode: number) => {
    setCode(Math.min(preset.maxCode, Math.max(0, Math.trunc(nextCode))));
    onInteract?.();
  };

  const zoneCopy = spec.zoneCopy;
  const zoneInfo =
    zone === 'zero-tiny'
      ? {
          title: zoneCopy ? zoneCopy.leftTitle : 'Reserved: Zero / Tiny Numbers',
          tone: 'bg-amber-500/15 border-amber-400/45 text-amber-100',
          detail: zoneCopy
            ? zoneCopy.leftDetail
            : 'Because regular numbers always assume a hidden 1. in front, 1.0 × 2^e can never equal 0. All-zeros (00000) is the special switch that turns the hidden 1. OFF so 0 and ultra-tiny numbers can exist.',
          leadingPill: 'Leading bit: 0. (Hidden 1. turned OFF so 0 can exist)',
        }
      : zone === 'inf-error'
        ? {
            title: zoneCopy ? zoneCopy.rightTitle : 'Reserved: Infinity / Error',
            tone: 'bg-rose-500/15 border-rose-400/45 text-rose-100',
            detail: zoneCopy
              ? zoneCopy.rightDetail
              : 'When math overflows past the ceiling or divides 0 ÷ 0, all-ones acts as a built-in alarm for Infinity (±∞) or Not a Number (NaN) instead of silently wrapping to a wrong value.',
            leadingPill: 'Special Alarm: ∞ or NaN (Overflow / 0÷0)',
          }
        : {
            title: zoneCopy ? zoneCopy.midTitle : 'Normal Number Zone',
            tone: 'bg-cyan-500/15 border-cyan-400/45 text-cyan-100',
            detail: zoneCopy
              ? zoneCopy.midDetail
              : spec.showBiasShift
                ? `Subtracting the center offset (${preset.bias}) gives exponent ${shiftedExp >= 0 ? `+${shiftedExp}` : shiftedExp}.`
                : 'In binary scientific notation, the only non-zero leading digit is 1 — so engineers skip storing it and assume 1. is always there. Any code between all-zeros and all-ones is a regular (normal) number using this hidden 1.',
            leadingPill: 'Leading bit: 1. (Hidden 1. ON — regular number)',
          };

  const quickJumps = [
    { id: 'zero', label: '0', value: 0 },
    { id: 'mid', label: 'Middle', value: preset.bias },
    { id: 'high', label: zoneCopy ? 'Before Max' : 'Highest Normal', value: maxNormal },
    { id: 'max', label: 'Max', value: preset.maxCode },
  ];

  return (
    <div data-testid="zone-number-line" className="space-y-4">
      {spec.showBiasShift && spec.presets.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Exponent box sizes">
          {spec.presets.map((p) => {
            const active = p.id === preset.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                data-testid={`zone-preset-${p.id}`}
                onClick={() => handleSelectPreset(p.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-mono font-semibold transition-colors ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/75 text-white shadow-[0_0_16px_rgba(34,211,238,0.15)]'
                    : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl bg-[#090D14] border border-white/[0.08] p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[var(--text-secondary)]">
              Selected slot: <strong className="text-white tabular-nums">{clampedCode}</strong>{' '}
              <span className="text-[var(--text-muted)]">(of 0..{preset.maxCode})</span>
            </span>
            {bits.length > 0 && (
              <div
                data-testid="zone-live-bit-boxes"
                className="flex items-center gap-1"
                aria-label={`Binary bits for slot ${clampedCode}: ${bits.join(' ')}`}
              >
                {bits.map((bit, idx) => (
                  <span
                    key={idx}
                    className={`w-5 h-5 rounded-md border flex items-center justify-center text-[10px] font-bold tabular-nums transition-colors ${
                      zone === 'zero-tiny'
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-100'
                        : zone === 'inf-error'
                          ? 'bg-rose-500/20 border-rose-400/50 text-rose-100'
                          : bit === '1'
                            ? 'bg-amber-400/25 border-amber-300/60 text-amber-50'
                            : 'bg-white/[0.04] border-white/[0.12] text-[var(--text-muted)]'
                    }`}
                  >
                    {bit}
                  </span>
                ))}
              </div>
            )}
          </div>
          <span className="text-cyan-300/90 tabular-nums">
            {zoneCopy ? 'Range' : 'Normal slots'}: {preset.normalRangeLabel}
          </span>
        </div>

        {/* 3-Zone Code Strip */}
        <div className="space-y-2">
          <div>
            {/* Top row: Zone Labels — zero marker overlap */}
            <div className="rounded-t-xl border border-b-0 border-white/[0.12] overflow-hidden flex py-1.5 text-[10.5px] font-mono font-semibold bg-white/[0.02]">
              <div
                className={`w-[18%] flex items-center justify-center border-r border-white/[0.08] py-0.5 transition-colors ${
                  zone === 'zero-tiny' ? 'bg-amber-400/20 text-amber-100' : 'text-amber-300/75'
                }`}
              >
                {zoneCopy ? zoneCopy.leftChip : '0 · Tiny'}
              </div>
              <div
                className={`flex-1 flex items-center justify-center border-r border-white/[0.08] py-0.5 transition-colors ${
                  zone === 'normal' ? 'bg-cyan-400/20 text-cyan-100' : 'text-cyan-300/75'
                }`}
              >
                {zoneCopy ? zoneCopy.midChip : `Normal (1..${maxNormal})`}
              </div>
              <div
                className={`w-[18%] flex items-center justify-center py-0.5 transition-colors ${
                  zone === 'inf-error' ? 'bg-rose-400/20 text-rose-100' : 'text-rose-300/75'
                }`}
              >
                {zoneCopy ? zoneCopy.rightChip : `${preset.maxCode} · ∞`}
              </div>
            </div>
            {/* Bottom row: Slim Visual Needle Track (no text) */}
            <div className="relative h-3 rounded-b-xl overflow-hidden border border-white/[0.12] flex">
              <div
                className={`w-[18%] h-full border-r border-[#090D14] transition-colors ${
                  zone === 'zero-tiny' ? 'bg-amber-400/45' : 'bg-amber-500/20'
                }`}
              />
              <div
                className={`flex-1 h-full border-r border-[#090D14] transition-colors ${
                  zone === 'normal' ? 'bg-cyan-400/40' : 'bg-cyan-500/15'
                }`}
              />
              <div
                className={`w-[18%] h-full transition-colors ${
                  zone === 'inf-error' ? 'bg-rose-400/45' : 'bg-rose-500/20'
                }`}
              />
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-1 h-full -translate-x-1/2 bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.95)] pointer-events-none"
                style={{ left: `${markerPct}%` }}
              />
            </div>
          </div>

          {/* Aligned Shifted Exponent Track for Stage 3 */}
          {spec.showBiasShift && (
            <div
              data-testid="zone-bias-shift-tracks"
              className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-2.5 space-y-1.5 font-mono text-[11px]"
            >
              <div className="flex items-center justify-between text-[var(--text-muted)] tabular-nums">
                <span>Top track · Unsigned code</span>
                <span className="text-white">
                  0 &nbsp;···&nbsp; <strong className="text-cyan-300">{preset.bias}</strong> &nbsp;···&nbsp; {preset.maxCode}
                </span>
              </div>
              <div className="relative h-2 rounded-full bg-white/[0.07]">
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.8)]"
                  style={{ left: `calc(${Math.min(98, Math.max(2, pct))}% - 5px)` }}
                />
              </div>
              <div className="flex items-center justify-between text-[var(--text-muted)] tabular-nums">
                <span>Bottom track · Shifted exponent</span>
                <span className="text-emerald-300">
                  −{preset.bias} &nbsp;···&nbsp; <strong className="text-white">0</strong> &nbsp;···&nbsp; +{preset.bias}
                </span>
              </div>
            </div>
          )}
        </div>

        <input
          type="range"
          min={0}
          max={preset.maxCode}
          step={1}
          value={clampedCode}
          aria-label={`Code slot for ${preset.label}`}
          data-testid="zone-number-line-slider"
          onChange={(e) => handleSetCode(Number(e.target.value))}
          className="w-full accent-cyan-400 cursor-pointer"
        />

        <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
          {quickJumps.map((btn) => {
            const active = clampedCode === btn.value;
            return (
              <button
                key={btn.id}
                type="button"
                data-testid={`zone-jump-${btn.id}`}
                onClick={() => handleSetCode(btn.value)}
                className={`px-2.5 py-1 rounded-lg border transition-colors tabular-nums ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/65 text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {btn.label} ({btn.value})
              </button>
            );
          })}
        </div>

        <div className={`rounded-xl border p-3 space-y-1.5 ${zoneInfo.tone}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold">
              {zoneInfo.title}
            </div>
            {!spec.showBiasShift && !zoneCopy?.hideLeadingBitPill && (
              <span
                data-testid="zone-leading-bit-pill"
                className="rounded-lg bg-[#090D14]/65 border border-white/15 px-2 py-0.5 text-[10.5px] font-mono text-white/90"
              >
                {zoneInfo.leadingPill}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed">{zoneInfo.detail}</p>
          {spec.showBiasShift && (!zoneCopy || preset.formulaReveal) && (
            <div className="pt-1 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-white/80 tabular-nums">
              {!zoneCopy && (
                <span>
                  {totalSlots} ÷ 2 − 1 = <strong className="text-cyan-200">{preset.bias}</strong>
                </span>
              )}
              {preset.formulaReveal && (
                <span className="rounded-lg bg-[#090D14]/65 border border-white/10 px-2 py-0.5">
                  {preset.formulaReveal}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

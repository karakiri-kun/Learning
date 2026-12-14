import { memo } from 'react';

interface MpBitmaskFoundationsLabProps {
  value: number;
  /** 0 = Bit weights & (1 << k) C expression; 1/'full' = also show DDRC Output/Input pin roles */
  progressiveStage?: 0 | 1 | 'full';
  onChangeValue: (next: number) => void;
}

const BIT_INDICES = [7, 6, 5, 4, 3, 2, 1, 0] as const;

/**
 * Dedicated EL3012 Microprocessor Systems Register Bitmask Lab:
 * maps physical GPIO pins (PC7..PC0) directly to bit weights 2^k, live C shift
 * expressions `(1 << k) | ...`, hex/binary readouts, and ATmega328 DDRC direction roles.
 */
export const MpBitmaskFoundationsLab = memo(function MpBitmaskFoundationsLab({
  value,
  progressiveStage = 'full',
  onChangeValue,
}: MpBitmaskFoundationsLabProps) {
  const byteVal = Math.max(0, Math.min(255, Math.trunc(value)));
  const showDirectionRoles = progressiveStage === 'full' || progressiveStage >= 1;

  const setBits = BIT_INDICES.filter((k) => ((byteVal >> k) & 1) === 1);
  const cExpr =
    setBits.length === 0
      ? '0x00'
      : [...setBits].reverse().map((k) => `(1 << ${k})`).join(' | ');
  const hexStr = `0x${byteVal.toString(16).toUpperCase().padStart(2, '0')}`;
  const binStr = `0b${byteVal.toString(2).padStart(8, '0')}`;

  const toggleBit = (k: number) => {
    onChangeValue(byteVal ^ (1 << k));
  };

  return (
    <div data-testid="mp-bitmask-foundations-lab" className="space-y-4">
      {/* Live C Expression + Register Readouts */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
        <div className="space-y-1">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
            {showDirectionRoles ? 'DDRC Register · 1 = Output, 0 = Input' : 'C Bitmask Expression · (1 << k)'}
          </div>
          <div
            data-testid="mp-bitmask-c-expr"
            className="font-mono text-sm sm:text-base font-bold text-white bg-black/30 border border-white/[0.08] rounded-lg px-3 py-1.5 inline-block tabular-nums"
          >
            {showDirectionRoles ? `DDRC = ${cExpr};` : cExpr}
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
          <div className="rounded-lg bg-white/[0.03] border border-white/[0.08] px-2.5 py-1.5 text-right">
            <div className="text-[9.5px] uppercase text-[var(--text-muted)]">Decimal</div>
            <div className="text-sm font-bold text-emerald-300">{byteVal}</div>
          </div>
          <div className="rounded-lg bg-white/[0.03] border border-white/[0.08] px-2.5 py-1.5 text-right">
            <div className="text-[9.5px] uppercase text-[var(--text-muted)]">Hex</div>
            <div className="text-sm font-bold text-amber-300">{hexStr}</div>
          </div>
          <div className="rounded-lg bg-white/[0.03] border border-white/[0.08] px-2.5 py-1.5 text-right">
            <div className="text-[9.5px] uppercase text-[var(--text-muted)]">Binary</div>
            <div className="text-sm font-bold text-sky-300">{binStr}</div>
          </div>
        </div>
      </div>

      {/* 8-Pin GPIO / Register Switchboard (PC7..PC0) */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
        {BIT_INDICES.map((k) => {
          const isOn = ((byteVal >> k) & 1) === 1;
          const weight = 1 << k;
          return (
            <button
              key={k}
              type="button"
              data-testid={`mp-pin-bit-${k}`}
              aria-label={`Pin PC${k} (bit ${k}, weight ${weight}), currently ${isOn ? '1' : '0'}`}
              onClick={() => toggleBit(k)}
              className={`rounded-xl border p-2 flex flex-col items-center gap-1 font-mono transition-all ${
                isOn
                  ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                  : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.07]'
              }`}
            >
              <span className="text-[10px] font-semibold text-cyan-300">PC{k}</span>
              <span className="text-lg font-bold leading-none">{isOn ? 1 : 0}</span>
              <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                {weight} (2<sup>{k}</sup>)
              </span>
              {showDirectionRoles && (
                <span
                  className={`text-[9.5px] px-1.5 py-0.5 rounded font-semibold ${
                    isOn
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/[0.06] text-[var(--text-muted)]'
                  }`}
                >
                  {isOn ? 'OUT' : 'IN'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});

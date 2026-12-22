import { memo, useMemo, useState } from 'react';
import { Binary } from 'lucide-react';
import {
  computeBitwise8,
  computeSignExtendI8ToI16,
  type BitwiseOpKind,
} from '../../utils/visualizers/ieee754Bits';

interface RustBitwiseLabProps {
  initialMode?: 'bitwise' | 'cast';
}

const BITWISE_OPS: ReadonlyArray<{ id: BitwiseOpKind; label: string }> = [
  { id: 'shl', label: '<< (shl)' },
  { id: 'shr-logical', label: '>> u8 (logical)' },
  { id: 'shr-arith', label: '>> i8 (arith)' },
  { id: 'and', label: '& (mask)' },
  { id: 'or', label: '| (set)' },
  { id: 'xor', label: '^ (toggle)' },
];

function BitRow({
  value,
  bitWidth,
  highlightHighByte,
  onToggleBit,
}: {
  value: number;
  bitWidth: 8 | 16;
  highlightHighByte?: 'dropped' | 'sign-ext';
  onToggleBit?: (bitIdx: number) => void;
}) {
  const nibbles: number[][] = [];
  for (let high = bitWidth - 1; high >= 0; high -= 4) {
    nibbles.push([high, high - 1, high - 2, high - 3]);
  }
  return (
    <div className="flex flex-wrap gap-2">
      {nibbles.map((nib, nIdx) => {
        const nibVal = nib.reduce((acc, idx, pos) => acc | (((value >> idx) & 1) << (3 - pos)), 0);
        return (
          <div key={nIdx} className="flex flex-col items-center gap-0.5">
            <div className="flex items-center gap-0.5">
              {nib.map((idx) => {
                const bit = (value >> idx) & 1;
                const isHigh = bitWidth === 16 && idx >= 8;
                const tone =
                  isHigh && highlightHighByte === 'dropped'
                    ? 'bg-rose-500/15 text-rose-300/80 border-rose-500/40 line-through'
                    : isHigh && highlightHighByte === 'sign-ext'
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                      : bit === 1
                        ? 'bg-emerald-500/30 text-emerald-100 border-emerald-400/60'
                        : 'bg-white/[0.04] text-[var(--text-muted)] border-[var(--border-subtle)]';
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!onToggleBit}
                    onClick={() => onToggleBit?.(idx)}
                    title={`Bit ${idx}`}
                    className={`w-6 h-6 rounded text-[11px] font-mono font-bold border transition-colors ${tone} ${
                      onToggleBit ? 'hover:border-white/50 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    {bit}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              0x{nibVal.toString(16).toUpperCase()}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export const RustBitwiseLab = memo(function RustBitwiseLab({
  initialMode = 'bitwise',
  castOnly = false,
}: RustBitwiseLabProps & { castOnly?: boolean }) {
  const [mode, setMode] = useState<'bitwise' | 'cast'>(castOnly ? 'cast' : initialMode);
  const [regA, setRegA] = useState(0xa5); // 1010_0101 (165u8 / -91i8)
  const [op, setOp] = useState<BitwiseOpKind>('and');
  const [shiftAmt, setShiftAmt] = useState(2);
  const [maskB, setMaskB] = useState(0x0f);
  const [u16Input, setU16Input] = useState(0x12a5);

  const isShift = op === 'shl' || op === 'shr-logical' || op === 'shr-arith';
  const bitwiseOut = useMemo(
    () => computeBitwise8(regA, op, isShift ? shiftAmt : maskB),
    [isShift, maskB, op, regA, shiftAmt]
  );
  const signExt = useMemo(() => computeSignExtendI8ToI16(regA), [regA]);
  const truncatedU8 = u16Input & 0xff;

  return (
    <div
      data-testid="rust-bitwise-lab"
      className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-4 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Binary className="w-4 h-4 text-emerald-300" aria-hidden="true" />
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Rust Bitwise &amp; Cast Register Lab
          </span>
        </div>

        {!castOnly && (
          <div className="flex items-center gap-1 rounded-lg bg-black/30 p-0.5 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setMode('bitwise')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors ${
              mode === 'bitwise'
                ? 'bg-emerald-500/25 text-emerald-200 font-semibold'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Nibbles &amp; Shifts
          </button>
          <button
            type="button"
            onClick={() => setMode('cast')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors ${
              mode === 'cast'
                ? 'bg-emerald-500/25 text-emerald-200 font-semibold'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            as-Cast Lab
          </button>
        </div>
        )}
      </div>

      <p className="text-[11px] text-[var(--text-muted)]">
        {mode === 'bitwise'
          ? 'Unsigned right-shift (>> u8) always fills left bits with 0 (logical). Signed right-shift (>> i8) copies the top sign bit (arithmetic), preserving negative sign.'
          : 'Narrowing casts (u16 as u8) silently chop off the high byte; widening signed casts (i8 as i16) copy bit 7 into all upper bits to preserve two’s-complement value.'}
      </p>

      {mode === 'bitwise' ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
              <span>Register A (click bits to flip)</span>
              <span className="text-[var(--text-primary)]">
                0x{regA.toString(16).toUpperCase().padStart(2, '0')} · {regA}u8 ·{' '}
                {regA >= 128 ? regA - 256 : regA}i8
              </span>
            </div>
            <BitRow
              value={regA}
              bitWidth={8}
              onToggleBit={(idx) => setRegA((v) => v ^ (1 << idx))}
            />
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {BITWISE_OPS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setOp(item.id)}
                className={`px-2 py-1 rounded text-[11px] font-mono border transition-colors ${
                  op === item.id
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                    : 'bg-white/[0.04] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {isShift ? (
            <label className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-secondary)]">
              <span>Shift amount: {shiftAmt}</span>
              <input
                type="range"
                min={0}
                max={7}
                value={shiftAmt}
                onChange={(e) => setShiftAmt(Number(e.target.value))}
                className="flex-1 accent-emerald-400"
              />
            </label>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                <span>Mask B</span>
                <span>0x{maskB.toString(16).toUpperCase().padStart(2, '0')}</span>
              </div>
              <BitRow
                value={maskB}
                bitWidth={8}
                onToggleBit={(idx) => setMaskB((v) => v ^ (1 << idx))}
              />
            </div>
          )}

          <div className="rounded-lg bg-black/30 border border-[var(--border-subtle)] p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <code className="text-emerald-300">{bitwiseOut.rustExpr}</code>
              <span className="text-[var(--text-primary)] font-semibold">
                0x{bitwiseOut.resultU8.toString(16).toUpperCase().padStart(2, '0')} ({bitwiseOut.resultU8}u8 / {bitwiseOut.resultI8}i8)
              </span>
            </div>
            <BitRow value={bitwiseOut.resultU8} bitWidth={8} />
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* u16 -> u8 Truncation */}
          <div className="rounded-lg bg-black/25 border border-[var(--border-subtle)] p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono flex-wrap gap-1">
              <span className="text-rose-300 font-semibold">Truncation: u16 as u8 (high byte dropped)</span>
              <code className="text-[var(--text-primary)]">
                0x{u16Input.toString(16).toUpperCase().padStart(4, '0')}_u16 as u8 == 0x
                {truncatedU8.toString(16).toUpperCase().padStart(2, '0')} ({truncatedU8})
              </code>
            </div>
            <BitRow
              value={u16Input}
              bitWidth={16}
              highlightHighByte="dropped"
              onToggleBit={(idx) => setU16Input((v) => v ^ (1 << idx))}
            />
          </div>

          {/* i8 -> i16 Sign Extension */}
          <div className="rounded-lg bg-black/25 border border-[var(--border-subtle)] p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono flex-wrap gap-1">
              <span className="text-amber-300 font-semibold">
                Sign-Extension: i8 as i16 (MSB={signExt.signBit} fills high byte)
              </span>
              <code className="text-[var(--text-primary)]">
                ({signExt.i8Value}_i8 as i16) == {signExt.hex16}
              </code>
            </div>
            <BitRow
              value={regA}
              bitWidth={8}
              onToggleBit={(idx) => setRegA((v) => v ^ (1 << idx))}
            />
            <div className="text-[11px] font-mono text-amber-300/80">↓ sign-extended to 16 bits</div>
            <BitRow value={signExt.u16Bits} bitWidth={16} highlightHighByte="sign-ext" />
          </div>
        </div>
      )}
    </div>
  );
});

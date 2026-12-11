import { memo, useMemo, useState } from 'react';
import { Check, Copy, Cpu } from 'lucide-react';
import {
  decodeIeee754Bits,
  encodeFloatToBits,
  getBitAt,
  IEEE754_PRESETS,
  toggleBitAt,
  type FloatClassification,
  type FloatFormat,
} from '../../utils/visualizers/ieee754Bits';

interface Ieee754BitLabProps {
  initialFormat?: FloatFormat;
  initialPresetId?: string;
  hideCodeSnippet?: boolean;
}

function classBadgeTone(c: FloatClassification): string {
  switch (c) {
    case 'Normal':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'Subnormal':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    case '+0.0':
    case '-0.0':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    default:
      return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  }
}

export const Ieee754BitLab = memo(function Ieee754BitLab({
  initialFormat = 'f32',
  initialPresetId = 'point-one',
  hideCodeSnippet = false,
}: Ieee754BitLabProps) {
  const initialPreset =
    IEEE754_PRESETS.find((p) => p.id === initialPresetId) ?? IEEE754_PRESETS[0];
  const [format, setFormat] = useState<FloatFormat>(initialFormat);
  const [bits, setBits] = useState<bigint>(() =>
    initialFormat === 'f32' ? initialPreset.bits32 : initialPreset.bits64
  );
  const [inputText, setInputText] = useState('');
  const [copied, setCopied] = useState(false);

  const decoded = useMemo(() => decodeIeee754Bits(bits, format), [bits, format]);

  const switchFormat = (next: FloatFormat) => {
    if (next === format) return;
    const preset = IEEE754_PRESETS.find((p) => p.id === 'point-one') ?? IEEE754_PRESETS[0];
    setFormat(next);
    setBits(next === 'f32' ? preset.bits32 : preset.bits64);
  };

  const applyInput = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    if (/^0x[0-9a-f_]+$/i.test(trimmed)) {
      try {
        setBits(BigInt(trimmed.replace(/_/g, '')));
        setInputText('');
      } catch {
        // Ignore malformed hex
      }
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isNaN(parsed) || /^nan$/i.test(trimmed)) {
      setBits(encodeFloatToBits(parsed, format));
      setInputText('');
    }
  };

  const handleCopyRust = () => {
    try {
      void navigator.clipboard.writeText(decoded.rustSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  // Group bit indices MSB -> LSB into 4-bit nibbles
  const nibbles = useMemo(() => {
    const groups: number[][] = [];
    for (let high = decoded.totalBits - 1; high >= 0; high -= 4) {
      groups.push([high, high - 1, high - 2, high - 3]);
    }
    return groups;
  }, [decoded.totalBits]);

  const bitRole = (bitIndex: number): 'sign' | 'exp' | 'frac' => {
    if (bitIndex === decoded.totalBits - 1) return 'sign';
    if (bitIndex >= decoded.fracBitCount) return 'exp';
    return 'frac';
  };

  const bitCellClass = (role: 'sign' | 'exp' | 'frac', value: 0 | 1): string => {
    if (role === 'sign') {
      return value === 1
        ? 'bg-rose-500/35 text-rose-100 border-rose-400/70'
        : 'bg-rose-500/10 text-rose-300/75 border-rose-500/30 hover:bg-rose-500/20';
    }
    if (role === 'exp') {
      return value === 1
        ? 'bg-amber-500/30 text-amber-100 border-amber-400/70'
        : 'bg-amber-500/10 text-amber-300/75 border-amber-500/30 hover:bg-amber-500/20';
    }
    return value === 1
      ? 'bg-sky-500/30 text-sky-100 border-sky-400/70'
      : 'bg-sky-500/10 text-sky-300/75 border-sky-500/30 hover:bg-sky-500/20';
  };

  return (
    <div
      data-testid="ieee754-bit-lab"
      className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-4 space-y-3.5"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-sky-300" aria-hidden="true" />
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            IEEE 754-2019 Bit-Flipper
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${classBadgeTone(
              decoded.classification
            )}`}
          >
            {decoded.classification}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-black/30 p-0.5 border border-[var(--border-subtle)]">
          {(['f32', 'f64'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => switchFormat(fmt)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors ${
                format === fmt
                  ? 'bg-sky-500/25 text-sky-200 font-semibold'
                  : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {hideCodeSnippet
                ? fmt === 'f32'
                  ? 'binary32 (32-bit)'
                  : 'binary64 (64-bit)'
                : fmt === 'f32'
                  ? 'binary32 (f32)'
                  : 'binary64 (f64)'}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)]">
        Value = (−1)^Sign × (1 + Fraction) × 2^(Exponent − Bias). Flipping an amber Exponent bit jumps by powers of 2 (doubling ULP spacing); all-0 exponent triggers subnormals, all-1 triggers ±∞ or NaN.
      </p>

      {/* Presets + Custom Input */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          {IEEE754_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.note}
              onClick={() => setBits(format === 'f32' ? p.bits32 : p.bits64)}
              className="px-2 py-1 rounded text-[11px] font-mono bg-white/[0.05] hover:bg-white/[0.11] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        <form onSubmit={applyInput} className="flex items-center gap-1.5">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="0.1 or 0x3F800000"
            aria-label="Enter decimal float or hex bits"
            className="w-36 px-2 py-1 rounded text-[11px] font-mono bg-black/30 border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            className="px-2.5 py-1 rounded text-[11px] font-medium bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-500/30"
          >
            Set
          </button>
        </form>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 text-[10px] font-mono text-[var(--text-muted)] flex-wrap">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-rose-400" /> Sign (1b): {decoded.sign}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-amber-400" /> Exponent ({decoded.expBitCount}b):{' '}
          {decoded.exponentRaw} (bias {decoded.bias})
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-sky-400" /> Fraction ({decoded.fracBitCount}b)
        </span>
        <span className="ml-auto text-[10px] opacity-75">Click any bit to flip</span>
      </div>

      {/* Clickable Bit Grid (4-bit nibbles) */}
      <div className="flex flex-wrap gap-2 p-2.5 rounded-lg bg-black/30 border border-[var(--border-subtle)]">
        {nibbles.map((nibble, nIdx) => {
          const nibbleVal =
            (getBitAt(decoded.bits, nibble[0]) << 3) |
            (getBitAt(decoded.bits, nibble[1]) << 2) |
            (getBitAt(decoded.bits, nibble[2]) << 1) |
            getBitAt(decoded.bits, nibble[3]);
          return (
            <div key={nIdx} className="flex flex-col items-center gap-0.5">
              <div className="flex items-center gap-0.5">
                {nibble.map((bitIndex) => {
                  const val = getBitAt(decoded.bits, bitIndex);
                  const role = bitRole(bitIndex);
                  return (
                    <button
                      key={bitIndex}
                      type="button"
                      title={`Bit ${bitIndex} (${role}) — click to flip`}
                      onClick={() => setBits((prev) => toggleBitAt(prev, bitIndex))}
                      className={`w-5 h-6 rounded text-[11px] font-mono font-bold border transition-colors ${bitCellClass(
                        role,
                        val
                      )}`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
              <span className="text-[9px] font-mono text-[var(--text-muted)]">
                {nibbleVal.toString(16).toUpperCase()}
              </span>
            </div>
          );
        })}
      </div>

      {/* Live Decoded Readout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
        <div className="rounded-lg bg-black/25 border border-[var(--border-subtle)] p-2.5">
          <div className="text-[10px] text-[var(--text-muted)] uppercase">Decimal Value</div>
          <div className="text-sm font-bold text-[var(--text-primary)] truncate" title={decoded.decimalDisplay}>
            {decoded.decimalDisplay}
          </div>
        </div>
        <div className="rounded-lg bg-black/25 border border-[var(--border-subtle)] p-2.5">
          <div className="text-[10px] text-[var(--text-muted)] uppercase">Hex · ULP Spacing</div>
          <div className="text-xs text-sky-200 truncate">{decoded.hex}</div>
          <div className="text-[10px] text-[var(--text-muted)] truncate">ULP: {decoded.ulpDisplay}</div>
        </div>
      </div>

      <div className="rounded-lg bg-black/25 border border-[var(--border-subtle)] px-3 py-2 text-[11px] font-mono text-[var(--text-secondary)] truncate">
        {decoded.formulaDisplay}
      </div>

      {/* Copyable Rust Snippet (shown only inside Rust Code Lab, hidden in pure Math IEEE 754 course) */}
      {!hideCodeSnippet && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-black/40 border border-[var(--border-subtle)] px-3 py-2">
          <code className="text-[11px] font-mono text-emerald-300 truncate">{decoded.rustSnippet}</code>
          <button
            type="button"
            onClick={handleCopyRust}
            className="px-2 py-1 rounded text-[10px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1 shrink-0"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      )}
    </div>
  );
});

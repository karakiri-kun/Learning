import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Copy, Minus, Plus, RotateCcw } from 'lucide-react';
import type { MathProblem } from '../../types/course';
import {
  decodeIeee754Bits,
  encodeFloatToBits,
  getBitAt,
  IEEE754_PRESETS,
  toggleBitAt,
  type DecodedIeee754,
  type FloatClassification,
  type FloatFormat,
} from '../../utils/visualizers/ieee754Bits';
import {
  buildIeeeDraftPreview,
  extractSendValueFromIeeeDecoded,
  getIeeeProblemProfile,
  parseLiveAnswerCandidate,
} from '../../utils/visualizers/problemVisualState';
import { getIeeeBitCellClass } from '../math/mathLessonFlow';
import {
  convertDecodedIeeeFormatBits,
  extractIeee754TargetBits,
} from '../../utils/visualizers/problemParamSync';

export type IeeeBitRole = 'sign' | 'exp' | 'frac';

interface Ieee754BitLabProps {
  initialFormat?: FloatFormat;
  initialPresetId?: string;
  hideCodeSnippet?: boolean;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  highlightField?: IeeeBitRole | null;
  externalPresetRequest?: { presetId: string; seq: number } | null;
  onStateChange?: (decoded: DecodedIeee754, lastRole: IeeeBitRole | null) => void;
  onSendToAnswer?: (value: string) => void;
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
  activeProblem,
  draftAnswerText = '',
  highlightField = null,
  externalPresetRequest = null,
  onStateChange,
  onSendToAnswer,
}: Ieee754BitLabProps) {
  const profile = useMemo(() => getIeeeProblemProfile(activeProblem), [activeProblem]);
  const initialPreset =
    IEEE754_PRESETS.find((p) => p.id === initialPresetId) ?? IEEE754_PRESETS[0];

  const [format, setFormat] = useState<FloatFormat>(initialFormat);
  const [bits, setBits] = useState<bigint>(() =>
    initialFormat === 'f32' ? initialPreset.bits32 : initialPreset.bits64
  );
  const [inputText, setInputText] = useState('');
  const [copied, setCopied] = useState(false);
  const [showTools, setShowTools] = useState(!hideCodeSnippet);
  const lastRoleRef = useRef<IeeeBitRole | null>(null);
  const lastSeqRef = useRef<number>(-1);

  // Sync lab bits smoothly whenever switching problems (including procedural hex/float targets)
  useEffect(() => {
    if (!activeProblem) return;
    lastRoleRef.current = null;
    setFormat(profile.setupFormat);
    const extracted = extractIeee754TargetBits(activeProblem.prompt);
    if (extracted?.hexBits !== undefined && profile.setupFormat === 'f32') {
      setBits(extracted.hexBits);
      return;
    }
    if (extracted?.floatValue !== undefined) {
      setBits(encodeFloatToBits(extracted.floatValue, profile.setupFormat));
      return;
    }
    const preset = IEEE754_PRESETS.find((p) => p.id === profile.exploratoryPresetId) ?? initialPreset;
    setBits(profile.setupFormat === 'f32' ? preset.bits32 : preset.bits64);
  }, [activeProblem?.id, activeProblem?.prompt]);

  // Honor external preset requests (e.g. clicking "Load 6.0" in lesson guide)
  useEffect(() => {
    if (!externalPresetRequest || externalPresetRequest.seq === lastSeqRef.current) return;
    lastSeqRef.current = externalPresetRequest.seq;
    const preset = IEEE754_PRESETS.find((p) => p.id === externalPresetRequest.presetId);
    if (!preset) return;
    lastRoleRef.current = null;
    setFormat('f32');
    setBits(preset.bits32);
  }, [externalPresetRequest]);

  const decoded = useMemo(() => decodeIeee754Bits(bits, format), [bits, format]);

  useEffect(() => {
    onStateChange?.(decoded, lastRoleRef.current);
  }, [decoded, onStateChange]);

  const candidate = useMemo(() => parseLiveAnswerCandidate(draftAnswerText), [draftAnswerText]);
  const liveDraftPreview = useMemo(
    () => buildIeeeDraftPreview(activeProblem, candidate, format, bits),
    [activeProblem, bits, candidate, format]
  );

  const switchFormat = (next: FloatFormat) => {
    if (next === format) return;
    lastRoleRef.current = null;
    setFormat(next);
    const fallback = next === 'f32' ? initialPreset.bits32 : initialPreset.bits64;
    setBits(convertDecodedIeeeFormatBits(decoded, next, fallback));
  };

  const stepExponent = (delta: number) => {
    const maxExp = (1 << decoded.expBitCount) - 1;
    const nextExp = Math.max(0, Math.min(maxExp, decoded.exponentRaw + delta));
    if (nextExp === decoded.exponentRaw) return;
    lastRoleRef.current = 'exp';
    const expShift = BigInt(decoded.fracBitCount);
    const expMask = BigInt(maxExp) << expShift;
    const cleared = bits & ~expMask;
    setBits(cleared | (BigInt(nextExp) << expShift));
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

  const bitCellClass = (role: IeeeBitRole, value: 0 | 1): string => {
    const problemFocused =
      (profile.focusField === 'exponent' && role === 'exp') ||
      (profile.focusField === 'sign-frac' && (role === 'sign' || role === 'frac')) ||
      (profile.focusField === 'subnormal' && role === 'exp');
    return getIeeeBitCellClass({ role, value, highlightField, problemFocused });
  };

  const maxExp = (1 << decoded.expBitCount) - 1;
  const expProgressPct = Math.max(2, Math.min(98, (decoded.exponentRaw / maxExp) * 100));
  const sendValue = extractSendValueFromIeeeDecoded(profile.sendMetric, bits, format);

  const shellClass = hideCodeSnippet
    ? 'space-y-4'
    : 'rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-3.5 space-y-3';

  return (
    <div data-testid="ieee754-bit-lab" className={shellClass}>
      {/* Clean Top Status + Optional Setup & Tools Disclosure */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {!hideCodeSnippet && (
            <span className="text-xs font-semibold text-[var(--text-primary)] tracking-tight mr-1">
              IEEE 754-2019 Bit-Flipper
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border transition-colors ${classBadgeTone(
              decoded.classification
            )}`}
          >
            {decoded.classification}
          </span>
          <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {format === 'f32' ? 'binary32' : 'binary64'} · bias {decoded.bias}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeProblem && (
            <button
              type="button"
              data-testid="ieee-problem-setup-btn"
              onClick={() => {
                setFormat('f32');
                setBits(profile.setupBits32);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-mono font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-400/35 inline-flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{profile.setupButtonLabel}</span>
            </button>
          )}

          {hideCodeSnippet && (
            <button
              type="button"
              data-testid="ieee-tools-toggle"
              aria-expanded={showTools}
              onClick={() => setShowTools((v) => !v)}
              className="text-[11px] text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <span>{showTools ? 'Less' : 'Presets & hex'}</span>
              {showTools ? (
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Primary Interactive Row: Clickable Sign + Exponent Stepper */}
      <div className="flex items-center justify-between gap-x-5 gap-y-2 text-[11.5px] font-mono text-[var(--text-muted)] flex-wrap">
        <div className="flex items-center gap-5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              lastRoleRef.current = 'sign';
              setBits((prev) => toggleBitAt(prev, decoded.totalBits - 1));
            }}
            title="Click to flip sign bit"
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
          >
            <span className="w-2 h-2 rounded-sm bg-rose-400" />
            <span>Sign:</span>
            <strong className="text-rose-200">{decoded.sign}</strong>
          </button>

          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm bg-amber-400" />
            <span>E =</span>
            <button
              type="button"
              data-testid="ieee-exp-dec-btn"
              aria-label="Decrease exponent E by 1"
              onClick={() => stepExponent(-1)}
              className="w-6 h-6 rounded bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 inline-flex items-center justify-center transition-colors"
            >
              <Minus className="w-3 h-3" aria-hidden="true" />
            </button>
            <strong className="text-amber-200 tabular-nums min-w-[2.4ch] text-center text-xs">
              {decoded.exponentRaw}
            </strong>
            <button
              type="button"
              data-testid="ieee-exp-inc-btn"
              aria-label="Increase exponent E by 1"
              onClick={() => stepExponent(1)}
              className="w-6 h-6 rounded bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 inline-flex items-center justify-center transition-colors"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
            </button>
            <span className="text-[var(--text-secondary)]">
              (e = {decoded.exponentRaw === 0 ? `${1 - decoded.bias}` : decoded.unbiasedExponent >= 0 ? `+${decoded.unbiasedExponent}` : decoded.unbiasedExponent})
            </span>
          </span>
        </div>

        <span className="text-[10.5px] text-[var(--text-muted)]">Click any bit</span>
      </div>

      {/* Airy Unboxed Bit Grid */}
      <div className="grid grid-cols-4 gap-x-3 gap-y-3 py-1">
        {nibbles.map((nibble, nIdx) => {
          const nibbleVal =
            (getBitAt(decoded.bits, nibble[0]) << 3) |
            (getBitAt(decoded.bits, nibble[1]) << 2) |
            (getBitAt(decoded.bits, nibble[2]) << 1) |
            getBitAt(decoded.bits, nibble[3]);
          return (
            <div key={nIdx} className="flex flex-col items-center gap-0.5 min-w-0">
              <div className="flex items-center gap-0.5">
                {nibble.map((bitIndex) => {
                  const val = getBitAt(decoded.bits, bitIndex);
                  const role = bitRole(bitIndex);
                  return (
                    <button
                      key={bitIndex}
                      type="button"
                      title={`Bit ${bitIndex} (${role}) — click to flip`}
                      onClick={() => {
                        lastRoleRef.current = role;
                        setBits((prev) => toggleBitAt(prev, bitIndex));
                      }}
                      className={`w-[15px] sm:w-5 h-6 rounded text-[10px] sm:text-[11px] font-mono font-bold border transition-all duration-150 ${bitCellClass(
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

      {/* Animated Dynamic Exponent Scale Gauge */}
      <div className="space-y-1">
        <div className="h-1.5 w-full rounded-full bg-white/[0.07] relative overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{
              width: `${expProgressPct}%`,
              backgroundColor:
                decoded.exponentRaw === 0
                  ? '#F59E0B'
                  : decoded.exponentRaw === maxExp
                    ? '#FB7185'
                    : '#38BDF8',
            }}
          />
        </div>
        <div className="flex justify-between text-[9.5px] font-mono text-[var(--text-muted)]">
          <span>E=0 (Subnormal)</span>
          <span>bias {decoded.bias} (e=0)</span>
          <span>E={maxExp} (±∞/NaN)</span>
        </div>
      </div>

      {/* Hero Value Readout + Push-to-Answer */}
      <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono tabular-nums min-w-0">
          <span className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
            Value
          </span>
          <strong className="text-xl text-[var(--text-primary)]" title={decoded.decimalDisplay}>
            {decoded.decimalDisplay}
          </strong>
          {showTools && <span className="text-xs text-sky-200">{decoded.hex}</span>}
        </div>

        {onSendToAnswer && activeProblem?.answerSpec.kind === 'numeric' && (
          <button
            type="button"
            data-testid="ieee-send-to-answer-btn"
            onClick={() => onSendToAnswer(sendValue)}
            className="px-3 py-1 rounded-md bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/40 font-mono text-[11px] font-semibold text-sky-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>
              {profile.sendButtonPrefix} {sendValue}
            </span>
            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Live Equation Preview as User Types */}
      {liveDraftPreview && (
        <div
          data-testid="ieee-live-draft-preview"
          className="text-[11.5px] font-mono text-sky-300 rounded-md bg-sky-500/[0.08] border border-sky-400/25 px-2.5 py-1.5"
        >
          {liveDraftPreview}
        </div>
      )}

      {/* On-Demand Presets, Custom Input, Format Switch & Bit Expansion */}
      {showTools && (
        <div className="pt-3 border-t border-white/[0.07] space-y-2.5 text-[11px] font-mono">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 flex-wrap">
              {IEEE754_PRESETS.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.note}
                  onClick={() => {
                    lastRoleRef.current = null;
                    setBits(format === 'f32' ? p.bits32 : p.bits64);
                  }}
                  className="px-2 py-1 rounded bg-white/[0.04] hover:bg-white/[0.1] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-md bg-black/25 p-0.5 border border-[var(--border-subtle)]">
              {(['f32', 'f64'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => switchFormat(fmt)}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    format === fmt
                      ? 'bg-sky-500/25 text-sky-200 font-semibold'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {fmt === 'f32' ? '32-bit' : '64-bit'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <form onSubmit={applyInput} className="flex items-center gap-1.5">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="0.375 or 0x..."
                aria-label="Enter decimal float or hex bits"
                className="w-32 px-2 py-1 rounded bg-black/25 border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded font-sans font-medium bg-white/[0.07] hover:bg-white/[0.13] text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors"
              >
                Set
              </button>
            </form>

            <span className="text-[var(--text-muted)]">ULP: {decoded.ulpDisplay}</span>
          </div>

          <div className="text-[var(--text-secondary)] truncate">{decoded.formulaDisplay}</div>
        </div>
      )}

      {!hideCodeSnippet && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-black/35 border border-[var(--border-subtle)] px-3 py-2">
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

import { floatToIeee32Parts } from '../seededPrimitives.ts';

export type FloatFormat = 'f32' | 'f64';

export type FloatClassification =
  | 'Normal'
  | 'Subnormal'
  | '+0.0'
  | '-0.0'
  | '+Infinity'
  | '-Infinity'
  | 'qNaN'
  | 'sNaN';

export interface DecodedIeee754 {
  format: FloatFormat;
  totalBits: 32 | 64;
  expBitCount: 8 | 11;
  fracBitCount: 23 | 52;
  bias: 127 | 1023;
  bits: bigint;
  sign: 0 | 1;
  exponentRaw: number;
  unbiasedExponent: number;
  fractionBits: bigint;
  classification: FloatClassification;
  hex: string;
  decimalDisplay: string;
  formulaDisplay: string;
  ulpDisplay: string;
  rustSnippet: string;
}

export interface FloatPreset {
  id: string;
  label: string;
  bits32: bigint;
  bits64: bigint;
  note: string;
}

export const IEEE754_PRESETS: readonly FloatPreset[] = [
  { id: 'one', label: '1.0', bits32: 0x3f80_0000n, bits64: 0x3ff0_0000_0000_0000n, note: 'Unit normal (E = bias)' },
  { id: 'neg-six-five', label: '−6.5', bits32: 0xc0d0_0000n, bits64: 0xc01a_0000_0000_0000n, note: '−1.625 × 2² (s = 1, E = 129, f = 101…)' },
  { id: 'six', label: '6.0', bits32: 0x40c0_0000n, bits64: 0x4018_0000_0000_0000n, note: '1.5 × 2² (E = 129 = +2 + 127)' },
  { id: 'point-one', label: '0.1', bits32: 0x3dcc_cccdn, bits64: 0x3fb9_9999_9999_999an, note: 'Repeating binary fraction (rounding error!)' },
  { id: 'neg-zero', label: '-0.0', bits32: 0x8000_0000n, bits64: 0x8000_0000_0000_0000n, note: 'Signed zero (-0.0 == +0.0 is true!)' },
  { id: 'min-sub', label: 'Min Subnormal', bits32: 0x0000_0001n, bits64: 0x0000_0000_0000_0001n, note: 'Smallest positive float (E = 0, T = 1)' },
  { id: 'min-norm', label: 'Min Normal', bits32: 0x0080_0000n, bits64: 0x0010_0000_0000_0000n, note: 'Smallest positive normal float (E = 1, f = 0)' },
  { id: 'max-norm', label: 'Max Normal', bits32: 0x7f7f_ffffn, bits64: 0x7fef_ffff_ffff_ffffn, note: 'Largest finite value before overflow' },
  { id: 'pos-inf', label: '+Inf', bits32: 0x7f80_0000n, bits64: 0x7ff0_0000_0000_0000n, note: 'All exponent bits 1, fraction 0' },
  { id: 'qnan', label: 'qNaN', bits32: 0x7fc0_0000n, bits64: 0x7ff8_0000_0000_0000n, note: 'Quiet NaN (MSB of fraction = 1)' },
  { id: 'snan', label: 'sNaN', bits32: 0x7f80_0001n, bits64: 0x7ff0_0000_0000_0001n, note: 'Signaling NaN (MSB of fraction = 0, payload != 0)' },
];

export function toggleBitAt(bits: bigint, bitIndex: number): bigint {
  return bits ^ (1n << BigInt(bitIndex));
}

export function getBitAt(bits: bigint, bitIndex: number): 0 | 1 {
  return ((bits >> BigInt(bitIndex)) & 1n) === 1n ? 1 : 0;
}

export function encodeFloatToBits(value: number, format: FloatFormat): bigint {
  if (format === 'f32') {
    return BigInt(floatToIeee32Parts(value).bits);
  }
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, value, false);
  return view.getBigUint64(0, false);
}

export function decodeBitsToNumber(bits: bigint, format: FloatFormat): number {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  if (format === 'f32') {
    view.setUint32(0, Number(bits & 0xffff_ffffn), false);
    return view.getFloat32(0, false);
  }
  view.setBigUint64(0, bits & 0xffff_ffff_ffff_ffffn, false);
  return view.getFloat64(0, false);
}

export function decodeIeee754Bits(rawBits: bigint, format: FloatFormat): DecodedIeee754 {
  const is32 = format === 'f32';
  const totalBits: 32 | 64 = is32 ? 32 : 64;
  const expBitCount: 8 | 11 = is32 ? 8 : 11;
  const fracBitCount: 23 | 52 = is32 ? 23 : 52;
  const bias: 127 | 1023 = is32 ? 127 : 1023;
  const maxExp = (1 << expBitCount) - 1;
  const mask = is32 ? 0xffff_ffffn : 0xffff_ffff_ffff_ffffn;
  const bits = rawBits & mask;

  const sign: 0 | 1 = Number((bits >> BigInt(totalBits - 1)) & 1n) as 0 | 1;
  const expMask = BigInt(maxExp);
  const fracMask = (1n << BigInt(fracBitCount)) - 1n;
  const exponentRaw = Number((bits >> BigInt(fracBitCount)) & expMask);
  const fractionBits = bits & fracMask;

  const hexWidth = is32 ? 8 : 16;
  const hex = `0x${bits.toString(16).toUpperCase().padStart(hexWidth, '0')}`;
  const quietBit = 1n << BigInt(fracBitCount - 1);

  let classification: FloatClassification;
  let unbiasedExponent = exponentRaw - bias;
  let formulaDisplay: string;
  let ulpDisplay: string;

  if (exponentRaw === 0) {
    unbiasedExponent = 1 - bias;
    if (fractionBits === 0n) {
      classification = sign === 1 ? '-0.0' : '+0.0';
      formulaDisplay = `${sign === 1 ? '-' : '+'}0.0 (E = 0, T = 0)`;
    } else {
      classification = 'Subnormal';
      formulaDisplay = `(-1)^${sign} × 2^(${1 - bias}) × 0.${fractionBits.toString(2).padStart(fracBitCount, '0').slice(0, 12)}…`;
    }
    const ulpExp = 1 - bias - fracBitCount;
    ulpDisplay = `2^(${ulpExp}) ≈ ${Math.pow(2, ulpExp).toExponential(2)}`;
  } else if (exponentRaw === maxExp) {
    if (fractionBits === 0n) {
      classification = sign === 1 ? '-Infinity' : '+Infinity';
      formulaDisplay = `${sign === 1 ? '-' : '+'}∞ (E = ${maxExp}, T = 0)`;
    } else {
      classification = (fractionBits & quietBit) !== 0n ? 'qNaN' : 'sNaN';
      formulaDisplay = `${classification} (E = ${maxExp}, payload = 0x${fractionBits.toString(16).toUpperCase()})`;
    }
    ulpDisplay = 'N/A (non-finite)';
  } else {
    classification = 'Normal';
    formulaDisplay = `(-1)^${sign} × 2^(${unbiasedExponent}) × 1.${fractionBits.toString(2).padStart(fracBitCount, '0').slice(0, 12)}…`;
    const ulpExp = unbiasedExponent - fracBitCount;
    ulpDisplay = `2^(${ulpExp}) ≈ ${Math.pow(2, ulpExp).toExponential(2)}`;
  }

  const num = decodeBitsToNumber(bits, format);
  let decimalDisplay: string;
  if (classification === '-0.0') decimalDisplay = '-0.0';
  else if (classification === '+0.0') decimalDisplay = '+0.0';
  else if (classification === 'qNaN' || classification === 'sNaN') decimalDisplay = classification;
  else if (!Number.isFinite(num)) decimalDisplay = classification;
  else decimalDisplay = Math.abs(num) >= 1e6 || (Math.abs(num) > 0 && Math.abs(num) < 1e-4)
    ? num.toExponential(is32 ? 7 : 12)
    : String(num);

  const rustSnippet = is32
    ? `let x = f32::from_bits(${hex}_u32); // ${decimalDisplay}`
    : `let x = f64::from_bits(${hex}_u64); // ${decimalDisplay}`;

  return {
    format,
    totalBits,
    expBitCount,
    fracBitCount,
    bias,
    bits,
    sign,
    exponentRaw,
    unbiasedExponent,
    fractionBits,
    classification,
    hex,
    decimalDisplay,
    formulaDisplay,
    ulpDisplay,
    rustSnippet,
  };
}

export type BitwiseOpKind = 'shl' | 'shr-logical' | 'shr-arith' | 'and' | 'or' | 'xor';

export function computeBitwise8(
  a: number,
  op: BitwiseOpKind,
  bOrShift: number
): { resultU8: number; resultI8: number; rustExpr: string } {
  const u8 = a & 0xff;
  const i8 = u8 >= 128 ? u8 - 256 : u8;
  const shift = Math.min(7, Math.max(0, bOrShift & 7));
  const mask = bOrShift & 0xff;
  let out = u8;
  let rustExpr = '';

  switch (op) {
    case 'shl':
      out = (u8 << shift) & 0xff;
      rustExpr = `0x${u8.toString(16).toUpperCase().padStart(2, '0')}_u8 << ${shift}`;
      break;
    case 'shr-logical':
      out = (u8 >>> shift) & 0xff;
      rustExpr = `0x${u8.toString(16).toUpperCase().padStart(2, '0')}_u8 >> ${shift}`;
      break;
    case 'shr-arith':
      out = (i8 >> shift) & 0xff;
      rustExpr = `(${i8}_i8 >> ${shift}) as u8`;
      break;
    case 'and':
      out = u8 & mask;
      rustExpr = `0x${u8.toString(16).toUpperCase().padStart(2, '0')}_u8 & 0x${mask.toString(16).toUpperCase().padStart(2, '0')}`;
      break;
    case 'or':
      out = u8 | mask;
      rustExpr = `0x${u8.toString(16).toUpperCase().padStart(2, '0')}_u8 | 0x${mask.toString(16).toUpperCase().padStart(2, '0')}`;
      break;
    case 'xor':
      out = u8 ^ mask;
      rustExpr = `0x${u8.toString(16).toUpperCase().padStart(2, '0')}_u8 ^ 0x${mask.toString(16).toUpperCase().padStart(2, '0')}`;
      break;
  }
  const resultI8 = out >= 128 ? out - 256 : out;
  return { resultU8: out, resultI8, rustExpr };
}

export function computeSignExtendI8ToI16(u8Raw: number): {
  i8Value: number;
  u16Bits: number;
  hex16: string;
  signBit: 0 | 1;
} {
  const u8 = u8Raw & 0xff;
  const signBit: 0 | 1 = (u8 & 0x80) !== 0 ? 1 : 0;
  const i8Value = signBit === 1 ? u8 - 256 : u8;
  const u16Bits = signBit === 1 ? (0xff00 | u8) : u8;
  return {
    i8Value,
    u16Bits,
    hex16: `0x${u16Bits.toString(16).toUpperCase().padStart(4, '0')}`,
    signBit,
  };
}

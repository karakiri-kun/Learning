/**
 * Shared deterministic PRNG, LCG seed-mixing, rounding, and IEEE 754 binary32
 * bit-decomposition primitives used across procedural generators, drills, and visualizers.
 */

export interface SeededRng {
  readonly next: () => number;
  readonly int: (min: number, max: number) => number;
  readonly pick: <T>(items: readonly T[]) => T;
}

/**
 * Raw Mulberry32 PRNG stream given an already-initialized 32-bit unsigned seed state.
 */
export function createMulberry32(initialState: number): () => number {
  let state = initialState >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Rich object-oriented Mulberry32 RNG helper (`{ next, int, pick }`).
 */
export function createSeededRng(seed: number): SeededRng {
  const next = createMulberry32((seed >>> 0) || 1);
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
  return { next, int, pick };
}

/**
 * Function-returning Mulberry32 stream with Knuth/Weyl salt initialization (for procedural traces).
 */
export function createSaltedSeededRng(seed: number): () => number {
  const mixed = (Math.trunc(seed) ^ 0x9e3779b9) >>> 0;
  return createMulberry32(mixed === 0 ? 0x6d2b79f5 : mixed);
}

/**
 * Deterministic 32-bit LCG step mixer producing a positive bounded seed in `[1, modulus]`.
 */
export function deriveLcgSeed(seed: number, step = 1, modulus = 999_983): number {
  const safeMod = Math.max(1, Math.trunc(modulus));
  const mixed = ((Math.imul(seed >>> 0, 1664525) + Math.imul(step | 0, 1013904223)) >>> 0) % safeMod;
  return mixed + 1;
}

/**
 * Unwrapped 32-bit LCG state step (used for Fisher-Yates shuffles).
 */
export function stepLcg32(state: number): number {
  return (Math.imul(state, 1664525) + 1013904223) >>> 0;
}

export function pickWithRng<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

export function pickIntWithRng(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function roundTo(val: number, decimals = 2): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

export interface Ieee32Parts {
  readonly bits: number;
  readonly hex: string;
  readonly sign: number;
  readonly expBits: number;
  readonly frac: number;
  readonly fracHex: string;
}

/**
 * Encodes a JS number as IEEE 754 binary32 and returns raw uint32 bits, hex string, and S/E/T fields.
 */
export function floatToIeee32Parts(val: number): Ieee32Parts {
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, val, false);
  const bits = view.getUint32(0, false);
  const sign = (bits >>> 31) & 1;
  const expBits = (bits >>> 23) & 0xff;
  const frac = bits & 0x7fffff;
  return {
    bits,
    hex: `0x${bits.toString(16).toUpperCase().padStart(8, '0')}`,
    sign,
    expBits,
    frac,
    fracHex: `0x${frac.toString(16).toUpperCase().padStart(6, '0')}`,
  };
}

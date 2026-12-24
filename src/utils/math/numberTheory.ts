/**
 * Pure integer number-theory helpers shared across RTOS visualizers and
 * microprocessor procedural cram generators.
 */
export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

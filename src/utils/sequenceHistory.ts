export function clampSequenceCursor(cursor: number, length: number): number {
  if (!Number.isFinite(length) || length <= 0) return 0;
  const maxIdx = Math.floor(length) - 1;
  if (!Number.isFinite(cursor)) return 0;
  return Math.max(0, Math.min(maxIdx, Math.floor(cursor)));
}

export function stepSequenceCursor(cursor: number, delta: -1 | 1, length: number): number {
  return clampSequenceCursor(cursor + delta, length);
}

export function branchSequence<T>(
  items: readonly T[],
  cursor: number,
  nextItem: T
): { readonly items: T[]; readonly cursor: number } {
  const safeCursor = clampSequenceCursor(cursor, Math.max(1, items.length));
  const prefix = items.slice(0, safeCursor + 1);
  const nextItems = [...prefix, nextItem];
  return {
    items: nextItems,
    cursor: nextItems.length - 1,
  };
}

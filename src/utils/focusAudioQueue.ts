export type FocusAudioRepeatMode = 'off' | 'all' | 'one';

export function cycleRepeatMode(mode: FocusAudioRepeatMode): FocusAudioRepeatMode {
  if (mode === 'off') return 'all';
  if (mode === 'all') return 'one';
  return 'off';
}

export function resolveNextTrackIndex(params: {
  currentIndex: number;
  total: number;
  repeatMode: FocusAudioRepeatMode;
  shuffle: boolean;
  rng?: () => number;
}): number | null {
  const { currentIndex, total, repeatMode, shuffle, rng } = params;
  if (total <= 0) return null;

  if (repeatMode === 'one') {
    return currentIndex >= 0 && currentIndex < total ? currentIndex : 0;
  }

  if (shuffle && total > 1) {
    const raw = (rng ?? Math.random)();
    const r = Math.min(Math.max(raw, 0), 1 - Number.EPSILON);
    if (currentIndex >= 0 && currentIndex < total) {
      const offset = Math.floor(r * (total - 1));
      return offset >= currentIndex ? offset + 1 : offset;
    }
    return Math.floor(r * total);
  }

  if (currentIndex + 1 < total) {
    return currentIndex + 1;
  }

  if (repeatMode === 'all') {
    return 0;
  }

  return null;
}

export function resolvePrevTrackIndex(params: {
  currentIndex: number;
  total: number;
  repeatMode: FocusAudioRepeatMode;
}): number | null {
  const { currentIndex, total, repeatMode } = params;
  if (total <= 0) return null;

  if (currentIndex > 0) {
    return currentIndex - 1;
  }

  if (repeatMode === 'all') {
    return total - 1;
  }

  return 0;
}

export function reorderQueueItem<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number
): T[] {
  const next = [...items];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= next.length ||
    toIndex >= next.length ||
    fromIndex === toIndex
  ) {
    return next;
  }
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

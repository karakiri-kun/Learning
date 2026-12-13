import { useCallback, useEffect, useMemo, useState } from 'react';

export interface FoundationMissionSpec<T> {
  readonly prompt: string;
  readonly ahaText: string;
  readonly revealValue: T;
  readonly check: (value: T) => boolean;
}

export interface FoundationMissionController<T> {
  value: T;
  missionIdx: number;
  missionSolved: boolean;
  allComplete: boolean;
  totalMissions: number;
  prompt: string | null;
  ahaText: string | null;
  activeRevealValue: T | null;
  endlessMode: boolean;
  endlessStreak: number;
  canStartEndless: boolean;
  onChange: (next: T) => void;
  onReveal: () => void;
  onAdvance: () => void;
  onReplay: () => void;
  onStartEndless: () => void;
}

/**
 * Reusable interactive mission state machine for ground-zero Foundation labs.
 * Resets automatically when `resetKey` (e.g. `moduleId`) changes, and optionally
 * unlocks procedural "Endless Targets" after the curated intro sequence completes.
 */
export function useFoundationMission<T>(params: {
  resetKey: string;
  initialValue: T;
  missions: readonly FoundationMissionSpec<T>[];
  onAllComplete: () => void;
  generateEndlessMission?: (seed: number) => FoundationMissionSpec<T>;
}): FoundationMissionController<T> {
  const { resetKey, initialValue, missions, onAllComplete, generateEndlessMission } = params;
  const [value, setValue] = useState<T>(initialValue);
  const [idx, setIdx] = useState(0);
  const [solved, setSolved] = useState(false);
  const [complete, setComplete] = useState(false);
  const [endlessMode, setEndlessMode] = useState(false);
  const [endlessSeed, setEndlessSeed] = useState(1);
  const [endlessStreak, setEndlessStreak] = useState(0);

  useEffect(() => {
    setValue(initialValue);
    setIdx(0);
    setSolved(false);
    setComplete(false);
    setEndlessMode(false);
    setEndlessStreak(0);
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const endlessMission = useMemo(
    () => (endlessMode && generateEndlessMission ? generateEndlessMission(endlessSeed) : null),
    [endlessMode, generateEndlessMission, endlessSeed]
  );

  const active = endlessMode
    ? endlessMission
    : !complete
      ? missions[idx] ?? null
      : null;

  const onChange = useCallback(
    (next: T) => {
      setValue(next);
      if (active && !solved && active.check(next)) {
        setSolved(true);
      }
    },
    [active, solved]
  );

  const onReveal = useCallback(() => {
    if (!active) return;
    setValue(active.revealValue);
    setSolved(true);
  }, [active]);

  const onAdvance = useCallback(() => {
    if (endlessMode) {
      setEndlessStreak((s) => s + 1);
      setEndlessSeed((s) => s + 1);
      setSolved(false);
      return;
    }
    const nextIdx = idx + 1;
    if (nextIdx >= missions.length) {
      setSolved(false);
      setComplete(true);
      onAllComplete();
    } else {
      setIdx(nextIdx);
      setSolved(false);
      setComplete(false);
    }
  }, [endlessMode, idx, missions.length, onAllComplete]);

  const onReplay = useCallback(() => {
    setValue(initialValue);
    setIdx(0);
    setSolved(false);
    setComplete(false);
    setEndlessMode(false);
    setEndlessStreak(0);
  }, [initialValue]);

  const onStartEndless = useCallback(() => {
    if (!generateEndlessMission) return;
    setEndlessMode(true);
    setEndlessSeed((s) => s + 1);
    setSolved(false);
  }, [generateEndlessMission]);

  return {
    value,
    missionIdx: idx,
    missionSolved: solved,
    allComplete: complete && !endlessMode,
    totalMissions: missions.length,
    prompt: active?.prompt ?? null,
    ahaText: active?.ahaText ?? null,
    activeRevealValue: active?.revealValue ?? null,
    endlessMode,
    endlessStreak,
    canStartEndless: Boolean(generateEndlessMission),
    onChange,
    onReveal,
    onAdvance,
    onReplay,
    onStartEndless,
  };
}

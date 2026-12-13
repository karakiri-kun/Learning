import { useCallback, useEffect, useState } from 'react';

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
  onChange: (next: T) => void;
  onReveal: () => void;
  onAdvance: () => void;
  onReplay: () => void;
}

/**
 * Reusable interactive mission state machine for ground-zero Foundation labs.
 * Resets automatically when `resetKey` (e.g. `moduleId`) changes.
 */
export function useFoundationMission<T>(params: {
  resetKey: string;
  initialValue: T;
  missions: readonly FoundationMissionSpec<T>[];
  onAllComplete: () => void;
}): FoundationMissionController<T> {
  const { resetKey, initialValue, missions, onAllComplete } = params;
  const [value, setValue] = useState<T>(initialValue);
  const [idx, setIdx] = useState(0);
  const [solved, setSolved] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    setValue(initialValue);
    setIdx(0);
    setSolved(false);
    setComplete(false);
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = !complete ? missions[idx] ?? null : null;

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
  }, [idx, missions.length, onAllComplete]);

  const onReplay = useCallback(() => {
    setValue(initialValue);
    setIdx(0);
    setSolved(false);
    setComplete(false);
  }, [initialValue]);

  return {
    value,
    missionIdx: idx,
    missionSolved: solved,
    allComplete: complete,
    totalMissions: missions.length,
    prompt: active?.prompt ?? null,
    ahaText: active?.ahaText ?? null,
    onChange,
    onReveal,
    onAdvance,
    onReplay,
  };
}

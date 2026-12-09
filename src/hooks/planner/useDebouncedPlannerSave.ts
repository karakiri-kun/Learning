import { useEffect, useRef, type MutableRefObject } from 'react';
import type { PlannerState } from '../../types/workbench';
import { savePlannerState } from './plannerStorage';

/**
 * Persists planner state immediately on structural/lifecycle changes,
 * while debouncing 1-second active focus timer ticks to avoid synchronous
 * `localStorage.setItem` thrashing every second.
 */
export function useDebouncedPlannerSave(
  state: PlannerState,
  stateRef: MutableRefObject<PlannerState>
): void {
  const lastSavedNonTickRef = useRef<string>('');
  const pendingSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const sig = `${state.updatedAt}:${state.timer.phase}:${state.timer.isRunning ? 1 : 0}:${state.notifications.length}:${state.blocks.length}`;
    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
      pendingSaveTimerRef.current = null;
    }
    if (
      state.timer.isRunning &&
      state.timer.phase !== 'idle' &&
      lastSavedNonTickRef.current === sig
    ) {
      pendingSaveTimerRef.current = window.setTimeout(() => {
        pendingSaveTimerRef.current = null;
        savePlannerState(stateRef.current);
      }, 5_000);
      return;
    }
    lastSavedNonTickRef.current = sig;
    savePlannerState(state);
  }, [state, stateRef]);

  useEffect(
    () => () => {
      if (pendingSaveTimerRef.current !== null) {
        window.clearTimeout(pendingSaveTimerRef.current);
        savePlannerState(stateRef.current);
      }
    },
    [stateRef]
  );
}

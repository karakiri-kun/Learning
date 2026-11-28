/**
 * Shallow-equality check for flat selector slice records.
 * Used with `useSyncExternalStore` so subscribers only re-render when at least
 * one property of their selected slice changes by `Object.is`.
 */
export function shallowEqualRecord<T extends object>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  const keysA = Object.keys(a) as Array<keyof T>;
  const keysB = Object.keys(b) as Array<keyof T>;
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const key = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(b, key) || !Object.is(a[key], b[key])) {
      return false;
    }
  }
  return true;
}

export interface WorkbenchStore<T> {
  getState: () => T;
  setState: (next: T) => void;
  subscribe: (listener: () => void) => () => void;
}

/**
 * Lightweight external subscription store that replaces deeply nested React Context
 * provider pyramids while preserving fine-grained slice re-render isolation.
 */
export function createWorkbenchStore<T>(initialState: T): WorkbenchStore<T> {
  let state = initialState;
  const listeners = new Set<() => void>();

  return {
    getState: () => state,
    setState: (next: T) => {
      if (Object.is(state, next)) return;
      if (
        state &&
        next &&
        typeof state === 'object' &&
        typeof next === 'object' &&
        shallowEqualRecord(state as object, next as object)
      ) {
        return;
      }
      state = next;
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Wraps a slice selector with a shallow-equal snapshot cache so `useSyncExternalStore`
 * receives a stable object reference whenever unrelated slices change.
 */
export function createShallowSelectorSnapshot<T, S extends object>(
  store: WorkbenchStore<T>,
  selector: (state: T) => S
): () => S {
  let hasPrev = false;
  let prevSlice: S;
  let prevState: T;

  return () => {
    const currentState = store.getState();
    if (hasPrev && Object.is(prevState, currentState)) {
      return prevSlice;
    }
    const nextSlice = selector(currentState);
    if (hasPrev && shallowEqualRecord(prevSlice, nextSlice)) {
      prevState = currentState;
      return prevSlice;
    }
    hasPrev = true;
    prevState = currentState;
    prevSlice = nextSlice;
    return nextSlice;
  };
}

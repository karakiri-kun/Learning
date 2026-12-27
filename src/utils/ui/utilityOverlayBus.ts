export type UtilityOverlayId =
  | 'knowledge-graph'
  | 'observatory'
  | 'shortcuts'
  | 'manage-courses'
  | 'chess-workbench';

export type UtilityOverlayListener = (id: UtilityOverlayId) => void;

const listeners = new Set<UtilityOverlayListener>();

/**
 * Request the single root utility overlay host (mounted via ConnectedCommandPalette)
 * to open one of the shared global utility modals.
 */
export function openUtilityOverlay(id: UtilityOverlayId): void {
  for (const listener of [...listeners]) {
    listener(id);
  }
}

/**
 * Subscribe to global utility overlay open requests.
 * Returns an idempotent unsubscribe callback.
 */
export function subscribeUtilityOverlay(listener: UtilityOverlayListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

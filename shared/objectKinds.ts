/**
 * Canonical Domain Object-Kind & Surface Identity Vocabulary (`shared/objectKinds.ts`).
 *
 * Pure TypeScript, browser- and Node-safe single source of truth shared by
 * `src/` runtime components and `scripts/doctor/` static governance enforcers.
 * Zero React, DOM, or Node imports.
 */

export const OBJECT_KIND_ATTR = 'data-object-kind';
export const INTERACTION_SURFACE_ATTR = 'data-interaction-surface';
export const UI_TIER_ATTR = 'data-ui-tier';
export const NETWORK_DEPENDENT_ATTR = 'data-network-dependent';

export const CANONICAL_OBJECT_KINDS = [
  'course',
  'interactive-lab',
  'interactive-instrument',
  'oracle-surface',
  'user-data',
  'persistent-storage',
  'request',
  'error',
  'workspace-utility',
  'user-management',
] as const;

export type CanonicalObjectKind = (typeof CANONICAL_OBJECT_KINDS)[number];

export type StorageBackend = 'localStorage' | 'sessionStorage' | 'indexedDB';
export type StorageCategory = 'progress' | 'preference' | 'cache' | 'governance';
export type StorageDurability = 'persistent' | 'ephemeral';

export function resolveStorageDurability(category: StorageCategory): StorageDurability {
  return category === 'cache' ? 'ephemeral' : 'persistent';
}

export type UiTier = '1' | '2' | '3';

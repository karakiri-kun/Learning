import type { KeyboardEvent } from 'react';

/**
 * Pure WAI-ARIA horizontal tablist index resolver for ArrowLeft, ArrowRight, Home, and End.
 * Returns null for unrelated keys.
 */
export function resolveNextTabIndex(
  key: string,
  currentIndex: number,
  totalTabs: number
): number | null {
  if (totalTabs <= 0 || currentIndex < 0) return null;
  switch (key) {
    case 'ArrowRight':
      return (currentIndex + 1) % totalTabs;
    case 'ArrowLeft':
      return (currentIndex - 1 + totalTabs) % totalTabs;
    case 'Home':
      return 0;
    case 'End':
      return totalTabs - 1;
    default:
      return null;
  }
}

/**
 * Handles WAI-ARIA keyboard navigation on a `role="tablist"` container:
 * moves selection and DOM focus to the target tab button on ArrowLeft/ArrowRight/Home/End.
 */
export function handleTablistKeyDown<T extends string>(
  event: KeyboardEvent<HTMLElement>,
  tabs: readonly T[],
  activeTab: T,
  onSelect: (tab: T) => void
): void {
  const currentIndex = tabs.indexOf(activeTab);
  const nextIndex = resolveNextTabIndex(event.key, currentIndex, tabs.length);
  if (nextIndex === null) return;

  event.preventDefault();
  const nextTab = tabs[nextIndex];
  onSelect(nextTab);

  const tabElements = event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]');
  tabElements[nextIndex]?.focus();
}

/**
 * Pure WAI-ARIA vertical menu item index resolver for ArrowDown, ArrowUp, Home, and End.
 * Returns null for unrelated keys.
 */
export function resolveNextMenuItemIndex(
  key: string,
  currentIndex: number,
  totalItems: number
): number | null {
  if (totalItems <= 0) return null;
  switch (key) {
    case 'ArrowDown':
      return currentIndex < 0 ? 0 : (currentIndex + 1) % totalItems;
    case 'ArrowUp':
      return currentIndex < 0 ? totalItems - 1 : (currentIndex - 1 + totalItems) % totalItems;
    case 'Home':
      return 0;
    case 'End':
      return totalItems - 1;
    default:
      return null;
  }
}

/**
 * Handles WAI-ARIA keyboard navigation inside a `role="menu"` container:
 * cycles focus across enabled `[role="menuitem"]` buttons on ArrowDown/ArrowUp/Home/End,
 * and closes the menu while restoring focus to the trigger button on Escape.
 */
export function handleMenuKeyDown(
  event: KeyboardEvent<HTMLElement>,
  onClose: () => void,
  triggerElement?: HTMLElement | null
): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    onClose();
    triggerElement?.focus();
    return;
  }

  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
  );
  if (items.length === 0) return;

  const activeEl = document.activeElement as HTMLButtonElement | null;
  const currentIndex = activeEl ? items.indexOf(activeEl) : -1;
  const nextIndex = resolveNextMenuItemIndex(event.key, currentIndex, items.length);
  if (nextIndex === null) return;

  event.preventDefault();
  items[nextIndex]?.focus();
}


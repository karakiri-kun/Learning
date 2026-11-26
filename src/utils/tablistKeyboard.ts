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

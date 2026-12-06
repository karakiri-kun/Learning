import type { GuideHighlightTarget } from './guideTourSteps';

let activePingTimeout: ReturnType<typeof setTimeout> | null = null;
let activePingEl: HTMLElement | null = null;

/**
 * Fires a finite, single-shot directional visual ring (`data-guide-ping="true"`)
 * on a live workbench target region or button so the learner's eye is drawn
 * straight to where the next action lives without persistent visual clutter.
 */
export function pingGuideTarget(target: GuideHighlightTarget, durationMs = 1600): boolean {
  if (typeof document === 'undefined') return false;

  if (activePingTimeout !== null) {
    clearTimeout(activePingTimeout);
    activePingTimeout = null;
  }
  if (activePingEl) {
    activePingEl.removeAttribute('data-guide-ping');
    activePingEl = null;
  }

  const el = document.querySelector<HTMLElement>(`[data-guide-target="${target}"]`);
  if (!el) return false;

  // Force reflow if re-pinging the same element
  el.removeAttribute('data-guide-ping');
  void el.offsetWidth;
  el.setAttribute('data-guide-ping', 'true');
  el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  activePingEl = el;

  activePingTimeout = setTimeout(() => {
    if (activePingEl === el) {
      el.removeAttribute('data-guide-ping');
      activePingEl = null;
    }
    activePingTimeout = null;
  }, durationMs);

  return true;
}

/**
 * Opens the pinned Proactive Guide inline coach drawer wherever the learner
 * currently is (Plan, Lesson, Roadmap, or Reference) and focuses its composer.
 */
export function focusUnifiedGuideComposer(prefill?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('rbw:focus-unified-guide', {
      detail: prefill ? { prefill } : undefined,
    })
  );
  requestAnimationFrame(() => {
    setTimeout(() => {
      const input = document.getElementById('unified-guide-composer-input') as
        | HTMLTextAreaElement
        | HTMLInputElement
        | null;
      if (input) {
        input.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
        input.focus();
      }
      pingGuideTarget('guide-bar', 1400);
    }, 50);
  });
}

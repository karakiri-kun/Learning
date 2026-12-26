/**
 * Shared CSP-safe hidden-iframe HTML print pipeline and HTML entity escaper.
 *
 * Security & CSP:
 * - Never invokes `window.open` (which fails under COOP/noopener or popup blockers).
 * - Renders printable HTML inside a zero-dimension hidden `<iframe srcdoc="...">`,
 *   triggers `contentWindow.print()`, and cleans up on `afterprint` or a 60 s fallback timer.
 */

export interface HiddenIframePrintOptions {
  readonly testId?: string;
  readonly fallbackCleanupMs?: number;
}

const DEFAULT_FALLBACK_CLEANUP_MS = 60_000;

/**
 * Escapes HTML special characters (`&`, `<`, `>`, `"`, `'`) to prevent XSS
 * when interpolating user or curriculum text into printable HTML templates.
 */
export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Prints a self-contained HTML document via a hidden `<iframe srcdoc>`.
 * Returns `false` in non-DOM / SSR environments, or `true` once mounted.
 */
export function printHtmlViaHiddenIframe(
  html: string,
  options: HiddenIframePrintOptions = {},
): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) {
    return false;
  }

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('data-testid', options.testId ?? 'hidden-print-frame');
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
  });

  const fallbackMs = options.fallbackCleanupMs ?? DEFAULT_FALLBACK_CLEANUP_MS;
  let cleanedUp = false;
  let fallbackTimer: number | null = null;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    iframe.remove();
  };

  iframe.onload = () => {
    try {
      const frameWin = iframe.contentWindow;
      if (!frameWin) {
        cleanup();
        return;
      }
      frameWin.addEventListener?.('afterprint', cleanup, { once: true });
      frameWin.focus();
      frameWin.print();
    } catch {
      cleanup();
    } finally {
      if (!cleanedUp) {
        fallbackTimer = window.setTimeout(cleanup, fallbackMs);
      }
    }
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
  return true;
}

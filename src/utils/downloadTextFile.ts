/**
 * Triggers a client-side file download via Blob + ObjectURL.
 * Safely returns `false` in Node/SSR environments without DOM APIs.
 */
export function triggerTextFileDownload(
  filename: string,
  content: string,
  mimeType: string
): boolean {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof URL.revokeObjectURL === 'function') {
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
  return true;
}

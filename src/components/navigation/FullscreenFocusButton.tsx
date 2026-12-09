import { memo, useCallback, useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

export const FullscreenFocusButton = memo(function FullscreenFocusButton() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const isSupported =
    typeof document !== 'undefined' && typeof document.documentElement?.requestFullscreen === 'function';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!isSupported) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // ignore user-gesture or browser permission errors
    }
  }, [isSupported]);

  if (!isSupported) return null;

  return (
    <button
      type="button"
      data-testid="focus-fullscreen-toggle"
      onClick={() => void toggleFullscreen()}
      title={isFullscreen ? 'Exit Fullscreen Focus' : 'Enter Fullscreen Focus'}
      className="px-2 py-1 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.1] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
    >
      {isFullscreen ? (
        <>
          <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Exit Fullscreen</span>
        </>
      ) : (
        <>
          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Focus Fullscreen</span>
        </>
      )}
    </button>
  );
});

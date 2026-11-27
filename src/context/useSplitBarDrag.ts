import { useEffect, type Dispatch, type SetStateAction } from 'react';

/**
 * Throttles split-bar dragging via requestAnimationFrame + live CSS custom property
 * so pointermove causes zero React re-renders and commits state once on pointerup.
 */
export function useSplitBarDrag(
  isDraggingSplit: boolean,
  setIsDraggingSplit: Dispatch<SetStateAction<boolean>>,
  setEditorSplitPct: Dispatch<SetStateAction<number>>
): void {
  useEffect(() => {
    if (!isDraggingSplit) return;
    let rafId: number | null = null;
    let pendingPct: number | null = null;

    const handlePointerMove = (e: PointerEvent) => {
      const workspace = document.getElementById('right-ide-stack');
      if (!workspace) return;
      const rect = workspace.getBoundingClientRect();
      if (rect.height <= 0) return;
      const rawPct = ((e.clientY - rect.top) / rect.height) * 100;
      const clamped = Math.min(76, Math.max(28, rawPct));
      pendingPct = clamped;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          if (pendingPct !== null) {
            workspace.style.setProperty('--editor-split-pct', `${pendingPct}%`);
          }
        });
      }
    };

    const handlePointerUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (pendingPct !== null) {
        setEditorSplitPct(pendingPct);
      }
      setIsDraggingSplit(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDraggingSplit, setEditorSplitPct, setIsDraggingSplit]);
}

import { useEffect, type Dispatch, type SetStateAction } from 'react';
import {
  clampEditorSplitPct,
  clampLeftPaneWidthPx,
  clampMentorWidthPx,
  getSplitBasisWidth,
  type ActiveDragHandle,
} from '../utils/workspaceLayout';

interface UseSplitBarDragOptions {
  activeDragHandle: ActiveDragHandle;
  setActiveDragHandle: Dispatch<SetStateAction<ActiveDragHandle>>;
  setEditorSplitPct: Dispatch<SetStateAction<number>>;
  setLeftPanePct: Dispatch<SetStateAction<number>>;
  setMentorWidthPx: Dispatch<SetStateAction<number>>;
  dockedMentorPx: number;
  resolvedLeftPx: number;
}

/**
 * Throttles all three workbench splitters (Left↔IDE, Editor↔Output, IDE↔Mentor)
 * via requestAnimationFrame + live CSS custom properties so pointermove causes
 * zero React re-renders and commits state cleanly once on pointerup.
 */
export function useSplitBarDrag({
  activeDragHandle,
  setActiveDragHandle,
  setEditorSplitPct,
  setLeftPanePct,
  setMentorWidthPx,
  dockedMentorPx,
  resolvedLeftPx,
}: UseSplitBarDragOptions): void {
  useEffect(() => {
    if (!activeDragHandle) return;
    let rafId: number | null = null;
    let pendingValue: number | null = null;

    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = activeDragHandle === 'editor' ? 'row-resize' : 'col-resize';

    const handlePointerMove = (e: PointerEvent) => {
      if (activeDragHandle === 'editor') {
        const workspace = document.getElementById('right-ide-stack');
        if (!workspace) return;
        const rect = workspace.getBoundingClientRect();
        if (rect.height <= 0) return;
        const rawPct = ((e.clientY - rect.top) / rect.height) * 100;
        const clamped = clampEditorSplitPct(rawPct);
        pendingValue = clamped;
        if (rafId === null) {
          rafId = window.requestAnimationFrame(() => {
            rafId = null;
            if (pendingValue !== null) {
              workspace.style.setProperty('--editor-split-pct', `${pendingValue}%`);
            }
          });
        }
        return;
      }

      const mainGrid = document.getElementById('workbench-main-grid');
      if (!mainGrid) return;
      const rect = mainGrid.getBoundingClientRect();
      if (rect.width <= 0) return;

      if (activeDragHandle === 'left') {
        const rawPx = e.clientX - rect.left;
        const clampedPx = clampLeftPaneWidthPx(rawPx, rect.width, dockedMentorPx);
        const basisWidth = getSplitBasisWidth(rect.width, dockedMentorPx);
        pendingValue = Math.round(((clampedPx / basisWidth) * 100) * 10) / 10;
        if (rafId === null) {
          rafId = window.requestAnimationFrame(() => {
            rafId = null;
            mainGrid.style.setProperty('--left-pane-w', `${clampedPx}px`);
          });
        }
        return;
      }

      if (activeDragHandle === 'mentor') {
        const rawPx = rect.right - e.clientX;
        const clampedPx = clampMentorWidthPx(rawPx, rect.width, resolvedLeftPx);
        pendingValue = clampedPx;
        if (rafId === null) {
          rafId = window.requestAnimationFrame(() => {
            rafId = null;
            if (pendingValue !== null) {
              mainGrid.style.setProperty('--mentor-pane-w', `${pendingValue}px`);
            }
          });
        }
      }
    };

    const handlePointerUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (pendingValue !== null) {
        if (activeDragHandle === 'editor') {
          setEditorSplitPct(pendingValue);
        } else if (activeDragHandle === 'left') {
          setLeftPanePct(pendingValue);
        } else if (activeDragHandle === 'mentor') {
          setMentorWidthPx(pendingValue);
        }
      }
      setActiveDragHandle(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [
    activeDragHandle,
    dockedMentorPx,
    resolvedLeftPx,
    setActiveDragHandle,
    setEditorSplitPct,
    setLeftPanePct,
    setMentorWidthPx,
  ]);
}

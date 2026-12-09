import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  clampLeftPanePct,
  clampMentorWidthPx,
  DEFAULT_LEFT_PANE_PCT,
  DEFAULT_MENTOR_WIDTH_PX,
  LEFT_PANE_PCT_STORAGE_KEY,
  MENTOR_WIDTH_STORAGE_KEY,
  resolveDesktopGridLayout,
  type ActiveDragHandle,
  type WorkspaceFocusMode,
} from '../utils/workspaceLayout';
import { useSplitBarDrag } from './useSplitBarDrag';

function loadStoredNumber(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

interface UseWorkbenchLayoutOptions {
  isMentorOpen: boolean;
  isRulesModalOpen: boolean;
  setEditorSplitPct: Dispatch<SetStateAction<number>>;
}

export function useWorkbenchLayout({
  isMentorOpen,
  isRulesModalOpen,
  setEditorSplitPct,
}: UseWorkbenchLayoutOptions) {
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const [isLgDesktop, setIsLgDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  const [focusMode, setFocusMode] = useState<WorkspaceFocusMode>('split');
  const [leftPanePct, setLeftPanePctState] = useState<number>(() =>
    loadStoredNumber(LEFT_PANE_PCT_STORAGE_KEY, DEFAULT_LEFT_PANE_PCT)
  );
  const [mentorWidthPx, setMentorWidthPxState] = useState<number>(() =>
    loadStoredNumber(MENTOR_WIDTH_STORAGE_KEY, DEFAULT_MENTOR_WIDTH_PX)
  );
  const [activeDragHandle, setActiveDragHandle] = useState<ActiveDragHandle>(null);

  useEffect(() => {
    const mqMd = window.matchMedia('(min-width: 768px)');
    const mqLg = window.matchMedia('(min-width: 1024px)');
    const syncViewport = () => {
      setViewportWidth(window.innerWidth);
      setIsDesktop(mqMd.matches);
      setIsLgDesktop(mqLg.matches);
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    mqMd.addEventListener('change', syncViewport);
    mqLg.addEventListener('change', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      mqMd.removeEventListener('change', syncViewport);
      mqLg.removeEventListener('change', syncViewport);
    };
  }, []);

  const setLeftPanePct = useCallback<Dispatch<SetStateAction<number>>>(
    (updater) => {
      setLeftPanePctState((prev) => {
        const nextRaw = typeof updater === 'function' ? updater(prev) : updater;
        const dockedMentor = isMentorOpen && isLgDesktop ? mentorWidthPx : 0;
        const clamped = clampLeftPanePct(nextRaw, viewportWidth, dockedMentor);
        try {
          window.localStorage.setItem(LEFT_PANE_PCT_STORAGE_KEY, String(clamped));
        } catch {
          // ignore storage errors
        }
        return clamped;
      });
    },
    [isLgDesktop, isMentorOpen, mentorWidthPx, viewportWidth]
  );

  const setMentorWidthPx = useCallback<Dispatch<SetStateAction<number>>>(
    (updater) => {
      setMentorWidthPxState((prev) => {
        const nextRaw = typeof updater === 'function' ? updater(prev) : updater;
        const clamped = clampMentorWidthPx(nextRaw, viewportWidth);
        try {
          window.localStorage.setItem(MENTOR_WIDTH_STORAGE_KEY, String(clamped));
        } catch {
          // ignore storage errors
        }
        return clamped;
      });
    },
    [viewportWidth]
  );

  const resetLeftPanePct = useCallback(() => {
    setLeftPanePct(DEFAULT_LEFT_PANE_PCT);
  }, [setLeftPanePct]);

  const resetMentorWidthPx = useCallback(() => {
    setMentorWidthPx(DEFAULT_MENTOR_WIDTH_PX);
  }, [setMentorWidthPx]);

  const toggleLeftFocus = useCallback(() => {
    setFocusMode((prev) => (prev === 'focus-left' ? 'split' : 'focus-left'));
  }, []);

  const toggleEditorFocus = useCallback(() => {
    setFocusMode((prev) => (prev === 'focus-editor' ? 'split' : 'focus-editor'));
  }, []);

  const ensureSplitVisible = useCallback(() => {
    setFocusMode((prev) => (prev === 'focus-left' ? 'split' : prev));
  }, []);

  // Keyboard shortcut: Alt+Z toggles expanded reading/quiz pane vs split view
  useEffect(() => {
    if (isRulesModalOpen || !isDesktop) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
        e.preventDefault();
        setFocusMode((prev) => (prev === 'focus-left' ? 'split' : 'focus-left'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDesktop, isRulesModalOpen]);

  const desktopGridLayout = useMemo(
    () =>
      resolveDesktopGridLayout({
        viewportWidth,
        isDesktop,
        isLgDesktop,
        focusMode,
        leftPanePct,
        isMentorOpen,
        mentorWidthPx,
      }),
    [focusMode, isDesktop, isLgDesktop, isMentorOpen, leftPanePct, mentorWidthPx, viewportWidth]
  );

  useSplitBarDrag({
    activeDragHandle,
    setActiveDragHandle,
    setEditorSplitPct,
    setLeftPanePct,
    setMentorWidthPx,
    dockedMentorPx: desktopGridLayout.resolvedMentorPx,
    resolvedLeftPx: desktopGridLayout.resolvedLeftPx,
  });

  return useMemo(
    () => ({
      viewportWidth,
      isDesktop,
      isLgDesktop,
      focusMode,
      setFocusMode,
      toggleLeftFocus,
      toggleEditorFocus,
      ensureSplitVisible,
      leftPanePct,
      setLeftPanePct,
      resetLeftPanePct,
      mentorWidthPx,
      setMentorWidthPx,
      resetMentorWidthPx,
      activeDragHandle,
      setActiveDragHandle,
      desktopGridLayout,
    }),
    [viewportWidth, isDesktop, isLgDesktop, focusMode, setFocusMode, toggleLeftFocus, toggleEditorFocus, ensureSplitVisible, leftPanePct, setLeftPanePct, resetLeftPanePct, mentorWidthPx, setMentorWidthPx, resetMentorWidthPx, activeDragHandle, setActiveDragHandle, desktopGridLayout]
  );
}

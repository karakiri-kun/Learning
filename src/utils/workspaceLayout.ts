export type WorkspaceFocusMode = 'split' | 'focus-left' | 'focus-editor';
export type ActiveDragHandle = 'left' | 'editor' | 'mentor' | null;

export const DEFAULT_LEFT_PANE_PCT = 40;
export const MIN_LEFT_PANE_PX = 340;
export const MIN_IDE_PANE_PX = 420;

export const DEFAULT_MENTOR_WIDTH_PX = 380;
export const MIN_MENTOR_WIDTH_PX = 320;
export const MAX_MENTOR_WIDTH_PX = 560;

export const DEFAULT_EDITOR_SPLIT_PCT = 55;
export const MIN_EDITOR_SPLIT_PCT = 28;
export const MAX_EDITOR_SPLIT_PCT = 76;

export const SPLITTER_TRACK_PX = 6;

export const LEFT_PANE_PCT_STORAGE_KEY = 'rbw.leftPanePct.v1';
export const MENTOR_WIDTH_STORAGE_KEY = 'rbw.mentorWidthPx.v1';

export function clampEditorSplitPct(desiredPct: number): number {
  if (!Number.isFinite(desiredPct)) return DEFAULT_EDITOR_SPLIT_PCT;
  return Math.round(
    Math.min(MAX_EDITOR_SPLIT_PCT, Math.max(MIN_EDITOR_SPLIT_PCT, desiredPct)) * 10
  ) / 10;
}

/**
 * Clamps the docked AI Mentor drawer width so it stays readable (320–560px)
 * while guaranteeing both the center IDE and left pane retain usable width.
 */
export function clampMentorWidthPx(
  desiredPx: number,
  viewportWidth: number,
  leftPanePx: number = MIN_LEFT_PANE_PX
): number {
  if (!Number.isFinite(desiredPx)) return DEFAULT_MENTOR_WIDTH_PX;
  const maxAllowedByViewport = Math.max(
    MIN_MENTOR_WIDTH_PX,
    Math.min(MAX_MENTOR_WIDTH_PX, viewportWidth - leftPanePx - MIN_IDE_PANE_PX - SPLITTER_TRACK_PX * 2)
  );
  return Math.round(Math.min(maxAllowedByViewport, Math.max(MIN_MENTOR_WIDTH_PX, desiredPx)));
}

/**
 * Clamps the left pane width (in pixels) for the given viewport and docked Mentor width,
 * ensuring neither the left pane nor the center IDE workspace gets crushed.
 */
export function clampLeftPaneWidthPx(
  desiredPx: number,
  viewportWidth: number,
  dockedMentorPx: number = 0
): number {
  const safeViewport = Math.max(viewportWidth, MIN_LEFT_PANE_PX + MIN_IDE_PANE_PX);
  const splitterBudget = dockedMentorPx > 0 ? SPLITTER_TRACK_PX * 2 : SPLITTER_TRACK_PX;
  const available = Math.max(MIN_LEFT_PANE_PX, safeViewport - dockedMentorPx - splitterBudget);
  const maxLeftPx = Math.max(
    MIN_LEFT_PANE_PX,
    Math.min(Math.round(safeViewport * 0.72), available - MIN_IDE_PANE_PX)
  );
  if (!Number.isFinite(desiredPx)) {
    return Math.round(Math.min(maxLeftPx, Math.max(MIN_LEFT_PANE_PX, (safeViewport * DEFAULT_LEFT_PANE_PCT) / 100)));
  }
  return Math.round(Math.min(maxLeftPx, Math.max(MIN_LEFT_PANE_PX, desiredPx)));
}

/**
 * Computes the horizontal space shared between the left pane and center IDE
 * (excluding any docked Mentor drawer and splitters) so opening Mentor
 * proportionally balances both panes instead of crushing the center IDE.
 */
export function getSplitBasisWidth(viewportWidth: number, dockedMentorPx: number = 0): number {
  const safeViewport = Math.max(viewportWidth, MIN_LEFT_PANE_PX + MIN_IDE_PANE_PX);
  if (dockedMentorPx <= 0) return safeViewport;
  return Math.max(
    MIN_LEFT_PANE_PX + MIN_IDE_PANE_PX,
    safeViewport - dockedMentorPx - SPLITTER_TRACK_PX * 2
  );
}

/**
 * Clamps a persisted or dragged left-pane percentage against the current viewport and
 * optional docked Mentor drawer so the center IDE always keeps at least MIN_IDE_PANE_PX.
 */
export function clampLeftPanePct(
  desiredPct: number,
  viewportWidth: number,
  dockedMentorPx: number = 0
): number {
  if (!Number.isFinite(desiredPct)) return DEFAULT_LEFT_PANE_PCT;
  if (viewportWidth <= 0) {
    return Math.min(68, Math.max(26, Math.round(desiredPct * 10) / 10));
  }
  const basisWidth = getSplitBasisWidth(viewportWidth, dockedMentorPx);
  const desiredPx = (desiredPct / 100) * basisWidth;
  const clampedPx = clampLeftPaneWidthPx(desiredPx, viewportWidth, dockedMentorPx);
  return Math.round(((clampedPx / basisWidth) * 100) * 10) / 10;
}

export interface DesktopGridLayoutParams {
  viewportWidth: number;
  isDesktop: boolean;
  isLgDesktop: boolean;
  focusMode: WorkspaceFocusMode;
  leftPanePct: number;
  isMentorOpen: boolean;
  mentorWidthPx: number;
}

export interface ResolvedDesktopGridLayout {
  gridTemplateColumns: string | undefined;
  resolvedLeftPx: number;
  resolvedMentorPx: number;
  showLeftPane: boolean;
  showIdePane: boolean;
  showLeftSplitter: boolean;
  showMentorSplitter: boolean;
}

/**
 * Resolves the exact CSS grid tracks and visible splitters for the main workbench shell.
 * Keeps left pane, center IDE, and optional docked Mentor drawer balanced across all widths.
 */
export function resolveDesktopGridLayout({
  viewportWidth,
  isDesktop,
  isLgDesktop,
  focusMode,
  leftPanePct,
  isMentorOpen,
  mentorWidthPx,
}: DesktopGridLayoutParams): ResolvedDesktopGridLayout {
  if (!isDesktop) {
    return {
      gridTemplateColumns: undefined,
      resolvedLeftPx: 0,
      resolvedMentorPx: 0,
      showLeftPane: true,
      showIdePane: true,
      showLeftSplitter: false,
      showMentorSplitter: false,
    };
  }

  const dockedMentor = isMentorOpen && isLgDesktop;

  if (focusMode === 'focus-left') {
    const resolvedMentorPx = dockedMentor
      ? clampMentorWidthPx(mentorWidthPx, viewportWidth, MIN_LEFT_PANE_PX)
      : 0;
    return {
      gridTemplateColumns: dockedMentor
        ? `minmax(0, 1fr) ${SPLITTER_TRACK_PX}px var(--mentor-pane-w, ${resolvedMentorPx}px)`
        : 'minmax(0, 1fr)',
      resolvedLeftPx: Math.max(MIN_LEFT_PANE_PX, viewportWidth - resolvedMentorPx),
      resolvedMentorPx,
      showLeftPane: true,
      showIdePane: false,
      showLeftSplitter: false,
      showMentorSplitter: dockedMentor,
    };
  }

  if (focusMode === 'focus-editor') {
    const resolvedMentorPx = dockedMentor
      ? clampMentorWidthPx(mentorWidthPx, viewportWidth, 0)
      : 0;
    return {
      gridTemplateColumns: dockedMentor
        ? `minmax(0, 1fr) ${SPLITTER_TRACK_PX}px var(--mentor-pane-w, ${resolvedMentorPx}px)`
        : 'minmax(0, 1fr)',
      resolvedLeftPx: 0,
      resolvedMentorPx,
      showLeftPane: false,
      showIdePane: true,
      showLeftSplitter: false,
      showMentorSplitter: dockedMentor,
    };
  }

  // Standard adjustable split view
  const initialMentorPx = dockedMentor
    ? clampMentorWidthPx(mentorWidthPx, viewportWidth, MIN_LEFT_PANE_PX)
    : 0;
  const basisWidth = getSplitBasisWidth(Math.max(viewportWidth, 1024), initialMentorPx);
  const desiredLeftPx = (leftPanePct / 100) * basisWidth;
  const resolvedLeftPx = clampLeftPaneWidthPx(desiredLeftPx, viewportWidth, initialMentorPx);
  const resolvedMentorPx = dockedMentor
    ? clampMentorWidthPx(initialMentorPx, viewportWidth, resolvedLeftPx)
    : 0;

  return {
    gridTemplateColumns: dockedMentor
      ? `var(--left-pane-w, ${resolvedLeftPx}px) ${SPLITTER_TRACK_PX}px minmax(0, 1fr) ${SPLITTER_TRACK_PX}px var(--mentor-pane-w, ${resolvedMentorPx}px)`
      : `var(--left-pane-w, ${resolvedLeftPx}px) ${SPLITTER_TRACK_PX}px minmax(0, 1fr)`,
    resolvedLeftPx,
    resolvedMentorPx,
    showLeftPane: true,
    showIdePane: true,
    showLeftSplitter: true,
    showMentorSplitter: dockedMentor,
  };
}

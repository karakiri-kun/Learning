import { useEffect, useRef } from 'react';

export const GLOBAL_CHORD_TIMEOUT_MS = 900;

export type GlobalChordActionId =
  | 'go-home'
  | 'open-knowledge-graph'
  | 'open-observatory'
  | 'open-planner'
  | 'toggle-mentor'
  | 'open-rules';

export type GlobalShortcutActionId =
  | 'toggle-command-palette'
  | 'toggle-shortcuts-modal'
  | GlobalChordActionId;

export type GlobalShortcutBinding =
  | { type: 'single'; key: '?'; action: 'toggle-shortcuts-modal' }
  | { type: 'chord'; prefix: 'g'; key: string; action: GlobalChordActionId };

export interface GlobalShortcutEntry {
  id: string;
  keys: readonly string[];
  separator?: 'then' | '+' | '–';
  label: string;
  description: string;
  binding?: GlobalShortcutBinding;
}

export interface GlobalShortcutGroup {
  id: 'navigation' | 'command' | 'study';
  title: string;
  subtitle: string;
  shortcuts: readonly GlobalShortcutEntry[];
}

export const GLOBAL_SHORTCUT_GROUPS: readonly GlobalShortcutGroup[] = [
  {
    id: 'navigation',
    title: 'Navigation (G Chords)',
    subtitle: 'Press G, then a destination key within 900 ms',
    shortcuts: [
      { id: 'nav-home', keys: ['G', 'H'], separator: 'then', label: 'Go Home', description: 'Return to the all-courses dashboard and daily study queue', binding: { type: 'chord', prefix: 'g', key: 'h', action: 'go-home' } },
      { id: 'nav-knowledge-graph', keys: ['G', 'K'], separator: 'then', label: 'Open Knowledge Graph', description: 'Inspect cross-course prerequisites, mastery, and conceptual bridges', binding: { type: 'chord', prefix: 'g', key: 'k', action: 'open-knowledge-graph' } },
      { id: 'nav-observatory', keys: ['G', 'A'], separator: 'then', label: 'Open Mastery Observatory', description: 'Inspect 30-day activity heatmap, circadian peak accuracy, and exam readiness', binding: { type: 'chord', prefix: 'g', key: 'a', action: 'open-observatory' } },
      { id: 'nav-planner', keys: ['G', 'P'], separator: 'then', label: 'Open Study Planner', description: 'Open daily schedule blocks, focus timer, and study targets', binding: { type: 'chord', prefix: 'g', key: 'p', action: 'open-planner' } },
      { id: 'nav-mentor', keys: ['G', 'M'], separator: 'then', label: 'Toggle AI Mentor', description: 'Open or close the contextual AI Mentor drawer', binding: { type: 'chord', prefix: 'g', key: 'm', action: 'toggle-mentor' } },
      { id: 'nav-preferences', keys: ['G', ','], separator: 'then', label: 'Open Preferences', description: 'Open Settings, progress backup, curriculum rules, and release notes', binding: { type: 'chord', prefix: 'g', key: ',', action: 'open-rules' } },
    ],
  },
  {
    id: 'command',
    title: 'Command & Search',
    subtitle: 'Global jump palette and shortcut reference',
    shortcuts: [
      { id: 'cmd-palette', keys: ['Ctrl', 'K'], separator: '+', label: 'Command & Knowledge Palette', description: 'Search courses, topics, Rust compiler errors, and quick actions (⌘K on Mac)' },
      { id: 'cmd-shortcuts', keys: ['?'], label: 'Keyboard Shortcuts Cheat Sheet', description: 'Toggle this keyboard shortcut reference modal', binding: { type: 'single', key: '?', action: 'toggle-shortcuts-modal' } },
      { id: 'cmd-escape', keys: ['Esc'], label: 'Close Active Overlay', description: 'Dismiss the currently open modal, palette, or drawer' },
    ],
  },
  {
    id: 'study',
    title: 'Study & Practice',
    subtitle: 'Contextual hotkeys inside active review and lab views',
    shortcuts: [
      { id: 'study-fsrs', keys: ['1', '4'], separator: '–', label: 'Rate FSRS Retention Card', description: 'Grade recall as 1 Again, 2 Hard, 3 Good, or 4 Easy during review' },
      { id: 'study-audio-pause', keys: ['Space'], label: 'Audio Commute Play / Pause', description: 'Pause or resume hands-free audio FSRS review playback' },
      { id: 'study-verify', keys: ['Ctrl', 'Enter'], separator: '+', label: 'Run & Verify Code', description: 'Execute and check the active Rust task or practice solution' },
    ],
  },
];

const CHORD_ACTION_BY_KEY = new Map<string, GlobalChordActionId>(
  GLOBAL_SHORTCUT_GROUPS.flatMap((group) =>
    group.shortcuts.flatMap((entry) =>
      entry.binding?.type === 'chord'
        ? [[`${entry.binding.prefix}:${entry.binding.key}`, entry.binding.action] as const]
        : []
    )
  )
);

interface EditableTargetLike {
  tagName?: unknown;
  isContentEditable?: unknown;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
  classList?: { contains?: (token: string) => boolean };
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const EDITABLE_ANCESTOR_SELECTOR =
  '[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], .cm-editor';

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as EditableTargetLike;
  if (typeof el.tagName === 'string' && EDITABLE_TAGS.has(el.tagName.toUpperCase())) return true;
  if (el.isContentEditable === true) return true;
  const ce = el.getAttribute?.('contenteditable');
  if (ce === '' || ce === 'true' || ce === 'plaintext-only') return true;
  if (el.classList?.contains?.('cm-editor')) return true;
  return typeof el.closest === 'function' && Boolean(el.closest(EDITABLE_ANCESTOR_SELECTOR));
}

export interface GlobalShortcutHandlers {
  onToggleCommandPalette?: () => void;
  onToggleShortcutsModal: () => void;
  onGoHome: () => void;
  onOpenKnowledgeGraph: () => void;
  onOpenObservatory: () => void;
  onOpenPlanner: () => void;
  onToggleMentor: () => void;
  onOpenRules: () => void;
}

export interface KeyboardEventLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
  target: EventTarget | null;
  preventDefault: () => void;
}

function invokeShortcutAction(
  handlers: GlobalShortcutHandlers,
  action: GlobalShortcutActionId
): GlobalShortcutActionId {
  if (action === 'toggle-command-palette') handlers.onToggleCommandPalette?.();
  else if (action === 'toggle-shortcuts-modal') handlers.onToggleShortcutsModal();
  else if (action === 'go-home') handlers.onGoHome();
  else if (action === 'open-knowledge-graph') handlers.onOpenKnowledgeGraph();
  else if (action === 'open-observatory') handlers.onOpenObservatory();
  else if (action === 'open-planner') handlers.onOpenPlanner();
  else if (action === 'toggle-mentor') handlers.onToggleMentor();
  else if (action === 'open-rules') handlers.onOpenRules();
  return action;
}

export function createGlobalShortcutDispatcher(
  getHandlers: () => GlobalShortcutHandlers,
  options?: { now?: () => number; chordTimeoutMs?: number }
) {
  const now = options?.now ?? (() => Date.now());
  const chordTimeoutMs = options?.chordTimeoutMs ?? GLOBAL_CHORD_TIMEOUT_MS;
  let pendingPrefix: 'g' | null = null;
  let pendingAt = 0;

  const clearPending = () => {
    pendingPrefix = null;
    pendingAt = 0;
  };

  const handleKeyDown = (event: KeyboardEventLike): GlobalShortcutActionId | null => {
    if (event.repeat) return null;
    const keyLower = event.key.toLowerCase();

    if ((event.ctrlKey || event.metaKey) && !event.altKey && keyLower === 'k') {
      clearPending();
      event.preventDefault();
      return invokeShortcutAction(getHandlers(), 'toggle-command-palette');
    }

    if (event.ctrlKey || event.metaKey || event.altKey || isEditableKeyboardTarget(event.target)) {
      clearPending();
      return null;
    }

    if (event.key === '?' || (event.shiftKey && event.key === '/')) {
      clearPending();
      event.preventDefault();
      return invokeShortcutAction(getHandlers(), 'toggle-shortcuts-modal');
    }

    const timestamp = now();
    if (pendingPrefix !== null) {
      const elapsed = timestamp - pendingAt;
      const prefix = pendingPrefix;
      clearPending();
      if (elapsed <= chordTimeoutMs) {
        const chordAction = CHORD_ACTION_BY_KEY.get(`${prefix}:${keyLower}`);
        if (chordAction) {
          event.preventDefault();
          return invokeShortcutAction(getHandlers(), chordAction);
        }
      }
    }

    if (!event.shiftKey && keyLower === 'g') {
      pendingPrefix = 'g';
      pendingAt = timestamp;
    }
    return null;
  };

  return { handleKeyDown, clearPending };
}

export function useGlobalKeyboardShortcuts(handlers: GlobalShortcutHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const dispatcher = createGlobalShortcutDispatcher(() => handlersRef.current);
    const onKeyDown = (event: KeyboardEvent) => {
      dispatcher.handleKeyDown(event);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      dispatcher.clearPending();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}

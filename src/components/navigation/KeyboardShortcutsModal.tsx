import { Fragment, memo, useEffect } from 'react';
import { Keyboard } from 'lucide-react';
import { OverlayShell } from '../ui/OverlayShell';
import {
  GLOBAL_SHORTCUT_GROUPS,
  type GlobalShortcutEntry,
} from '../../hooks/useGlobalKeyboardShortcuts';

export interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function ShortcutKeyPills({ entry }: { entry: GlobalShortcutEntry }) {
  const sep = entry.separator;
  return (
    <span className="inline-flex items-center gap-1 shrink-0" aria-label={entry.keys.join(' ')}>
      {entry.keys.map((keyLabel, index) => (
        <Fragment key={`${entry.id}-${keyLabel}-${index}`}>
          {index > 0 && sep && (
            <span className="text-[11px] font-medium text-ink-muted px-0.5">{sep}</span>
          )}
          <kbd className="inline-flex min-w-[1.5rem] items-center justify-center rounded-md border border-strong bg-surface-elevated px-1.5 py-0.5 font-mono text-xs font-semibold text-ink-primary shadow-xs">
            {keyLabel}
          </kbd>
        </Fragment>
      ))}
    </span>
  );
}

export const KeyboardShortcutsModal = memo(function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      data-testid="keyboard-shortcuts-backdrop"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-14 sm:pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="w-full max-w-2xl" onClick={(event) => event.stopPropagation()}>
        <OverlayShell
          title="Keyboard Shortcuts"
          icon={<Keyboard className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />}
          headerExtra={
            <kbd className="rounded border border-strong bg-surface-elevated px-1.5 py-0.5 font-mono text-xs text-ink-muted">
              ?
            </kbd>
          }
          onClose={onClose}
          closeAriaLabel="Close keyboard shortcuts"
          data-testid="keyboard-shortcuts-modal"
          className="max-h-[78vh]"
        >
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {GLOBAL_SHORTCUT_GROUPS.map((group) => (
              <section
                key={group.id}
                aria-labelledby={`shortcut-group-${group.id}`}
                className="rounded-xl border border-subtle bg-surface-panel/70 overflow-hidden"
              >
                <div className="flex items-baseline justify-between gap-2 border-b border-subtle px-3.5 py-2">
                  <h3
                    id={`shortcut-group-${group.id}`}
                    className="text-xs font-semibold uppercase tracking-wide text-ink-primary"
                  >
                    {group.title}
                  </h3>
                  <span className="text-xs text-ink-muted">{group.subtitle}</span>
                </div>

                <ul className="divide-y divide-subtle/60">
                  {group.shortcuts.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-primary">{entry.label}</div>
                        <p className="text-xs text-ink-muted">{entry.description}</p>
                      </div>
                      <ShortcutKeyPills entry={entry} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-subtle bg-surface-panel px-3.5 py-2 text-xs text-ink-muted">
            <span>Global chords pause automatically inside inputs and the code editor</span>
            <span>Esc Close</span>
          </div>
        </OverlayShell>
      </div>
    </div>
  );
});

import { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  AlignLeft,
  Check,
  Columns2,
  Loader2,
  Maximize2,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { ForbiddenMatch } from '../../utils/specGuard';
import type { RustRuntimeInfo } from '../../types/workbench';
import type { CursorInfo } from './rustCodeMirrorSetup';

export const EditorStatusBar = memo(function EditorStatusBar({
  subscribeCursor,
  initialTotalLines,
  rustRuntime,
}: {
  subscribeCursor: (listener: (info: CursorInfo) => void) => () => void;
  initialTotalLines: number;
  rustRuntime: RustRuntimeInfo;
}) {
  const [cursorInfo, setCursorInfo] = useState<CursorInfo>({
    line: 1,
    col: 1,
    totalLines: initialTotalLines,
  });

  useEffect(() => subscribeCursor(setCursorInfo), [subscribeCursor]);

  const backendLabel =
    rustRuntime.executionBackend === 'local-rustc' ? 'local rustc' : 'Playground';

  return (
    <div className="h-7 px-4 border-t border-subtle bg-surface-panel flex items-center justify-between gap-4 text-xs text-ink-muted shrink-0 overflow-hidden">
      <span className="truncate whitespace-nowrap">
        Rust {rustRuntime.rustEdition} · {backendLabel}
      </span>
      <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
        Ln {cursorInfo.line}, Col {cursorInfo.col} · {cursorInfo.totalLines}{' '}
        {cursorInfo.totalLines === 1 ? 'line' : 'lines'} · Ctrl+Enter
      </span>
    </div>
  );
});

export interface EditorToolbarProps {
  sessionKey: string;
  activeContextLabel: string;
  isRunning: boolean;
  isEditorExpanded: boolean;
  onToggleExpandEditor?: () => void;
  justFormatted: boolean;
  onFormatClick: () => void;
  canRestoreLastPass: boolean;
  justRestoredPass: boolean;
  onRestorePassClick?: () => void;
  justReset: boolean;
  onResetClick: () => void;
  onRun: () => void;
  deemphasizeRunCta: boolean;
}

export const EditorToolbar = memo(function EditorToolbar({
  sessionKey,
  activeContextLabel,
  isRunning,
  isEditorExpanded,
  onToggleExpandEditor,
  justFormatted,
  onFormatClick,
  canRestoreLastPass,
  justRestoredPass,
  onRestorePassClick,
  justReset,
  onResetClick,
  onRun,
  deemphasizeRunCta,
}: EditorToolbarProps) {
  return (
    <div className="h-9 px-3 @[520px]:px-4 border-b border-subtle bg-surface-panel flex items-center justify-between gap-2 @[520px]:gap-3 shrink-0 overflow-hidden">
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        {onToggleExpandEditor && (
          <button
            type="button"
            onClick={onToggleExpandEditor}
            aria-pressed={isEditorExpanded}
            aria-label={isEditorExpanded ? 'Show lesson pane' : 'Expand code editor'}
            title={isEditorExpanded ? 'Restore split view' : 'Expand code editor'}
            className={`hidden md:inline-flex items-center gap-1.5 min-h-8 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
              isEditorExpanded
                ? 'bg-surface-interactive text-ink-primary'
                : 'text-ink-muted hover:text-ink-primary hover:bg-surface-elevated'
            }`}
          >
            {isEditorExpanded ? (
              <>
                <Columns2
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: 'var(--course-accent)' }}
                  aria-hidden="true"
                />
                <span>Show Lesson</span>
              </>
            ) : (
              <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        )}
        <div
          key={sessionKey}
          className="flex items-center gap-2 min-w-0 text-xs overflow-hidden px-1 py-0.5 rounded border border-transparent animate-flash"
        >
          <span className="font-mono font-medium text-ink-primary whitespace-nowrap shrink-0">
            src/main.rs
          </span>
          <span aria-hidden="true" className="hidden @[470px]:inline text-ink-muted/60 shrink-0">
            ·
          </span>
          <span className="hidden @[470px]:inline text-ink-muted truncate">
            {activeContextLabel}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          data-testid="format-editor-btn"
          onClick={onFormatClick}
          title="Format Rust code (Shift+Alt+F)"
          aria-label="Format Rust code"
          className={`min-h-8 px-2.5 py-1 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
            justFormatted
              ? 'text-emerald-300 bg-emerald-500/12'
              : 'text-ink-muted hover:text-ink-primary hover:bg-surface-elevated'
          }`}
        >
          {justFormatted ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden @[560px]:inline">{justFormatted ? 'Formatted' : 'Format'}</span>
        </button>

        {(canRestoreLastPass || justRestoredPass) && onRestorePassClick && (
          <button
            type="button"
            data-testid="restore-pass-btn"
            onClick={onRestorePassClick}
            title="Restore your last verified passing code for this step"
            aria-label="Restore last passing code"
            className={`min-h-8 px-2.5 py-1 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
              justRestoredPass
                ? 'text-emerald-300 bg-emerald-500/12'
                : 'text-ink-muted hover:text-ink-primary hover:bg-surface-elevated'
            }`}
          >
            <Check
              className={`w-3.5 h-3.5 ${justRestoredPass ? 'text-emerald-400' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden @[580px]:inline">
              {justRestoredPass ? 'Pass Restored' : 'Restore Pass'}
            </span>
          </button>
        )}

        <button
          type="button"
          data-testid="reset-editor-btn"
          onClick={onResetClick}
          aria-label="Reset editor code"
          title="Reset editor back to original starter template"
          className={`min-h-8 px-2.5 py-1 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
            justReset
              ? 'text-emerald-300 bg-emerald-500/12'
              : 'text-ink-muted hover:text-ink-primary hover:bg-surface-elevated'
          }`}
        >
          {justReset ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden @[520px]:inline">{justReset ? 'Restored' : 'Reset'}</span>
        </button>

        <span aria-hidden="true" className="h-3.5 w-px bg-surface-interactive mx-1" />

        <button
          type="button"
          data-testid="run-rustc-btn"
          data-guide-target="run-button"
          onClick={onRun}
          disabled={isRunning}
          style={
            deemphasizeRunCta
              ? undefined
              : {
                  backgroundColor: 'var(--course-accent)',
                  color: 'var(--course-accent-fg)',
                }
          }
          className={`min-h-8 px-3 @[460px]:px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--course-accent)] ${
            deemphasizeRunCta
              ? 'text-ink-primary bg-surface-elevated hover:bg-surface-interactive border border-subtle'
              : 'tactile-primary hover:brightness-110 active:brightness-95'
          }`}
        >
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Play
              className="w-3.5 h-3.5 fill-current"
              style={deemphasizeRunCta ? { color: 'var(--course-accent)' } : undefined}
              aria-hidden="true"
            />
          )}
          <span>
            {isRunning ? (
              'Compiling...'
            ) : (
              <>
                Run<span className="hidden @[440px]:inline"> with rustc</span>
              </>
            )}
          </span>
        </button>
      </div>
    </div>
  );
});

export function SpecGuardWarningBanner({
  specWarnings,
}: {
  specWarnings: ForbiddenMatch[];
}) {
  if (specWarnings.length === 0) return null;
  return (
    <div
      role="status"
      className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-200 flex items-start gap-2 shrink-0"
    >
      <AlertTriangle
        className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
        aria-hidden="true"
      />
      <div>
        <span className="font-semibold text-amber-300">Outside current spec scope: </span>
        <span>
          {specWarnings.map((w) => w.concept).join(', ')}. Stick to primitive types, tuples,
          arrays, and{' '}
          <code className="font-mono text-amber-100">fn main()</code> for these lessons.
        </span>
      </div>
    </div>
  );
}

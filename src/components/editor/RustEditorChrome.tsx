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
    <div className="h-7 px-4 border-t border-[#21242B] bg-[#15171B] flex items-center justify-between gap-4 text-[11px] text-[#7D8594] shrink-0 overflow-hidden">
      <span className="truncate whitespace-nowrap">
        Rust {rustRuntime.rustEdition} ({backendLabel}) · Shift+Alt+F format · Ctrl+/ comment · Ctrl+Shift+M mentor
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
    <div className="h-11 px-3 @[520px]:px-4 border-b border-[#24272E] bg-[#16181D] flex items-center justify-between gap-2 @[520px]:gap-3 shrink-0 overflow-hidden">
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        {onToggleExpandEditor && (
          <button
            type="button"
            onClick={onToggleExpandEditor}
            aria-pressed={isEditorExpanded}
            aria-label={isEditorExpanded ? 'Show lesson pane' : 'Expand code editor'}
            title={isEditorExpanded ? 'Restore split view' : 'Expand code editor'}
            className={`hidden md:inline-flex items-center gap-1.5 h-7 px-2 text-xs font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              isEditorExpanded
                ? 'bg-[#282221] text-white border-[#E05A2B]/65 hover:bg-[#322826]'
                : 'bg-[#111214] text-[#9CA3AF] border-[#262B35] hover:text-white hover:border-[#3A404F]'
            }`}
          >
            {isEditorExpanded ? (
              <>
                <Columns2 className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
                <span>Show Lesson</span>
              </>
            ) : (
              <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        )}
        <div
          key={sessionKey}
          className="flex items-center gap-2 min-w-0 text-xs overflow-hidden px-1.5 py-0.5 rounded-[4px] border border-transparent animate-flash"
        >
          <span className="font-mono font-medium text-[#ECEEF2] whitespace-nowrap shrink-0">
            src/main.rs
          </span>
          <span aria-hidden="true" className="hidden @[470px]:inline text-[#525866] shrink-0">·</span>
          <span className="hidden @[470px]:inline text-[#9CA3AF] truncate">{activeContextLabel}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          data-testid="format-editor-btn"
          onClick={onFormatClick}
          title="Format Rust code (Shift+Alt+F)"
          aria-label="Format Rust code"
          className={`tactile-surface px-2.5 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
            justFormatted
              ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/45'
              : 'text-[#C4C9D4] hover:text-white bg-[#1E2128] hover:bg-[#272B34] border-[#2E333E]'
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
            className={`tactile-surface px-2.5 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              justRestoredPass
                ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/45'
                : 'text-emerald-300/90 hover:text-emerald-200 bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/35'
            }`}
          >
            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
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
          className={`tactile-surface px-2.5 @[520px]:px-3 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
            justReset
              ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/45'
              : 'text-[#C4C9D4] hover:text-white bg-[#1E2128] hover:bg-[#272B34] border-[#2E333E]'
          }`}
        >
          {justReset ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden @[520px]:inline">{justReset ? 'Restored' : 'Reset'}</span>
        </button>

        <button
          type="button"
          data-testid="run-rustc-btn"
          data-guide-target="run-button"
          onClick={onRun}
          disabled={isRunning}
          className={`px-3 @[460px]:px-4 py-1.5 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F38C63] ${
            deemphasizeRunCta
              ? 'tactile-surface text-[#E5E7EB] hover:text-white bg-[#222630] hover:bg-[#2C313E] border border-[#343A48]'
              : 'tactile-primary text-white bg-[#E05A2B] hover:bg-[#EB6A3D] active:bg-[#D14F22]'
          }`}
        >
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Play className={`w-3.5 h-3.5 fill-current ${deemphasizeRunCta ? 'text-[#E05A2B]' : ''}`} aria-hidden="true" />
          )}
          <span>
            {isRunning ? 'Compiling...' : (<>Run<span className="hidden @[440px]:inline"> with rustc</span></>)}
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

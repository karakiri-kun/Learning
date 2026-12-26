import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import {
  isStaleChunkLoadError,
  tryRecoverStaleChunkReload,
} from '../utils/chunkLoadRecovery.ts';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isStaleChunk: boolean;
  confirmReset: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    isStaleChunk: false,
    confirmReset: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
      isStaleChunk: isStaleChunkLoadError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Workbench ErrorBoundary caught:', error, info.componentStack);
    if (isStaleChunkLoadError(error)) {
      tryRecoverStaleChunkReload();
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetLocalData = () => {
    const isWorkbenchKey = (key: string | null): key is string =>
      Boolean(
        key &&
          (key.startsWith('rbw.') ||
            key.startsWith('rbw_') ||
            key.startsWith('mastery-workbench:'))
      );
    try {
      for (const store of [window.localStorage, window.sessionStorage]) {
        const keysToRemove: string[] = [];
        for (let i = 0; i < store.length; i++) {
          const key = store.key(i);
          if (isWorkbenchKey(key)) keysToRemove.push(key);
        }
        for (const key of keysToRemove) store.removeItem(key);
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full bg-surface-canvas text-ink-primary flex items-center justify-center p-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-lg bg-surface-panel border border-strong p-6 space-y-4 shadow-2xl"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-md bg-red-500/15 border border-red-500/30 text-red-400 shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-ink-primary">
                {this.state.isStaleChunk
                  ? 'Newer version available'
                  : 'Workbench ran into an unexpected error'}
              </h1>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                {this.state.isStaleChunk
                  ? 'A newer version of Mastery Workbench was deployed. Reload to load the latest files.'
                  : 'Your saved lessons and Rust code buffers are stored safely in your browser. Reload to recover, or clear local workbench state if the issue persists.'}
              </p>
            </div>
          </div>

          {!this.state.isStaleChunk && this.state.errorMessage && (
            <div className="p-3 rounded bg-surface-canvas border border-subtle font-mono text-[11px] text-red-300 break-words">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
            {this.state.isStaleChunk ? (
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reload for Latest Version</span>
              </button>
            ) : this.state.confirmReset ? (
              <>
                <button
                  type="button"
                  onClick={() => this.setState({ confirmReset: false })}
                  className="px-3 py-2 text-xs font-medium text-ink-secondary hover:text-white bg-surface-elevated hover:bg-surface-interactive border border-strong rounded-[4px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={this.handleResetLocalData}
                  className="px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-[4px] flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Confirm Clear &amp; Reload</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => this.setState({ confirmReset: true })}
                  className="px-3 py-2 text-xs font-medium text-red-300 hover:text-white bg-red-500/10 hover:bg-red-600/80 border border-red-500/35 rounded-[4px] flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Local Data</span>
                </button>
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reload Workbench</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }
}

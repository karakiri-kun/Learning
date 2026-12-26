import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import {
  isStaleChunkLoadError,
  tryRecoverStaleChunkReload,
} from '../utils/chunkLoadRecovery.ts';

interface PaneErrorBoundaryProps {
  paneName: string;
  children: ReactNode;
}

interface PaneErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  isStaleChunk: boolean;
}

/**
 * Localized pane-level error boundary so an exception in a single lazy chunk,
 * visualizer, or editor sub-pane never tears down the entire workbench shell.
 */
export class PaneErrorBoundary extends Component<
  PaneErrorBoundaryProps,
  PaneErrorBoundaryState
> {
  public state: PaneErrorBoundaryState = {
    hasError: false,
    error: null,
    isStaleChunk: false,
  };

  public static getDerivedStateFromError(error: Error): PaneErrorBoundaryState {
    return {
      hasError: true,
      error,
      isStaleChunk: isStaleChunkLoadError(error),
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[PaneErrorBoundary:${this.props.paneName}]`, error, errorInfo);
    if (isStaleChunkLoadError(error)) {
      tryRecoverStaleChunkReload();
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null, isStaleChunk: false });
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          data-testid={`pane-error-boundary-${this.props.paneName.toLowerCase().replace(/\s+/g, '-')}`}
          className="h-full w-full flex flex-col items-center justify-center p-6 bg-surface-panel text-center"
        >
          <div className="max-w-sm space-y-3 p-4 rounded-lg bg-surface-elevated border border-strong">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {this.state.isStaleChunk
                  ? 'Newer version available'
                  : `${this.props.paneName} encountered an issue`}
              </span>
            </div>
            {this.state.isStaleChunk ? (
              <p className="text-xs text-ink-muted leading-relaxed">
                A newer version of Mastery Workbench was deployed. Reload to load the latest files.
              </p>
            ) : (
              <p className="text-xs text-ink-muted font-mono break-words">
                {this.state.error?.message || 'Unexpected rendering error in this pane.'}
              </p>
            )}
            {this.state.isStaleChunk ? (
              <button
                type="button"
                onClick={this.handleReload}
                className="min-h-8 px-3 py-1.5 rounded-md bg-[var(--course-accent)] hover:brightness-110 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reload for Latest Version</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={this.handleRetry}
                className="min-h-8 px-3 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry Pane</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

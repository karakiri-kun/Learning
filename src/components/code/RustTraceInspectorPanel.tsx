import { memo, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, X } from 'lucide-react';
import { analyzeRustVariableTrace, type RustTraceStep } from '../../utils/rust/rustTraceAnalyzer';

export interface RustTraceInspectorPanelProps {
  code: string;
  onJumpToLine?: (line: number) => void;
  onClose?: () => void;
}

function getActionBadge(step: RustTraceStep): { label: string; className: string } {
  if (step.kind === 'shadow') {
    return {
      label: 'shadow',
      className: 'bg-tone-ok/15 text-tone-ok border-tone-ok/35',
    };
  }
  if (step.kind === 'mutate') {
    return {
      label: 'mut =',
      className: 'bg-tone-warn/15 text-tone-warn border-tone-warn/35',
    };
  }
  if (step.mutable) {
    return {
      label: 'let mut',
      className: 'bg-tone-warn/15 text-tone-warn border-tone-warn/35',
    };
  }
  return {
    label: 'let',
    className: 'bg-tone-info/15 text-tone-info border-tone-info/35',
  };
}

export const RustTraceInspectorPanel = memo(function RustTraceInspectorPanel({
  code,
  onJumpToLine,
  onClose,
}: RustTraceInspectorPanelProps) {
  const steps = useMemo(() => analyzeRustVariableTrace(code), [code]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const activeIndex = steps.length === 0 ? 0 : Math.min(selectedIndex, steps.length - 1);

  const selectStep = (index: number) => {
    const clamped = Math.max(0, Math.min(index, steps.length - 1));
    setSelectedIndex(clamped);
    const target = steps[clamped];
    if (target) {
      onJumpToLine?.(target.line);
    }
  };

  return (
    <section
      aria-label="Rust Variable and Bit-State Trace Inspector"
      data-testid="rust-trace-inspector-panel"
      className="rounded-md bg-surface-elevated border border-strong overflow-hidden"
    >
      {/* Header & Step Controls */}
      <div className="px-3 py-2 border-b border-subtle bg-surface-panel flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-3.5 h-3.5 text-tone-info shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-ink-primary whitespace-nowrap">
            Step Trace
          </span>
          {steps.length > 0 && (
            <span
              data-testid="rust-trace-step-counter"
              className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap"
            >
              Step {activeIndex + 1} of {steps.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {steps.length > 0 && (
            <>
              <button
                type="button"
                data-testid="rust-trace-prev-btn"
                onClick={() => selectStep(activeIndex - 1)}
                disabled={activeIndex <= 0}
                className="tactile-surface min-h-7 px-2 py-1 text-xs font-medium text-ink-secondary hover:text-ink-primary bg-surface-interactive disabled:opacity-40 border border-strong rounded inline-flex items-center gap-1 whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                data-testid="rust-trace-next-btn"
                onClick={() => selectStep(activeIndex + 1)}
                disabled={activeIndex >= steps.length - 1}
                className="tactile-surface min-h-7 px-2 py-1 text-xs font-medium text-ink-secondary hover:text-ink-primary bg-surface-interactive disabled:opacity-40 border border-strong rounded inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          )}
          {onClose && (
            <button
              type="button"
              data-testid="rust-trace-close-btn"
              onClick={onClose}
              aria-label="Close Step Trace inspector"
              className="min-h-7 px-1.5 py-1 text-xs text-ink-muted hover:text-ink-primary hover:bg-surface-interactive rounded inline-flex items-center"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      {steps.length === 0 ? (
        <div
          data-testid="rust-trace-empty-state"
          className="px-3.5 py-4 text-xs text-ink-muted leading-relaxed"
        >
          No <code className="font-mono text-ink-secondary">let</code> bindings detected in the
          current snippet yet. Add a variable binding to inspect state transitions and bit layouts.
        </div>
      ) : (
        <div className="p-2 space-y-1.5 max-h-60 overflow-y-auto" role="list">
          {steps.map((step, idx) => {
            const isSelected = idx === activeIndex;
            const badge = getActionBadge(step);
            return (
              <button
                key={`${step.stepIndex}-${step.line}-${step.name}`}
                type="button"
                role="listitem"
                aria-current={isSelected ? 'step' : undefined}
                data-testid="rust-trace-step-row"
                onClick={() => selectStep(idx)}
                className={`w-full text-left px-2.5 py-2 rounded border transition-colors flex items-center justify-between gap-2 flex-wrap ${
                  isSelected
                    ? 'bg-surface-interactive border-strong text-ink-primary'
                    : 'bg-surface-panel border-subtle text-ink-secondary hover:bg-surface-overlay'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="font-mono text-xs tabular-nums text-ink-muted bg-surface-overlay border border-subtle rounded px-1.5 py-0.5 shrink-0">
                    L{step.line}
                  </span>
                  <span
                    className={`font-mono text-xs font-medium border rounded px-1.5 py-0.5 shrink-0 ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                  <span className="font-mono text-xs font-semibold text-ink-primary">
                    {step.name}
                  </span>
                  <span className="font-mono text-xs text-ink-muted bg-surface-overlay rounded px-1.5 py-0.5">
                    {step.typeLabel}
                  </span>
                  <span className="font-mono text-xs text-tone-ok break-all">
                    = {step.evaluatedValue}
                  </span>
                </div>

                {step.bitPreview && (
                  <span className="font-mono text-xs tabular-nums text-tone-info bg-surface-overlay border border-subtle rounded px-1.5 py-0.5 shrink-0">
                    {step.bitPreview}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
});

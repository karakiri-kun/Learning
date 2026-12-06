import { memo, useMemo, useState } from 'react';
import { ArrowUpRight, Calculator, ChevronDown, Trash2 } from 'lucide-react';
import { evaluateMathExpression, formatEvalNumber } from '../../utils/math/safeMathEvaluator';

interface MathScratchpadPaneProps {
  onUseResult?: (valueText: string) => void;
  onCollapse?: () => void;
}

interface HistoryEntry {
  id: number;
  expr: string;
  result: string;
}

const QUICK_EXAMPLES: ReadonlyArray<{ label: string; expr: string }> = [
  { label: 'C(2000,2)', expr: 'comb(2000, 2)' },
  { label: 'e⁻²·⁴', expr: 'exp(-2.4)' },
  { label: '1 − Φ(2)', expr: '1 - phi(2)' },
  { label: 'Erlang(6,3,0.5)', expr: 'erlang_cdf(6, 3, 0.5)' },
  { label: '√230.4', expr: 'sqrt(230.4)' },
];

export const MathScratchpadPane = memo(function MathScratchpadPane({
  onUseResult,
  onCollapse,
}: MathScratchpadPaneProps) {
  const [expr, setExpr] = useState('');
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const liveOutcome = useMemo(() => {
    if (!expr.trim()) return null;
    return evaluateMathExpression(expr);
  }, [expr]);

  const handleCommit = () => {
    if (!expr.trim() || !liveOutcome || !liveOutcome.ok) return;
    const formatted = formatEvalNumber(liveOutcome.value);
    setHistory((prev) => [{ id: Date.now(), expr: expr.trim(), result: formatted }, ...prev].slice(0, 8));
  };

  return (
    <section
      aria-label="Scientific Math Scratchpad"
      data-testid="math-scratchpad"
      className="h-full flex flex-col bg-[var(--surface-panel)] border-t border-white/[0.08] min-h-0 overflow-hidden"
    >
      <div className="h-9 px-4 border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs font-medium text-[#D1D5DB] min-w-0">
          <Calculator
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: 'var(--course-accent)' }}
            aria-hidden="true"
          />
          <span className="shrink-0">Math Scratchpad</span>
          <span className="hidden lg:inline text-[11px] font-mono text-[#70788A] truncate">
            · comb(n,k) · perm(n,k) · exp(x) · ln(x) · phi(z) · poisson(k,λ) · binom(k,n,p)
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              aria-label="Clear scratchpad history"
              className="text-[11px] text-[var(--text-muted)] hover:text-[#ECEEF2] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
          {onCollapse && (
            <button
              type="button"
              data-testid="collapse-math-scratchpad-btn"
              onClick={onCollapse}
              aria-label="Collapse Math Scratchpad"
              className="text-[11px] text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Hide</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCommit();
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor="math-scratchpad-input" className="sr-only">
            Math expression
          </label>
          <input
            id="math-scratchpad-input"
            data-testid="math-scratchpad-input"
            type="text"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="Try: comb(2000,2)*0.0012^2*0.9988^1998  or  0.0099/0.0594"
            className="flex-1 min-w-0 px-3 py-2 rounded-md bg-[#1A1D24] border border-[#2D323E] text-xs font-mono text-[#F3F4F6] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={!liveOutcome?.ok}
            className="px-3 py-2 rounded-md text-xs font-medium bg-[#222630] hover:bg-[#2C313E] text-[#ECEEF2] border border-[#323745] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            Save
          </button>
        </form>

        {/* Live Result Readout */}
        {liveOutcome && (
          <div
            data-testid="math-scratchpad-result"
            className={`px-3 py-2 rounded-md border text-xs font-mono tabular-nums flex items-center justify-between gap-2 ${
              liveOutcome.ok
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                : 'bg-[#1D1A1A] border-amber-500/30 text-amber-300'
            }`}
          >
            <span className="truncate">
              {liveOutcome.ok
                ? liveOutcome.value >= 0 && liveOutcome.value <= 1
                  ? `= ${formatEvalNumber(liveOutcome.value)}  (${(liveOutcome.value * 100).toFixed(2)}%)`
                  : `= ${formatEvalNumber(liveOutcome.value)}`
                : liveOutcome.error}
            </span>
            {liveOutcome.ok && onUseResult && (
              <button
                type="button"
                data-testid="scratchpad-use-result-btn"
                onClick={() => onUseResult(formatEvalNumber(liveOutcome.value))}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 text-[11px] font-sans font-medium whitespace-nowrap shrink-0"
              >
                <span>Use in Answer</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Preset Quick Functions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {QUICK_EXAMPLES.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setExpr(item.expr)}
              className="px-2 py-1 rounded bg-[#1B1E26] hover:bg-[#242834] border border-[#2B303C] text-[11px] font-mono text-[#B4BCC9] hover:text-white transition-colors whitespace-nowrap"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Saved Scratchpad History */}
        {history.length > 0 && (
          <div className="space-y-1 pt-1 border-t border-[#222630]">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#9CA3AF]"
              >
                <button
                  type="button"
                  onClick={() => setExpr(item.expr)}
                  className="truncate hover:text-white text-left"
                >
                  {item.expr}
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-emerald-300">= {item.result}</span>
                  {onUseResult && (
                    <button
                      type="button"
                      onClick={() => onUseResult(item.result)}
                      className="text-[11px] text-[#9CA3AF] hover:text-white underline"
                    >
                      Use
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
});

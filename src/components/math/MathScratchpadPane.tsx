import { memo, useMemo, useState } from 'react';
import { ArrowUpRight, Calculator, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import type { MathCourseId } from '../../data/courses/mathCourses';
import { evaluateComplexExpression, formatComplexNumber } from '../../utils/math/complexMathEvaluator';
import { evaluateMathExpression, formatEvalNumber } from '../../utils/math/safeMathEvaluator';

interface MathScratchpadPaneProps {
  courseId?: MathCourseId;
  onUseResult?: (valueText: string) => void;
  onCollapse?: () => void;
}

interface HistoryEntry {
  id: number;
  expr: string;
  result: string;
}

const PROBABILITY_EXAMPLES: ReadonlyArray<{ label: string; expr: string }> = [
  { label: 'comb(n,k)', expr: 'comb(2000, 2)' },
  { label: 'binom(k,n,p)', expr: 'binom(2, 5, 0.3)' },
  { label: 'poisson(k,λ)', expr: 'poisson(2, 3)' },
  { label: 'geom(k,p)', expr: 'geom(3, 0.25)' },
  { label: 'qfunc(z)', expr: 'qfunc(2)' },
  { label: 'invphi(p)', expr: 'invphi(0.95)' },
  { label: 'erlang_cdf(x,k,λ)', expr: 'erlang_cdf(6, 3, 0.5)' },
];

const SIGNALS_EXAMPLES: ReadonlyArray<{ label: string; expr: string }> = [
  { label: 'cosh(2)cos(1)', expr: 'cosh(2)*cos(1)' },
  { label: '−3 dB', expr: 'db(1/sqrt(2))' },
  { label: 'sinc(π/2)', expr: 'sinc(pi/2)' },
  { label: '|3+4j|', expr: 'cabs(3, 4)' },
  { label: '4e⁻ʲπ/²', expr: '4*exp(-j*pi/2)' },
];

function looksComplexExpression(expr: string): boolean {
  if (expr.includes('∠') || expr.includes('<')) return true;
  // Strip known real function names/constants containing i or j before testing for standalone imaginary unit
  const stripped = expr.replace(
    /\b(?:pi|sin|asin|sinh|sinc|sinc_norm|binom|binomial|poisson|phi|phi_inv|invphi|norminv|ceil|factorial)\b/gi,
    ''
  );
  return /(?:^|[^a-zA-Z_])[ij](?![a-zA-Z_])|\d[ij](?![a-zA-Z_])/i.test(stripped);
}

export const MathScratchpadPane = memo(function MathScratchpadPane({
  courseId = 'probability',
  onUseResult,
  onCollapse,
}: MathScratchpadPaneProps) {
  const isSignals = courseId === 'signals-systems';
  const [expr, setExpr] = useState('');
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const liveResult = useMemo(() => {
    const trimmed = expr.trim();
    if (!trimmed) return null;
    if (looksComplexExpression(trimmed)) {
      const cRes = evaluateComplexExpression(trimmed);
      if (!cRes.ok) return { ok: false as const, error: cRes.error };
      const rect = formatComplexNumber(cRes.re, cRes.im);
      const mag = formatEvalNumber(Math.hypot(cRes.re, cRes.im));
      const deg = formatEvalNumber((Math.atan2(cRes.im, cRes.re) * 180) / Math.PI);
      return {
        ok: true as const,
        valueText: rect,
        displayLine: `= ${rect}  (|z| = ${mag}, ∠${deg}°)`,
      };
    }
    const rRes = evaluateMathExpression(trimmed);
    if (!rRes.ok) return { ok: false as const, error: rRes.error };
    const formatted = formatEvalNumber(rRes.value);
    const showPct = !isSignals && rRes.value >= 0 && rRes.value <= 1;
    return {
      ok: true as const,
      valueText: formatted,
      displayLine: showPct ? `= ${formatted}  (${(rRes.value * 100).toFixed(2)}%)` : `= ${formatted}`,
    };
  }, [expr, isSignals]);

  const handleCommit = () => {
    if (!expr.trim() || !liveResult || !liveResult.ok) return;
    setHistory((prev) => [{ id: Date.now(), expr: expr.trim(), result: liveResult.valueText }, ...prev].slice(0, 8));
  };

  const quickExamples = isSignals ? SIGNALS_EXAMPLES : PROBABILITY_EXAMPLES;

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
            {isSignals
              ? '· sin · cos · cosh · sinc · db(x) · log2 · cabs · carg · 8 - 4j · 5∠45°'
              : '· comb(n,k) · n! · exp · ln · phi(z) · phi_inv(p) · poisson · binom · geom'}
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
            placeholder={
              isSignals
                ? 'Try: db(1/sqrt(2))  or  4*exp(-j*pi/2)  or  (2*1024)/log2(1024)'
                : 'Try: comb(2000,2)*0.0012^2*0.9988^1998  or  phi_inv(0.975)  or  5!'
            }
            className="flex-1 min-w-0 px-3 py-2 rounded-md bg-[#1A1D24] border border-[#2D323E] text-xs font-mono text-[#F3F4F6] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--course-accent)]"
          />
          <button
            type="submit"
            disabled={!liveResult?.ok}
            className="px-3 py-2 rounded-md text-xs font-medium bg-[#222630] hover:bg-[#2C313E] text-[#ECEEF2] border border-[#323745] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            Save
          </button>
        </form>

        {/* Live Result Readout */}
        {liveResult && (
          <div
            data-testid="math-scratchpad-result"
            className={`px-3 py-2 rounded-md border text-xs font-mono tabular-nums flex items-center justify-between gap-2 ${
              liveResult.ok
                ? 'bg-white/[0.04] border-white/[0.14] text-[#F3F4F6]'
                : 'bg-[#1D1A1A] border-amber-500/30 text-amber-300'
            }`}
          >
            <span className="truncate">
              {liveResult.ok ? liveResult.displayLine : liveResult.error}
            </span>
            {liveResult.ok && onUseResult && (
              <button
                type="button"
                data-testid="scratchpad-use-result-btn"
                onClick={() => onUseResult(liveResult.valueText)}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--course-accent) 22%, transparent)',
                  color: '#F8FAFC',
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded hover:brightness-110 text-[11px] font-sans font-medium whitespace-nowrap shrink-0"
              >
                <span>Use in Answer</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Preset Quick Functions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {quickExamples.map((item) => (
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
                  <span style={{ color: 'var(--course-accent)' }}>= {item.result}</span>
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

export const MathDesktopScratchpadDock = memo(function MathDesktopScratchpadDock({
  courseId,
  isSignals,
  isOpen,
  onOpen,
  onCollapse,
  onUseResult,
}: {
  courseId: MathCourseId;
  isSignals: boolean;
  isOpen: boolean;
  onOpen: () => void;
  onCollapse: () => void;
  onUseResult: (text: string) => void;
}) {
  if (!isOpen) {
    return (
      <button
        type="button"
        data-testid="toggle-math-scratchpad-btn"
        onClick={onOpen}
        className="h-9 px-4 border-t border-[var(--border-subtle)] bg-[var(--surface-panel)] hover:bg-[var(--surface-elevated)] flex items-center justify-between gap-3 text-xs text-[var(--text-muted)] hover:text-white transition-colors shrink-0"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calculator className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
          <span className="font-medium text-[var(--text-secondary)]">Math Scratchpad</span>
          <span className="hidden lg:inline font-mono text-xs text-[var(--text-muted)] truncate">
            {isSignals ? 'sin, cos, cosh, sinc, db, cabs, carg, 8 - 4j, 5∠45°' : 'comb, n!, phi, qfunc, invphi, poisson, binom, geom'}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-medium shrink-0">
          <span>Open Calculator</span>
          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      </button>
    );
  }
  return (
    <div className="h-[240px] max-h-[40%] shrink-0 overflow-hidden">
      <MathScratchpadPane courseId={courseId} onCollapse={onCollapse} onUseResult={onUseResult} />
    </div>
  );
});

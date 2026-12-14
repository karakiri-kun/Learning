import { memo, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, Grid3X3 } from 'lucide-react';
import type { MathCourseId } from '../../../data/courses/mathCourses';
import {
  applyMathEdit,
  handleMathInputKeyDown,
  type MathEditOutcome,
  type MathEditSpec,
} from '../../../utils/math/mathInputEditor';
import {
  evaluateScratchSheet,
  type ScratchCalcLineResult,
} from '../../../utils/math/scratch/scratchCalcEngine';
import { getCourseCalcConfig } from './scratchCalcCourses';
import { ScratchCalcKeypad } from './ScratchCalcKeypad';

interface ScratchCalculatorTabProps {
  courseId: MathCourseId;
  calcText: string;
  onChangeCalcText: (next: string) => void;
  onUseResult?: (formatted: string) => void;
}

export const ScratchCalculatorTab = memo(function ScratchCalculatorTab({
  courseId,
  calcText,
  onChangeCalcText,
  onUseResult,
}: ScratchCalculatorTabProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showKeypad, setShowKeypad] = useState(true);
  const [shiftActive, setShiftActive] = useState(false);
  const [copiedLine, setCopiedLine] = useState<number | null>(null);

  const config = useMemo(() => getCourseCalcConfig(courseId), [courseId]);
  const lines = useMemo(
    () => evaluateScratchSheet(calcText, { courseId }),
    [calcText, courseId]
  );

  const hasContent = calcText.trim().length > 0;
  const lastOkLine: ScratchCalcLineResult | undefined = useMemo(() => {
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      if (lines[i].status === 'ok') return lines[i];
    }
    return undefined;
  }, [lines]);

  const lastErrorLine: ScratchCalcLineResult | undefined = useMemo(() => {
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      if (lines[i].status === 'error') return lines[i];
    }
    return undefined;
  }, [lines]);

  const applyOutcome = (outcome: MathEditOutcome) => {
    onChangeCalcText(outcome.value);
    const el = textareaRef.current;
    if (!el) return;
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(outcome.nextStart, outcome.nextEnd);
    });
  };

  const handleKeypadEdit = (spec: MathEditSpec, consumeShift = false) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? calcText.length;
    const end = el?.selectionEnd ?? calcText.length;
    applyOutcome(applyMathEdit(calcText, start, end, spec));
    if (consumeShift) setShiftActive(false);
  };

  const handleUseLine = (line: ScratchCalcLineResult) => {
    if (!line.pasteValue) return;
    onUseResult?.(line.pasteValue);
    setCopiedLine(line.lineNumber);
    window.setTimeout(() => setCopiedLine(null), 1200);
  };

  const handleInsertSnippet = (code: string) => {
    onChangeCalcText(calcText.trim() ? `${calcText.trimEnd()}\n${code}` : code);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Live Calculator Display */}
      <div className="px-3 sm:px-3.5 py-1.5 sm:py-2.5 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)] flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex-1">
          {lastOkLine ? (
            <div className="flex items-baseline gap-2 min-w-0">
              <span
                data-testid="scratch-calc-readout"
                className="text-base sm:text-lg font-mono tabular-nums font-semibold text-emerald-300 truncate"
              >
                = {lastOkLine.displayValue}
              </span>
              {lastOkLine.secondaryDisplay && (
                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] truncate">
                  {lastOkLine.secondaryDisplay}
                </span>
              )}
            </div>
          ) : hasContent && lastErrorLine ? (
            <span className="text-xs font-mono text-amber-300 block truncate">
              {lastErrorLine.error}
            </span>
          ) : (
            <span
              data-testid="scratch-calc-readout"
              className="text-sm font-mono tabular-nums text-[var(--text-muted)]"
            >
              0 · Ready
            </span>
          )}
        </div>

        <button
          type="button"
          data-testid="toggle-calc-keypad-btn"
          aria-pressed={showKeypad}
          onClick={() => setShowKeypad((v) => !v)}
          className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 border transition-colors shrink-0 ${
            showKeypad
              ? 'bg-white/[0.1] border-[var(--border-strong)] text-white'
              : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
          }`}
        >
          <Grid3X3 className="w-3 h-3" aria-hidden="true" />
          <span>Keypad</span>
        </button>
      </div>

      {/* Course Preset Functions */}
      <div className="px-3 sm:px-3.5 py-1 sm:py-1.5 border-b border-[var(--border-subtle)] flex items-center gap-1 sm:gap-1.5 overflow-x-auto sm:flex-wrap shrink-0 bg-black/15">
        {config.snippets.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => handleInsertSnippet(s.code)}
            className="px-2 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.1] border border-[var(--border-subtle)] text-[10.5px] font-mono text-[var(--text-secondary)] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            + {s.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">
        {/* Multi-Line Expression Tape + Live Answers */}
        <div className="flex-1 min-h-[68px] sm:min-h-[110px] grid grid-cols-12 overflow-hidden bg-[var(--surface-canvas)]/70">
          <div className="col-span-7 flex flex-col min-h-0 border-r border-[var(--border-subtle)]">
            <textarea
              ref={textareaRef}
              data-testid="math-scratchpad-input"
              value={calcText}
              onChange={(e) => onChangeCalcText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'F2') {
                  e.preventDefault();
                  setShiftActive((v) => !v);
                  return;
                }
                handleMathInputKeyDown(e, calcText, applyOutcome);
              }}
              spellCheck={false}
              placeholder={config.placeholder}
              className="flex-1 w-full resize-none bg-transparent p-2.5 sm:p-3 text-xs font-mono leading-5 sm:leading-6 text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 focus:outline-none overflow-y-auto"
            />
          </div>

        <div
          data-testid="math-scratchpad-result"
          className="col-span-5 flex flex-col min-h-0 overflow-y-auto p-2 space-y-1 bg-black/20"
        >
          {!hasContent ? (
            <div className="h-full flex items-center justify-center px-2 text-center text-[11px] font-mono text-[var(--text-muted)]/55">
              Live answers appear here
            </div>
          ) : (
            lines.map((line) => (
              <div
                key={line.lineNumber}
                className="min-h-6 px-1.5 rounded flex items-center justify-between gap-1 text-[11.5px] font-mono tabular-nums"
              >
                <span className="text-[10px] text-[var(--text-muted)]/55 select-none shrink-0">
                  ${line.lineNumber}
                </span>
                {line.status === 'ok' ? (
                  <button
                    type="button"
                    onClick={() => handleUseLine(line)}
                    title={
                      line.secondaryDisplay
                        ? `${line.displayValue} (${line.secondaryDisplay}) — Click to use in answer`
                        : `${line.displayValue} — Click to use in answer`
                    }
                    className="flex-1 min-w-0 text-right truncate text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/10 rounded px-1 transition-colors"
                  >
                    {copiedLine === line.lineNumber ? (
                      <span className="inline-flex items-center gap-0.5 text-emerald-200">
                        <Check className="w-3 h-3" /> Sent
                      </span>
                    ) : (
                      <span>{line.displayValue}</span>
                    )}
                  </button>
                ) : line.status === 'error' ? (
                  <span
                    title={line.error}
                    className="flex-1 min-w-0 text-right truncate text-[10.5px] text-amber-300/85"
                  >
                    {line.error?.replace(/\.$/, '') ?? 'Syntax error'}
                  </span>
                ) : (
                  <span className="flex-1 text-right text-[var(--text-muted)]/30">—</span>
                )}
              </div>
            ))
          )}
        </div>
      </div>

        {/* Tactile Dual-Layer [2nd] Scientific Keypad */}
        {showKeypad && (
          <ScratchCalcKeypad
            domainKeys={config.domainKeys}
            shiftActive={shiftActive}
            onToggleShift={() => setShiftActive((v) => !v)}
            onEdit={handleKeypadEdit}
          />
        )}
      </div>

      {/* Footer: Auto-save status + Use in Answer */}
      <div className="px-3 sm:px-3.5 py-1.5 sm:py-2 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] font-mono text-[var(--text-muted)] truncate">
          Auto-saved · vars, ans, $1
        </span>
        {onUseResult && (
          <button
            type="button"
            data-testid="scratchpad-use-result-btn"
            disabled={!lastOkLine?.pasteValue}
            onClick={() => lastOkLine && handleUseLine(lastOkLine)}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="px-2.5 py-1 rounded text-[11px] font-semibold hover:brightness-110 disabled:opacity-40 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Use in Answer</span>
            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
});

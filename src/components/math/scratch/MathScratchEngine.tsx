import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Calculator, Check, FileText, GitBranch, Table2, Trash2, X } from 'lucide-react';
import type { MathCourseId } from '../../../data/courses/mathCourses';
import {
  evaluateScratchSheet,
  type ScratchCalcLineResult,
} from '../../../utils/math/scratch/scratchCalcEngine';
import { loadScratchDoc, saveScratchDoc } from '../../../utils/math/scratch/scratchStorage';
import { ScratchDiagramsLab } from './ScratchDiagramsLab';
import { ScratchLatexNotepad } from './ScratchLatexNotepad';
import { ScratchTablesLab } from './ScratchTablesLab';

export type ScratchEngineTab = 'calc' | 'notepad' | 'tables' | 'diagrams';

interface MathScratchEngineProps {
  courseId?: MathCourseId;
  activeItemId?: string;
  noHintsMode?: boolean;
  onCollapse?: () => void;
  onUseResult?: (formatted: string) => void;
}

const PROB_SNIPPETS = [
  { label: 'Binom CDF', code: 'p = 0.25\nbinom_cdf(2, 5, p)' },
  { label: 'Poisson CDF', code: 'lam = 4\npoisson_cdf(3, lam)' },
  { label: 'Bayes', code: 'pA = 0.01\npBA = 0.95\npB = pA*pBA + (1-pA)*0.05\n(pA*pBA) / pB' },
  { label: 'Normal Q', code: 'z = (110 - 100) / 5\nqfunc(z)' },
] as const;

const SIGNALS_SNIPPETS = [
  { label: 'Phasor Sum', code: 'z1 = 5∠45°\nz2 = 3∠-30°\nz1 + z2' },
  { label: 'Filter dB/∠', code: 'H = 1 / (1 + 2j)\ndb(H)\nphase_deg(H)' },
  { label: 'Alias f₀', code: 'alias(700, 1000)' },
  { label: 'Twiddle W', code: 'twiddle(4, 1)' },
] as const;

export const MathScratchEngine = memo(function MathScratchEngine({
  courseId = 'probability',
  activeItemId,
  noHintsMode = false,
  onCollapse,
  onUseResult,
}: MathScratchEngineProps) {
  const isProbability = courseId === 'probability';
  const [activeTab, setActiveTab] = useState<ScratchEngineTab>('calc');
  const [scope, setScope] = useState<'problem' | 'global'>(() =>
    activeItemId ? 'problem' : 'global'
  );
  const storageItemId = scope === 'problem' && activeItemId ? activeItemId : null;

  const [calcText, setCalcText] = useState<string>(
    () => loadScratchDoc(courseId, storageItemId).calcText
  );
  const [notesText, setNotesText] = useState<string>(
    () => loadScratchDoc(courseId, storageItemId).notesText ?? ''
  );
  const [copiedLine, setCopiedLine] = useState<number | null>(null);
  const latestRef = useRef({ calcText, notesText });
  latestRef.current = { calcText, notesText };
  const latestKeyRef = useRef({ courseId, storageItemId });

  // Reload persisted sheet whenever course, problem, or scope changes
  useEffect(() => {
    latestKeyRef.current = { courseId, storageItemId };
    const doc = loadScratchDoc(courseId, storageItemId);
    setCalcText(doc.calcText);
    setNotesText(doc.notesText ?? '');
  }, [courseId, storageItemId]);

  // Debounced auto-save + guaranteed flush on unmount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveScratchDoc(courseId, storageItemId, { calcText, notesText });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [calcText, notesText, courseId, storageItemId]);

  useEffect(() => {
    return () => {
      saveScratchDoc(latestKeyRef.current.courseId, latestKeyRef.current.storageItemId, {
        calcText: latestRef.current.calcText,
        notesText: latestRef.current.notesText,
      });
    };
  }, []);

  const lines = useMemo(
    () => evaluateScratchSheet(calcText, { isProbability }),
    [calcText, isProbability]
  );

  const lastOkLine: ScratchCalcLineResult | undefined = useMemo(() => {
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      if (lines[i].status === 'ok') return lines[i];
    }
    return undefined;
  }, [lines]);

  const handleInsertSnippet = (code: string) => {
    setCalcText((prev) => (prev.trim() ? `${prev.trimEnd()}\n${code}` : code));
  };

  const handleUseLine = (line: ScratchCalcLineResult) => {
    if (!line.pasteValue) return;
    onUseResult?.(line.pasteValue);
    setCopiedLine(line.lineNumber);
    window.setTimeout(() => setCopiedLine(null), 1200);
  };

  const snippets = isProbability ? PROB_SNIPPETS : SIGNALS_SNIPPETS;

  return (
    <section
      data-testid="math-scratchpad"
      aria-label="Multi-Line Math Scratch Engine"
      className="h-full flex flex-col bg-[var(--surface-panel)] text-[var(--text-primary)] min-h-0"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Calculator className="w-4 h-4 shrink-0" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
          <span className="text-xs font-semibold truncate">Math Scratch Engine</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {activeItemId && (
            <div className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[10px] font-mono">
              <button
                type="button"
                data-testid="scratch-scope-problem"
                onClick={() => setScope('problem')}
                className={`px-2 py-0.5 rounded ${
                  scope === 'problem'
                    ? 'bg-white/[0.14] text-white font-semibold'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                Problem
              </button>
              <button
                type="button"
                data-testid="scratch-scope-global"
                onClick={() => setScope('global')}
                className={`px-2 py-0.5 rounded ${
                  scope === 'global'
                    ? 'bg-white/[0.14] text-white font-semibold'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                Global
              </button>
            </div>
          )}
          {(activeTab === 'calc' ? calcText.trim() : notesText.trim()) && (
            <button
              type="button"
              onClick={() => (activeTab === 'calc' ? setCalcText('') : setNotesText(''))}
              title="Clear active tab"
              aria-label="Clear scratch sheet"
              className="p-1 rounded text-[var(--text-muted)] hover:text-rose-300 hover:bg-white/[0.06]"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title="Close scratchpad (work is auto-saved)"
              aria-label="Close scratchpad"
              className="p-1 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Tab Bar */}
      <div
        role="tablist"
        aria-label="Scratch Engine Modes"
        className="px-3.5 py-1.5 border-b border-[var(--border-subtle)] flex items-center gap-1 shrink-0 bg-black/10"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'calc'}
          data-testid="scratch-tab-calc"
          onClick={() => setActiveTab('calc')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'calc'
              ? 'bg-white/[0.12] text-white'
              : 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Calculator className="w-3 h-3" aria-hidden="true" />
          <span>Calc</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'notepad'}
          data-testid="scratch-tab-notepad"
          onClick={() => setActiveTab('notepad')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'notepad'
              ? 'bg-white/[0.12] text-white'
              : 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <FileText className="w-3 h-3" aria-hidden="true" />
          <span>Notepad</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tables'}
          data-testid="scratch-tab-tables"
          onClick={() => setActiveTab('tables')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'tables'
              ? 'bg-white/[0.12] text-white'
              : 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Table2 className="w-3 h-3" aria-hidden="true" />
          <span>Tables</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'diagrams'}
          data-testid="scratch-tab-diagrams"
          onClick={() => setActiveTab('diagrams')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'diagrams'
              ? 'bg-white/[0.12] text-white'
              : 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <GitBranch className="w-3 h-3" aria-hidden="true" />
          <span>Diagrams</span>
        </button>
      </div>

      {activeTab === 'notepad' ? (
        <ScratchLatexNotepad
          courseId={courseId}
          notesText={notesText}
          noHintsMode={noHintsMode}
          onChangeNotes={setNotesText}
        />
      ) : activeTab === 'tables' ? (
        <ScratchTablesLab courseId={courseId} onUseResult={onUseResult} />
      ) : activeTab === 'diagrams' ? (
        <ScratchDiagramsLab courseId={courseId} onUseResult={onUseResult} />
      ) : (
        <>
          {/* Quick Template Chips */}
      <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1.5 flex-wrap shrink-0 bg-black/15">
        {snippets.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => handleInsertSnippet(s.code)}
            className="px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.11] border border-[var(--border-subtle)] text-[10.5px] font-mono text-[var(--text-secondary)] hover:text-white transition-colors"
          >
            + {s.label}
          </button>
        ))}
      </div>

      {/* Soulver-Style Multi-Line Editor + Live Results Rail */}
      <div className="flex-1 min-h-0 grid grid-cols-12 overflow-hidden">
        <div className="col-span-7 flex flex-col min-h-0 border-r border-[var(--border-subtle)] bg-[var(--surface-canvas)]">
          <textarea
            data-testid="math-scratchpad-input"
            value={calcText}
            onChange={(e) => setCalcText(e.target.value)}
            spellCheck={false}
            placeholder={
              isProbability
                ? 'p = 0.25\nq = 1 - p\nbinom_cdf(2, 5, p)\n# Use ans or $1, $2…'
                : 'z1 = 5∠45°\nz2 = 3∠-30°\nz1 + z2\n# Use ans or $1, $2…'
            }
            className="flex-1 w-full resize-none bg-transparent p-3 text-xs font-mono leading-6 text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none overflow-y-auto"
          />
        </div>

        <div
          data-testid="math-scratchpad-result"
          className="col-span-5 flex flex-col min-h-0 overflow-y-auto p-2 space-y-1 bg-black/20"
        >
          {lines.map((line) => (
            <div
              key={line.lineNumber}
              className="min-h-6 px-1.5 rounded flex items-center justify-between gap-1 text-[11.5px] font-mono"
            >
              <span className="text-[10px] text-[var(--text-muted)]/60 select-none shrink-0">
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
                    <span>
                      {line.displayValue}
                      {line.secondaryDisplay && (
                        <span className="text-[10px] text-[var(--text-muted)] ml-1">
                          ({line.secondaryDisplay})
                        </span>
                      )}
                    </span>
                  )}
                </button>
              ) : line.status === 'error' ? (
                <span title={line.error} className="flex-1 min-w-0 text-right truncate text-[10.5px] text-amber-300/80">
                  err
                </span>
              ) : (
                <span className="flex-1 text-right text-[var(--text-muted)]/30">—</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Footer: Latest Result + Use in Answer */}
      <div className="px-3.5 py-2 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 text-xs font-mono truncate">
          {lastOkLine ? (
            <span className="text-emerald-300 font-semibold">
              = {lastOkLine.displayValue}
              {lastOkLine.secondaryDisplay && (
                <span className="text-[11px] font-normal text-[var(--text-muted)] ml-1.5">
                  {lastOkLine.secondaryDisplay}
                </span>
              )}
            </span>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">Auto-saved · vars, ans, $1</span>
          )}
        </div>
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
        </>
      )}
    </section>
  );
});

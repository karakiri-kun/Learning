import { memo, useEffect, useRef, useState } from 'react';
import { Calculator, FileText, GitBranch, Table2, Trash2, X } from 'lucide-react';
import type { MathCourseId } from '../../../data/courses/mathCourses';
import { loadScratchDoc, saveScratchDoc } from '../../../utils/math/scratch/scratchStorage';
import { ScratchCalculatorTab } from './ScratchCalculatorTab';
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

export const MathScratchEngine = memo(function MathScratchEngine({
  courseId = 'probability',
  activeItemId,
  noHintsMode = false,
  onCollapse,
  onUseResult,
}: MathScratchEngineProps) {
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
  const latestRef = useRef({ calcText, notesText });
  latestRef.current = { calcText, notesText };
  const latestKeyRef = useRef({ courseId, storageItemId });

  useEffect(() => {
    latestKeyRef.current = { courseId, storageItemId };
    const doc = loadScratchDoc(courseId, storageItemId);
    setCalcText(doc.calcText);
    setNotesText(doc.notesText ?? '');
  }, [courseId, storageItemId]);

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

  return (
    <section
      data-testid="math-scratchpad"
      aria-label="Scientific Calculator & Scratchpad"
      className="h-full flex flex-col bg-[var(--surface-panel)] text-[var(--text-primary)] min-h-0"
    >
      <div className="px-3 sm:px-3.5 py-1.5 sm:py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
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
          {((activeTab === 'calc' && calcText.trim()) ||
            (activeTab === 'notepad' && notesText.trim())) && (
            <button
              type="button"
              data-testid="scratch-clear-active-btn"
              onClick={() => (activeTab === 'calc' ? setCalcText('') : setNotesText(''))}
              title={activeTab === 'calc' ? 'Clear calculator' : 'Clear notes'}
              aria-label={activeTab === 'calc' ? 'Clear calculator' : 'Clear notes'}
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

      <div
        role="tablist"
        aria-label="Scratch Engine Modes"
        className="px-3 sm:px-3.5 py-1 sm:py-1.5 border-b border-[var(--border-subtle)] flex items-center gap-1 shrink-0 bg-black/10 overflow-x-auto"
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
        <ScratchCalculatorTab
          courseId={courseId}
          calcText={calcText}
          onChangeCalcText={setCalcText}
          onUseResult={onUseResult}
        />
      )}
    </section>
  );
});

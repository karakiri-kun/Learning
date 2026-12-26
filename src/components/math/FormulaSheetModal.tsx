import { memo, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileText, Printer, X } from 'lucide-react';
import type { MathCourseProgress, MathCourseSpec } from '../../types/course';
import { triggerTextFileDownload } from '../../utils/downloadTextFile';
import {
  buildCourseFormulaSheetModel,
  collectFsrsDueOrFadingIdsForCourse,
  printFormulaSheetViaIframe,
  renderFormulaSheetMarkdown,
  renderFormulaSheetPrintHtml,
  type FormulaSheetMode,
} from '../../utils/export/examFormulaSheet';
import { loadFsrsDeckFromStorage } from '../../utils/fsrs/fsrsStorage';

export interface FormulaSheetModalProps {
  readonly isOpen: boolean;
  readonly course: MathCourseSpec;
  readonly progress: MathCourseProgress;
  readonly fsrsDueOrFadingIds?: readonly string[];
  readonly onClose: () => void;
}

export const FormulaSheetModal = memo(function FormulaSheetModal({
  isOpen,
  course,
  progress,
  fsrsDueOrFadingIds,
  onClose,
}: FormulaSheetModalProps) {
  const [mode, setMode] = useState<FormulaSheetMode>('full');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const effectiveDueIds = useMemo(() => {
    if (fsrsDueOrFadingIds) return fsrsDueOrFadingIds;
    if (!isOpen) return [];
    const deck = loadFsrsDeckFromStorage();
    return collectFsrsDueOrFadingIdsForCourse(course.courseId, deck);
  }, [course.courseId, fsrsDueOrFadingIds, isOpen]);

  const model = useMemo(
    () =>
      buildCourseFormulaSheetModel({
        course,
        progress,
        fsrsDueOrFadingIds: effectiveDueIds,
        mode,
      }),
    [course, effectiveDueIds, mode, progress],
  );

  if (!isOpen) return null;

  const handlePrint = () => {
    const html = renderFormulaSheetPrintHtml(model);
    const ok = printFormulaSheetViaIframe(html);
    setStatusNotice(ok ? 'Opened print dialog.' : 'Print is unavailable in this environment.');
  };

  const handleDownloadMarkdown = () => {
    const md = renderFormulaSheetMarkdown(model);
    const slug = `${course.courseId}-${mode === 'weak-only' ? 'weak-fading' : 'full'}-formula-sheet.md`;
    const ok = triggerTextFileDownload(slug, md, 'text/markdown;charset=utf-8');
    setStatusNotice(ok ? `Downloaded ${slug}` : 'Download is unavailable in this environment.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable Exam Formula & Trap Sheet"
      data-testid="formula-sheet-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-strong bg-surface-panel shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
              <FileText
                className="w-3.5 h-3.5"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
              <span>2-Page Printable Exam Formula &amp; Trap Sheet</span>
            </div>
            <h2 className="text-base font-semibold text-ink-primary truncate mt-0.5">
              {course.title} ({course.courseCode})
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close formula sheet"
            data-testid="formula-sheet-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-subtle bg-surface-canvas/60 flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div
            role="tablist"
            aria-label="Formula sheet scope"
            className="inline-flex rounded-lg border border-subtle bg-surface-canvas p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'full'}
              data-testid="formula-sheet-mode-full"
              onClick={() => {
                setMode('full');
                setStatusNotice(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                mode === 'full'
                  ? 'bg-surface-elevated text-ink-primary shadow-sm'
                  : 'text-ink-muted hover:text-ink-secondary'
              }`}
            >
              Full Course Reference
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'weak-only'}
              data-testid="formula-sheet-mode-weak"
              onClick={() => {
                setMode('weak-only');
                setStatusNotice(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                mode === 'weak-only'
                  ? 'bg-surface-elevated text-ink-primary shadow-sm'
                  : 'text-ink-muted hover:text-ink-secondary'
              }`}
            >
              My Weak &amp; Fading Only
            </button>
          </div>

          <div
            data-testid="formula-sheet-counts"
            className="text-[11px] font-mono text-ink-muted tabular-nums"
          >
            {model.totalModules} modules · {model.totalFormulas} formulas · {model.totalTraps} traps
            {model.totalWeakItems > 0 ? ` · ${model.totalWeakItems} weak/fading` : ''}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3">
          {model.fallbackNote ? (
            <div
              data-testid="formula-sheet-fallback"
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-2.5"
            >
              <CheckCircle2 className="w-6 h-6 text-emerald-300 mx-auto" aria-hidden="true" />
              <p className="text-sm text-ink-primary font-medium">{model.fallbackNote}</p>
              <button
                type="button"
                onClick={() => setMode('full')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-strong bg-surface-elevated text-ink-primary hover:brightness-110 transition-all cursor-pointer"
              >
                Switch to Full Course Reference
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {model.sections.map((sec) => (
                <article
                  key={sec.moduleId}
                  className="rounded-xl border border-subtle bg-surface-canvas p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-semibold text-ink-primary leading-snug">
                      M{sec.moduleNumber}: {sec.shortTitle}
                    </h3>
                    {sec.isWeakOrFading ? (
                      <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[11px] font-mono text-amber-300">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        <span>{sec.weakItems.length} weak</span>
                      </span>
                    ) : (
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-500/15 text-[11px] font-mono text-emerald-300">
                        Mastered
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-ink-muted leading-relaxed line-clamp-2">
                    {sec.summary}
                  </p>

                  {sec.formulas.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                        Formulas ({sec.formulas.length})
                      </div>
                      <ul className="space-y-1 text-xs text-ink-secondary">
                        {sec.formulas.slice(0, 4).map((f) => (
                          <li key={f.id} className="truncate">
                            <span className="font-medium text-ink-primary">{f.label}:</span>{' '}
                            <code className="font-mono text-[11px] text-ink-secondary">
                              {f.expression}
                            </code>
                          </li>
                        ))}
                        {sec.formulas.length > 4 && (
                          <li className="text-[11px] font-mono text-ink-muted">
                            +{sec.formulas.length - 4} more formulas in printout
                          </li>
                        )}
                      </ul>
                    </div>
                  )}

                  {sec.traps.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                        Exam Traps ({sec.traps.length})
                      </div>
                      <ul className="space-y-1 text-xs text-ink-secondary">
                        {sec.traps.slice(0, 3).map((t) => (
                          <li key={t.id} className="line-clamp-2">
                            <span className="font-medium text-ink-primary">{t.title}:</span>{' '}
                            {t.examRule}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-subtle bg-surface-canvas/60 flex items-center justify-between gap-3 flex-wrap shrink-0">
          <span className="text-xs text-ink-muted">
            {statusNotice ?? 'Letter 2-column print layout · Zero external CDN dependencies'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="formula-sheet-download-md-btn"
              onClick={handleDownloadMarkdown}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-strong bg-surface-elevated text-ink-primary hover:brightness-110 inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Markdown (.md)</span>
            </button>
            <button
              type="button"
              data-testid="formula-sheet-print-btn"
              onClick={handlePrint}
              style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
              className="px-4 py-2 rounded-lg text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export default FormulaSheetModal;

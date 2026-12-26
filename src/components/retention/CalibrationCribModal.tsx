import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Crosshair,
  FileText,
  Printer,
  ShieldAlert,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { CATALOG_MATH_COURSE_IDS, getCourseById } from '../../data/courseSummaryCatalog';
import type { MathCourseId, MathCourseProgress } from '../../types/course';
import type { FsrsDeck, FsrsReviewQueueItem } from '../../types/fsrs';
import { readStoredRecentAttempts } from '../../utils/cloudSyncLocalStore';
import type { CloudProblemAttemptRecord } from '../../utils/cloudSyncMerge';
import { buildMetacognitiveDiagnostics } from '../../utils/diagnostics/metacognitiveDiagnostics';
import {
  buildMistakeNotebookSummary,
  loadMistakeNotes,
  loadStoredRustErrorCounts,
  saveMistakeNote,
} from '../../utils/diagnostics/mistakeNotebook';
import { computeCalibrationMatrix, type CalibrationItemRecord } from '../../utils/fsrs/fsrsCalibrationMatrix';
import {
  buildPersonalizedCribSheet,
  openPrintableCribSheet,
  type CribSheetCourseFilter,
} from '../../utils/fsrs/fsrsCribSheet';
import { MathInlineText } from '../math/MathInlineText';
import { ModalDialog } from '../ui/ModalDialog';
import { DiagnosticsInsightsStrip } from './DiagnosticsInsightsStrip';
import { MistakeNotebookTab } from './MistakeNotebookTab';

interface CalibrationCribModalProps {
  isOpen: boolean;
  initialTab?: 'calibration' | 'crib' | 'mistakes';
  deck: FsrsDeck;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  linalgProgress?: MathCourseProgress;
  ieee754Progress?: MathCourseProgress;
  recentAttempts?: readonly CloudProblemAttemptRecord[];
  errorCountsByLesson?: Readonly<Record<number, Record<string, number>>>;
  onClose: () => void;
  onLaunchReviewItem: (item: FsrsReviewQueueItem) => void;
  onLaunchSurgicalDrill?: () => void;
}

export const CalibrationCribModal = memo(function CalibrationCribModal({
  isOpen,
  initialTab = 'calibration',
  deck,
  mathProgressByCourse,
  probabilityProgress,
  signalsProgress,
  linalgProgress,
  ieee754Progress,
  recentAttempts,
  errorCountsByLesson,
  onClose,
  onLaunchReviewItem,
  onLaunchSurgicalDrill,
}: CalibrationCribModalProps) {
  const [tab, setTab] = useState<'calibration' | 'crib' | 'mistakes'>(initialTab);
  const [courseFilter, setCourseFilter] = useState<CribSheetCourseFilter>('all');
  const [mistakeNotes, setMistakeNotes] = useState<Record<string, string>>(() => loadMistakeNotes());

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setMistakeNotes(loadMistakeNotes());
    }
  }, [initialTab, isOpen]);

  const handleSaveMistakeNote = useCallback((key: string, note: string) => {
    setMistakeNotes(saveMistakeNote(key, note));
  }, []);

  const resolvedProgressByCourse = useMemo<Partial<Record<MathCourseId, MathCourseProgress>>>(
    () => ({
      ...mathProgressByCourse,
      ...(probabilityProgress && !mathProgressByCourse?.probability
        ? { probability: probabilityProgress }
        : {}),
      ...(signalsProgress && !mathProgressByCourse?.['signals-systems']
        ? { 'signals-systems': signalsProgress }
        : {}),
      ...(linalgProgress && !mathProgressByCourse?.['linear-algebra']
        ? { 'linear-algebra': linalgProgress }
        : {}),
      ...(ieee754Progress && !mathProgressByCourse?.ieee754
        ? { ieee754: ieee754Progress }
        : {}),
    }),
    [mathProgressByCourse, probabilityProgress, signalsProgress, linalgProgress, ieee754Progress]
  );

  const diagnosticsSnapshot = useMemo(
    () => (isOpen ? buildMetacognitiveDiagnostics() : null),
    [isOpen]
  );

  const mistakeSummary = useMemo(
    () =>
      isOpen
        ? buildMistakeNotebookSummary({
            recentAttempts: recentAttempts ?? readStoredRecentAttempts(),
            errorCountsByLesson: errorCountsByLesson ?? loadStoredRustErrorCounts(),
            notesByKey: mistakeNotes,
          })
        : { totalMisses: 0, entries: [], patternRadar: [] },
    [errorCountsByLesson, isOpen, mistakeNotes, recentAttempts]
  );

  const calibration = useMemo(
    () =>
      computeCalibrationMatrix({
        deck,
        mathProgressByCourse: resolvedProgressByCourse,
      }),
    [deck, resolvedProgressByCourse]
  );

  const cribSheet = useMemo(
    () =>
      buildPersonalizedCribSheet({
        deck,
        mathProgressByCourse: resolvedProgressByCourse,
        courseFilter,
      }),
    [courseFilter, deck, resolvedProgressByCourse]
  );

  if (!isOpen) return null;

  const launchCalibrationItem = (item: CalibrationItemRecord) => {
    onLaunchReviewItem({
      cardKey: `${item.courseId}:${item.itemId}`,
      courseId: item.courseId,
      itemId: item.itemId,
      title: item.title,
      subtitle: item.subtitle,
      moduleId: item.moduleId,
      card: deck[`${item.courseId}:${item.itemId}`] ?? {
        s: 1,
        d: item.difficulty,
        due: Date.now(),
        last: Date.now(),
        r: 1,
        l: item.lapses,
        st: 2,
      },
      retrievability: item.retrievabilityPct / 100,
      retrievabilityPct: item.retrievabilityPct,
      isDue: true,
      overdueDays: 0,
      statusLabel: `${item.retrievabilityPct}% recall`,
    });
    onClose();
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      ariaLabel="Calibration Matrix and Personalized Exam Crib Sheet"
      testId="fsrs-calibration-crib-modal"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
        {/* Header */}
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Target className="w-4 h-4 text-violet-300 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink-primary truncate">
              Metacognitive Calibration &amp; Exam Crib Sheet
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {onLaunchSurgicalDrill && (
              <button
                type="button"
                data-testid="diagnostics-hub-surgical-drill-btn"
                onClick={() => {
                  onClose();
                  onLaunchSurgicalDrill();
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 inline-flex items-center gap-1.5"
              >
                <Crosshair className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
                <span>5-Question Weak-Spot Drill</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-lg text-ink-muted hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-subtle flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('calibration')}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                tab === 'calibration'
                  ? 'border-violet-400 text-white'
                  : 'border-transparent text-ink-muted hover:text-ink-secondary'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Calibration Matrix</span>
              {calibration.counts.illusion > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-rose-500/20 text-rose-300">
                  {calibration.counts.illusion}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('crib')}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                tab === 'crib'
                  ? 'border-violet-400 text-white'
                  : 'border-transparent text-ink-muted hover:text-ink-secondary'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Personalized Crib Sheet</span>
              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-white/[0.08] text-ink-secondary">
                {cribSheet.totalFormulas}
              </span>
            </button>
            <button
              type="button"
              data-testid="mistake-notebook-tab-btn"
              onClick={() => setTab('mistakes')}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                tab === 'mistakes'
                  ? 'border-violet-400 text-white'
                  : 'border-transparent text-ink-muted hover:text-ink-secondary'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mistakes</span>
              {mistakeSummary.entries.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/20 text-amber-200">
                  {mistakeSummary.entries.length}
                </span>
              )}
            </button>
          </div>

          {tab === 'crib' && (
            <div className="flex items-center gap-2 pb-2">
              {(['all', ...CATALOG_MATH_COURSE_IDS] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCourseFilter(f)}
                  className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                    courseFilter === f
                      ? 'bg-violet-500/20 text-violet-200 border border-violet-500/40'
                      : 'text-ink-muted hover:text-white bg-white/[0.04]'
                  }`}
                >
                  {f === 'all' ? 'All Math' : getCourseById(f).shortTitle}
                </button>
              ))}
              <button
                type="button"
                data-testid="print-crib-sheet-btn"
                onClick={() => openPrintableCribSheet(cribSheet)}
                disabled={cribSheet.sections.length === 0}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {tab === 'calibration' ? (
            <>
              <div className="flex items-center justify-between gap-3 flex-wrap rounded-xl bg-black/20 border border-subtle px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-ink-primary">
                    Confidence vs. Accuracy Calibration
                  </div>
                  <p className="text-[11px] text-ink-muted">
                    Compares your Guessed / Shaky / Solid self-ratings against FSRS lapses, hints, and live recall.
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-lg font-bold text-violet-300">
                    {calibration.calibrationScorePct}%
                  </div>
                  <div className="text-[11px] text-ink-muted">
                    {calibration.totalRated} rated items
                  </div>
                </div>
              </div>

              {diagnosticsSnapshot && (
                <DiagnosticsInsightsStrip snapshot={diagnosticsSnapshot} />
              )}

              {/* 2x2 Quadrant Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl p-3.5 bg-rose-500/10 border border-rose-500/30 space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-rose-200">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> Illusion of Competence
                    </span>
                    <span className="font-mono text-sm">{calibration.counts.illusion}</span>
                  </div>
                  <p className="text-[11px] text-rose-200/75">
                    Rated Solid, yet lapsed, used hints, or faded below 78% recall. Highest exam danger.
                  </p>
                </div>

                <div className="rounded-xl p-3.5 bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-200">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Calibrated Solid
                    </span>
                    <span className="font-mono text-sm">{calibration.counts['calibrated-solid']}</span>
                  </div>
                  <p className="text-[11px] text-emerald-200/75">
                    Rated Solid and backed by verified cold solves with strong FSRS stability.
                  </p>
                </div>

                <div className="rounded-xl p-3.5 bg-amber-500/10 border border-amber-500/30 space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-amber-200">
                    <span>Honest Weak Spots</span>
                    <span className="font-mono text-sm">{calibration.counts['known-weak']}</span>
                  </div>
                  <p className="text-[11px] text-amber-200/75">
                    Accurately flagged as Guessed/Shaky — queued automatically by Smart Review.
                  </p>
                </div>

                <div className="rounded-xl p-3.5 bg-sky-500/10 border border-sky-500/30 space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-sky-200">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Underconfident Strengths
                    </span>
                    <span className="font-mono text-sm">{calibration.counts.underconfident}</span>
                  </div>
                  <p className="text-[11px] text-sky-200/75">
                    Rated Guessed/Shaky, yet solved cold on the 1st try with high retention.
                  </p>
                </div>
              </div>

              {calibration.illusionItems.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-rose-300 uppercase tracking-wider font-mono">
                    Illusion of Competence — Verify Cold Now
                  </h3>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-rose-500/30 bg-black/25 overflow-hidden">
                    {calibration.illusionItems.slice(0, 6).map((item) => (
                      <button
                        key={`${item.courseId}:${item.itemId}`}
                        type="button"
                        onClick={() => launchCalibrationItem(item)}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-ink-primary truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-rose-200/80 truncate">
                            {item.subtitle} · {item.reason}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-ink-muted text-center py-3">
                  {calibration.totalRated === 0
                    ? 'Rate your confidence (Guessed / Shaky / Solid) after solving problems to build your calibration profile.'
                    : 'Zero Illusion of Competence items detected — your self-assessment matches your memory!'}
                </p>
              )}
            </>
          ) : tab === 'mistakes' ? (
            <MistakeNotebookTab
              summary={mistakeSummary}
              onSaveNote={handleSaveMistakeNote}
            />
          ) : cribSheet.sections.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-6 text-center space-y-1.5">
              <div className="text-sm font-semibold text-emerald-200">
                No Fading or High-Difficulty Items Right Now
              </div>
              <p className="text-xs text-emerald-200/75">
                Every tracked math item is currently above 85% recall and difficulty D ≤ 7.0. As memories fade or you flag shaky items, they will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-ink-muted">
                Auto-filtered to <strong className="text-ink-primary">{cribSheet.totalWeakItems}</strong> weak/fading items (R &lt; 85%, D &gt; 7.0, Assisted, or Shaky) across{' '}
                <strong className="text-ink-primary">{cribSheet.sections.length}</strong> module(s).
              </p>
              {cribSheet.sections.map((sec) => (
                <div
                  key={`${sec.courseId}:${sec.moduleId}`}
                  className="rounded-xl border border-subtle bg-black/20 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                        {sec.courseLabel}
                      </div>
                      <h3 className="text-sm font-semibold text-ink-primary">
                        {sec.moduleLabel}
                      </h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {sec.weakItems.length} focus item{sec.weakItems.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {sec.formulas.map((f) => (
                      <div
                        key={f.id}
                        className="text-xs text-ink-secondary bg-white/[0.03] rounded-lg px-3 py-2 border border-subtle"
                      >
                        <span className="font-semibold text-ink-primary">{f.label}: </span>
                        <MathInlineText text={`$${f.expression}$`} />
                      </div>
                    ))}
                  </div>

                  {sec.trapRules.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
                        Exam Traps to Watch
                      </div>
                      {sec.trapRules.map((t) => (
                        <div key={t.title} className="text-xs text-ink-muted">
                          <span className="text-ink-secondary font-medium">{t.title}:</span>{' '}
                          <MathInlineText text={t.examRule} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
    </ModalDialog>
  );
});

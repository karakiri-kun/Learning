import { memo, useState } from 'react';
import { ArrowRight, Crosshair, RotateCcw } from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { getMathCramPack, hasMathCramPack } from '../../data/courses/mathCramPacks';
import type { MathProblem } from '../../types/course';
import type { CramMockSetupCopy } from '../../types/mathCramPack';
import { loadMockExamHistory } from '../../utils/diagnostics/mockExamHistory';
import { buildSurgicalDrillSet, type SurgicalDrillItem } from '../../utils/diagnostics/surgicalDrillEngine';
import { recordFsrsReviewEvent } from '../../utils/fsrs/fsrsRuntime';
import { loadFsrsDeckFromStorage } from '../../utils/fsrs/fsrsStorage';
import type { MockExamSummary } from '../../utils/math/probabilityCramEngine';
import { SurgicalDrillModal } from '../retention/SurgicalDrillModal';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';
import { isPureMathTableCell } from './MathProblemLab';

export type MockExamGenerationMode = 'procedural' | 'curated';

export const ProbabilityCramMockSetup = memo(function ProbabilityCramMockSetup({
  mockSetupCopy,
  onStart,
}: {
  mockSetupCopy?: CramMockSetupCopy;
  onStart: (size: 6 | 10, mode: MockExamGenerationMode) => void;
}) {
  const { activeCourseId } = useCourseHubState();
  const [mode, setMode] = useState<MockExamGenerationMode>('procedural');
  const copy =
    mockSetupCopy ??
    getMathCramPack(hasMathCramPack(activeCourseId) ? activeCourseId : 'probability').mockSetupCopy;
  return (
    <div data-testid="cram-mock-setup" className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            No-Hints Cross-Module Exam Sprint
          </h3>
          <div
            data-testid="cram-mock-mode-toggle"
            className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[11px]"
          >
            <button
              type="button"
              data-testid="mock-mode-procedural-btn"
              aria-pressed={mode === 'procedural'}
              onClick={() => setMode('procedural')}
              className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                mode === 'procedural'
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              Fresh Procedural
            </button>
            <button
              type="button"
              data-testid="mock-mode-curated-btn"
              aria-pressed={mode === 'curated'}
              onClick={() => setMode('curated')}
              className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                mode === 'curated'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              Classic Curated
            </button>
          </div>
        </div>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          {mode === 'procedural'
            ? 'Generates brand-new numbers and stories on-site every run, weighted toward your lowest BKT mastery concepts. Chapter titles stay hidden until submitted.'
            : `Chapter titles, table captions, and module numbers are hidden while you solve so you train ${copy.recognitionScope} Passed items count toward your course progress.`}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          data-testid="start-mock-6-btn"
          onClick={() => onStart(6, mode)}
          className="text-left p-3.5 rounded-md bg-white/[0.03] hover:bg-white/[0.06] border border-[var(--border-subtle)] transition-colors space-y-1"
        >
          <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--course-accent)' }}>
            6 Questions · 15 min {mode === 'procedural' ? '· Fresh Numbers' : ''}
          </div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">Quick Exam Blitz</div>
          <p className="text-xs text-[var(--text-muted)]">{copy.quickBlitzStages}</p>
        </button>

        <button
          type="button"
          data-testid="start-mock-10-btn"
          onClick={() => onStart(10, mode)}
          className="text-left p-3.5 rounded-md bg-white/[0.03] hover:bg-white/[0.06] border border-[var(--border-subtle)] transition-colors space-y-1"
        >
          <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--course-accent)' }}>
            10 Questions · 30 min {mode === 'procedural' ? '· Fresh Numbers' : ''}
          </div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">{copy.fullSimTitle}</div>
          <p className="text-xs text-[var(--text-muted)]">
            {mode === 'procedural'
              ? '10 newly generated procedural questions spanning your weakest concepts across the entire course.'
              : 'One randomized question from every single module across the entire semester.'}
          </p>
        </button>
      </div>
    </div>
  );
});

export const ProbabilityCramMockSummary = memo(function ProbabilityCramMockSummary({
  summary,
  examSize,
  onRestart,
  onLaunchRemediation,
}: {
  summary: MockExamSummary;
  examSize: 6 | 10;
  onRestart: (size: 6 | 10) => void;
  onLaunchRemediation: (moduleId: string, itemId: string, kind: 'problem' | 'trap') => void;
}) {
  const {
    activeCourseId,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    markMathProblemPassed,
    markMathTrapPassed,
  } = useCourseHubState();
  const [surgicalItems, setSurgicalItems] = useState<SurgicalDrillItem[] | null>(null);

  const openCourseSurgicalDrill = () => {
    const courseFilter =
      activeCourseId === 'signals-systems'
        ? 'signals-systems'
        : activeCourseId === 'linear-algebra'
          ? 'linear-algebra'
          : activeCourseId === 'ieee754'
            ? 'ieee754'
            : 'probability';
    setSurgicalItems(
      buildSurgicalDrillSet({
        deck: loadFsrsDeckFromStorage(),
        probabilityProgress,
        signalsProgress,
        linalgProgress,
        ieee754Progress,
        mockHistory: loadMockExamHistory(),
        courseFilter,
        limit: 5,
      })
    );
  };

  return (
    <div data-testid="cram-mock-summary" className="space-y-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)] flex-wrap">
        <div>
          <div className="text-xs font-mono text-[var(--text-muted)]">Mock Exam Complete (First-Attempt Score)</div>
          <h3 className="text-lg font-semibold text-[var(--text-primary)] tabular-nums">
            {summary.passed}/{summary.total} passed ({summary.scorePct}%)
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {summary.weaknesses.length > 0 && (
            <button
              type="button"
              data-testid="mock-summary-surgical-drill-btn"
              onClick={openCourseSurgicalDrill}
              className="px-3 py-2 text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
              <span>5Q Surgical Drill</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onRestart(examSize)}
            className="px-3 py-2 text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.1] rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Sprint</span>
          </button>
        </div>
      </div>

      <SurgicalDrillModal
        isOpen={surgicalItems !== null}
        items={surgicalItems ?? []}
        onGraduateItem={(item) => {
          if (item.kind === 'trap') {
            markMathTrapPassed(item.courseId, item.itemId, 'verified');
          } else {
            markMathProblemPassed(item.courseId, item.itemId, 'verified');
          }
        }}
        onRecordMiss={(item) =>
          recordFsrsReviewEvent({ courseId: item.courseId, itemId: item.itemId, rating: 1 })
        }
        onRestart={openCourseSurgicalDrill}
        onClose={() => setSurgicalItems(null)}
      />

      {summary.weaknesses.length === 0 ? (
        <div className="p-4 rounded-md bg-emerald-500/[0.08] border border-emerald-500/25 text-xs text-emerald-200">
          Clean sweep across all tested modules. You recognized every model and trap without chapter hints.
        </div>
      ) : (
        <div className="space-y-2">
          <div className="text-xs font-mono text-[var(--text-muted)]">
            Weakest Modules to Drill Right Now ({summary.weaknesses.length})
          </div>
          <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {summary.weaknesses.map((w) => (
              <div key={w.moduleId} className="py-2.5 px-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-primary)]">
                    Module {w.moduleNumber} · {w.moduleShortTitle}
                  </div>
                  <div className="text-[11px] font-mono text-amber-300/90 tabular-nums">
                    {w.missed}/{w.total} missed — reveal full derivation in Lab
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onLaunchRemediation(w.moduleId, w.firstMissedItemId, w.firstMissedKind)}
                  className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-white/[0.07] hover:bg-white/[0.12] rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>Fix Now</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

export const ProbabilityCramMockGivenData = memo(function ProbabilityCramMockGivenData({
  problem,
  revealed,
}: {
  problem: MathProblem;
  revealed: boolean;
}) {
  return (
    <>
      {problem.givenBullets && problem.givenBullets.length > 0 && (
        <ul
          data-testid="cram-mock-given-bullets"
          className="space-y-1 pl-4 list-disc text-xs text-[var(--text-secondary)] font-mono"
        >
          {problem.givenBullets.map((line) => (
            <li key={line}><MathInlineText text={line} /></li>
          ))}
        </ul>
      )}
      {problem.givenTable && (
        <div
          data-testid="cram-mock-given-table"
          className="overflow-x-auto rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)]"
        >
          <div className="px-3 py-1.5 border-b border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
            {revealed ? problem.givenTable.caption : 'Given Data'}
          </div>
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                {problem.givenTable.headers.map((h) => (
                  <th key={h} className="px-2.5 py-1.5 font-medium">
                    {isPureMathTableCell(h) ? <MathFormula expression={h} /> : <MathInlineText text={h} />}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-primary)]">
              {problem.givenTable.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5">
                      {isPureMathTableCell(cell) ? <MathFormula expression={cell} /> : <MathInlineText text={cell} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
});

import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronRight, Compass, Database, Flame, HelpCircle, Layers, Sigma } from 'lucide-react';
import type { MathCourseProgress, MathCourseSpec, MathModuleSpec } from '../../types/course';
import {
  buildWorkbenchUrl,
  parseWorkbenchUrl,
  syncBrowserUrl,
  type RoutableMathTab,
} from '../../utils/urlRouter';
import type { ActiveMathLabItem } from './MathProblemLab';
import { MathFormula } from './MathFormula';
import { MathFormulaReferenceView } from './MathFormulaReferenceView';
import { MathInlineText } from './MathInlineText';
import {
  WorkspacePaneTabBar,
  type WorkspaceTabItem,
} from '../navigation/WorkspacePaneTabBar';

type MathPaneTab = RoutableMathTab;

const BASE_MATH_TAB_ITEMS: readonly WorkspaceTabItem<MathPaneTab>[] = [
  { id: 'today', label: 'Today', testId: 'math-tab-today', Icon: Compass },
  { id: 'roadmap', label: 'Roadmap', testId: 'math-tab-roadmap', Icon: Layers },
  { id: 'bank', label: 'Bank', testId: 'math-tab-bank', Icon: Database },
  { id: 'reference', label: 'Formulas', testId: 'math-tab-reference', Icon: Sigma },
];

const CRAM_TAB_ITEM: WorkspaceTabItem<MathPaneTab> = {
  id: 'cram',
  label: '1-Day Cram',
  testId: 'math-tab-cram',
  Icon: Flame,
};

interface MathCoursePaneProps {
  course: MathCourseSpec;
  activeModule: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  progress: MathCourseProgress;
  bankContent?: ReactNode;
  cramContent?: ReactNode;
  hideTabBar?: boolean;
  requestedTab?: { tab: MathPaneTab; seq: number } | null;
  onConsumeRequestedTab?: () => void;
  onActiveTabChange?: (tab: MathPaneTab) => void;
  onSelectModule: (moduleId: string) => void;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
}

export const MathCoursePane = memo(function MathCoursePane({
  course,
  activeModule,
  activeItem,
  progress,
  bankContent,
  cramContent,
  hideTabBar = false,
  requestedTab = null,
  onConsumeRequestedTab,
  onActiveTabChange,
  onSelectModule,
  onSelectProblem,
  onSelectTrap,
}: MathCoursePaneProps) {
  const [tab, setTabState] = useState<MathPaneTab>(() => {
    if (typeof window === 'undefined') return 'today';
    const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
    return parsed.mathTab ?? 'today';
  });
  const [roadmapFilter, setRoadmapFilter] = useState<'all' | 'case-studies'>('all');
  const [showKeyTerms, setShowKeyTerms] = useState(false);

  const setTab = useCallback(
    (nextTab: MathPaneTab, nextModuleId?: string) => {
      setTabState(nextTab);
      const nextUrl = buildWorkbenchUrl({
        courseId: course.courseId,
        moduleId: nextModuleId ?? activeModule.id,
        mathTab: nextTab,
      });
      syncBrowserUrl(nextUrl, 'push');
    },
    [activeModule.id, course.courseId]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopstate = () => {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      if (parsed.courseId === course.courseId) {
        setTabState(parsed.mathTab ?? 'today');
      }
    };
    window.addEventListener('popstate', handlePopstate);
    return () => window.removeEventListener('popstate', handlePopstate);
  }, [course.courseId]);

  const tabItems = useMemo(
    () =>
      cramContent
        ? [BASE_MATH_TAB_ITEMS[0], CRAM_TAB_ITEM, ...BASE_MATH_TAB_ITEMS.slice(1)]
        : BASE_MATH_TAB_ITEMS,
    [cramContent]
  );
  const effectiveTab: MathPaneTab = tab === 'cram' && !cramContent ? 'today' : tab;

  useEffect(() => {
    if (requestedTab) {
      const targetTab = requestedTab.tab === 'cram' && !cramContent ? 'today' : requestedTab.tab;
      setTab(targetTab);
      onConsumeRequestedTab?.();
    }
  }, [cramContent, onConsumeRequestedTab, requestedTab, setTab]);

  useEffect(() => {
    onActiveTabChange?.(effectiveTab);
  }, [effectiveTab, onActiveTabChange]);

  const completedProblemSet = useMemo(() => new Set(progress.completedProblemIds), [progress.completedProblemIds]);
  const passedTrapSet = useMemo(() => new Set(progress.passedTrapIds), [progress.passedTrapIds]);
  const activeKey = activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;

  return (
    <section
      aria-label={`${course.title} Course Navigation`}
      data-testid="math-course-pane"
      className="@container h-full flex flex-col bg-[var(--surface-panel)] min-w-0 overflow-hidden"
    >
      {!hideTabBar && (
        <WorkspacePaneTabBar
          ariaLabel="Math course views"
          tabs={tabItems}
          activeTab={effectiveTab}
          onSelectTab={setTab}
          rightSlot={
            !cramContent ? (
              <span className="hidden sm:inline text-xs font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap pr-1">
                {course.courseCode}
              </span>
            ) : undefined
          }
        />
      )}

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5">
        {cramContent && (
          <div className={effectiveTab === 'cram' ? undefined : 'hidden'}>
            {cramContent}
          </div>
        )}

        {effectiveTab === 'today' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <header className="space-y-2">
              <div className="text-xs font-mono text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
                <span className="font-medium" style={{ color: 'var(--course-accent)' }}>
                  Module {activeModule.number}/{course.modules.length}
                </span>
                <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
                <span>{activeModule.weekLabel}</span>
                <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
                <span>{activeModule.textbookRef}</span>
              </div>
              <h1 className="text-[21px] sm:text-[22px] font-semibold text-[var(--text-primary)] tracking-tight leading-snug">
                {activeModule.title}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                <MathInlineText text={activeModule.summary} />
              </p>
              {(() => {
                const nextProb = activeModule.problems.find((p) => !completedProblemSet.has(p.id));
                const nextTrap = !nextProb ? activeModule.traps.find((t) => !passedTrapSet.has(t.id)) : undefined;
                if (!nextProb && !nextTrap) return null;
                return (
                  <button
                    type="button"
                    data-testid="math-module-continue-btn"
                    onClick={() => nextProb ? onSelectProblem(activeModule.id, nextProb.id) : onSelectTrap(activeModule.id, nextTrap!.id)}
                    style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                    className="mt-1 px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5 transition-all"
                  >
                    <span>{nextProb ? `Continue Module ${activeModule.number}: Problem ${nextProb.stepNumber}` : `Continue Module ${activeModule.number}: Exam Trap`}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                );
              })()}
            </header>

            {/* Collapsible Bilingual Exam Vocabulary */}
            {activeModule.bilingualTerms.length > 0 && (
              <div className="border-y border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setShowKeyTerms((prev) => !prev)}
                  aria-expanded={showKeyTerms}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    {showKeyTerms ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    )}
                    <span>Key Exam Terms (EN / ID)</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    {activeModule.bilingualTerms.length} terms
                  </span>
                </button>
                {showKeyTerms && (
                  <div className="pb-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    {activeModule.bilingualTerms.map((term) => (
                      <div key={term.en} className="flex items-baseline justify-between gap-2 py-0.5">
                        <span className="text-[var(--text-primary)] font-medium">{term.en}</span>
                        <span className="text-[var(--text-muted)] text-[11.5px] text-right">{term.id}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Guided & Case Study Problems (Clean Hairline Rows) */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-[11.5px] font-mono text-[var(--text-muted)]">
                <span>Guided Problems &amp; Case Studies</span>
                <span className="tabular-nums">
                  {activeModule.problems.filter((p) => completedProblemSet.has(p.id)).length}/
                  {activeModule.problems.length}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {activeModule.problems.map((problem) => {
                  const isCurrent = activeKey === problem.id;
                  const isDone = completedProblemSet.has(problem.id);
                  return (
                    <button
                      key={problem.id}
                      type="button"
                      data-testid={`select-math-problem-${problem.id}`}
                      onClick={() => onSelectProblem(activeModule.id, problem.id)}
                      className={`w-full text-left py-3 px-3 transition-colors flex items-start justify-between gap-3 ${
                        isCurrent
                          ? 'bg-white/[0.06] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-white/[0.03] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1.5">
                          <span style={{ color: 'var(--course-accent)' }}>
                            {String(problem.stepNumber).padStart(2, '0')}.
                          </span>
                          <span className="truncate">
                            {problem.category === 'case-study'
                              ? `Case Study · ${problem.caseStudyTitle}`
                              : 'Worked Problem'}
                          </span>
                        </div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)] mt-0.5 leading-snug">
                          {problem.title}
                        </div>
                      </div>
                      {isDone ? (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <ArrowRight
                          className={`w-4 h-4 shrink-0 mt-0.5 transition-colors ${
                            isCurrent ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Exam-Trap Rapid Checks (Clean Hairline Rows) */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-[11.5px] font-mono text-[var(--text-muted)]">
                <span>Exam-Trap Rapid Checks</span>
                <span className="tabular-nums">
                  {activeModule.traps.filter((t) => passedTrapSet.has(t.id)).length}/
                  {activeModule.traps.length}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {activeModule.traps.map((trap) => {
                  const isCurrent = activeKey === trap.id;
                  const isDone = passedTrapSet.has(trap.id);
                  return (
                    <button
                      key={trap.id}
                      type="button"
                      data-testid={`select-math-trap-${trap.id}`}
                      onClick={() => onSelectTrap(activeModule.id, trap.id)}
                      className={`w-full text-left py-2.5 px-3 transition-colors flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-amber-500/[0.09] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-white/[0.03] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <HelpCircle className="w-3.5 h-3.5 text-amber-400/90 shrink-0" aria-hidden="true" />
                        <span className="text-xs font-medium truncate">{trap.title}</span>
                      </div>
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Compact KaTeX Key Formula Preview + Cheat Sheet Link */}
            <div className="rounded-md bg-white/[0.025] border border-[var(--border-subtle)] overflow-hidden">
              {activeModule.formulas[0] && (
                <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] space-y-1">
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    Key Formula · {activeModule.formulas[0].label}
                  </div>
                  <div className="text-[13px] text-[var(--text-primary)]">
                    <MathFormula
                      formulaId={activeModule.formulas[0].id}
                      expression={activeModule.formulas[0].expression}
                    />
                  </div>
                </div>
              )}
              <button
                type="button"
                data-testid="open-formula-sheet-btn"
                onClick={() => setTab('reference')}
                className="w-full py-2.5 px-3.5 hover:bg-white/[0.04] flex items-center justify-between gap-3 text-xs transition-colors"
              >
                <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <Sigma
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span>
                    Module Key Formulas ({activeModule.formulas.length})
                  </span>
                </span>
                <span
                  className="font-medium inline-flex items-center gap-1"
                  style={{ color: 'var(--course-accent)' }}
                >
                  <span>Open cheat sheet</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            </div>
          </div>
        )}

        {effectiveTab === 'roadmap' && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  {course.modules.length}-Module Exam Roadmap ({course.courseCode})
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{course.examFocusNote}</p>
              </div>
              <div className="flex items-center gap-0.5 p-0.5 rounded bg-white/[0.04] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setRoadmapFilter('all')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                    roadmapFilter === 'all'
                      ? 'bg-white/[0.1] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  All Modules
                </button>
                <button
                  type="button"
                  onClick={() => setRoadmapFilter('case-studies')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                    roadmapFilter === 'case-studies'
                      ? 'bg-white/[0.1] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Case Studies
                </button>
              </div>
            </div>

            {roadmapFilter === 'all' ? (
              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {course.modules.map((mod) => {
                  const modProblemsDone = mod.problems.filter((p) =>
                    completedProblemSet.has(p.id)
                  ).length;
                  const modTrapsDone = mod.traps.filter((t) => passedTrapSet.has(t.id)).length;
                  const modComplete =
                    modProblemsDone === mod.problems.length && modTrapsDone === mod.traps.length;
                  const isCurrent = mod.id === activeModule.id;

                  return (
                    <button
                      key={mod.id}
                      type="button"
                      data-testid={`math-module-card-${mod.id}`}
                      onClick={() => {
                        onSelectModule(mod.id);
                        setTab('today', mod.id);
                      }}
                      className={`w-full text-left py-3.5 px-3 transition-colors ${
                        isCurrent
                          ? 'bg-white/[0.06]'
                          : modComplete
                            ? 'bg-emerald-500/[0.04] hover:bg-emerald-500/[0.07]'
                            : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span style={{ color: 'var(--course-accent)' }}>
                          {String(mod.number).padStart(2, '0')}. {mod.weekLabel} · {mod.textbookRef}
                        </span>
                        <span className="text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                          {modProblemsDone}/{mod.problems.length} prob · {modTrapsDone}/
                          {mod.traps.length} traps
                        </span>
                      </div>
                      <div className="text-[13.5px] font-semibold text-[var(--text-primary)] mt-1">
                        {mod.title}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">{mod.summary}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {course.modules
                  .flatMap((m) =>
                    m.problems
                      .filter((p) => p.category === 'case-study')
                      .map((p) => ({ module: m, problem: p }))
                  )
                  .map(({ module: mod, problem }) => (
                    <button
                      key={problem.id}
                      type="button"
                      onClick={() => {
                        onSelectProblem(mod.id, problem.id);
                      }}
                      className="w-full text-left py-3 px-2.5 hover:bg-white/[0.025] transition-colors flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-[11px] font-mono text-sky-300">
                          {problem.caseStudyTitle} · {mod.weekLabel}
                        </div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)] mt-0.5">
                          {problem.title}
                        </div>
                      </div>
                      {completedProblemSet.has(problem.id) ? (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}

        {effectiveTab === 'bank' && (
          <div className="max-w-3xl mx-auto">
            {bankContent}
          </div>
        )}

        {effectiveTab === 'reference' && <MathFormulaReferenceView course={course} />}
      </div>
    </section>
  );
});

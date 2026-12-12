import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Database,
  Flame,
  HelpCircle,
  Home,
} from 'lucide-react';
import { getCourseById } from '../../data/courseCatalog';
import type { MathCourseProgress, MathCourseSpec, MathModuleSpec } from '../../types/course';
import {
  buildWorkbenchUrl,
  parseWorkbenchUrl,
  syncBrowserUrl,
  type RoutableMathTab,
} from '../../utils/urlRouter';
import type { ActiveMathLabItem } from './MathProblemLab';
import { MathContextualFormulasCard } from './MathContextualFormulasCard';
import { MathCourseHomeView } from './MathCourseHomeView';
import { MathInlineText } from './MathInlineText';
import { MathSyllabusRail } from './MathSyllabusRail';
import {
  WorkspacePaneTabBar,
  type WorkspaceTabItem,
} from '../navigation/WorkspacePaneTabBar';

type MathPaneTab = 'home' | 'today' | 'cram' | 'bank';

function normalizeIncomingMathTab(raw?: RoutableMathTab | null): MathPaneTab {
  if (raw === 'home' || raw === 'cram' || raw === 'bank') return raw;
  return 'today';
}

const HOME_TAB_ITEM: WorkspaceTabItem<MathPaneTab> = {
  id: 'home',
  label: 'Course Home',
  testId: 'math-tab-home',
  Icon: Home,
};

const MODULES_TAB_ITEM: WorkspaceTabItem<MathPaneTab> = {
  id: 'today',
  label: 'Topics',
  testId: 'math-tab-today',
  Icon: Compass,
};

const CRAM_TAB_ITEM: WorkspaceTabItem<MathPaneTab> = {
  id: 'cram',
  label: '1-Day Cram',
  testId: 'math-tab-cram',
  Icon: Flame,
};

const BANK_TAB_ITEM: WorkspaceTabItem<MathPaneTab> = {
  id: 'bank',
  label: 'All Problems',
  testId: 'math-tab-bank',
  Icon: Database,
};

interface MathCoursePaneProps {
  course: MathCourseSpec;
  activeModule: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  progress: MathCourseProgress;
  bankContent?: ReactNode;
  cramContent?: ReactNode;
  hideTabBar?: boolean;
  requestedTab?: { tab: RoutableMathTab; seq: number } | null;
  onConsumeRequestedTab?: () => void;
  onActiveTabChange?: (tab: RoutableMathTab) => void;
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
    if (typeof window === 'undefined') return 'home';
    const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
    if (parsed.courseId === course.courseId) {
      if (parsed.mathTab) return normalizeIncomingMathTab(parsed.mathTab);
      if (parsed.itemId || parsed.moduleId) return 'today';
    }
    return 'home';
  });
  const [termsExpanded, setTermsExpanded] = useState(false);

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
        setTabState(
          parsed.mathTab
            ? normalizeIncomingMathTab(parsed.mathTab)
            : parsed.moduleId
              ? 'today'
              : 'home'
        );
      }
    };
    window.addEventListener('popstate', handlePopstate);
    return () => window.removeEventListener('popstate', handlePopstate);
  }, [course.courseId]);

  const tabItems = useMemo(
    () =>
      cramContent
        ? [HOME_TAB_ITEM, MODULES_TAB_ITEM, CRAM_TAB_ITEM, BANK_TAB_ITEM]
        : [HOME_TAB_ITEM, MODULES_TAB_ITEM, BANK_TAB_ITEM],
    [cramContent]
  );
  const effectiveTab: MathPaneTab = tab === 'cram' && !cramContent ? 'home' : tab;
  const catalogEntry = useMemo(() => getCourseById(course.courseId), [course.courseId]);

  useEffect(() => {
    if (requestedTab) {
      const normalized = normalizeIncomingMathTab(requestedTab.tab);
      const targetTab = normalized === 'cram' && !cramContent ? 'today' : normalized;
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

  const problemsDoneCount = activeModule.problems.filter((p) => completedProblemSet.has(p.id)).length;
  const trapsDoneCount = activeModule.traps.filter((t) => passedTrapSet.has(t.id)).length;
  const nextProb = activeModule.problems.find((p) => !completedProblemSet.has(p.id));
  const nextTrap = !nextProb ? activeModule.traps.find((t) => !passedTrapSet.has(t.id)) : undefined;

  return (
    <section
      aria-label={`${course.title} Course Navigation`}
      data-testid="math-course-pane"
      className="@container h-full flex flex-col bg-[var(--surface-canvas)] min-w-0 overflow-hidden"
    >
      {!hideTabBar && (
        <WorkspacePaneTabBar
          ariaLabel="Math course views"
          tabs={tabItems}
          activeTab={effectiveTab}
          onSelectTab={setTab}
        />
      )}

      {/* 1-Day Cram stays mounted across tabs */}
      {cramContent && (
        <div
          className={
            effectiveTab === 'cram'
              ? 'flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8'
              : 'hidden'
          }
        >
          {cramContent}
        </div>
      )}

      {/* Course Home Shell */}
      {effectiveTab === 'home' && (
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8">
          <MathCourseHomeView
            course={course}
            catalogEntry={catalogEntry}
            activeModule={activeModule}
            progress={progress}
            onOpenTab={(nextTab) => {
              setTab(normalizeIncomingMathTab(nextTab));
            }}
            onContinueNextItem={(modId, itemKind, itemId) =>
              itemKind === 'trap' ? onSelectTrap(modId, itemId) : onSelectProblem(modId, itemId)
            }
          />
        </div>
      )}

      {/* Modules View: Structured 2-Pane Split Compartment (Left Syllabus Outline | Right Active Module Stage) */}
      {effectiveTab === 'today' && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <MathSyllabusRail
            course={course}
            activeModule={activeModule}
            completedProblemSet={completedProblemSet}
            passedTrapSet={passedTrapSet}
            onSelectModule={onSelectModule}
          />

          <div className="flex-1 min-w-0 min-h-0 overflow-y-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8">
            <div className="max-w-4xl mx-auto space-y-6">
              {/* Compartment 1: Module Brief Header Panel */}
              <header className="rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden">
                <div className="px-5 sm:px-6 py-2.5 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between gap-3 flex-wrap text-xs font-mono">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold" style={{ color: 'var(--course-accent)' }}>
                      Topic {activeModule.number} of {course.modules.length}
                    </span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="text-[var(--text-secondary)]">{activeModule.weekLabel}</span>
                    {activeModule.textbookRef && (
                      <>
                        <span aria-hidden="true" className="hidden sm:inline text-white/25">·</span>
                        <span className="hidden sm:inline text-[var(--text-muted)] truncate">
                          {activeModule.textbookRef}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                    {problemsDoneCount + trapsDoneCount > 0
                      ? `${problemsDoneCount + trapsDoneCount} of ${activeModule.problems.length + activeModule.traps.length} done`
                      : `${activeModule.problems.length} problems · ${activeModule.traps.length} checks`}
                  </span>
                </div>

                <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
                  <div className="space-y-2.5 min-w-0">
                    <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight leading-snug">
                      {activeModule.title}
                    </h1>
                    <p className="text-sm leading-[1.65] text-[var(--text-secondary)] max-w-2xl">
                      <MathInlineText text={activeModule.summary} />
                    </p>
                  </div>

                  {(nextProb || nextTrap) && (
                    <button
                      type="button"
                      data-testid="math-module-continue-btn"
                      onClick={() =>
                        nextProb
                          ? onSelectProblem(activeModule.id, nextProb.id)
                          : onSelectTrap(activeModule.id, nextTrap!.id)
                      }
                      style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                      className="tactile-primary px-4 py-2.5 rounded-lg text-xs sm:text-[13px] font-semibold hover:brightness-110 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all"
                    >
                      <span>
                        {nextProb
                          ? problemsDoneCount === 0
                            ? `Start Problem ${nextProb.stepNumber}`
                            : `Continue: Problem ${nextProb.stepNumber}`
                          : 'Try Concept Check'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </header>

              {/* Guided Problems & Case Studies Frame */}
              <section className="rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  <span>Practice Problems &amp; Case Studies</span>
                  {problemsDoneCount > 0 && (
                    <span className="tabular-nums">
                      {problemsDoneCount}/{activeModule.problems.length}
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[var(--border-subtle)]">
                  {activeModule.problems.map((problem) => {
                    const isCurrent = activeKey === problem.id;
                    const isDone = completedProblemSet.has(problem.id);
                    return (
                      <button
                        key={problem.id}
                        type="button"
                        data-testid={`select-math-problem-${problem.id}`}
                        onClick={() => onSelectProblem(activeModule.id, problem.id)}
                        style={
                          isCurrent
                            ? {
                                backgroundColor: 'color-mix(in srgb, var(--course-accent) 9%, var(--surface-panel))',
                              }
                            : undefined
                        }
                        className={`group w-full text-left px-5 py-4 transition-colors flex items-center justify-between gap-4 relative ${
                          isCurrent
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-white/[0.03] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isCurrent && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r"
                            style={{ backgroundColor: 'var(--course-accent)' }}
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-2">
                            <span style={{ color: 'var(--course-accent)' }}>
                              {String(problem.stepNumber).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true" className="opacity-35">·</span>
                            <span className="truncate">
                              {problem.category === 'case-study'
                                ? `Case Study · ${problem.caseStudyTitle}`
                                : 'Worked Problem'}
                            </span>
                          </div>
                          <div className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                            {problem.title}
                          </div>
                        </div>

                        {isDone ? (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-400 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <ArrowRight
                            className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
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

              {/* Quick Concept Checks Frame */}
              <section className="rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  <span>Quick Concept Checks</span>
                  {trapsDoneCount > 0 && (
                    <span className="tabular-nums">
                      {trapsDoneCount}/{activeModule.traps.length}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
                  {activeModule.traps.map((trap) => {
                    const isCurrent = activeKey === trap.id;
                    const isDone = passedTrapSet.has(trap.id);
                    return (
                      <button
                        key={trap.id}
                        type="button"
                        data-testid={`select-math-trap-${trap.id}`}
                        onClick={() => onSelectTrap(activeModule.id, trap.id)}
                        className={`group w-full text-left px-4 py-4 transition-colors flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-amber-500/[0.08] text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-white/[0.03] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <HelpCircle className="w-4 h-4 text-amber-400/90 shrink-0" aria-hidden="true" />
                          <span className="text-[13px] font-medium leading-snug line-clamp-2">
                            {trap.title}
                          </span>
                        </div>
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:translate-x-0.5 shrink-0 transition-transform" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Contextual Formulas for This Module (inline with when-to-use context) */}
              <MathContextualFormulasCard
                moduleNumber={activeModule.number}
                formulas={activeModule.formulas}
                collapsible
                defaultExpanded={false}
                testId="math-module-formulas"
              />

              {/* Collapsible Key Vocabulary */}
              {activeModule.bilingualTerms.length > 0 && (
                <section className="rounded-xl bg-[var(--surface-panel)]/70 border border-[var(--border-subtle)] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setTermsExpanded((prev) => !prev)}
                    aria-expanded={termsExpanded}
                    className="w-full px-5 py-3 bg-white/[0.02] hover:bg-white/[0.04] flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Key Exam Terms (EN / ID)</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                      <span>{activeModule.bilingualTerms.length}</span>
                      {termsExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {termsExpanded && (
                    <div className="border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-x-8 px-5 py-3 text-xs">
                      {activeModule.bilingualTerms.map((term) => (
                        <div
                          key={term.en}
                          className="flex items-baseline justify-between gap-3 py-1.5 border-b border-white/[0.04] last:border-b-0"
                        >
                          <span className="text-[var(--text-primary)] font-medium">{term.en}</span>
                          <span className="text-[var(--text-muted)] text-[11.5px] text-right">
                            {term.id}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        </div>
      )}

      {effectiveTab === 'bank' && (
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8">
          <div className="max-w-5xl mx-auto">{bankContent}</div>
        </div>
      )}
    </section>
  );
});

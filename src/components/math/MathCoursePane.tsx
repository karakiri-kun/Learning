import { memo, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Database,
  HelpCircle,
  Layers,
  Sigma,
} from 'lucide-react';
import type {
  MathCourseProgress,
  MathCourseSpec,
  MathModuleSpec,
} from '../../types/course';
import type { ActiveMathLabItem } from './MathProblemLab';
import { MathFormula } from './MathFormula';
import { isProseCondition } from '../../utils/math/mathExpressionLatex';

type MathPaneTab = 'today' | 'roadmap' | 'bank' | 'reference';

interface MathCoursePaneProps {
  course: MathCourseSpec;
  activeModule: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  progress: MathCourseProgress;
  bankContent?: ReactNode;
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
  onSelectModule,
  onSelectProblem,
  onSelectTrap,
}: MathCoursePaneProps) {
  const [tab, setTab] = useState<MathPaneTab>('today');
  const [roadmapFilter, setRoadmapFilter] = useState<'all' | 'case-studies'>('all');
  const [showKeyTerms, setShowKeyTerms] = useState(false);

  const completedProblemSet = useMemo(
    () => new Set(progress.completedProblemIds),
    [progress.completedProblemIds]
  );
  const passedTrapSet = useMemo(() => new Set(progress.passedTrapIds), [progress.passedTrapIds]);

  const activeKey = activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;

  return (
    <aside
      aria-label={`${course.title} Course Navigation`}
      data-testid="math-course-pane"
      className="h-full flex flex-col bg-[#11141A] min-w-0 overflow-hidden"
    >
      {/* Clean Underline 4-Tab Bar (matching unified workbench shell) */}
      <div className="h-10 px-4 border-b border-white/[0.07] bg-[#11141A] flex items-center justify-between gap-2 shrink-0">
        <div role="tablist" aria-label="Math course views" className="flex items-center gap-4 h-full overflow-x-auto">
          {(
            [
              { id: 'today', label: 'Today', Icon: Compass },
              { id: 'roadmap', label: 'Roadmap', Icon: Layers },
              { id: 'bank', label: 'Bank', Icon: Database },
              { id: 'reference', label: 'Formulas', Icon: Sigma },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              data-testid={`math-tab-${id}`}
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              style={tab === id ? { borderColor: 'var(--course-accent)' } : undefined}
              className={`h-full px-0.5 border-b-2 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                tab === id
                  ? 'text-white'
                  : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-[#7C8496] whitespace-nowrap">
          {course.courseCode}
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5">
        {tab === 'today' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <header className="space-y-2">
              <div className="text-[11.5px] font-mono text-[#8B92A0] flex items-center gap-1.5 flex-wrap">
                <span className="font-medium" style={{ color: 'var(--course-accent)' }}>
                  Module {activeModule.number}/{course.modules.length}
                </span>
                <span aria-hidden="true" className="text-[#4B5263]">
                  ·
                </span>
                <span>{activeModule.weekLabel}</span>
                <span aria-hidden="true" className="text-[#4B5263]">
                  ·
                </span>
                <span>{activeModule.textbookRef}</span>
              </div>
              <h1 className="text-[19px] font-semibold text-[#F5F7FA] tracking-tight leading-snug">
                {activeModule.title}
              </h1>
              <p className="text-[13px] leading-relaxed text-[#A5AEBD]">{activeModule.summary}</p>
            </header>

            {/* Collapsible Bilingual Exam Vocabulary */}
            {activeModule.bilingualTerms.length > 0 && (
              <div className="border-y border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setShowKeyTerms((prev) => !prev)}
                  aria-expanded={showKeyTerms}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-xs text-[#9BA3B0] hover:text-[#ECEEF2] transition-colors"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    {showKeyTerms ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#7C8496]" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#7C8496]" aria-hidden="true" />
                    )}
                    <span>Key Exam Terms (EN / ID)</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#7C8496]">
                    {activeModule.bilingualTerms.length} terms
                  </span>
                </button>
                {showKeyTerms && (
                  <div className="pb-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    {activeModule.bilingualTerms.map((term) => (
                      <div key={term.en} className="flex items-baseline justify-between gap-2 py-0.5">
                        <span className="text-[#ECEEF2] font-medium">{term.en}</span>
                        <span className="text-[#7C8496] text-[11.5px] text-right">{term.id}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Guided & Case Study Problems (Clean Hairline Rows) */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-[11.5px] font-mono text-[#8B92A0]">
                <span>Guided Problems &amp; Case Studies</span>
                <span className="tabular-nums">
                  {activeModule.problems.filter((p) => completedProblemSet.has(p.id)).length}/
                  {activeModule.problems.length}
                </span>
              </div>

              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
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
                          ? 'bg-white/[0.06] text-white'
                          : 'text-[#CBD1DC] hover:bg-white/[0.03] hover:text-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-[#8B92A0] flex items-center gap-1.5">
                          <span style={{ color: 'var(--course-accent)' }}>
                            0{problem.stepNumber}.
                          </span>
                          <span className="truncate">
                            {problem.category === 'case-study'
                              ? `Case Study · ${problem.caseStudyTitle}`
                              : 'Worked Problem'}
                          </span>
                        </div>
                        <div className="text-[13px] font-medium text-[#F3F4F6] mt-0.5 leading-snug">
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
                            isCurrent ? 'text-white' : 'text-[#525866]'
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
              <div className="flex items-center justify-between text-[11.5px] font-mono text-[#8B92A0]">
                <span>Exam-Trap Rapid Checks</span>
                <span className="tabular-nums">
                  {activeModule.traps.filter((t) => passedTrapSet.has(t.id)).length}/
                  {activeModule.traps.length}
                </span>
              </div>

              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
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
                          ? 'bg-amber-500/[0.09] text-white'
                          : 'text-[#CBD1DC] hover:bg-white/[0.03] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <HelpCircle
                          className="w-3.5 h-3.5 text-amber-400/90 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-[12.5px] font-medium truncate">{trap.title}</span>
                      </div>
                      {isDone ? (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[#525866] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Compact KaTeX Key Formula Preview + Cheat Sheet Link */}
            <div className="rounded-md bg-white/[0.025] border border-white/[0.07] overflow-hidden">
              {activeModule.formulas[0] && (
                <div className="px-3.5 py-2.5 border-b border-white/[0.06] space-y-1">
                  <div className="text-[11px] font-mono text-[#8B92A0]">
                    Key Formula · {activeModule.formulas[activeModule.formulas.length > 4 ? 4 : 0].label}
                  </div>
                  <div className="text-[13px] text-[#F3F4F6]">
                    <MathFormula
                      formulaId={activeModule.formulas[activeModule.formulas.length > 4 ? 4 : 0].id}
                      expression={activeModule.formulas[activeModule.formulas.length > 4 ? 4 : 0].expression}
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
                <span className="flex items-center gap-2 text-[#D1D5DB]">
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

        {tab === 'roadmap' && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-[#F5F7FA]">
                  {course.modules.length}-Module Exam Roadmap ({course.courseCode})
                </h2>
                <p className="text-xs text-[#9BA3B0] mt-0.5">{course.examFocusNote}</p>
              </div>
              <div className="flex items-center gap-0.5 p-0.5 rounded bg-white/[0.04] border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setRoadmapFilter('all')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                    roadmapFilter === 'all'
                      ? 'bg-white/[0.1] text-white'
                      : 'text-[#8B92A0] hover:text-[#ECEEF2]'
                  }`}
                >
                  All Modules
                </button>
                <button
                  type="button"
                  onClick={() => setRoadmapFilter('case-studies')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                    roadmapFilter === 'case-studies'
                      ? 'bg-white/[0.1] text-white'
                      : 'text-[#8B92A0] hover:text-[#ECEEF2]'
                  }`}
                >
                  Case Studies
                </button>
              </div>
            </div>

            {roadmapFilter === 'all' ? (
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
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
                        setTab('today');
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
                        <span className="text-[#8B92A0] tabular-nums whitespace-nowrap shrink-0">
                          {modProblemsDone}/{mod.problems.length} prob · {modTrapsDone}/
                          {mod.traps.length} traps
                        </span>
                      </div>
                      <div className="text-[13.5px] font-semibold text-[#F3F4F6] mt-1">
                        {mod.title}
                      </div>
                      <p className="text-xs text-[#9BA3B0] mt-0.5 line-clamp-2">{mod.summary}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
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
                        setTab('today');
                      }}
                      className="w-full text-left py-3 px-2.5 hover:bg-white/[0.025] transition-colors flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-[11px] font-mono text-sky-300">
                          {problem.caseStudyTitle} · {mod.weekLabel}
                        </div>
                        <div className="text-[13px] font-medium text-[#F3F4F6] mt-0.5">
                          {problem.title}
                        </div>
                      </div>
                      {completedProblemSet.has(problem.id) ? (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}

        {tab === 'bank' && (
          <div className="max-w-3xl mx-auto">
            {bankContent}
          </div>
        )}

        {tab === 'reference' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <header className="space-y-1">
              <div
                className="text-xs font-mono flex items-center gap-1.5"
                style={{ color: 'var(--course-accent)' }}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exam Formula Cheat Sheet · {course.textbook}</span>
              </div>
              <h2 className="text-sm font-semibold text-[#F5F7FA]">
                High-Signal Formulas &amp; Trap Invariants ({course.modules[0]?.weekLabel}–{course.modules[course.modules.length - 1]?.weekLabel})
              </h2>
            </header>

            {course.modules.map((mod) => (
              <section key={mod.id} className="space-y-2">
                <h3 className="text-xs font-semibold text-[#ECEEF2] border-b border-white/[0.07] pb-1">
                  {String(mod.number).padStart(2, '0')}. {mod.title} ({mod.weekLabel})
                </h3>
                <div className="divide-y divide-white/[0.05]">
                  {mod.formulas.map((f) => (
                    <div key={f.id} className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#9BA3B0]">
                        <span className="font-medium">{f.label}</span>
                        {f.condition && (
                          <span className="text-[#8B92A0] font-mono">
                            {isProseCondition(f.condition) ? (
                              f.condition
                            ) : (
                              <MathFormula expression={f.condition} />
                            )}
                          </span>
                        )}
                      </div>
                      <div className="text-[13.5px] text-[#F3F4F6] overflow-x-auto">
                        <MathFormula formulaId={f.id} expression={f.expression} displayMode />
                      </div>
                      {f.note && <div className="text-[11.5px] text-amber-300/90">{f.note}</div>}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
});

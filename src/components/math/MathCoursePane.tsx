import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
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

type MathPaneTab = 'today' | 'roadmap' | 'reference';

interface MathCoursePaneProps {
  course: MathCourseSpec;
  activeModule: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  progress: MathCourseProgress;
  onSelectModule: (moduleId: string) => void;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
}

export const MathCoursePane = memo(function MathCoursePane({
  course,
  activeModule,
  activeItem,
  progress,
  onSelectModule,
  onSelectProblem,
  onSelectTrap,
}: MathCoursePaneProps) {
  const [tab, setTab] = useState<MathPaneTab>('today');
  const [roadmapFilter, setRoadmapFilter] = useState<'all' | 'case-studies'>('all');

  const completedProblemSet = useMemo(
    () => new Set(progress.completedProblemIds),
    [progress.completedProblemIds]
  );
  const passedTrapSet = useMemo(() => new Set(progress.passedTrapIds), [progress.passedTrapIds]);

  const totalItems = useMemo(
    () => course.modules.reduce((sum, m) => sum + m.problems.length + m.traps.length, 0),
    [course.modules]
  );
  const totalDone = progress.completedProblemIds.length + progress.passedTrapIds.length;

  // Next recommended unverified item in the active module (or overall)
  const nextStep = useMemo(() => {
    const modProb = activeModule.problems.find((p) => !completedProblemSet.has(p.id));
    if (modProb) {
      return {
        label: `Solve Problem ${modProb.stepNumber}: ${modProb.title}`,
        actionLabel: `Open Problem ${modProb.stepNumber}`,
        onGo: () => {
          onSelectProblem(activeModule.id, modProb.id);
          setTab('today');
        },
      };
    }
    const modTrap = activeModule.traps.find((t) => !passedTrapSet.has(t.id));
    if (modTrap) {
      return {
        label: `Clear Exam Trap: ${modTrap.title}`,
        actionLabel: 'Check Trap',
        onGo: () => {
          onSelectTrap(activeModule.id, modTrap.id);
          setTab('today');
        },
      };
    }
    const nextMod = course.modules.find((m) =>
      m.problems.some((p) => !completedProblemSet.has(p.id)) ||
      m.traps.some((t) => !passedTrapSet.has(t.id))
    );
    if (nextMod) {
      return {
        label: `Module ${activeModule.number} mastered — advance to Module ${nextMod.number}`,
        actionLabel: `Module ${nextMod.number}`,
        onGo: () => {
          onSelectModule(nextMod.id);
          setTab('today');
        },
      };
    }
    return {
      label: 'All 6 exam modules verified — review the Formula Sheet before test day.',
      actionLabel: 'Formula Sheet',
      onGo: () => setTab('reference'),
    };
  }, [activeModule, completedProblemSet, course.modules, onSelectModule, onSelectProblem, onSelectTrap, passedTrapSet]);

  const activeKey = activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;

  return (
    <aside
      aria-label="Probability & Stochastics Course Navigation"
      data-testid="math-course-pane"
      className="h-full flex flex-col bg-[#16181D] min-w-0 overflow-hidden"
    >
      {/* Zone 1: Calm 1-Line Exam Guide Bar */}
      <div className="px-4 py-3 border-b border-[#242832] bg-[#181B22] flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="text-[11px] font-mono text-emerald-400">
            {course.courseCode} · {totalDone}/{totalItems} verified
          </div>
          <p className="text-xs font-medium text-[#ECEEF2] truncate mt-0.5">{nextStep.label}</p>
        </div>
        <button
          type="button"
          onClick={nextStep.onGo}
          className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
        >
          {nextStep.actionLabel}
        </button>
      </div>

      {/* Zone 2: Clean 3-Tab Switcher (matching Rust Workbench aesthetic) */}
      <div className="px-3 py-2 border-b border-[#242832] bg-[#14161B] shrink-0">
        <div
          role="tablist"
          aria-label="Math course views"
          className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#101216] border border-[#232732]"
        >
          {(
            [
              { id: 'today', label: 'Today', Icon: Compass },
              { id: 'roadmap', label: 'Roadmap', Icon: Layers },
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
              className={`py-1.5 px-2 rounded text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                tab === id
                  ? 'bg-[#222631] text-white'
                  : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Zone 3: Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4">
        {tab === 'today' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <header className="pb-3 border-b border-[#242832] space-y-1.5">
              <div className="text-xs font-mono text-[#9BA3B0] flex items-center gap-1.5 flex-wrap">
                <span className="text-emerald-400 font-medium">
                  Module {activeModule.number}/{course.modules.length}
                </span>
                <span aria-hidden="true" className="text-[#4B5263]">·</span>
                <span>{activeModule.weekLabel}</span>
                <span aria-hidden="true" className="text-[#4B5263]">·</span>
                <span>{activeModule.textbookRef}</span>
              </div>
              <h1 className="text-base font-semibold text-[#F5F7FA] tracking-tight">
                {activeModule.title}
              </h1>
              <p className="text-xs leading-relaxed text-[#A8B0BF]">{activeModule.summary}</p>
            </header>

            {/* Key Bilingual Exam Vocabulary (unboxed metadata style) */}
            <div className="text-xs text-[#9CA3AF] flex flex-wrap gap-x-3 gap-y-1">
              {activeModule.bilingualTerms.map((term) => (
                <span key={term.en}>
                  <span className="text-[#ECEEF2] font-medium">{term.en}</span>{' '}
                  <span className="text-[#7C8393]">({term.id})</span>
                </span>
              ))}
            </div>

            {/* Guided & Case Study Problems */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-[#8B92A0]">
                <span>Guided Problems &amp; Case Studies</span>
                <span>
                  {activeModule.problems.filter((p) => completedProblemSet.has(p.id)).length}/
                  {activeModule.problems.length}
                </span>
              </div>

              <div className="space-y-2">
                {activeModule.problems.map((problem) => {
                  const isCurrent = activeKey === problem.id;
                  const isDone = completedProblemSet.has(problem.id);
                  return (
                    <button
                      key={problem.id}
                      type="button"
                      data-testid={`select-math-problem-${problem.id}`}
                      onClick={() => onSelectProblem(activeModule.id, problem.id)}
                      className={`w-full text-left p-3 rounded-md border transition-colors flex items-start justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#1F2530] border-emerald-500/65 text-white'
                          : isDone
                            ? 'bg-[#17201C] border-emerald-500/30 text-[#D1D5DB] hover:border-emerald-400/50'
                            : 'bg-[#1A1C23] border-[#282D38] text-[#D1D5DB] hover:border-[#3A404F]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-[#8B92A0] flex items-center gap-1.5">
                          <span className="text-emerald-400">0{problem.stepNumber}.</span>
                          <span>
                            {problem.category === 'case-study'
                              ? `Case Study · ${problem.caseStudyTitle}`
                              : 'Worked Problem'}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#F3F4F6] mt-0.5">
                          {problem.title}
                        </div>
                      </div>
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-[#6B7280] shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Exam-Trap Rapid Checks */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-[#8B92A0]">
                <span>Exam-Trap Rapid Checks</span>
                <span>
                  {activeModule.traps.filter((t) => passedTrapSet.has(t.id)).length}/
                  {activeModule.traps.length}
                </span>
              </div>

              <div className="space-y-2">
                {activeModule.traps.map((trap) => {
                  const isCurrent = activeKey === trap.id;
                  const isDone = passedTrapSet.has(trap.id);
                  return (
                    <button
                      key={trap.id}
                      type="button"
                      data-testid={`select-math-trap-${trap.id}`}
                      onClick={() => onSelectTrap(activeModule.id, trap.id)}
                      className={`w-full text-left p-3 rounded-md border transition-colors flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#23211C] border-amber-400/65 text-white'
                          : isDone
                            ? 'bg-[#17201C] border-emerald-500/30 text-[#D1D5DB]'
                            : 'bg-[#1A1C23] border-[#282D38] text-[#D1D5DB] hover:border-[#3A404F]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <HelpCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                        <span className="text-xs font-medium truncate">{trap.title}</span>
                      </div>
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5 text-[#6B7280] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Compact Module Formula Preview */}
            <section className="pt-3 border-t border-[#242832] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#8B92A0]">Module Key Formulas</span>
                <button
                  type="button"
                  onClick={() => setTab('reference')}
                  className="text-xs text-emerald-400 hover:text-emerald-300"
                >
                  Full cheat sheet
                </button>
              </div>
              <div className="space-y-2">
                {activeModule.formulas.slice(0, 4).map((formula) => (
                  <div
                    key={formula.id}
                    className="p-2.5 rounded bg-[#121419] border border-[#242832] space-y-0.5"
                  >
                    <div className="text-[11px] text-[#9CA3AF]">{formula.label}</div>
                    <div className="text-xs font-mono text-[#F3F4F6] break-words">
                      {formula.expression}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'roadmap' && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-[#F5F7FA]">
                  6-Module Exam Roadmap ({course.courseCode})
                </h2>
                <p className="text-xs text-[#9CA3AF] mt-0.5">{course.examFocusNote}</p>
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded bg-[#111214] border border-[#242832]">
                <button
                  type="button"
                  onClick={() => setRoadmapFilter('all')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    roadmapFilter === 'all' ? 'bg-[#222631] text-white' : 'text-[#8B92A0]'
                  }`}
                >
                  All Modules
                </button>
                <button
                  type="button"
                  onClick={() => setRoadmapFilter('case-studies')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    roadmapFilter === 'case-studies' ? 'bg-[#222631] text-white' : 'text-[#8B92A0]'
                  }`}
                >
                  Case Studies
                </button>
              </div>
            </div>

            {roadmapFilter === 'all' ? (
              <div className="grid grid-cols-1 gap-3">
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
                      className={`w-full text-left p-3.5 rounded-md border transition-colors ${
                        isCurrent
                          ? 'bg-[#1F2530] border-emerald-500/65'
                          : modComplete
                            ? 'bg-[#17201C] border-emerald-500/35'
                            : 'bg-[#1A1C23] border-[#282D38] hover:border-[#3A404F]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-emerald-400">
                          0{mod.number}. {mod.weekLabel} · {mod.textbookRef}
                        </span>
                        <span className="text-[#9CA3AF] tabular-nums">
                          {modProblemsDone}/{mod.problems.length} prob · {modTrapsDone}/{mod.traps.length} traps
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#F3F4F6] mt-1">{mod.title}</div>
                      <p className="text-xs text-[#9CA3AF] mt-1 line-clamp-2">{mod.summary}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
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
                      className="w-full text-left p-3.5 rounded-md bg-[#1A1C23] border border-[#282D38] hover:border-sky-400/50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-[11px] font-mono text-sky-300">
                          {problem.caseStudyTitle} · {mod.weekLabel}
                        </div>
                        <div className="text-xs font-semibold text-[#F3F4F6] mt-0.5">
                          {problem.title}
                        </div>
                      </div>
                      {completedProblemSet.has(problem.id) ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}

        {tab === 'reference' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <header className="space-y-1">
              <div className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exam Formula Cheat Sheet · {course.textbook}</span>
              </div>
              <h2 className="text-sm font-semibold text-[#F5F7FA]">
                High-Signal Formulas &amp; Trap Invariants (Weeks 1–6)
              </h2>
            </header>

            {course.modules.map((mod) => (
              <section key={mod.id} className="space-y-2">
                <h3 className="text-xs font-semibold text-[#ECEEF2] border-b border-[#242832] pb-1">
                  0{mod.number}. {mod.title} ({mod.weekLabel})
                </h3>
                <div className="space-y-2">
                  {mod.formulas.map((f) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded bg-[#121419] border border-[#242832] space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
                        <span>{f.label}</span>
                        {f.condition && <span className="font-mono text-[#7C8393]">{f.condition}</span>}
                      </div>
                      <div className="text-xs font-mono text-[#F3F4F6] break-words">
                        {f.expression}
                      </div>
                      {f.note && <div className="text-[11px] text-amber-300/90">{f.note}</div>}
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

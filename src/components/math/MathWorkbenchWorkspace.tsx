import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Calculator, ChevronUp, Sigma } from 'lucide-react';
import { getCourseById } from '../../data/courseCatalog';
import {
  getMathCourseSpec,
  getMathModuleById,
  type MathCourseId,
} from '../../data/courses/mathCourses';
import {
  extractCustomMathProblem,
  resolveCustomRecordCourseId,
  type UnifiedProblemRecord,
} from '../../data/unifiedProblemBankDb';
import { useProblemBankCloudState } from '../../context/WorkbenchContext';
import type { MathCourseProgress, MathProblem } from '../../types/course';
import { buildWorkbenchDocumentTitle } from '../../utils/urlRouter';
import { CourseProblemBankPanel } from '../bank/CourseProblemBankPanel';
import { CustomMathProblemForm } from '../bank/CustomMathProblemForm';
import { AppCourseConductor } from '../guide/AppCourseConductor';
import { MathCoursePane } from './MathCoursePane';
import { MathProblemLab, type ActiveMathLabItem } from './MathProblemLab';
import { MathScratchpadPane } from './MathScratchpadPane';

interface MathWorkbenchWorkspaceProps {
  courseId?: MathCourseId;
  progress: MathCourseProgress;
  isDesktop: boolean;
  onSelectModule: (moduleId: string) => void;
  onMarkProblemPassed: (problemId: string) => void;
  onMarkTrapPassed: (trapId: string) => void;
  onRecordAttempt: (itemId: string) => void;
}

export const MathWorkbenchWorkspace = memo(function MathWorkbenchWorkspace({
  courseId = 'probability',
  progress,
  isDesktop,
  onSelectModule,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onRecordAttempt,
}: MathWorkbenchWorkspaceProps) {
  const courseSpec = useMemo(() => getMathCourseSpec(courseId), [courseId]);
  const courseCatalogEntry = useMemo(() => getCourseById(courseId), [courseId]);
  const isSignals = courseId === 'signals-systems';

  const activeModule = useMemo(
    () => getMathModuleById(courseId, progress.activeModuleId),
    [courseId, progress.activeModuleId]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = buildWorkbenchDocumentTitle({
      courseId,
      moduleNumber: activeModule.number,
      moduleTitle: activeModule.shortTitle,
    });
  }, [activeModule.number, activeModule.shortTitle, courseId]);

  const {
    isCloudSignedIn,
    customProblems,
    recentAttempts,
    saveCustomProblem,
    deleteCustomProblem,
    recordCloudAttempt,
  } = useProblemBankCloudState();

  const customMathProblems = useMemo(() => {
    const list: MathProblem[] = [];
    for (const rec of customProblems) {
      if (resolveCustomRecordCourseId(rec) !== courseId) continue;
      const parsed = extractCustomMathProblem(rec);
      if (parsed) list.push(parsed);
    }
    return list;
  }, [courseId, customProblems]);

  const [selectedItemId, setSelectedItemId] = useState<string>(() => {
    const firstUnsolved = activeModule.problems.find(
      (p) => !progress.completedProblemIds.includes(p.id)
    );
    return firstUnsolved?.id ?? activeModule.problems[0]?.id ?? '';
  });
  const [mobileView, setMobileView] = useState<'course' | 'lab' | 'scratchpad'>('course');
  const [isScratchpadOpen, setIsScratchpadOpen] = useState(false);
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  const [editingCustomProblem, setEditingCustomProblem] = useState<MathProblem | null>(null);
  const [scratchpadPaste, setScratchpadPaste] = useState<{ text: string; seq: number } | null>(
    null
  );

  const activeItem = useMemo<ActiveMathLabItem>(() => {
    const matchedCustom = customMathProblems.find((p) => p.id === selectedItemId);
    if (matchedCustom) return { kind: 'problem', problem: matchedCustom };
    const matchedProblem = activeModule.problems.find((p) => p.id === selectedItemId);
    if (matchedProblem) return { kind: 'problem', problem: matchedProblem };
    const matchedTrap = activeModule.traps.find((t) => t.id === selectedItemId);
    if (matchedTrap) return { kind: 'trap', trap: matchedTrap };
    return { kind: 'problem', problem: activeModule.problems[0] };
  }, [activeModule, customMathProblems, selectedItemId]);

  const orderedItems = useMemo<ActiveMathLabItem[]>(
    () => [
      ...activeModule.problems.map((problem) => ({ kind: 'problem' as const, problem })),
      ...activeModule.traps.map((trap) => ({ kind: 'trap' as const, trap })),
    ],
    [activeModule]
  );

  const currentIdx = orderedItems.findIndex((item) =>
    item.kind === 'problem' && activeItem.kind === 'problem'
      ? item.problem.id === activeItem.problem.id
      : item.kind === 'trap' && activeItem.kind === 'trap'
        ? item.trap.id === activeItem.trap.id
        : false
  );

  const handleSelectModule = useCallback(
    (moduleId: string) => {
      onSelectModule(moduleId);
      const nextMod = getMathModuleById(courseId, moduleId);
      const firstUnsolved = nextMod.problems.find(
        (p) => !progress.completedProblemIds.includes(p.id)
      );
      setSelectedItemId(firstUnsolved?.id ?? nextMod.problems[0]?.id ?? '');
    },
    [courseId, onSelectModule, progress.completedProblemIds]
  );

  const handleSelectProblem = useCallback(
    (moduleId: string, problemId: string) => {
      if (moduleId !== activeModule.id) onSelectModule(moduleId);
      setSelectedItemId(problemId);
      setMobileView('lab');
    },
    [activeModule.id, onSelectModule]
  );

  const handleSelectTrap = useCallback(
    (moduleId: string, trapId: string) => {
      if (moduleId !== activeModule.id) onSelectModule(moduleId);
      setSelectedItemId(trapId);
      setMobileView('lab');
    },
    [activeModule.id, onSelectModule]
  );

  const handleSelectBankRecord = useCallback(
    (record: UnifiedProblemRecord) => {
      const targetModId = record.moduleId ?? activeModule.id;
      if (record.modality === 'exam-trap') {
        handleSelectTrap(targetModId, record.id);
      } else {
        handleSelectProblem(targetModId, record.id);
      }
    },
    [activeModule.id, handleSelectProblem, handleSelectTrap]
  );

  const handleRecordMathAttempt = useCallback(
    (itemId: string, passed = false) => {
      onRecordAttempt(itemId);
      const isTrap = activeItem.kind === 'trap' && activeItem.trap.id === itemId;
      const prefix = isSignals ? 'sns' : 'prob';
      recordCloudAttempt({
        courseId,
        unitId: activeModule.id,
        problemId: itemId,
        microSkillId: isTrap
          ? `${prefix}-m${activeModule.number}-trap1`
          : `${prefix}-m${activeModule.number}-kc1`,
        modality: isTrap ? 'exam-trap' : 'math-problem',
        lessonId: activeModule.number,
        passed,
        durationMs: 0,
      });
    },
    [activeItem, activeModule.id, activeModule.number, courseId, isSignals, onRecordAttempt, recordCloudAttempt]
  );

  const isBankRecordSolved = useCallback(
    (record: UnifiedProblemRecord) =>
      record.modality === 'exam-trap'
        ? progress.passedTrapIds.includes(record.id)
        : progress.completedProblemIds.includes(record.id),
    [progress.completedProblemIds, progress.passedTrapIds]
  );

  const handleNextItem = useCallback(() => {
    if (currentIdx >= 0 && currentIdx < orderedItems.length - 1) {
      const next = orderedItems[currentIdx + 1];
      setSelectedItemId(next.kind === 'problem' ? next.problem.id : next.trap.id);
      return;
    }
    const modIndex = courseSpec.modules.findIndex((m) => m.id === activeModule.id);
    if (modIndex >= 0 && modIndex < courseSpec.modules.length - 1) {
      const nextMod = courseSpec.modules[modIndex + 1];
      handleSelectModule(nextMod.id);
    }
  }, [activeModule.id, courseSpec.modules, currentIdx, handleSelectModule, orderedItems]);

  const isSolved =
    activeItem.kind === 'problem'
      ? progress.completedProblemIds.includes(activeItem.problem.id)
      : progress.passedTrapIds.includes(activeItem.trap.id);

  const hasNextItem =
    currentIdx < orderedItems.length - 1 ||
    activeModule.number < courseSpec.modules.length;

  const totalItems = useMemo(
    () =>
      courseSpec.modules.reduce(
        (sum, m) => sum + m.problems.length + m.traps.length,
        0
      ),
    [courseSpec.modules]
  );
  const totalDone = progress.completedProblemIds.length + progress.passedTrapIds.length;

  const nextDirective = useMemo(() => {
    const completedSet = new Set(progress.completedProblemIds);
    const trapSet = new Set(progress.passedTrapIds);
    const modProb = activeModule.problems.find((p) => !completedSet.has(p.id));
    if (modProb) {
      return {
        text: `Module ${activeModule.number}: Solve Problem ${modProb.stepNumber} — ${modProb.title}`,
        actionLabel: `Open Problem ${modProb.stepNumber}`,
        onAction: () => handleSelectProblem(activeModule.id, modProb.id),
      };
    }
    const modTrap = activeModule.traps.find((t) => !trapSet.has(t.id));
    if (modTrap) {
      return {
        text: `Module ${activeModule.number}: Clear Exam Trap — ${modTrap.title}`,
        actionLabel: 'Check Exam Trap',
        onAction: () => handleSelectTrap(activeModule.id, modTrap.id),
      };
    }
    const nextMod = courseSpec.modules.find(
      (m) =>
        m.problems.some((p) => !completedSet.has(p.id)) ||
        m.traps.some((t) => !trapSet.has(t.id))
    );
    if (nextMod) {
      return {
        text: `Module ${activeModule.number} verified — advance to Module ${nextMod.number}: ${nextMod.title}`,
        actionLabel: `Start Module ${nextMod.number}`,
        onAction: () => handleSelectModule(nextMod.id),
      };
    }
    return {
      text: `All ${courseSpec.modules.length} exam modules verified — review formulas and run timed sprints before test day.`,
      actionLabel: 'Review Module 1',
      onAction: () => handleSelectModule(courseSpec.modules[0].id),
    };
  }, [
    activeModule,
    courseSpec.modules,
    handleSelectModule,
    handleSelectProblem,
    handleSelectTrap,
    progress.completedProblemIds,
    progress.passedTrapIds,
  ]);

  const guideQuickPrompts = useMemo(
    () => [
      {
        label: `Walk me through Module ${activeModule.number}`,
        prompt: `Walk me through Module ${activeModule.number} (${activeModule.title}) key theorems and common exam traps step by step.`,
      },
      {
        label: 'Hint for active problem',
        prompt:
          activeItem.kind === 'problem'
            ? `Give me a structured hint for "${activeItem.problem.title}" without spoiling the final numeric answer.`
            : `Explain the intuition behind the exam trap "${activeItem.trap.title}" without immediately giving the answer choice.`,
      },
      {
        label: 'Exam formula check',
        prompt: `Summarize the must-memorize formulas and domain conditions for ${activeModule.weekLabel}: ${activeModule.title}.`,
      },
    ],
    [activeItem, activeModule]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <AppCourseConductor
        courseTitle={courseSpec.title}
        courseCode={courseSpec.courseCode}
        accentColor={courseCatalogEntry.accentColor}
        statusLine={`${totalDone}/${totalItems} verified · Module ${activeModule.number}/${courseSpec.modules.length} (${activeModule.weekLabel})`}
        directiveText={nextDirective.text}
        primaryActionLabel={nextDirective.actionLabel}
        onPrimaryAction={nextDirective.onAction}
        courseContextPrefix={`${courseSpec.title} (${courseSpec.courseCode}), Module ${activeModule.number}: ${activeModule.title}`}
        quickPrompts={guideQuickPrompts}
        chatPlaceholder={
          isSignals
            ? `Ask your Guide about Module ${activeModule.number} (${activeModule.weekLabel}), poles/ROC, convolution, Fourier, or exam traps...`
            : `Ask your Guide about Module ${activeModule.number} (${activeModule.weekLabel}), Bayes' theorem, integrals, or exam traps...`
        }
      />

      {/* Mobile Pane Switcher */}
      <div
        role="tablist"
        aria-label="Math workspace panes"
        className="md:hidden flex items-center bg-[#11141A] border-b border-white/[0.07] px-2 py-1.5 gap-1 shrink-0"
      >
        {(
          [
            { id: 'course', label: 'Modules', Icon: BookOpen },
            { id: 'lab', label: 'Problem Lab', Icon: Sigma },
            { id: 'scratchpad', label: 'Scratchpad', Icon: Calculator },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mobileView === id}
            onClick={() => setMobileView(id)}
            className={`flex-1 py-2 text-xs font-medium rounded flex items-center justify-center gap-1.5 ${
              mobileView === id ? 'bg-white/[0.08] text-white' : 'text-[#8F96A4]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Desktop 2-Column Split / Mobile Active Pane */}
      <main
        data-testid="math-workbench-main"
        className="flex-1 min-h-0 min-w-0 grid grid-cols-1 md:grid-cols-[minmax(360px,42%)_1fr] overflow-hidden"
      >
        {(isDesktop || mobileView === 'course') && (
          <div className="h-full min-h-0 min-w-0 border-r border-white/[0.07] overflow-hidden">
            <MathCoursePane
              course={courseSpec}
              activeModule={activeModule}
              activeItem={activeItem}
              progress={progress}
              bankContent={
                <div className="space-y-4">
                  {isAddCustomOpen && (
                    <CustomMathProblemForm
                      key={editingCustomProblem?.id ?? `new-${courseId}-problem`}
                      courseId={courseId}
                      defaultModuleId={activeModule.id}
                      isCloudSignedIn={isCloudSignedIn}
                      initialProblem={editingCustomProblem}
                      onSave={(problem, cloudRecord) => {
                        saveCustomProblem(cloudRecord);
                        setIsAddCustomOpen(false);
                        setEditingCustomProblem(null);
                        handleSelectProblem(problem.moduleId, problem.id);
                      }}
                      onCancel={() => {
                        setIsAddCustomOpen(false);
                        setEditingCustomProblem(null);
                      }}
                    />
                  )}
                  <CourseProblemBankPanel
                    courseId={courseId}
                    courseTitle={courseCatalogEntry.shortTitle}
                    customProblems={customProblems}
                    recentAttempts={recentAttempts.filter((a) => a.courseId === courseId)}
                    isSolved={isBankRecordSolved}
                    onSelectRecord={handleSelectBankRecord}
                    onEditCustom={(record) => {
                      if (!record.customMathProblem) return;
                      setEditingCustomProblem(record.customMathProblem);
                      setIsAddCustomOpen(true);
                    }}
                    onDeleteCustom={deleteCustomProblem}
                    onOpenAddCustom={() => {
                      setEditingCustomProblem(null);
                      setIsAddCustomOpen((v) => !v);
                    }}
                    activeRecordId={
                      activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id
                    }
                  />
                </div>
              }
              onSelectModule={handleSelectModule}
              onSelectProblem={handleSelectProblem}
              onSelectTrap={handleSelectTrap}
            />
          </div>
        )}

        {(isDesktop || mobileView !== 'course') && (
          <div className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden bg-[#0E1015]">
            {(isDesktop || mobileView === 'lab') && (
              <div className="flex-1 min-h-0 overflow-hidden">
                <MathProblemLab
                  module={activeModule}
                  activeItem={activeItem}
                  isSolved={isSolved}
                  externalDraftValue={scratchpadPaste}
                  hasNextItem={hasNextItem}
                  onMarkProblemPassed={onMarkProblemPassed}
                  onMarkTrapPassed={onMarkTrapPassed}
                  onRecordAttempt={handleRecordMathAttempt}
                  onNextItem={handleNextItem}
                />
              </div>
            )}

            {isDesktop && !isScratchpadOpen && (
              <button
                type="button"
                data-testid="toggle-math-scratchpad-btn"
                onClick={() => setIsScratchpadOpen(true)}
                className="h-9 px-4 border-t border-white/[0.07] bg-[#11141A] hover:bg-[#161A22] flex items-center justify-between gap-3 text-xs text-[#9BA3B0] hover:text-white transition-colors shrink-0"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Calculator
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[#D1D5DB]">Math Scratchpad</span>
                  <span className="hidden lg:inline font-mono text-[11px] text-[#70788A] truncate">
                    {isSignals
                      ? 'sin, cos, cosh, sinc, log2, atan, exp, pi'
                      : 'comb, perm, exp, ln, phi, poisson, binom'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11.5px] font-medium shrink-0">
                  <span>Open Calculator</span>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            )}

            {((isDesktop && isScratchpadOpen) || (!isDesktop && mobileView === 'scratchpad')) && (
              <div
                className={
                  isDesktop
                    ? 'h-[240px] max-h-[40%] shrink-0 overflow-hidden'
                    : 'flex-1 min-h-0 overflow-hidden'
                }
              >
                <MathScratchpadPane
                  onCollapse={isDesktop ? () => setIsScratchpadOpen(false) : undefined}
                  onUseResult={(text) => {
                    setScratchpadPaste({ text, seq: Date.now() });
                    if (!isDesktop) setMobileView('lab');
                  }}
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
});

export default MathWorkbenchWorkspace;

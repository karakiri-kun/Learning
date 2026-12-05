import { memo, useCallback, useMemo, useState } from 'react';
import { BookOpen, Calculator, Sigma } from 'lucide-react';
import {
  getProbabilityModuleById,
  PROBABILITY_COURSE_SPEC,
} from '../../data/courses/probability';
import type { MathCourseProgress } from '../../types/course';
import { MathCoursePane } from './MathCoursePane';
import { MathProblemLab, type ActiveMathLabItem } from './MathProblemLab';
import { MathScratchpadPane } from './MathScratchpadPane';

interface MathWorkbenchWorkspaceProps {
  progress: MathCourseProgress;
  isDesktop: boolean;
  onSelectModule: (moduleId: string) => void;
  onMarkProblemPassed: (problemId: string) => void;
  onMarkTrapPassed: (trapId: string) => void;
  onRecordAttempt: (itemId: string) => void;
}

export const MathWorkbenchWorkspace = memo(function MathWorkbenchWorkspace({
  progress,
  isDesktop,
  onSelectModule,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onRecordAttempt,
}: MathWorkbenchWorkspaceProps) {
  const activeModule = useMemo(
    () => getProbabilityModuleById(progress.activeModuleId),
    [progress.activeModuleId]
  );

  const [selectedItemId, setSelectedItemId] = useState<string>(() => {
    const firstUnsolved = activeModule.problems.find(
      (p) => !progress.completedProblemIds.includes(p.id)
    );
    return firstUnsolved?.id ?? activeModule.problems[0]?.id ?? '';
  });
  const [mobileView, setMobileView] = useState<'course' | 'lab' | 'scratchpad'>('course');
  const [scratchpadPaste, setScratchpadPaste] = useState<{ text: string; seq: number } | null>(
    null
  );

  const activeItem = useMemo<ActiveMathLabItem>(() => {
    const matchedProblem = activeModule.problems.find((p) => p.id === selectedItemId);
    if (matchedProblem) return { kind: 'problem', problem: matchedProblem };
    const matchedTrap = activeModule.traps.find((t) => t.id === selectedItemId);
    if (matchedTrap) return { kind: 'trap', trap: matchedTrap };
    return { kind: 'problem', problem: activeModule.problems[0] };
  }, [activeModule, selectedItemId]);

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
      const nextMod = getProbabilityModuleById(moduleId);
      const firstUnsolved = nextMod.problems.find(
        (p) => !progress.completedProblemIds.includes(p.id)
      );
      setSelectedItemId(firstUnsolved?.id ?? nextMod.problems[0]?.id ?? '');
    },
    [onSelectModule, progress.completedProblemIds]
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

  const handleNextItem = useCallback(() => {
    if (currentIdx >= 0 && currentIdx < orderedItems.length - 1) {
      const next = orderedItems[currentIdx + 1];
      setSelectedItemId(next.kind === 'problem' ? next.problem.id : next.trap.id);
      return;
    }
    const modIndex = PROBABILITY_COURSE_SPEC.modules.findIndex((m) => m.id === activeModule.id);
    if (modIndex >= 0 && modIndex < PROBABILITY_COURSE_SPEC.modules.length - 1) {
      const nextMod = PROBABILITY_COURSE_SPEC.modules[modIndex + 1];
      handleSelectModule(nextMod.id);
    }
  }, [activeModule.id, currentIdx, handleSelectModule, orderedItems]);

  const isSolved =
    activeItem.kind === 'problem'
      ? progress.completedProblemIds.includes(activeItem.problem.id)
      : progress.passedTrapIds.includes(activeItem.trap.id);

  const hasNextItem =
    currentIdx < orderedItems.length - 1 ||
    activeModule.number < PROBABILITY_COURSE_SPEC.modules.length;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Mobile Pane Switcher */}
      <div
        role="tablist"
        aria-label="Math workspace panes"
        className="md:hidden flex items-center bg-[#15171B] border-b border-[#2A2D34] px-2 py-1.5 gap-1 shrink-0"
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
            className={`flex-1 py-2 text-xs font-medium rounded-[4px] flex items-center justify-center gap-1.5 ${
              mobileView === id ? 'bg-[#262932] text-white' : 'text-[#9CA3AF]'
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
          <div className="h-full min-h-0 min-w-0 border-r border-[#242832] overflow-hidden">
            <MathCoursePane
              course={PROBABILITY_COURSE_SPEC}
              activeModule={activeModule}
              activeItem={activeItem}
              progress={progress}
              onSelectModule={handleSelectModule}
              onSelectProblem={handleSelectProblem}
              onSelectTrap={handleSelectTrap}
            />
          </div>
        )}

        {(isDesktop || mobileView !== 'course') && (
          <div className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden">
            {(isDesktop || mobileView === 'lab') && (
              <div className={isDesktop ? 'flex-[3] min-h-0 overflow-hidden' : 'flex-1 min-h-0 overflow-hidden'}>
                <MathProblemLab
                  module={activeModule}
                  activeItem={activeItem}
                  isSolved={isSolved}
                  externalDraftValue={scratchpadPaste}
                  hasNextItem={hasNextItem}
                  onMarkProblemPassed={onMarkProblemPassed}
                  onMarkTrapPassed={onMarkTrapPassed}
                  onRecordAttempt={onRecordAttempt}
                  onNextItem={handleNextItem}
                />
              </div>
            )}

            {(isDesktop || mobileView === 'scratchpad') && (
              <div className={isDesktop ? 'flex-[2] min-h-[190px] max-h-[38%] overflow-hidden' : 'flex-1 min-h-0 overflow-hidden'}>
                <MathScratchpadPane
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

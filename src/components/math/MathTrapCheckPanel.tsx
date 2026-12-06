import { memo } from 'react';
import { ArrowRight, HelpCircle } from 'lucide-react';
import type { MathTrapCheck } from '../../types/course';

interface MathTrapCheckPanelProps {
  trap: MathTrapCheck;
  selectedChoiceId: string | null;
  trapChecked: boolean;
  hasNextItem: boolean;
  onSelectChoice: (choiceId: string) => void;
  onCheckTrap: () => void;
  onNextItem: () => void;
}

export const MathTrapCheckPanel = memo(function MathTrapCheckPanel({
  trap,
  selectedChoiceId,
  trapChecked,
  hasNextItem,
  onSelectChoice,
  onCheckTrap,
  onNextItem,
}: MathTrapCheckPanelProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="text-xs font-mono text-amber-300 inline-flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Exam-Trap Rapid Check</span>
        </div>
        <h2 className="text-lg font-semibold text-[#F5F7FA] tracking-tight">{trap.title}</h2>
        <p className="text-sm leading-relaxed text-[#D1D5DB]">{trap.statement}</p>
      </div>

      <div className="space-y-2">
        {trap.choices.map((choice) => {
          const isChosen = selectedChoiceId === choice.id;
          const isCorrect = choice.id === trap.correctChoiceId;
          let borderClass = 'bg-[#16181E] border-[#2A2E3A] text-[#D1D5DB] hover:border-[#3D4454]';
          if (trapChecked && isCorrect) {
            borderClass = 'bg-emerald-500/15 border-emerald-500 text-emerald-100';
          } else if (trapChecked && isChosen && !isCorrect) {
            borderClass = 'bg-amber-500/15 border-amber-500 text-amber-100';
          } else if (isChosen) {
            borderClass = 'bg-[#1F2532] border-sky-400 text-white';
          }

          return (
            <button
              key={choice.id}
              type="button"
              data-testid={`trap-choice-${choice.id}`}
              onClick={() => onSelectChoice(choice.id)}
              className={`w-full text-left px-3.5 py-3 rounded-md border text-xs leading-relaxed transition-colors ${borderClass}`}
            >
              <span className="font-mono text-[#8B92A0] mr-2 uppercase">{choice.id}.</span>
              <span>{choice.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          data-testid="check-trap-btn"
          disabled={!selectedChoiceId}
          onClick={onCheckTrap}
          className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-semibold text-white whitespace-nowrap transition-colors"
        >
          Check Reasoning
        </button>
        {trapChecked && selectedChoiceId === trap.correctChoiceId && hasNextItem && (
          <button
            type="button"
            onClick={onNextItem}
            className="px-3.5 py-2 rounded-md bg-[#20242E] hover:bg-[#292E3B] border border-[#323846] text-xs font-medium text-[#ECEEF2] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Next Item</span>
            <ArrowRight className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          </button>
        )}
      </div>

      {trapChecked && (
        <div
          data-testid="trap-feedback-box"
          className={`p-4 rounded-md border text-xs space-y-2 ${
            selectedChoiceId === trap.correctChoiceId
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-100'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-100'
          }`}
        >
          <div className="font-semibold">
            {selectedChoiceId === trap.correctChoiceId
              ? 'Correct — trap avoided.'
              : 'Caught by the exam trap — review the invariant below.'}
          </div>
          <p className="text-[#D1D5DB] leading-relaxed">{trap.explanation}</p>
          <p className="pt-1.5 border-t border-white/10 font-mono text-[11px] text-emerald-300">
            Exam Rule: {trap.examRule}
          </p>
        </div>
      )}
    </div>
  );
});

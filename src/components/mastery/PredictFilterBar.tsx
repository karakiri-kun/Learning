import { Layers, Loader2, Lock, Shuffle, Sparkles } from 'lucide-react';
import { DarkSelect, type DarkSelectOption } from '../DarkSelect';
import type {
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
} from '../../types/workbench';

interface PredictFilterBarProps {
  lessons: LessonSpec[];
  unlockedLessonIds?: number[];
  filteredCount: number;
  predictLessonIds: number[];
  multiSelectLessons: boolean;
  predictDifficulty: DrillDifficulty | 'all';
  predictSkill: DrillSkillFocus;
  missedOnly: boolean;
  missedCount: number;
  filterAdjustmentNote: string | null;
  predictTierOptions: DarkSelectOption<DrillDifficulty | 'all'>[];
  predictSkillOptions: DarkSelectOption<DrillSkillFocus>[];
  adaptiveRationale: string;
  isBackgroundConstructing: boolean;
  autoTailorEnabled: boolean;
  isGeneratingQuiz: boolean;
  onToggleMultiSelect: () => void;
  onShuffle: () => void;
  onSelectAllLessons: () => void;
  onToggleLesson: (id: number) => void;
  onChangeDifficulty: (tier: DrillDifficulty | 'all') => void;
  onChangeSkill: (skill: DrillSkillFocus) => void;
  onToggleMissedOnly: () => void;
  onDismissNote: () => void;
  onToggleAutoTailor: () => void;
  onConstructTailored: () => void;
}

export function PredictFilterBar({
  lessons,
  unlockedLessonIds,
  filteredCount,
  predictLessonIds,
  multiSelectLessons,
  predictDifficulty,
  predictSkill,
  missedOnly,
  missedCount,
  filterAdjustmentNote,
  predictTierOptions,
  predictSkillOptions,
  adaptiveRationale,
  isBackgroundConstructing,
  autoTailorEnabled,
  isGeneratingQuiz,
  onToggleMultiSelect,
  onShuffle,
  onSelectAllLessons,
  onToggleLesson,
  onChangeDifficulty,
  onChangeSkill,
  onToggleMissedOnly,
  onDismissNote,
  onToggleAutoTailor,
  onConstructTailored,
}: PredictFilterBarProps) {
  const unlockedList =
    unlockedLessonIds && unlockedLessonIds.length > 0
      ? unlockedLessonIds
      : lessons.map((l) => l.id);
  const unlockedSet = new Set(unlockedList);
  const isPartiallyLocked = unlockedList.length < lessons.length;

  return (
    <div className="p-3 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="font-mono tabular-nums text-[#9CA3AF] truncate">
          <span className="text-[#ECEEF2] font-semibold">{filteredCount}</span>{' '}
          {filteredCount === 1 ? 'problem' : 'problems'}
          <span aria-hidden="true" className="text-[#525866] mx-1.5">
            ·
          </span>
          <span>
            {predictLessonIds.length === 0
              ? isPartiallyLocked
                ? `Unlocked (${unlockedList.length}/${lessons.length})`
                : `All ${lessons.length} lessons`
              : predictLessonIds.length === 1
                ? `L${predictLessonIds[0]} ${lessons.find((l) => l.id === predictLessonIds[0])?.shortLabel ?? ''}`
                : `Mix: L${predictLessonIds.join('+')}`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-pressed={multiSelectLessons}
            title="Combine multiple lessons in one filter"
            onClick={onToggleMultiSelect}
            className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] border transition-colors flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              multiSelectLessons
                ? 'bg-[#262932] text-white border-[#E05A2B]/60'
                : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
            }`}
          >
            <Layers className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            <span>Mix</span>
          </button>

          <button
            type="button"
            disabled={filteredCount <= 1}
            title="Shuffle problem order"
            onClick={onShuffle}
            className="px-2 py-0.5 text-[11px] font-medium rounded-[4px] border bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2] disabled:opacity-40 transition-colors flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <Shuffle className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            <span>Shuffle</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 flex-wrap">
        <button
          type="button"
          aria-pressed={predictLessonIds.length === 0}
          onClick={onSelectAllLessons}
          className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
            predictLessonIds.length === 0
              ? 'bg-[#262932] text-white border-[#E05A2B]/65'
              : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
          }`}
        >
          {isPartiallyLocked ? `Unlocked (${unlockedList.length})` : `All ${lessons.length}`}
        </button>
        {lessons.map((l) => {
          const isLocked = !unlockedSet.has(l.id);
          const active = !isLocked && predictLessonIds.includes(l.id);
          return (
            <button
              key={l.id}
              type="button"
              disabled={isLocked}
              aria-pressed={active}
              title={
                isLocked
                  ? `Locked — prove mastery of Lesson ${l.id - 1} first`
                  : `${l.id}. ${l.shortLabel}`
              }
              onClick={() => !isLocked && onToggleLesson(l.id)}
              className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                isLocked
                  ? 'bg-[#111317] text-[#5B6270] border-[#20232C] opacity-65 cursor-not-allowed'
                  : active
                    ? 'bg-[#262932] text-white border-[#E05A2B]/65'
                    : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
              }`}
            >
              {isLocked && <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />}
              <span>
                {l.id}. {l.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <DarkSelect
          ariaLabel="Filter prediction difficulty"
          value={predictDifficulty}
          options={predictTierOptions}
          activeAccent={predictDifficulty !== 'all'}
          popoverClassName="w-[min(300px,calc(100vw-2.5rem))]"
          onChange={onChangeDifficulty}
          className="flex-1 min-w-[125px]"
        />

        <DarkSelect
          ariaLabel="Filter prediction skill focus"
          value={predictSkill}
          options={predictSkillOptions}
          activeAccent={predictSkill !== 'auto'}
          align="right"
          popoverClassName="w-[min(340px,calc(100vw-2.5rem))]"
          onChange={onChangeSkill}
          className="flex-1 min-w-[140px]"
        />

        {missedCount > 0 && (
          <button
            type="button"
            aria-pressed={missedOnly}
            onClick={onToggleMissedOnly}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-[4px] border whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              missedOnly
                ? 'bg-amber-500/15 text-amber-200 border-amber-500/45'
                : 'bg-[#111214] text-[#9CA3AF] border-[#282C35] hover:text-[#ECEEF2]'
            }`}
          >
            Missed ({missedCount})
          </button>
        )}
      </div>

      {filterAdjustmentNote && (
        <div className="text-[11px] font-mono text-[#A6B0C0] flex items-center justify-between gap-2 pt-0.5">
          <span>{filterAdjustmentNote}</span>
          <button
            type="button"
            onClick={onDismissNote}
            className="text-[#8B92A0] hover:text-white text-[10px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Dynamic Mastery-Tailored Construction Bar */}
      <div className="pt-2 border-t border-[#242832] flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#E05A2B] flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Adaptive Target</span>
            {isBackgroundConstructing && (
              <span className="text-[#9CA3AF] normal-case flex items-center gap-1">
                · <Loader2 className="w-2.5 h-2.5 animate-spin inline" /> tailoring next…
              </span>
            )}
          </div>
          <div className="text-[11px] text-[#D4D9E2] leading-snug">
            {adaptiveRationale}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-pressed={autoTailorEnabled}
            title="Automatically construct tailored AI problems in the background based on your misses and mastery"
            onClick={onToggleAutoTailor}
            className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              autoTailorEnabled
                ? 'bg-[#262932] text-emerald-300 border-emerald-500/40'
                : 'bg-[#131518] text-[#8B92A0] border-[#262B35] hover:text-[#ECEEF2]'
            }`}
          >
            Auto-Tailor: {autoTailorEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            disabled={isGeneratingQuiz}
            onClick={onConstructTailored}
            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-50 rounded-[4px] flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            {isGeneratingQuiz ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" aria-hidden="true" />
            )}
            <span>{isGeneratingQuiz ? 'Constructing...' : 'Construct Tailored'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

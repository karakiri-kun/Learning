import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Lock,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { SKILL_FOCUS_META } from '../../data/masteryBank';
import { getMicroSkillsForLesson } from '../../data/microSkillGraph';
import { DarkSelect, type DarkSelectOption } from '../DarkSelect';
import type {
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
} from '../../types/workbench';

interface PredictFilterBarProps {
  lessons: LessonSpec[];
  activeLessonId?: number;
  unlockedLessonIds?: number[];
  filteredCount: number;
  predictLessonIds: number[];
  multiSelectLessons: boolean;
  predictDifficulty: DrillDifficulty | 'all';
  predictSkill: DrillSkillFocus;
  predictMicroSkillId?: string;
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
  onSelectMicroSkill?: (microSkillId: string | undefined) => void;
  onToggleMissedOnly: () => void;
  onDismissNote: () => void;
  onToggleAutoTailor: () => void;
  onConstructTailored: () => void;
}

export function PredictFilterBar({
  lessons,
  activeLessonId,
  unlockedLessonIds,
  filteredCount,
  predictLessonIds,
  multiSelectLessons,
  predictDifficulty,
  predictSkill,
  predictMicroSkillId,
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
  onSelectMicroSkill,
  onToggleMissedOnly,
  onDismissNote,
  onToggleAutoTailor,
  onConstructTailored,
}: PredictFilterBarProps) {
  const [showManualFilters, setShowManualFilters] = useState(false);
  const unlockedList =
    unlockedLessonIds && unlockedLessonIds.length > 0
      ? unlockedLessonIds
      : lessons.map((l) => l.id);
  const unlockedSet = new Set(unlockedList);
  const isPartiallyLocked = unlockedList.length < lessons.length;

  const singleLesson =
    predictLessonIds.length === 1
      ? lessons.find((l) => l.id === predictLessonIds[0]) ?? null
      : null;
  const focusedLessonId = singleLesson?.id ?? activeLessonId ?? lessons[0]?.id ?? 1;
  const lessonKcs = getMicroSkillsForLesson(focusedLessonId);
  const effectiveSkillKey =
    predictSkill !== 'auto'
      ? predictSkill
      : singleLesson
        ? singleLesson.primarySkill
        : 'auto';
  const skillLabel =
    effectiveSkillKey !== 'auto'
      ? SKILL_FOCUS_META[effectiveSkillKey].label
      : 'Adaptive Mastery Target';

  const scopeLabel =
    predictLessonIds.length === 0
      ? isPartiallyLocked
        ? `Unlocked Lessons (${unlockedList.length}/${lessons.length})`
        : `All ${lessons.length} Lessons`
      : singleLesson
        ? `Lesson ${singleLesson.id}: ${singleLesson.shortLabel}`
        : `Combined L${predictLessonIds.join('+')}`;

  return (
    <div
      data-testid="prescribed-predict-brief"
      className="p-3 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="space-y-0.5 min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#F38C63] flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Your Guide’s Predict Focus</span>
            {isBackgroundConstructing && (
              <span className="text-[#9CA3AF] normal-case flex items-center gap-1">
                · <Loader2 className="w-2.5 h-2.5 animate-spin inline" /> tailoring next…
              </span>
            )}
          </div>
          <div className="text-xs font-semibold text-[#F5F7FA]">
            {skillLabel}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#9CA3AF]">
            Scope: <span className="text-[#ECEEF2]">{scopeLabel}</span> ·{' '}
            <span className="text-[#ECEEF2]">{filteredCount}</span>{' '}
            {filteredCount === 1 ? 'problem' : 'problems'} queued
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {missedCount > 0 && (
            <button
              type="button"
              aria-pressed={missedOnly}
              onClick={onToggleMissedOnly}
              className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                missedOnly
                  ? 'bg-amber-500/15 text-amber-200 border-amber-500/45'
                  : 'bg-[#111214] text-amber-300 border-amber-500/35 hover:text-amber-200'
              }`}
            >
              Missed ({missedCount})
            </button>
          )}

          <button
            type="button"
            disabled={isGeneratingQuiz}
            onClick={onConstructTailored}
            className="px-2.5 py-1 text-[11px] font-medium text-[#ECEEF2] bg-[#131518] hover:bg-[#262932] border border-[#E05A2B]/55 disabled:opacity-50 rounded-[4px] flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            {isGeneratingQuiz ? (
              <Loader2 className="w-3 h-3 text-[#E05A2B] animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            )}
            <span>{isGeneratingQuiz ? 'Tailoring…' : 'Tailor Problem'}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-predict-filters-btn"
            aria-expanded={showManualFilters}
            onClick={() => setShowManualFilters((prev) => !prev)}
            className="px-2 py-1 text-[11px] font-medium rounded-[4px] border bg-[#131518] text-[#C4C9D4] border-[#262B35] hover:text-white flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <SlidersHorizontal className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            <span>{showManualFilters ? 'Hide Filters' : 'Customize Scope'}</span>
            {showManualFilters ? (
              <ChevronUp className="w-3 h-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Sub-lesson Atomic Micro-Skill selector chips (KC k.1 / k.2 / k.3) */}
      {lessonKcs.length > 0 && onSelectMicroSkill && (
        <div
          data-testid="predict-micro-skill-selector"
          className="flex items-center gap-1.5 flex-wrap"
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
            Atomic KC (L{focusedLessonId}):
          </span>
          <button
            type="button"
            aria-pressed={!predictMicroSkillId}
            onClick={() => onSelectMicroSkill(undefined)}
            className={`px-2 py-0.5 text-[11px] font-mono rounded-[4px] border transition-colors ${
              !predictMicroSkillId
                ? 'bg-[#262932] text-white border-[#E05A2B]/65'
                : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
            }`}
          >
            All KCs
          </button>
          {lessonKcs.map((kc) => {
            const isSelected = predictMicroSkillId === kc.id;
            return (
              <button
                key={kc.id}
                type="button"
                data-testid={`predict-kc-chip-${kc.id}`}
                aria-pressed={isSelected}
                title={`${kc.code}: ${kc.title} (${kc.specRef})`}
                onClick={() => onSelectMicroSkill(kc.id)}
                className={`px-2 py-0.5 text-[11px] font-mono rounded-[4px] border transition-colors ${
                  isSelected
                    ? 'bg-[#262932] text-white border-[#E05A2B]/65'
                    : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                }`}
              >
                {kc.code} · {kc.shortLabel}
              </button>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-[#D4D9E2] leading-snug bg-[#13151A] border border-[#242832] rounded-[4px] px-2.5 py-1.5">
        <span className="font-semibold text-[#F38C63]">Why this focus: </span>
        {adaptiveRationale}
      </p>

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

      {showManualFilters && (
        <div className="pt-2.5 border-t border-[#242832] space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono text-[#9CA3AF]">Filter by Lesson or Mix</span>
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

              <button
                type="button"
                aria-pressed={autoTailorEnabled}
                onClick={onToggleAutoTailor}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                  autoTailorEnabled
                    ? 'bg-[#262932] text-emerald-300 border-emerald-500/40'
                    : 'bg-[#131518] text-[#8B92A0] border-[#262B35] hover:text-[#ECEEF2]'
                }`}
              >
                Auto-Tailor: {autoTailorEnabled ? 'On' : 'Off'}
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
          </div>
        </div>
      )}
    </div>
  );
}

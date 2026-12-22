import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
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
  onGenerateProcedural?: () => void;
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
  onGenerateProcedural,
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
      className="px-3 py-2.5 rounded-md bg-surface-panel border border-subtle space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-ink-primary flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-3 h-3 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
            <span className="truncate">{skillLabel}</span>
            <span className="text-[11px] font-mono font-normal tabular-nums text-[var(--text-muted)] shrink-0">
              · {filteredCount} queued
            </span>
            {isBackgroundConstructing && (
              <Loader2 className="w-3 h-3 text-ink-muted animate-spin shrink-0" aria-label="Tailoring next problem" />
            )}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">
            {scopeLabel}
            {predictMicroSkillId ? ` · Filtered KC` : ''}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {missedCount > 0 && (
            <button
              type="button"
              aria-pressed={missedOnly}
              onClick={onToggleMissedOnly}
              className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                missedOnly
                  ? 'bg-amber-500/15 text-amber-200 border-amber-500/45'
                  : 'bg-surface-canvas text-amber-300 border-amber-500/35 hover:text-amber-200'
              }`}
            >
              Missed ({missedCount})
            </button>
          )}

          {onGenerateProcedural && (
            <button
              type="button"
              data-testid="rust-predict-fresh-variation-btn"
              onClick={onGenerateProcedural}
              className="px-2.5 py-1 text-[11px] font-medium text-emerald-200 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/40 rounded-[4px] flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              <RefreshCw className="w-3 h-3 text-emerald-300" aria-hidden="true" />
              <span>Fresh Variation</span>
            </button>
          )}

          <button
            type="button"
            disabled={isGeneratingQuiz}
            onClick={onConstructTailored}
            className="px-2.5 py-1 text-[11px] font-medium text-ink-primary bg-surface-elevated hover:bg-surface-interactive border border-[var(--course-accent)]/45 disabled:opacity-50 rounded-[4px] flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            {isGeneratingQuiz ? (
              <Loader2 className="w-3 h-3 text-[var(--course-accent)] animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
            )}
            <span>{isGeneratingQuiz ? 'Tailoring…' : 'AI Tailor'}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-predict-filters-btn"
            aria-expanded={showManualFilters}
            onClick={() => setShowManualFilters((prev) => !prev)}
            className="px-2 py-1 text-[11px] font-medium rounded-[4px] border bg-surface-panel text-ink-secondary border-subtle hover:text-white flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <SlidersHorizontal className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
            <span>{showManualFilters ? 'Hide' : 'Filters'}</span>
            {showManualFilters ? (
              <ChevronUp className="w-3 h-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {filterAdjustmentNote && (
        <div className="text-[11px] font-mono text-ink-secondary flex items-center justify-between gap-2 pt-0.5">
          <span>{filterAdjustmentNote}</span>
          <button
            type="button"
            onClick={onDismissNote}
            className="text-[var(--text-muted)] hover:text-white text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {showManualFilters && (
        <div className="pt-2.5 border-t border-subtle space-y-2.5">
          <p className="text-[11px] text-ink-secondary leading-snug">
            <span className="font-medium text-[var(--course-accent)]">Why this focus: </span>
            {adaptiveRationale}
          </p>

          {lessonKcs.length > 0 && onSelectMicroSkill && (
            <div
              data-testid="predict-micro-skill-selector"
              className="flex items-center gap-1.5 flex-wrap"
            >
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                L{focusedLessonId} sub-skills:
              </span>
              <button
                type="button"
                aria-pressed={!predictMicroSkillId}
                onClick={() => onSelectMicroSkill(undefined)}
                className={`px-2 py-0.5 text-[11px] font-mono rounded-[4px] border transition-colors ${
                  !predictMicroSkillId
                    ? 'bg-surface-interactive text-white border-[var(--course-accent)]/65'
                    : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
                }`}
              >
                All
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
                        ? 'bg-surface-interactive text-white border-[var(--course-accent)]/65'
                        : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
                    }`}
                  >
                    {kc.code} · {kc.shortLabel}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono text-ink-muted">Filter by Lesson or Mix</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-pressed={multiSelectLessons}
                title="Combine multiple lessons in one filter"
                onClick={onToggleMultiSelect}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] border transition-colors flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                  multiSelectLessons
                    ? 'bg-surface-interactive text-white border-[var(--course-accent)]/60'
                    : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
                }`}
              >
                <Layers className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                <span>Mix</span>
              </button>

              <button
                type="button"
                disabled={filteredCount <= 1}
                title="Shuffle problem order"
                onClick={onShuffle}
                className="px-2 py-0.5 text-[11px] font-medium rounded-[4px] border bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary disabled:opacity-40 transition-colors flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
              >
                <Shuffle className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                <span>Shuffle</span>
              </button>

              <button
                type="button"
                aria-pressed={autoTailorEnabled}
                onClick={onToggleAutoTailor}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                  autoTailorEnabled
                    ? 'bg-surface-interactive text-emerald-300 border-emerald-500/40'
                    : 'bg-surface-panel text-[var(--text-muted)] border-subtle hover:text-ink-primary'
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
              className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                predictLessonIds.length === 0
                  ? 'bg-surface-interactive text-white border-[var(--course-accent)]/65'
                  : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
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
                  className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                    isLocked
                      ? 'bg-surface-canvas text-ink-muted border-subtle opacity-65 cursor-not-allowed'
                      : active
                        ? 'bg-surface-interactive text-white border-[var(--course-accent)]/65'
                        : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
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

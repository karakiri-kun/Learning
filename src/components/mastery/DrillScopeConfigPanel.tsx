import { Lock, Sparkles } from 'lucide-react';
import { DIFFICULTY_META } from '../../data/masteryBank';
import {
  buildCumulativeLessonRange,
  DIFFICULTY_TIER_KEYS,
  reconcileDrillConfigForLessons,
} from '../../utils/masteryEngine';
import { DarkSelect, type DarkSelectOption } from '../DarkSelect';
import type { DrillConfig, DrillSkillFocus, LessonSpec } from '../../types/workbench';

interface DrillScopeConfigPanelProps {
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  drillConfig: DrillConfig;
  unlockedList: number[];
  unlockedSet: Set<number>;
  frontierLessonId: number;
  adaptiveConfig: DrillConfig;
  focusedSkillOptions: DarkSelectOption<DrillSkillFocus>[];
  onToggleFocusedLesson: (id: number) => void;
  onDrillConfigChange: (next: DrillConfig) => void;
}

export function DrillScopeConfigPanel({
  activeLesson,
  lessons,
  drillConfig,
  unlockedList,
  unlockedSet,
  frontierLessonId,
  adaptiveConfig,
  focusedSkillOptions,
  onToggleFocusedLesson,
  onDrillConfigChange,
}: DrillScopeConfigPanelProps) {
  return (
    <div className="pt-2.5 border-t border-subtle space-y-3">
      {/* Multi-Lesson Mix Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] font-mono text-ink-muted">
            Combine Lessons ({drillConfig.lessonIds.length} selected)
          </span>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() =>
                onDrillConfigChange(reconcileDrillConfigForLessons(drillConfig, unlockedList))
              }
              className="text-[var(--course-accent)] hover:brightness-110 font-medium"
            >
              {unlockedList.length < lessons.length
                ? `All Unlocked (${unlockedList.length})`
                : `All ${lessons.length}`}
            </button>
            {frontierLessonId >= (lessons[0]?.id ?? 1) + 1 && (
              <>
                <span aria-hidden="true" className="text-ink-muted">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onDrillConfigChange({
                      lessonIds: buildCumulativeLessonRange(
                        frontierLessonId,
                        lessons[0]?.id ?? 1
                      ).filter((id) => unlockedSet.has(id)),
                      difficulty: 'edge-case',
                      skillFocus: 'auto',
                    })
                  }
                  className="text-emerald-300 hover:text-emerald-200 font-medium"
                >
                  Combined L1–{frontierLessonId - (lessons[0]?.id ?? 1) + 1}
                </button>
              </>
            )}
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <button
              type="button"
              onClick={() =>
                onDrillConfigChange(reconcileDrillConfigForLessons(drillConfig, [activeLesson.id]))
              }
              className="text-ink-muted hover:text-ink-primary font-medium"
            >
              Lesson {activeLesson.id - (lessons[0]?.id ?? 1) + 1} only
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {lessons.map((l) => {
            const isLocked = !unlockedSet.has(l.id);
            const selected = !isLocked && drillConfig.lessonIds.includes(l.id);
            return (
              <button
                key={l.id}
                type="button"
                disabled={isLocked}
                aria-pressed={selected}
                title={
                  isLocked
                    ? `Locked — prove mastery of Lesson ${l.id - 1} first`
                    : `${l.id}. ${l.shortLabel}`
                }
                onClick={() => onToggleFocusedLesson(l.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                  isLocked
                    ? 'bg-surface-canvas text-ink-muted border-subtle opacity-65 cursor-not-allowed'
                    : selected
                      ? 'bg-surface-interactive text-white border-[var(--course-accent)]/70'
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
      </div>

      {/* Difficulty Tier */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-mono text-ink-muted">Difficulty Tier</div>
        <div className="grid grid-cols-3 gap-1.5">
          {DIFFICULTY_TIER_KEYS.map((key) => {
            const active = drillConfig.difficulty === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => onDrillConfigChange({ ...drillConfig, difficulty: key })}
                className={`px-2 py-1.5 text-xs font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                  active
                    ? 'bg-surface-interactive text-white border-[var(--course-accent)]/70'
                    : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
                }`}
              >
                {DIFFICULTY_META[key].shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Skill Focus (Lesson-Aware) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-ink-muted">Targeted Property / Edge Case</span>
          <button
            type="button"
            onClick={() => {
              const safeLessons = adaptiveConfig.lessonIds.filter((id) => unlockedSet.has(id));
              onDrillConfigChange({
                ...adaptiveConfig,
                lessonIds: safeLessons.length > 0 ? safeLessons : [activeLesson.id],
              });
            }}
            className="text-[11px] font-medium text-[var(--course-accent)] hover:text-white inline-flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>Reset to Guide’s Prescription</span>
          </button>
        </div>
        <DarkSelect
          id="focused-skill-select"
          ariaLabel="Targeted property or edge case"
          value={drillConfig.skillFocus}
          options={focusedSkillOptions}
          activeAccent={drillConfig.skillFocus !== 'auto'}
          onChange={(nextSkill) => onDrillConfigChange({ ...drillConfig, skillFocus: nextSkill })}
        />
      </div>
    </div>
  );
}

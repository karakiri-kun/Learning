import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Loader2,
  Lock,
  PenTool,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { DIFFICULTY_META, MASTERY_PREDICT_BANK, SKILL_FOCUS_META } from '../../data/masteryBank';
import {
  buildCumulativeLessonRange,
  computeAdaptiveProblemTarget,
  DIFFICULTY_TIER_KEYS,
  isSkillRelevantToLessons,
  NON_AUTO_SKILL_KEYS,
  reconcileDrillConfigForLessons,
} from '../../utils/masteryEngine';
import { useMasteryPaneState, useTutorStream } from '../../context/WorkbenchContext';
import { cleanStreamingPreview } from '../../utils/sseParser';
import { DarkSelect, type DarkSelectOption } from '../DarkSelect';
import { DrillResultCards } from './DrillResultCards';
import { formatSkillLessonBadge } from './masteryShared';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillConfig,
  DrillSkillFocus,
  LessonSpec,
  MasteryStats,
  PredictQuestion,
  TutorMode,
  TutorResponse,
} from '../../types/workbench';

export interface DrillLabTabProps {
  isActive: boolean;
  activeLesson?: LessonSpec;
  lessons?: LessonSpec[];
  unlockedLessonIds?: number[];
  maxUnlockedLessonId?: number;
  completedLessons?: number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
  allQuestions?: PredictQuestion[];
  stats?: MasteryStats;
  drillConfig?: DrillConfig;
  isTutorLoading?: boolean;
  tutorLoadingMode?: TutorMode | null;
  tutorError?: string | null;
  drillResponse?: TutorResponse | null;
  drillCheckResult?: TutorResponse | null;
  activeDrill?: ActiveDrillContext | null;
  activeTaskSpec?: ActiveTaskSpecContext | null;
  onDrillConfigChange?: (next: DrillConfig) => void;
  onRunDrill?: (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => void;
  onPrefetchSingleDrill?: (
    mode: 'scratch-challenge' | 'fix-bug',
    config?: DrillConfig
  ) => void;
  onCancelTutor?: () => void;
  onLoadDrillCode?: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
  onSelectActiveDrillPreview?: () => void;
}

export const DrillLabTab = memo(function DrillLabTab(props: DrillLabTabProps) {
  const pane = useMasteryPaneState();
  const isActive = props.isActive;
  const activeLesson = props.activeLesson ?? pane.activeLesson;
  const lessons = props.lessons ?? pane.lessons;
  const unlockedLessonIds = props.unlockedLessonIds ?? pane.gateSnapshot.unlockedLessonIds;
  const maxUnlockedLessonId =
    props.maxUnlockedLessonId ?? pane.gateSnapshot.maxUnlockedLessonId;
  const completedLessons = props.completedLessons ?? pane.completedLessons;
  const errorCountsByLesson = props.errorCountsByLesson ?? pane.errorCountsByLesson;
  const stats = props.stats ?? pane.masteryStats;
  const drillConfig = props.drillConfig ?? pane.drillConfig;
  const isTutorLoading = props.isTutorLoading ?? pane.isTutorLoading;
  const tutorLoadingMode =
    props.tutorLoadingMode !== undefined ? props.tutorLoadingMode : pane.tutorLoadingMode;
  const tutorError = props.tutorError !== undefined ? props.tutorError : pane.tutorError;
  const drillResponse =
    props.drillResponse !== undefined ? props.drillResponse : pane.drillResponse;
  const drillCheckResult =
    props.drillCheckResult !== undefined ? props.drillCheckResult : pane.drillCheckResult;
  const activeDrill = props.activeDrill !== undefined ? props.activeDrill : pane.activeDrill;
  const activeTaskSpec =
    props.activeTaskSpec !== undefined ? props.activeTaskSpec : pane.activeTaskSpec;
  const onDrillConfigChange = props.onDrillConfigChange ?? pane.onDrillConfigChange;
  const onRunDrill = props.onRunDrill ?? pane.onRunDrill;
  const onPrefetchSingleDrill = props.onPrefetchSingleDrill ?? pane.onPrefetchSingleDrill;
  const onCancelTutor = props.onCancelTutor ?? pane.onCancelTutor;
  const onLoadDrillCode = props.onLoadDrillCode ?? pane.onLoadDrillCode;
  const onSelectActiveDrillPreview =
    props.onSelectActiveDrillPreview ?? pane.onSelectActiveDrillPreview;

  const fallbackAllQuestions = useMemo(
    () => [...pane.aiPredictQuestions, ...MASTERY_PREDICT_BANK],
    [pane.aiPredictQuestions]
  );
  const allQuestions = props.allQuestions ?? fallbackAllQuestions;

  const { streamingText, tutorStatusText } = useTutorStream();
  const liveStreamBody = useMemo(
    () => (isActive && streamingText ? cleanStreamingPreview(streamingText) : ''),
    [isActive, streamingText]
  );
  const [showFocusConfig, setShowFocusConfig] = useState<boolean>(true);
  const [revealedHints, setRevealedHints] = useState<number>(0);
  const [justLoadedDrill, setJustLoadedDrill] = useState<boolean>(false);
  const drillLoadTimerRef = useRef<number | null>(null);
  const prefetchTimerRef = useRef<number | null>(null);
  const checkCardRef = useRef<HTMLDivElement | null>(null);

  const adaptiveTarget = useMemo(
    () =>
      computeAdaptiveProblemTarget({
        stats,
        activeLessonId: activeLesson.id,
        completedLessons,
        errorCountsByLesson,
        allQuestions,
      }),
    [stats, activeLesson.id, completedLessons, errorCountsByLesson, allQuestions]
  );

  const effectiveDrillConfig = useMemo<DrillConfig>(
    () =>
      drillConfig.skillFocus === 'auto' &&
      !drillConfig.targetMisconception &&
      adaptiveTarget.targetMisconception
        ? {
            ...drillConfig,
            targetMisconception: adaptiveTarget.targetMisconception,
          }
        : drillConfig,
    [drillConfig, adaptiveTarget.targetMisconception]
  );

  useEffect(() => {
    setRevealedHints(0);
    setJustLoadedDrill(false);
  }, [activeLesson.id, drillResponse?.title]);

  useEffect(() => {
    if (!isActive) return;
    if ((isTutorLoading && tutorLoadingMode === 'check-code') || drillCheckResult) {
      checkCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isActive, isTutorLoading, tutorLoadingMode, drillCheckResult]);

  useEffect(() => {
    return () => {
      if (drillLoadTimerRef.current) window.clearTimeout(drillLoadTimerRef.current);
      if (prefetchTimerRef.current !== null) window.clearTimeout(prefetchTimerRef.current);
    };
  }, []);

  const cancelScheduledPrefetch = () => {
    if (prefetchTimerRef.current !== null) {
      window.clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
  };

  const schedulePrefetch = (mode: 'scratch-challenge' | 'fix-bug') => {
    if (!onPrefetchSingleDrill || isTutorLoading) return;
    cancelScheduledPrefetch();
    prefetchTimerRef.current = window.setTimeout(() => {
      prefetchTimerRef.current = null;
      onPrefetchSingleDrill(mode, effectiveDrillConfig);
    }, 300);
  };

  const handleDrillTrigger = (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => {
    cancelScheduledPrefetch();
    if (mode !== 'check-code') {
      setRevealedHints(0);
    }
    onRunDrill(mode, configOverride ?? effectiveDrillConfig);
  };

  const isPreviewingDifferentDrill = Boolean(
    activeDrill && drillResponse && drillResponse.title !== activeDrill.title
  );

  const handleLoadDrillClick = (resp: TutorResponse) => {
    if (!resp.starterCode) return;
    const drillMode = resp.mode === 'fix-bug' ? 'fix-bug' : 'scratch-challenge';
    onLoadDrillCode(resp.starterCode, resp.title, {
      mode: drillMode,
      title: resp.title,
      explanation: resp.explanation,
      requirements: resp.requirements,
      starterCode: resp.starterCode,
      lessonIds: effectiveDrillConfig.lessonIds,
      difficulty: effectiveDrillConfig.difficulty,
      skillFocus: effectiveDrillConfig.skillFocus,
      ...(resp.verificationHarness ? { verificationHarness: resp.verificationHarness } : {}),
    });
    setJustLoadedDrill(true);
    if (drillLoadTimerRef.current) window.clearTimeout(drillLoadTimerRef.current);
    drillLoadTimerRef.current = window.setTimeout(() => setJustLoadedDrill(false), 1100);
  };

  const unlockedList = useMemo(
    () =>
      unlockedLessonIds && unlockedLessonIds.length > 0
        ? unlockedLessonIds
        : lessons.map((l) => l.id),
    [unlockedLessonIds, lessons]
  );
  const unlockedSet = useMemo(() => new Set(unlockedList), [unlockedList]);
  const frontierLessonId =
    maxUnlockedLessonId ?? unlockedList[unlockedList.length - 1] ?? activeLesson.id;

  const handleToggleFocusedLesson = (id: number) => {
    if (!unlockedSet.has(id)) return;
    const exists = drillConfig.lessonIds.includes(id);
    if (exists && drillConfig.lessonIds.length === 1) return;
    const nextIds = exists
      ? drillConfig.lessonIds.filter((item) => item !== id)
      : [...drillConfig.lessonIds, id].sort((a, b) => a - b);
    onDrillConfigChange(reconcileDrillConfigForLessons(drillConfig, nextIds));
  };

  const focusedSkillOptions = useMemo<DarkSelectOption<DrillSkillFocus>[]>(() => {
    const relevantKeys = NON_AUTO_SKILL_KEYS.filter(
      (key) =>
        isSkillRelevantToLessons(key, drillConfig.lessonIds) ||
        key === drillConfig.skillFocus
    );
    return [
      {
        value: 'auto',
        label: SKILL_FOCUS_META.auto.label,
        triggerLabel: SKILL_FOCUS_META.auto.label,
        description: SKILL_FOCUS_META.auto.description,
      },
      ...relevantKeys.map((key) => ({
        value: key,
        label: SKILL_FOCUS_META[key].label,
        triggerLabel: SKILL_FOCUS_META[key].label,
        description: SKILL_FOCUS_META[key].description,
        meta: formatSkillLessonBadge(SKILL_FOCUS_META[key].lessons, lessons.length),
      })),
    ];
  }, [drillConfig.lessonIds, drillConfig.skillFocus, lessons.length]);

  const scopeLabel =
    drillConfig.lessonIds.length === lessons.length
      ? `All ${lessons.length} Lessons`
      : drillConfig.lessonIds.length > 1
        ? `Lessons ${drillConfig.lessonIds.join(', ')}`
        : `Lesson ${drillConfig.lessonIds[0] ?? activeLesson.id}`;

  return (
    <div className="space-y-3.5" hidden={!isActive}>
      {/* Drill Focus Configurator Card */}
      <div className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <h2 className="text-sm font-semibold text-[#F5F7FA]">
              Spec-Locked AI Drill Lab
            </h2>
            <div className="text-[11px] font-mono text-[#9CA3AF]">
              Scope: <span className="text-[#ECEEF2]">{scopeLabel}</span> ·{' '}
              <span className="text-[#E05A2B]">
                {DIFFICULTY_META[drillConfig.difficulty].shortLabel}
              </span>{' '}
              · <span>{SKILL_FOCUS_META[drillConfig.skillFocus].shortLabel}</span>
            </div>
          </div>

          <button
            type="button"
            aria-expanded={showFocusConfig}
            onClick={() => setShowFocusConfig((prev) => !prev)}
            className="px-2 py-1 text-xs font-medium rounded-[4px] border bg-[#131518] text-[#C4C9D4] border-[#2C313D] hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <SlidersHorizontal className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
            <span>{showFocusConfig ? 'Hide Focus' : 'Configure Focus'}</span>
            {showFocusConfig ? (
              <ChevronUp className="w-3 h-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3" aria-hidden="true" />
            )}
          </button>
        </div>

        {showFocusConfig && (
          <div className="pt-2.5 border-t border-[#262A34] space-y-3">
            {/* Multi-Lesson Mix Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-mono text-[#9CA3AF]">
                  Combine Lessons ({drillConfig.lessonIds.length} selected)
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      onDrillConfigChange(
                        reconcileDrillConfigForLessons(drillConfig, unlockedList)
                      )
                    }
                    className="text-[#E05A2B] hover:text-[#F07347] font-medium"
                  >
                    {unlockedList.length < lessons.length
                      ? `All Unlocked (${unlockedList.length})`
                      : `All ${lessons.length}`}
                  </button>
                  {frontierLessonId >= 2 && (
                    <>
                      <span aria-hidden="true" className="text-[#525866]">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onDrillConfigChange({
                            lessonIds: buildCumulativeLessonRange(frontierLessonId).filter((id) =>
                              unlockedSet.has(id)
                            ),
                            difficulty: 'edge-case',
                            skillFocus: 'auto',
                          })
                        }
                        className="text-emerald-300 hover:text-emerald-200 font-medium"
                      >
                        Combined L1–{frontierLessonId}
                      </button>
                    </>
                  )}
                  <span aria-hidden="true" className="text-[#525866]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onDrillConfigChange(
                        reconcileDrillConfigForLessons(drillConfig, [activeLesson.id])
                      )
                    }
                    className="text-[#9CA3AF] hover:text-[#ECEEF2] font-medium"
                  >
                    Lesson {activeLesson.id} only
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
                      onClick={() => handleToggleFocusedLesson(l.id)}
                      className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                        isLocked
                          ? 'bg-[#111317] text-[#5B6270] border-[#20232C] opacity-65 cursor-not-allowed'
                          : selected
                            ? 'bg-[#262932] text-white border-[#E05A2B]/70'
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
            </div>

            {/* Difficulty Tier */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono text-[#9CA3AF]">Difficulty Tier</div>
              <div className="grid grid-cols-3 gap-1.5">
                {DIFFICULTY_TIER_KEYS.map((key) => {
                  const active = drillConfig.difficulty === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onDrillConfigChange({ ...drillConfig, difficulty: key })
                      }
                      className={`px-2 py-1.5 text-xs font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                        active
                          ? 'bg-[#262932] text-white border-[#E05A2B]/70'
                          : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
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
                <span className="text-[11px] font-mono text-[#9CA3AF]">
                  Targeted Property / Edge Case
                </span>
                <span className="text-[10px] font-mono text-[#7D8594]">
                  {focusedSkillOptions.length - 1} relevant for scope
                </span>
              </div>
              <DarkSelect
                id="focused-skill-select"
                ariaLabel="Targeted property or edge case"
                value={drillConfig.skillFocus}
                options={focusedSkillOptions}
                activeAccent={drillConfig.skillFocus !== 'auto'}
                onChange={(nextSkill) =>
                  onDrillConfigChange({
                    ...drillConfig,
                    skillFocus: nextSkill,
                  })
                }
              />
            </div>

            {/* Adaptive Mastery Target & 1-Click Calibration */}
            <div className="pt-2.5 border-t border-[#242832] flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#E05A2B] flex items-center gap-1">
                  <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Adaptive Drill Target</span>
                </div>
                <div className="text-[11px] text-[#D4D9E2] leading-snug">
                  {adaptiveTarget.rationale}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const safeLessons = adaptiveTarget.config.lessonIds.filter((id) =>
                    unlockedSet.has(id)
                  );
                  onDrillConfigChange({
                    ...adaptiveTarget.config,
                    lessonIds: safeLessons.length > 0 ? safeLessons : [activeLesson.id],
                  });
                }}
                className="px-2.5 py-1 text-[11px] font-medium rounded-[4px] border bg-[#131518] text-[#ECEEF2] border-[#E05A2B]/60 hover:bg-[#262932] flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <Sparkles className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>Calibrate to My Mastery</span>
              </button>
            </div>
          </div>
        )}

        {/* 3 Primary Drill Actions */}
        <div className="space-y-1.5 pt-1">
          <button
            type="button"
            disabled={isTutorLoading}
            onPointerEnter={() => schedulePrefetch('scratch-challenge')}
            onPointerLeave={cancelScheduledPrefetch}
            onFocus={() => schedulePrefetch('scratch-challenge')}
            onBlur={cancelScheduledPrefetch}
            onClick={() => handleDrillTrigger('scratch-challenge')}
            className="tactile-primary w-full px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-50 rounded-[4px] flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            <span className="flex items-center gap-2">
              <PenTool className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Generate Write-from-Scratch Challenge</span>
            </span>
            {isTutorLoading && tutorLoadingMode === 'scratch-challenge' && (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            )}
          </button>

          <button
            type="button"
            disabled={isTutorLoading}
            onPointerEnter={() => schedulePrefetch('fix-bug')}
            onPointerLeave={cancelScheduledPrefetch}
            onFocus={() => schedulePrefetch('fix-bug')}
            onBlur={cancelScheduledPrefetch}
            onClick={() => handleDrillTrigger('fix-bug')}
            className="tactile-surface w-full px-3.5 py-2 text-xs font-medium text-[#F3F4F6] bg-[#222630] hover:bg-[#2C313F] disabled:opacity-50 border border-[#343A48] rounded-[4px] flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <span className="flex items-center gap-2">
              <Bug className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span>Generate Fix-the-Type-Error Bug</span>
            </span>
            {isTutorLoading && tutorLoadingMode === 'fix-bug' && (
              <Loader2 className="w-3.5 h-3.5 text-[#E05A2B] animate-spin shrink-0" />
            )}
          </button>

          <button
            type="button"
            data-testid="check-code-btn"
            disabled={isTutorLoading}
            onClick={() => handleDrillTrigger('check-code')}
            className="tactile-surface w-full px-3.5 py-2 text-xs font-medium text-[#F3F4F6] bg-[#14171D] hover:bg-[#1E222B] disabled:opacity-50 border border-[#2C313E] rounded-[4px] flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <span className="flex items-center gap-2">
              <ClipboardCheck
                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span>Check My Code &amp; Give Feedback</span>
            </span>
            {isTutorLoading && tutorLoadingMode === 'check-code' && (
              <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
            )}
          </button>
        </div>
      </div>

      {/* Active Drill / Step Context Line */}
      {activeDrill ? (
        <div className="px-3 py-2 rounded-md bg-[#131518] border border-[#262A34] text-[11px] text-[#9CA3AF] flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[#E05A2B] font-mono shrink-0">Active in editor:</span>
            <span className="text-[#CBD1DC] truncate">{activeDrill.title}</span>
          </div>
          {isPreviewingDifferentDrill && onSelectActiveDrillPreview && (
            <button
              type="button"
              onClick={onSelectActiveDrillPreview}
              className="px-2 py-0.5 text-[11px] font-medium text-[#ECEEF2] hover:text-white bg-[#1E2129] hover:bg-[#272B36] border border-[#303542] rounded-[4px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              View Active Drill
            </button>
          )}
        </div>
      ) : activeTaskSpec ? (
        <div className="px-3 py-2 rounded-md bg-[#131518] border border-[#262A34] text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
          <span className="text-emerald-400 font-mono shrink-0">
            Step {activeTaskSpec.stepNumber}:
          </span>
          <span className="text-[#CBD1DC] truncate">{activeTaskSpec.title}</span>
        </div>
      ) : null}

      {tutorError && (
        <div
          role="alert"
          className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed"
        >
          {tutorError}
        </div>
      )}

      <DrillResultCards
        activeLesson={activeLesson}
        activeDrill={activeDrill}
        isTutorLoading={isTutorLoading}
        tutorLoadingMode={tutorLoadingMode}
        tutorStatusText={tutorStatusText}
        liveStreamBody={liveStreamBody}
        drillCheckResult={drillCheckResult}
        drillResponse={drillResponse}
        isPreviewingDifferentDrill={isPreviewingDifferentDrill}
        justLoadedDrill={justLoadedDrill}
        revealedHints={revealedHints}
        checkCardRef={checkCardRef}
        onCancelTutor={onCancelTutor}
        onLoadDrillClick={handleLoadDrillClick}
        onToggleHint={() =>
          setRevealedHints((prev) =>
            drillResponse && prev < drillResponse.hints.length ? prev + 1 : 0
          )
        }
      />
    </div>
  );
});

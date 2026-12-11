import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Bug, ChevronDown, ChevronUp, ClipboardCheck, Loader2, PenTool, SlidersHorizontal, Sparkles } from 'lucide-react';
import { MASTERY_PREDICT_BANK, SKILL_FOCUS_META } from '../../data/masteryBank';
import { getMicroSkillById, getMicroSkillsForLesson } from '../../data/microSkillGraph';
import {
  computeAdaptiveProblemTarget,
  computeSkillMasteryScore,
  isSkillRelevantToLessons,
  NON_AUTO_SKILL_KEYS,
  reconcileDrillConfigForLessons,
} from '../../utils/masteryEngine';
import { useMasteryPaneState, useTutorStream } from '../../context/WorkbenchContext';
import { cleanStreamingPreview } from '../../utils/sseParser';
import type { DarkSelectOption } from '../DarkSelect';
import { DrillResultCards } from './DrillResultCards';
import { DrillScopeConfigPanel } from './DrillScopeConfigPanel';
import { formatSkillLessonBadge } from './masteryShared';
import { generateProceduralRustDrill } from '../../utils/rust/proceduralRustEngine';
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
  onRunDrill?: (mode: 'scratch-challenge' | 'fix-bug' | 'check-code', configOverride?: DrillConfig) => void;
  onPrefetchSingleDrill?: (mode: 'scratch-challenge' | 'fix-bug', config?: DrillConfig) => void;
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
  const maxUnlockedLessonId = props.maxUnlockedLessonId ?? pane.gateSnapshot.maxUnlockedLessonId;
  const completedLessons = props.completedLessons ?? pane.completedLessons;
  const errorCountsByLesson = props.errorCountsByLesson ?? pane.errorCountsByLesson;
  const stats = props.stats ?? pane.masteryStats;
  const drillConfig = props.drillConfig ?? pane.drillConfig;
  const isTutorLoading = props.isTutorLoading ?? pane.isTutorLoading;
  const tutorLoadingMode = props.tutorLoadingMode !== undefined ? props.tutorLoadingMode : pane.tutorLoadingMode;
  const tutorError = props.tutorError !== undefined ? props.tutorError : pane.tutorError;
  const drillResponse = props.drillResponse !== undefined ? props.drillResponse : pane.drillResponse;
  const drillCheckResult = props.drillCheckResult !== undefined ? props.drillCheckResult : pane.drillCheckResult;
  const activeDrill = props.activeDrill !== undefined ? props.activeDrill : pane.activeDrill;
  const activeTaskSpec = props.activeTaskSpec !== undefined ? props.activeTaskSpec : pane.activeTaskSpec;
  const onDrillConfigChange = props.onDrillConfigChange ?? pane.onDrillConfigChange;
  const onRunDrill = props.onRunDrill ?? pane.onRunDrill;
  const onPrefetchSingleDrill = props.onPrefetchSingleDrill ?? pane.onPrefetchSingleDrill;
  const onCancelTutor = props.onCancelTutor ?? pane.onCancelTutor;
  const onLoadDrillCode = props.onLoadDrillCode ?? pane.onLoadDrillCode;
  const onSelectActiveDrillPreview = props.onSelectActiveDrillPreview ?? pane.onSelectActiveDrillPreview;

  const fallbackAllQuestions = useMemo(() => [...pane.aiPredictQuestions, ...MASTERY_PREDICT_BANK], [pane.aiPredictQuestions]);
  const allQuestions = props.allQuestions ?? fallbackAllQuestions;

  const { streamingText, tutorStatusText } = useTutorStream();
  const liveStreamBody = useMemo(() => (isActive && streamingText ? cleanStreamingPreview(streamingText) : ''), [isActive, streamingText]);
  const [showFocusConfig, setShowFocusConfig] = useState<boolean>(false);
  const [revealedHints, setRevealedHints] = useState<number>(0);
  const [justLoadedDrill, setJustLoadedDrill] = useState<boolean>(false);
  const [localProceduralDrill, setLocalProceduralDrill] = useState<TutorResponse | null>(null);
  const procSeqRef = useRef<number>(1);
  const effectiveDrillResponse = localProceduralDrill ?? drillResponse;
  const drillLoadTimerRef = useRef<number | null>(null);
  const prefetchTimerRef = useRef<number | null>(null);
  const checkCardRef = useRef<HTMLDivElement | null>(null);
  const lastAutoLoadedKeyRef = useRef<string | null>(
    drillResponse?.title ? `${drillResponse.mode ?? 'drill'}:${drillResponse.title}` : null
  );

  const adaptiveTarget = useMemo(
    () => computeAdaptiveProblemTarget({ stats, activeLessonId: activeLesson.id, completedLessons, errorCountsByLesson, allQuestions }),
    [stats, activeLesson.id, completedLessons, errorCountsByLesson, allQuestions]
  );

  const primaryLessonId = drillConfig.lessonIds[0] ?? activeLesson.id;
  const lessonKcs = useMemo(() => getMicroSkillsForLesson(primaryLessonId), [primaryLessonId]);
  const activeKc = useMemo(
    () => getMicroSkillById(drillConfig.microSkillId) ?? lessonKcs[0],
    [drillConfig.microSkillId, lessonKcs]
  );

  const prescribedSkillKey: Exclude<DrillSkillFocus, 'auto'> = useMemo(() => {
    if (drillConfig.skillFocus !== 'auto') return drillConfig.skillFocus;
    if (adaptiveTarget.config.skillFocus !== 'auto') return adaptiveTarget.config.skillFocus;
    return activeLesson.primarySkill;
  }, [activeLesson.primarySkill, adaptiveTarget.config.skillFocus, drillConfig.skillFocus]);

  const prescribedSkillMeta = SKILL_FOCUS_META[prescribedSkillKey];
  const prescribedSkillScore = useMemo(
    () => computeSkillMasteryScore(stats.bySkill[prescribedSkillKey]),
    [prescribedSkillKey, stats.bySkill]
  );

  const effectiveDrillConfig = useMemo<DrillConfig>(
    () => ({
      ...drillConfig,
      skillFocus: drillConfig.skillFocus === 'auto' ? prescribedSkillKey : drillConfig.skillFocus,
      microSkillId: drillConfig.microSkillId ?? activeKc?.id,
      targetMisconception:
        drillConfig.targetMisconception ??
        (activeKc ? `${activeKc.code} · ${activeKc.shortLabel} (${activeKc.specRef}): ${activeKc.invariant}` : undefined) ??
        adaptiveTarget.targetMisconception ??
        `Master ${prescribedSkillMeta.label} (${prescribedSkillScore.effectivePct}% current vs 80% gate)`,
    }),
    [activeKc, adaptiveTarget.targetMisconception, drillConfig, prescribedSkillKey, prescribedSkillMeta.label, prescribedSkillScore.effectivePct]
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
      setLocalProceduralDrill(null);
    }
    onRunDrill(mode, configOverride ?? effectiveDrillConfig);
  };

  const handleInstantProceduralDrill = (mode: 'scratch-challenge' | 'fix-bug') => {
    const seed = (Date.now() % 10000) + procSeqRef.current++ * 73 + primaryLessonId * 19;
    const generated = generateProceduralRustDrill({
      lessonId: primaryLessonId,
      mode,
      seed,
      microSkillId: effectiveDrillConfig.microSkillId,
    });
    setRevealedHints(0);
    setLocalProceduralDrill(generated);
    handleLoadDrillClick(generated);
  };

  const isPreviewingDifferentDrill = Boolean(
    activeDrill && effectiveDrillResponse && effectiveDrillResponse.title !== activeDrill.title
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

  useEffect(() => {
    if (!isActive || !drillResponse?.starterCode || !drillResponse.title) return;
    const key = `${drillResponse.mode ?? 'drill'}:${drillResponse.title}`;
    if (lastAutoLoadedKeyRef.current === key) return;
    lastAutoLoadedKeyRef.current = key;
    handleLoadDrillClick(drillResponse);
  });

  const unlockedList = useMemo(
    () => (unlockedLessonIds && unlockedLessonIds.length > 0 ? unlockedLessonIds : lessons.map((l) => l.id)),
    [unlockedLessonIds, lessons]
  );
  const unlockedSet = useMemo(() => new Set(unlockedList), [unlockedList]);
  const frontierLessonId = maxUnlockedLessonId ?? unlockedList[unlockedList.length - 1] ?? activeLesson.id;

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
      (key) => isSkillRelevantToLessons(key, drillConfig.lessonIds) || key === drillConfig.skillFocus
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

  const prescriptionRationale =
    drillConfig.targetMisconception ||
    (activeKc ? `${activeKc.code} (${activeKc.specRef}): ${activeKc.invariant}` : adaptiveTarget.rationale);

  return (
    <div className="space-y-3.5" hidden={!isActive}>
      {/* Guide's Prescribed Drill Brief (Settings collapsed by default) */}
      <div
        data-testid="prescribed-drill-brief"
        className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--course-accent)] flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Your Guide’s Prescribed Drill · {activeKc ? activeKc.code : 'Atomic Target'}</span>
            </div>
            <h2 className="text-sm font-semibold text-[#F5F7FA] leading-snug">
              Train {activeKc ? `${activeKc.code} · ${activeKc.shortLabel}` : prescribedSkillMeta.label}
            </h2>
            <div className="text-[11px] font-mono text-[#9CA3AF]">
              Scope: <span className="text-[#ECEEF2]">{scopeLabel}</span> · Track:{' '}
              <span className="text-[#ECEEF2]">{prescribedSkillMeta.shortLabel}</span> · Mastery:{' '}
              <span className={prescribedSkillScore.effectivePct >= 80 ? 'text-emerald-400' : 'text-[var(--course-accent)]'}>
                {prescribedSkillScore.effectivePct}% (80% target)
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="toggle-drill-focus-config-btn"
            aria-expanded={showFocusConfig}
            onClick={() => setShowFocusConfig((prev) => !prev)}
            className="px-2 py-1 text-[11px] font-medium rounded-[4px] border bg-[#131518] text-[#C4C9D4] border-[#2C313D] hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <SlidersHorizontal className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
            <span>{showFocusConfig ? 'Hide Options' : 'Customize Scope'}</span>
            {showFocusConfig ? <ChevronUp className="w-3 h-3" aria-hidden="true" /> : <ChevronDown className="w-3 h-3" aria-hidden="true" />}
          </button>
        </div>

        {lessonKcs.length > 0 && drillConfig.lessonIds.length === 1 && (
          <div data-testid="drill-micro-skill-selector" className="flex items-center gap-1.5 flex-wrap">
            {lessonKcs.map((kc) => {
              const selected = activeKc?.id === kc.id;
              return (
                <button
                  key={kc.id}
                  type="button"
                  data-testid={`select-drill-kc-${kc.id}`}
                  aria-pressed={selected}
                  onClick={() => {
                    const next: DrillConfig = {
                      ...drillConfig,
                      skillFocus: kc.parentSkill,
                      microSkillId: kc.id,
                      targetMisconception: `${kc.code} · ${kc.shortLabel} (${kc.specRef}): ${kc.invariant}`,
                    };
                    onDrillConfigChange(next);
                    handleDrillTrigger('fix-bug', next);
                  }}
                  className={`px-2 py-1 text-[11px] font-mono rounded-[4px] border transition-colors ${
                    selected
                      ? 'bg-[#262932] text-white border-[var(--course-accent)]'
                      : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                  }`}
                >
                  {kc.code} · {kc.shortLabel}
                </button>
              );
            })}
          </div>
        )}

        <p className="text-xs text-[#D4D9E2] leading-relaxed bg-[#13151A] border border-[#252934] rounded-[4px] px-2.5 py-2">
          <span className="font-semibold text-[var(--course-accent)]">Formal Spec Invariant: </span>
          {prescriptionRationale}
        </p>

        {showFocusConfig && (
          <DrillScopeConfigPanel
            activeLesson={activeLesson}
            lessons={lessons}
            drillConfig={drillConfig}
            unlockedList={unlockedList}
            unlockedSet={unlockedSet}
            frontierLessonId={frontierLessonId}
            adaptiveConfig={adaptiveTarget.config}
            focusedSkillOptions={focusedSkillOptions}
            onToggleFocusedLesson={handleToggleFocusedLesson}
            onDrillConfigChange={onDrillConfigChange}
          />
        )}

        <div className="space-y-1.5 pt-1">
          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-1.5">
            <button type="button" data-testid="rust-instant-procedural-drill-btn" onClick={() => handleInstantProceduralDrill('scratch-challenge')} className="tactile-primary w-full px-3 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]">
              <PenTool className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>Instant Procedural Drill</span>
            </button>
            <button type="button" data-testid="rust-instant-fixbug-btn" onClick={() => handleInstantProceduralDrill('fix-bug')} className="tactile-surface w-full px-3 py-2 text-xs font-semibold text-emerald-200 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/40 rounded-[4px] flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]">
              <Bug className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>Instant Fix-the-Bug</span>
            </button>
          </div>
          <button type="button" data-testid="start-prescribed-drill-btn" disabled={isTutorLoading} onPointerEnter={() => schedulePrefetch('scratch-challenge')} onPointerLeave={cancelScheduledPrefetch} onFocus={() => schedulePrefetch('scratch-challenge')} onBlur={cancelScheduledPrefetch} onClick={() => handleDrillTrigger('scratch-challenge')} className="tactile-surface w-full px-3.5 py-2 text-xs font-medium text-[#F3F4F6] bg-[#222630] hover:bg-[#2C313F] disabled:opacity-50 border border-[#343A48] rounded-[4px] flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]">
            <span className="flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0" aria-hidden="true" /><span>{activeDrill ? `AI Prescribed ${prescribedSkillMeta.shortLabel} Challenge` : `AI Prescribed ${prescribedSkillMeta.shortLabel} Drill`}</span></span>
            {isTutorLoading && tutorLoadingMode === 'scratch-challenge' && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
          </button>
          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-1.5">
            <button type="button" disabled={isTutorLoading} onPointerEnter={() => schedulePrefetch('fix-bug')} onPointerLeave={cancelScheduledPrefetch} onFocus={() => schedulePrefetch('fix-bug')} onBlur={cancelScheduledPrefetch} onClick={() => handleDrillTrigger('fix-bug')} className="tactile-surface w-full px-3 py-2 text-xs font-medium text-[#F3F4F6] bg-[#222630] hover:bg-[#2C313F] disabled:opacity-50 border border-[#343A48] rounded-[4px] flex items-center justify-between gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]">
              <span className="flex items-center gap-1.5 truncate"><Bug className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0" aria-hidden="true" /><span className="truncate">AI Fix-the-Bug ({prescribedSkillMeta.shortLabel})</span></span>
              {isTutorLoading && tutorLoadingMode === 'fix-bug' && <Loader2 className="w-3.5 h-3.5 text-[var(--course-accent)] animate-spin shrink-0" />}
            </button>
            <button type="button" data-testid="check-code-btn" disabled={isTutorLoading} onClick={() => handleDrillTrigger('check-code')} className="tactile-surface w-full px-3 py-2 text-xs font-medium text-[#F3F4F6] bg-[#14171D] hover:bg-[#1E222B] disabled:opacity-50 border border-[#2C313E] rounded-[4px] flex items-center justify-between gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]">
              <span className="flex items-center gap-1.5 truncate"><ClipboardCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" /><span className="truncate">Check My Code &amp; Give Feedback</span></span>
              {isTutorLoading && tutorLoadingMode === 'check-code' && <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />}
            </button>
          </div>
        </div>
      </div>

      {activeDrill ? (
        <div className="px-3 py-2 rounded-md bg-[#131518] border border-[#262A34] text-[11px] text-[#9CA3AF] flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[var(--course-accent)] font-mono shrink-0">Active in editor:</span>
            <span className="text-[#CBD1DC] truncate">{activeDrill.title}</span>
          </div>
          {isPreviewingDifferentDrill && onSelectActiveDrillPreview && (
            <button
              type="button"
              onClick={onSelectActiveDrillPreview}
              className="px-2 py-0.5 text-[11px] font-medium text-[#ECEEF2] hover:text-white bg-[#1E2129] hover:bg-[#272B36] border border-[#303542] rounded-[4px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              View Active Drill
            </button>
          )}
        </div>
      ) : activeTaskSpec ? (
        <div className="px-3 py-2 rounded-md bg-[#131518] border border-[#262A34] text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
          <span className="text-emerald-400 font-mono shrink-0">Step {activeTaskSpec.stepNumber}:</span>
          <span className="text-[#CBD1DC] truncate">{activeTaskSpec.title}</span>
        </div>
      ) : null}

      {tutorError && (
        <div role="alert" className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed">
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
        drillResponse={effectiveDrillResponse}
        isPreviewingDifferentDrill={isPreviewingDifferentDrill}
        justLoadedDrill={justLoadedDrill}
        revealedHints={revealedHints}
        checkCardRef={checkCardRef}
        onCancelTutor={onCancelTutor}
        onLoadDrillClick={handleLoadDrillClick}
        onToggleHint={() =>
          setRevealedHints((prev) => (effectiveDrillResponse && prev < effectiveDrillResponse.hints.length ? prev + 1 : 0))
        }
      />
    </div>
  );
});

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { MathModuleSpec } from '../../types/course';
import { resolveLessonChapterPlan, type LessonChapterId } from '../../utils/math/foundationsEngine';
import { getMathTopicIntuition } from '../../utils/math/mathTopicIntuition';
import { getTopicAnchorGoal } from '../../utils/math/topicAnchorGoals';
import { loadLessonStageProgress, saveLessonStageProgress } from '../../utils/sessionContinuity';
import { decodeIeee754Bits, IEEE754_PRESETS } from '../../utils/visualizers/ieee754Bits';
import { HeroIeee754Stage } from './HeroIeee754Stage';
import { LessonDiscoveryBar } from './LessonDiscoveryBar';
import { LessonFormulaTheater } from './LessonFormulaTheater';
import { getBayesMissionsForModule, getIeeeMissionsForModule, type BayesLiveState } from './lessonMissions';
import { MathFoundationsStage, type FoundationsChapterId } from './MathFoundationsStage';
import { getFoundationChaptersForModule, isMissionBackedFoundationChapter } from './foundationLabRegistry';
import { getModuleInitialPresetId, resolveModuleWorkedPreset, stripDirectionalVisualCue, type IeeeFieldRole } from './mathLessonFlow';
import { useLanguage } from '../../hooks/useLanguage';
import { MathInlineText } from './MathInlineText';
import { ConceptSequenceBridgeCard } from './conceptEngine/ConceptSequenceBridgeCard';
import { getConceptSequenceBridgeChapters, getConceptSequenceForModule } from '../../data/courses/conceptSequenceRegistry';
import { MathVisualizerWidget } from './MathVisualizerWidget';
import { getGuidedLabMissionsForModule } from './labMissionRegistry';
import { CrossCourseCallbackCard } from './CrossCourseCallbackCard';
import { TopicModeHeader } from '../navigation/TopicModeHeader';

interface MissionProgress {
  idx: number;
  solved: boolean;
  complete: boolean;
}

const INITIAL_MISSION: MissionProgress = { idx: 0, solved: false, complete: false };

interface MathTopicLessonStageProps {
  module: MathModuleSpec;
  doneCount: number;
  totalCount: number;
  nextPracticeLabel: string;
  initialChapter?: LessonChapterId;
  returnToProblemLabel?: string | null;
  onChapterChange?: (chapterId: LessonChapterId) => void;
  onBackToTopics: () => void;
  onStartPractice: () => void;
}

/**
 * Unrushed, ground-zero interactive Topic Lesson canvas:
 * - Topic 1 of IEEE 754 walks through Decimal vs Binary -> Binary Fractions -> Hexadecimal
 *   before introducing the 3-chamber 32-bit float stage.
 * - Topic 1 of Probability / Linear Algebra / Signals opens with a tactile zero-prereq primer.
 * - Primary CTA advances through learning chapters and only transitions to "Start Problem 1"
 *   once the learner reaches the final stage.
 */
export const MathTopicLessonStage = memo(function MathTopicLessonStage({
  module,
  doneCount,
  totalCount,
  nextPracticeLabel,
  initialChapter,
  returnToProblemLabel = null,
  onChapterChange,
  onBackToTopics,
  onStartPractice,
}: MathTopicLessonStageProps) {
  const isIeee = module.visualizerKind.startsWith('ieee754-');
  const isBayes = module.id === 'prob-m1';
  const intuition = getMathTopicIntuition(module);
  const anchorGoal = getTopicAnchorGoal(module.id);

  const activeConceptSequence = getConceptSequenceForModule(module.id);
  const bridgeChapters = useMemo(() => getConceptSequenceBridgeChapters(module.id), [module.id]);
  const chapterPlan = useMemo(() => resolveLessonChapterPlan({
    moduleId: module.id, moduleNumber: module.number, moduleTitle: module.title, moduleShortTitle: module.shortTitle,
    coreIdea: intuition.coreIdea, isIeee, doneCount,
    foundationChapters: getFoundationChaptersForModule(module.id), bridgeChapters,
  }), [bridgeChapters, doneCount, intuition.coreIdea, isIeee, module.id, module.number, module.shortTitle, module.title]);

  const [savedInitial] = useState(() => loadLessonStageProgress(module.id));
  const resolvedInitialChapter: LessonChapterId =
    initialChapter && chapterPlan.chapters.some((c) => c.id === initialChapter)
      ? initialChapter
      : savedInitial && chapterPlan.chapters.some((c) => c.id === savedInitial.chapterId)
        ? (savedInitial.chapterId as LessonChapterId)
        : chapterPlan.defaultChapterId;

  const initialBits32 = useMemo(() => {
    const presetId = getModuleInitialPresetId(module.id);
    const preset = IEEE754_PRESETS.find((p) => p.id === presetId) ?? IEEE754_PRESETS[0];
    return preset.bits32;
  }, [module.id]);

  const workedPreset = resolveModuleWorkedPreset(module.id);
  const ieeeMissions = useMemo(() => getIeeeMissionsForModule(module.id), [module.id]);
  const bayesMissions = useMemo(() => getBayesMissionsForModule(module.id), [module.id]);
  const guidedLabMissions = useMemo(() => getGuidedLabMissionsForModule(module.id), [module.id]);
  const totalLabMissions = isIeee ? ieeeMissions.length : isBayes ? bayesMissions.length : guidedLabMissions.length;

  const [chapterId, setChapterId] = useState<LessonChapterId>(resolvedInitialChapter);
  const [completedChapters, setCompletedChapters] = useState<ReadonlySet<LessonChapterId>>(
    () => new Set((savedInitial?.completedChapters ?? []) as LessonChapterId[])
  );
  const [ieeeBits, setIeeeBits] = useState<bigint>(initialBits32);
  const [spotlightRole, setSpotlightRole] = useState<IeeeFieldRole | null>(null);
  const [labMission, setLabMission] = useState<MissionProgress>(() =>
    savedInitial
      ? { idx: Math.min(savedInitial.labMissionIdx, Math.max(0, totalLabMissions - 1)), solved: false, complete: savedInitial.labMissionComplete }
      : INITIAL_MISSION
  );
  const [bayesRequest, setBayesRequest] = useState<{ prevalence: number; sensitivity: number; falsePos: number; seq: number } | null>(null);
  const currentChapterKey = `${module.id}:${chapterId}`;
  const [innerPendingState, setInnerPendingState] = useState<{ key: string; pending: boolean }>({
    key: '',
    pending: false,
  });
  const handleInnerPendingChange = useCallback(
    (pending: boolean) => {
      setInnerPendingState((prev) =>
        prev.key === currentChapterKey && prev.pending === pending
          ? prev
          : { key: currentChapterKey, pending }
      );
    },
    [currentChapterKey]
  );
  const innerStepsPending =
    innerPendingState.key === currentChapterKey && innerPendingState.pending;

  const lastModuleIdRef = useRef<string>(module.id);
  const chaptersRef = useRef(chapterPlan.chapters);
  chaptersRef.current = chapterPlan.chapters;
  const initialChapterRef = useRef<LessonChapterId>(resolvedInitialChapter);
  initialChapterRef.current = resolvedInitialChapter;
  const totalLabMissionsRef = useRef(totalLabMissions);
  totalLabMissionsRef.current = totalLabMissions;

  useEffect(() => {
    if (lastModuleIdRef.current === module.id) return;
    lastModuleIdRef.current = module.id;
    const saved = loadLessonStageProgress(module.id);
    const nextCh = saved && chaptersRef.current.some((c) => c.id === saved.chapterId)
      ? (saved.chapterId as LessonChapterId)
      : initialChapterRef.current;
    setChapterId(nextCh);
    setCompletedChapters(new Set((saved?.completedChapters ?? []) as LessonChapterId[]));
    setIeeeBits(initialBits32);
    setSpotlightRole(null);
    setLabMission(
      saved
        ? { idx: Math.min(saved.labMissionIdx, Math.max(0, totalLabMissionsRef.current - 1)), solved: false, complete: saved.labMissionComplete }
        : INITIAL_MISSION
    );
    setBayesRequest(null);
  }, [initialBits32, module.id]);

  useEffect(() => {
    if (lastModuleIdRef.current !== module.id) return;
    saveLessonStageProgress(module.id, {
      chapterId,
      completedChapters: [...completedChapters],
      labMissionIdx: labMission.idx,
      labMissionComplete: labMission.complete,
    });
  }, [chapterId, completedChapters, labMission.complete, labMission.idx, module.id]);

  const markChapterDone = useCallback((id: LessonChapterId) => {
    setCompletedChapters((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const activeChapterIdx = Math.max(0, chapterPlan.chapters.findIndex((c) => c.id === chapterId));
  const activeChapter = chapterPlan.chapters[activeChapterIdx] ?? chapterPlan.chapters[0];
  const prevChapter = activeChapterIdx > 0 ? chapterPlan.chapters[activeChapterIdx - 1] : null;
  const nextChapter = activeChapterIdx < chapterPlan.chapters.length - 1 ? chapterPlan.chapters[activeChapterIdx + 1] : null;
  const selectChapter = useCallback((target: LessonChapterId) => { setChapterId(target); onChapterChange?.(target); }, [onChapterChange]);
  const goToChapter = useCallback((target: LessonChapterId) => { markChapterDone(chapterId); selectChapter(target); }, [chapterId, markChapterDone, selectChapter]);
  const activeIeeeMission = isIeee && !labMission.complete ? ieeeMissions[labMission.idx] ?? null : null;
  const activeBayesMission = isBayes && !labMission.complete ? bayesMissions[labMission.idx] ?? null : null;
  const activeGuidedMission = !isIeee && !isBayes && !labMission.complete ? guidedLabMissions[labMission.idx] ?? null : null;

  const isMissionBackedFoundation = isMissionBackedFoundationChapter(chapterId);
  const hasPendingMissions =
    innerStepsPending ||
    (isMissionBackedFoundation && !completedChapters.has(chapterId)) ||
    (chapterId === 'bridge' && Boolean(activeConceptSequence) && !completedChapters.has('bridge')) ||
    (chapterId === 'lab' && totalLabMissions > 0 && !labMission.complete);

  const handleIeeeBitsChange = useCallback(
    (nextBits: bigint, _touchedRole: IeeeFieldRole | null) => {
      setIeeeBits(nextBits);
      if (!activeIeeeMission || labMission.solved) return;
      if (activeIeeeMission.check(decodeIeee754Bits(nextBits, 'f32'))) {
        setLabMission((m) => ({ ...m, solved: true }));
      }
    },
    [activeIeeeMission, labMission.solved]
  );

  const handleBayesStateChange = useCallback(
    (state: BayesLiveState) => {
      if (!activeBayesMission || labMission.solved) return;
      if (activeBayesMission.check(state)) {
        setLabMission((m) => ({ ...m, solved: true }));
      }
    },
    [activeBayesMission, labMission.solved]
  );

  const handleLoadWorkedInLab = () => {
    if (isIeee && workedPreset) {
      const target = IEEE754_PRESETS.find((p) => p.id === workedPreset.presetId);
      if (target) {
        setIeeeBits(target.bits32);
        setSpotlightRole(null);
      }
      selectChapter('lab');
    } else if (isBayes) {
      setBayesRequest({ prevalence: 10, sensitivity: 90, falsePos: 5, seq: Date.now() });
      selectChapter('lab');
    }
  };

  const { pick } = useLanguage();
  const effectiveSpotlight =
    spotlightRole ?? (activeIeeeMission && !labMission.solved ? activeIeeeMission.highlightRole : null);

  const isFoundationsChapter = chapterId.startsWith('found-');

  const progressPct = Math.round(((activeChapterIdx + 1) / Math.max(1, chapterPlan.chapters.length)) * 100);
  const showJumpChrome = doneCount > 0;

  return (
    <section
      aria-label={`Lesson for Topic ${module.number}: ${module.shortTitle}`}
      data-testid="math-topic-lesson-stage"
      data-lesson-chapter={chapterId}
      className="h-full flex flex-col bg-[var(--surface-canvas)] min-h-0 overflow-hidden"
    >
      <TopicModeHeader
        mode="lesson"
        backLabel={pick('Topics', 'Topik')}
        backTestId="lesson-back-to-topics-btn"
        onBack={onBackToTopics}
        topicLabel={`${pick('Topic', 'Topik')} ${module.number}`}
        itemSubtitle={module.shortTitle}
        practiceProgressLabel={`${doneCount}/${totalCount}`}
        onSelectMode={(next) => {
          if (next === 'problem') onStartPractice();
        }}
        returnToProblemLabel={returnToProblemLabel}
        onReturnToProblem={onStartPractice}
      />

      {/* Whisper-Thin Progress Hairline (Zero Numbers, Zero Future Jargon) */}
      <div className="h-[2px] w-full bg-white/[0.05] shrink-0" aria-hidden="true">
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${progressPct}%`, backgroundColor: 'var(--course-accent)' }}
        />
      </div>

      {/* Spacious Single-Focus Interactive Canvas */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-3.5 sm:py-5 flex flex-col">
        <div className="max-w-[1060px] w-full mx-auto my-auto space-y-3.5 sm:space-y-4">
          {/* Chapter Jump Rail Shown Only for Returning Learners */}
          {showJumpChrome && (
            <nav
              aria-label="Lesson chapters"
              role="tablist"
              className="flex items-center gap-1 overflow-x-auto pb-1.5 border-b border-white/[0.07]"
            >
              {chapterPlan.chapters.map((ch) => {
                const isSelected = ch.id === chapterId;
                const isDone = completedChapters.has(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`lesson-chapter-${ch.id}`}
                    onClick={() => goToChapter(ch.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-white/[0.1] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.04]'
                    }`}
                  >
                    {isDone && !isSelected && (
                      <Check className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                    <span>{ch.shortLabel}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Pinned Running Anchor Goal */}
          {anchorGoal && (
            <div
              data-testid="lesson-anchor-goal"
              className="rounded-xl bg-white/[0.025] border border-white/[0.07] px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] max-w-3xl"
            >
              <span className="font-mono font-semibold text-sky-200 px-2 py-0.5 rounded-md bg-sky-500/12 border border-sky-400/25 shrink-0">{anchorGoal.target}</span>
              <span className="truncate sm:whitespace-normal">{anchorGoal.summary}</span>
            </div>
          )}

          {/* Editorial Title + One Calm Guiding Idea */}
          <div className="space-y-1 max-w-3xl">
            <h1 className="text-xl sm:text-[26px] font-semibold text-[var(--text-primary)] tracking-tight leading-tight text-balance">
              <MathInlineText text={activeChapter.headline} />
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
              <MathInlineText text={activeChapter.subtitle} />
            </p>
          </div>
          <CrossCourseCallbackCard moduleId={module.id} />

          {/* Active Chapter Stage */}
          {isFoundationsChapter && (
            <MathFoundationsStage
              moduleId={module.id}
              chapterId={chapterId as FoundationsChapterId}
              onChapterComplete={markChapterDone}
              onPendingChange={handleInnerPendingChange}
            />
          )}

          {chapterId === 'bridge' && activeConceptSequence && (
            <ConceptSequenceBridgeCard
              key={activeConceptSequence.moduleId}
              sequence={activeConceptSequence}
              onComplete={() => markChapterDone(chapterId)}
              onPendingChange={handleInnerPendingChange}
            />
          )}

          {chapterId === 'lab' && (
            <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
              {isIeee ? (
                <HeroIeee754Stage
                  bits={ieeeBits}
                  spotlightRole={effectiveSpotlight}
                  progressiveStage={
                    module.id === 'ieee-m1' && !labMission.complete
                      ? (Math.min(2, labMission.idx) as 0 | 1 | 2)
                      : 'full'
                  }
                  onChangeBits={handleIeeeBitsChange}
                  onSelectSpotlight={setSpotlightRole}
                />
              ) : (
                <MathVisualizerWidget
                  kind={module.visualizerKind}
                  moduleId={module.id}
                  bayesStateRequest={isBayes ? bayesRequest : null}
                  onBayesStateChange={isBayes ? handleBayesStateChange : undefined}
                />
              )}

              <LessonDiscoveryBar
                totalMissions={totalLabMissions}
                missionIdx={labMission.idx}
                missionSolved={labMission.solved}
                allComplete={labMission.complete}
                prompt={
                  activeIeeeMission?.prompt ??
                  activeBayesMission?.prompt ??
                  activeGuidedMission?.prompt ??
                  null
                }
                ahaText={
                  activeIeeeMission?.ahaText ??
                  activeBayesMission?.ahaText ??
                  activeGuidedMission?.ahaText ??
                  null
                }
                completeText="You saw how every piece moves. Continue whenever you are ready."
                fallbackPrompt={stripDirectionalVisualCue(intuition.visualPrompt)}
                onReveal={() => {
                  if (activeIeeeMission) {
                    setSpotlightRole(activeIeeeMission.highlightRole);
                    setIeeeBits(activeIeeeMission.revealBits32);
                    setLabMission((m) => ({ ...m, solved: true }));
                  } else if (activeBayesMission) {
                    setBayesRequest({ ...activeBayesMission.revealState, seq: Date.now() });
                    setLabMission((m) => ({ ...m, solved: true }));
                  } else if (activeGuidedMission) {
                    setLabMission((m) => ({ ...m, solved: true }));
                  }
                }}
                onAdvance={() => {
                  const nextIdx = labMission.idx + 1;
                  if (nextIdx >= totalLabMissions) {
                    setLabMission({ idx: labMission.idx, solved: false, complete: true });
                    setSpotlightRole(null);
                    markChapterDone('lab');
                  } else {
                    setLabMission({ idx: nextIdx, solved: false, complete: false });
                    if (isIeee && ieeeMissions[nextIdx]) {
                      setSpotlightRole(ieeeMissions[nextIdx].highlightRole);
                    }
                  }
                }}
                onReplay={() => {
                  setLabMission(INITIAL_MISSION);
                  setSpotlightRole(null);
                  if (isIeee) setIeeeBits(initialBits32);
                  if (isBayes) {
                    setBayesRequest({ prevalence: 10, sensitivity: 95, falsePos: 5, seq: Date.now() });
                  }
                }}
              />
            </div>
          )}

          {(chapterId === 'formula' || chapterId === 'example') && (
            <LessonFormulaTheater
              key={`${module.id}-${chapterId}`}
              module={module}
              intuition={intuition}
              mode={chapterId}
              canLoadInLab={Boolean((isIeee && workedPreset) || isBayes)}
              loadInLabLabel={isIeee && workedPreset ? 'Open in Bit Stage' : 'Load 10% case in Lab'}
              onLoadExampleInLab={handleLoadWorkedInLab}
            />
          )}

          {/* Unrushed Bottom Navigation: Advance Learning First, Practice Only When Ready */}
          <div className="flex items-center justify-between gap-4 flex-wrap pt-0.5 pb-1">
            <div>
              {prevChapter && (
                <button
                  type="button"
                  data-testid="lesson-prev-chapter-btn"
                  onClick={() => selectChapter(prevChapter.id)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{pick('Back', 'Kembali')}</span>
                </button>
              )}
            </div>

            {nextChapter ? (
              hasPendingMissions ? (
                <button
                  type="button"
                  data-testid="lesson-next-chapter-btn"
                  onClick={() => selectChapter(nextChapter.id)}
                  className="ml-auto px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] border border-white/[0.08] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <span>{pick(`Skip to ${nextChapter.shortLabel}`, `Lewati ke ${nextChapter.shortLabel}`)}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="lesson-next-chapter-btn"
                  onClick={() => goToChapter(nextChapter.id)}
                  style={{
                    backgroundColor: 'var(--course-accent)',
                    color: 'var(--course-accent-fg)',
                  }}
                  className="ml-auto tactile-primary px-5 py-2 rounded-xl hover:brightness-110 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-all"
                >
                  <span>{pick(activeChapter.nextCtaLabel ?? 'Continue', 'Lanjut')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )
            ) : (
              <button
                type="button"
                data-testid="lesson-start-practice-btn"
                onClick={onStartPractice}
                style={{
                  backgroundColor: 'var(--course-accent)',
                  color: 'var(--course-accent-fg)',
                }}
                className="ml-auto tactile-primary px-5 py-2 rounded-xl hover:brightness-110 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-all"
              >
                <span>{nextPracticeLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});

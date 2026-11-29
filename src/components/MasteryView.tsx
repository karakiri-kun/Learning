import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  Crosshair,
  Flame,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import { MASTERY_PREDICT_BANK, SKILL_FOCUS_META } from '../data/masteryBank';
import {
  computeSkillMasteryScore,
  NON_AUTO_SKILL_KEYS,
} from '../utils/masteryEngine';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { useMasteryPaneState } from '../context/WorkbenchContext';
import { DrillLabTab } from './mastery/DrillLabTab';
import { PredictTab } from './mastery/PredictTab';
import { SprintTab } from './mastery/SprintTab';
import { TrainingCampView } from './mastery/TrainingCampView';
import type { DrillConfig, DrillSkillFocus } from '../types/workbench';

const MASTERY_TABS = ['predict', 'sprint', 'focused'] as const;
export type MasteryTab = (typeof MASTERY_TABS)[number];

export const MasteryView = memo(function MasteryView() {
  const {
    activeLesson,
    lessons,
    completedLessons,
    errorCountsByLesson,
    masteryStats: stats,
    onUpdateMasteryStats,
    campFrontier,
    onUpdateCampFrontier,
    aiPredictQuestions,
    onAddAiPredictQuestion,
    drillConfig,
    isTutorLoading,
    tutorLoadingMode,
    tutorError,
    drillResponse,
    drillCheckResult,
    activeDrill,
    activeTaskSpec,
    onDrillConfigChange,
    onRunDrill,
    onPrefetchSingleDrill,
    onCancelTutor,
    onLoadDrillCode,
    onSelectActiveDrillPreview,
    onLoadPracticeCode,
    onGeneratePredictQuiz,
    navigationRequest,
    gateSnapshot,
  } = useMasteryPaneState();
  const [viewMode, setViewMode] = useState<'camp' | 'custom'>('camp');
  const [subTab, setSubTab] = useState<MasteryTab>('predict');
  const [reviewMissedToken, setReviewMissedToken] = useState<number>(0);
  const [showSkillBreakdown, setShowSkillBreakdown] = useState<boolean>(false);

  const lastNavSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!navigationRequest || navigationRequest.seq === lastNavSeqRef.current) return;
    lastNavSeqRef.current = navigationRequest.seq;
    setViewMode('custom');
    if (navigationRequest.subTab === 'drills') {
      setSubTab('focused');
      if (navigationRequest.lessonIds || navigationRequest.skillFocus) {
        onDrillConfigChange({
          ...drillConfig,
          lessonIds:
            navigationRequest.lessonIds && navigationRequest.lessonIds.length > 0
              ? navigationRequest.lessonIds
              : drillConfig.lessonIds,
          skillFocus: navigationRequest.skillFocus ?? drillConfig.skillFocus,
        });
      }
    } else if (navigationRequest.subTab === 'sprint') {
      setSubTab('sprint');
    } else {
      setSubTab('predict');
    }
  }, [navigationRequest, drillConfig, onDrillConfigChange]);

  const allQuestions = useMemo(
    () => [...aiPredictQuestions, ...MASTERY_PREDICT_BANK],
    [aiPredictQuestions]
  );

  const handleReviewMissedFromSprint = useCallback(() => {
    setReviewMissedToken((prev) => prev + 1);
    setViewMode('custom');
    setSubTab('predict');
  }, []);

  const handleLaunchDeepDrillFromSprint = useCallback(
    (deepConfig: DrillConfig) => {
      onDrillConfigChange(deepConfig);
      setViewMode('custom');
      setSubTab('focused');
      onRunDrill('scratch-challenge', deepConfig);
    },
    [onDrillConfigChange, onRunDrill]
  );

  const overallAccuracyPct =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : null;
  const solvedDrillsCount = (stats.solvedDrillIds ?? []).length;

  const skillBreakdown = useMemo(() => {
    return NON_AUTO_SKILL_KEYS.map((skill) => {
      const entry = stats.bySkill[skill];
      if (!entry || entry.answered <= 0) return null;
      return {
        skill,
        meta: SKILL_FOCUS_META[skill],
        score: computeSkillMasteryScore(entry),
      };
    })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.score.effectivePct - b.score.effectivePct);
  }, [stats.bySkill]);

  const handleProveSkillInDrill = useCallback(
    (skill: Exclude<DrillSkillFocus, 'auto'>) => {
      const meta = SKILL_FOCUS_META[skill];
      const unlockedSet = new Set(gateSnapshot.unlockedLessonIds);
      const unlockedSkillLessons = meta.lessons.filter((id) => unlockedSet.has(id));
      const nextConfig: DrillConfig = {
        lessonIds:
          unlockedSkillLessons.length > 0
            ? unlockedSkillLessons.slice(0, 2)
            : [activeLesson.id],
        difficulty: 'edge-case',
        skillFocus: skill,
        targetMisconception: `Prove independent Rust writing on ${meta.label} to unlock full mastery`,
      };
      onDrillConfigChange(nextConfig);
      setViewMode('custom');
      setSubTab('focused');
      onRunDrill('scratch-challenge', nextConfig);
    },
    [activeLesson.id, gateSnapshot.unlockedLessonIds, onDrillConfigChange, onRunDrill]
  );

  return (
    <div className="space-y-4">
      {/* Header + Quiet Unboxed Mastery Metrics */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <h1 className="text-base font-semibold text-[#F5F7FA] tracking-tight leading-snug">
              {viewMode === 'camp' ? 'Rust Training Camp' : 'Practice Tools Sandbox'}
            </h1>
            <div className="text-[11px] font-mono text-[#8B92A0] truncate">
              {viewMode === 'camp'
                ? 'Guided 7-Round Examiner · Ch. 8 & 10 + IEEE 754'
                : 'Free-Practice Sandbox · Ch. 8 & 10 + IEEE 754'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setViewMode((prev) => (prev === 'camp' ? 'custom' : 'camp'))}
            className="tactile-surface px-2.5 py-1 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#1D2028] hover:bg-[#262A35] border border-[#2C313E] rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            {viewMode === 'camp' ? (
              <>
                <SlidersHorizontal className="w-3 h-3 text-[#9CA3AF]" aria-hidden="true" />
                <span>Practice Tools</span>
              </>
            ) : (
              <>
                <Flame className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>Return to Training Camp</span>
              </>
            )}
          </button>
        </div>

        <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] flex items-center gap-1.5 flex-wrap">
          <span>
            Accuracy:{' '}
            <span className="text-[#ECEEF2]">
              {overallAccuracyPct !== null
                ? `${overallAccuracyPct}% (${stats.totalCorrect}/${stats.totalAnswered})`
                : '—'}
            </span>
          </span>
          <span aria-hidden="true" className="text-[#525866]">
            ·
          </span>
          <span>
            Best sprint:{' '}
            <span className="text-[#ECEEF2]">
              {stats.bestSprintPct !== null ? `${stats.bestSprintPct}%` : '—'}
            </span>
          </span>
          <span aria-hidden="true" className="text-[#525866]">
            ·
          </span>
          <span>
            Missed queue:{' '}
            <span
              className={
                stats.missedQuestionIds.length > 0 ? 'text-amber-300' : 'text-emerald-400'
              }
            >
              {stats.missedQuestionIds.length}
            </span>
          </span>
          {solvedDrillsCount > 0 && (
            <>
              <span aria-hidden="true" className="text-[#525866]">
                ·
              </span>
              <span>
                Drills solved:{' '}
                <span className="text-emerald-400">{solvedDrillsCount}</span>
              </span>
            </>
          )}
          {skillBreakdown.length > 0 && (
            <>
              <span aria-hidden="true" className="text-[#525866]">
                ·
              </span>
              <button
                type="button"
                aria-expanded={showSkillBreakdown}
                onClick={() => setShowSkillBreakdown((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[#CBD1DC] hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded-[3px]"
              >
                {showSkillBreakdown ? (
                  <ChevronDown className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                )}
                <span>Skills ({skillBreakdown.length}/{NON_AUTO_SKILL_KEYS.length})</span>
              </button>
            </>
          )}
        </div>

        {showSkillBreakdown && skillBreakdown.length > 0 && (
          <div
            aria-label="Skill Mastery Breakdown"
            className="p-3 rounded-md bg-[#16181D] border border-[#262A34] space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#8B92A0]">
              <span>Bayesian-shrunk mastery · coding proof required above 85%</span>
              <span>{skillBreakdown.length}/{NON_AUTO_SKILL_KEYS.length} active</span>
            </div>
            <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-2">
              {skillBreakdown.map(({ skill, meta, score }) => {
                const barColor = score.isStaleReviewDue
                  ? 'bg-amber-400'
                  : score.effectivePct >= 90
                    ? 'bg-emerald-400'
                    : score.effectivePct >= 80
                      ? 'bg-[#7DD3FC]'
                      : 'bg-[#E05A2B]';
                const statusNote = score.isStaleReviewDue
                  ? `Review due · ${score.halfLifeDays}d half-life`
                  : score.cappedByMcOnly
                    ? 'MC cap (85%) · needs coding proof'
                    : score.cappedByLowBreadth
                      ? `Need ${3 - score.distinctItemsPassed} more distinct item${3 - score.distinctItemsPassed === 1 ? '' : 's'}`
                      : `${score.distinctItemsPassed} distinct · ${score.halfLifeDays}d stability`;

                return (
                  <div
                    key={skill}
                    className="p-2.5 rounded bg-[#111214] border border-[#232730] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#ECEEF2] truncate">
                        {meta.shortLabel}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[#F5F7FA] shrink-0">
                        {score.effectivePct}%
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[#222630] overflow-hidden">
                      <div
                        className={`h-full transition-all ${barColor}`}
                        style={{ width: `${score.effectivePct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#8B92A0]">
                      <span className="truncate">{statusNote}</span>
                      {score.cappedByMcOnly && (
                        <button
                          type="button"
                          onClick={() => handleProveSkillInDrill(skill)}
                          className="text-[#F38C63] hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded-[3px]"
                        >
                          <Code2 className="w-3 h-3" aria-hidden="true" />
                          <span>Prove in Drill</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Custom Lab 3-Way Switcher (hidden in Training Camp mode for zero buffet clutter) */}
        {viewMode === 'custom' && (
          <div
            role="tablist"
            aria-label="Mastery modes"
            onKeyDown={(e) => handleTablistKeyDown(e, MASTERY_TABS, subTab, setSubTab)}
            className="flex items-center gap-1 bg-[#111214] p-1 rounded-md border border-[#24272E] w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'predict'}
              tabIndex={subTab === 'predict' ? 0 : -1}
              onClick={() => setSubTab('predict')}
              className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                subTab === 'predict'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Predict rustc</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'sprint'}
              tabIndex={subTab === 'sprint' ? 0 : -1}
              onClick={() => setSubTab('sprint')}
              className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                subTab === 'sprint'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Timed Sprint</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'focused'}
              tabIndex={subTab === 'focused' ? 0 : -1}
              onClick={() => setSubTab('focused')}
              className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                subTab === 'focused'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>AI Drill Lab</span>
            </button>
          </div>
        )}
      </div>

      {/* Primary Experience: Rigorous Training Camp (Guided 7-Round Examiner) */}
      <div hidden={viewMode !== 'camp'}>
        <TrainingCampView
          activeLesson={activeLesson}
          completedLessons={completedLessons}
          errorCountsByLesson={errorCountsByLesson}
          masteryStats={stats}
          onUpdateMasteryStats={onUpdateMasteryStats}
          frontier={campFrontier}
          onUpdateFrontier={onUpdateCampFrontier}
          isTutorLoading={isTutorLoading}
          tutorLoadingMode={tutorLoadingMode}
          drillResponse={drillResponse}
          drillCheckResult={drillCheckResult}
          activeDrill={activeDrill}
          onDrillConfigChange={onDrillConfigChange}
          onRunDrill={onRunDrill}
          onLoadDrillCode={onLoadDrillCode}
        />
      </div>

      {/* Optional Custom Lab (manual filter & sandbox tools) */}
      <div hidden={viewMode !== 'custom'} className="space-y-4">
        <PredictTab
          isActive={viewMode === 'custom' && subTab === 'predict'}
          activeLesson={activeLesson}
          lessons={lessons}
          unlockedLessonIds={gateSnapshot.unlockedLessonIds}
          completedLessons={completedLessons}
          errorCountsByLesson={errorCountsByLesson}
          allQuestions={allQuestions}
          stats={stats}
          onUpdateMasteryStats={onUpdateMasteryStats}
          onAddAiQuestion={onAddAiPredictQuestion}
          onLoadPracticeCode={onLoadPracticeCode}
          onGeneratePredictQuiz={onGeneratePredictQuiz}
          reviewMissedToken={reviewMissedToken}
          navigationRequest={navigationRequest}
        />

        <SprintTab
          isActive={viewMode === 'custom' && subTab === 'sprint'}
          activeLesson={activeLesson}
          lessons={lessons}
          unlockedLessonIds={gateSnapshot.unlockedLessonIds}
          maxUnlockedLessonId={gateSnapshot.maxUnlockedLessonId}
          completedLessons={completedLessons}
          errorCountsByLesson={errorCountsByLesson}
          allQuestions={allQuestions}
          stats={stats}
          onUpdateMasteryStats={onUpdateMasteryStats}
          onAddAiQuestion={onAddAiPredictQuestion}
          onGeneratePredictQuiz={onGeneratePredictQuiz}
          onLoadPracticeCode={onLoadPracticeCode}
          onReviewMissed={handleReviewMissedFromSprint}
          onLaunchDeepDrill={handleLaunchDeepDrillFromSprint}
          navigationRequest={navigationRequest}
        />

        <DrillLabTab
          isActive={viewMode === 'custom' && subTab === 'focused'}
          activeLesson={activeLesson}
          lessons={lessons}
          unlockedLessonIds={gateSnapshot.unlockedLessonIds}
          maxUnlockedLessonId={gateSnapshot.maxUnlockedLessonId}
          completedLessons={completedLessons}
          errorCountsByLesson={errorCountsByLesson}
          allQuestions={allQuestions}
          stats={stats}
          drillConfig={drillConfig}
          isTutorLoading={isTutorLoading}
          tutorLoadingMode={tutorLoadingMode}
          tutorError={tutorError}
          drillResponse={drillResponse}
          drillCheckResult={drillCheckResult}
          activeDrill={activeDrill}
          activeTaskSpec={activeTaskSpec}
          onDrillConfigChange={onDrillConfigChange}
          onRunDrill={onRunDrill}
          onPrefetchSingleDrill={onPrefetchSingleDrill}
          onCancelTutor={onCancelTutor}
          onLoadDrillCode={onLoadDrillCode}
          onSelectActiveDrillPreview={onSelectActiveDrillPreview}
        />
      </div>
    </div>
  );
});

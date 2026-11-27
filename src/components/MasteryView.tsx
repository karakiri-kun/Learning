import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Flame, Timer } from 'lucide-react';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank';
import {
  loadStoredAiPredictQuestions,
  MAX_STORED_AI_PREDICT_QUESTIONS,
  persistAiPredictQuestions,
  sanitizeStoredAiPredictQuestions,
} from '../utils/masteryEngine';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { DrillLabTab } from './mastery/DrillLabTab';
import { PredictTab } from './mastery/PredictTab';
import { SprintTab } from './mastery/SprintTab';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillConfig,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  PredictQuestion,
  TutorMode,
  TutorResponse,
} from '../types/workbench';

const MASTERY_TABS = ['predict', 'sprint', 'focused'] as const;
export type MasteryTab = (typeof MASTERY_TABS)[number];

interface MasteryViewProps {
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  completedLessons?: number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
  masteryStats: MasteryStats;
  onUpdateMasteryStats: (
    updater: MasteryStats | ((prev: MasteryStats) => MasteryStats)
  ) => void;
  drillConfig: DrillConfig;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  liveStreamBody: string;
  tutorStatusText: string;
  tutorError: string | null;
  drillResponse: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  activeDrill: ActiveDrillContext | null;
  activeTaskSpec: ActiveTaskSpecContext | null;
  onDrillConfigChange: (next: DrillConfig) => void;
  onRunDrill: (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => void;
  onPrefetchSingleDrill?: (
    mode: 'scratch-challenge' | 'fix-bug',
    config?: DrillConfig
  ) => void;
  onCancelTutor?: () => void;
  onLoadDrillCode: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
  onSelectActiveDrillPreview?: () => void;
  onLoadPracticeCode: (code: string, title: string) => void;
  onGeneratePredictQuiz: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
  navigationRequest?: MasteryNavigationRequest | null;
}

export const MasteryView = memo(function MasteryView({
  activeLesson,
  lessons,
  completedLessons = [],
  errorCountsByLesson = {},
  masteryStats: stats,
  onUpdateMasteryStats,
  drillConfig,
  isTutorLoading,
  tutorLoadingMode,
  liveStreamBody,
  tutorStatusText,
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
}: MasteryViewProps) {
  const [subTab, setSubTab] = useState<MasteryTab>('predict');
  const [aiQuestions, setAiQuestions] = useState<PredictQuestion[]>(() =>
    loadStoredAiPredictQuestions()
  );
  const [reviewMissedToken, setReviewMissedToken] = useState<number>(0);

  // Sync with localStorage if progress was reset or imported
  useEffect(() => {
    const stored = loadStoredAiPredictQuestions();
    if (stored.length !== aiQuestions.length) {
      setAiQuestions(stored);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats.totalAnswered, stats.sprintsCompleted]);

  const lastNavSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!navigationRequest || navigationRequest.seq === lastNavSeqRef.current) return;
    lastNavSeqRef.current = navigationRequest.seq;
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
    () => [...aiQuestions, ...MASTERY_PREDICT_BANK],
    [aiQuestions]
  );

  const handleAddAiQuestion = useCallback((question: PredictQuestion) => {
    setAiQuestions((prev) => {
      const next = sanitizeStoredAiPredictQuestions([
        { ...question, source: 'ai' },
        ...prev,
      ]).slice(0, MAX_STORED_AI_PREDICT_QUESTIONS);
      persistAiPredictQuestions(next);
      return next;
    });
  }, []);

  const handleReviewMissedFromSprint = useCallback(() => {
    setReviewMissedToken((prev) => prev + 1);
    setSubTab('predict');
  }, []);

  const handleLaunchDeepDrillFromSprint = useCallback(
    (deepConfig: DrillConfig) => {
      onDrillConfigChange(deepConfig);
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

  return (
    <div className="space-y-4">
      {/* Header + Quiet Unboxed Mastery Metrics */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-base font-semibold text-[#F5F7FA] tracking-tight">
            Mastery &amp; AI Drill Lab
          </h1>
          <span className="text-[11px] font-mono text-[#E05A2B] whitespace-nowrap">
            Ch. 8 &amp; 10 Spec
          </span>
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
          {aiQuestions.length > 0 && (
            <>
              <span aria-hidden="true" className="text-[#525866]">
                ·
              </span>
              <span>
                Tailored AI:{' '}
                <span className="text-[#F38C63]">{aiQuestions.length}</span>
              </span>
            </>
          )}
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
        </div>

        {/* 3-Way Sub-Mode Switcher */}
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
      </div>

      <PredictTab
        isActive={subTab === 'predict'}
        activeLesson={activeLesson}
        lessons={lessons}
        completedLessons={completedLessons}
        errorCountsByLesson={errorCountsByLesson}
        allQuestions={allQuestions}
        stats={stats}
        onUpdateMasteryStats={onUpdateMasteryStats}
        onAddAiQuestion={handleAddAiQuestion}
        onLoadPracticeCode={onLoadPracticeCode}
        onGeneratePredictQuiz={onGeneratePredictQuiz}
        reviewMissedToken={reviewMissedToken}
        navigationRequest={navigationRequest}
      />

      <SprintTab
        isActive={subTab === 'sprint'}
        activeLesson={activeLesson}
        lessons={lessons}
        completedLessons={completedLessons}
        errorCountsByLesson={errorCountsByLesson}
        allQuestions={allQuestions}
        stats={stats}
        onUpdateMasteryStats={onUpdateMasteryStats}
        onAddAiQuestion={handleAddAiQuestion}
        onGeneratePredictQuiz={onGeneratePredictQuiz}
        onLoadPracticeCode={onLoadPracticeCode}
        onReviewMissed={handleReviewMissedFromSprint}
        onLaunchDeepDrill={handleLaunchDeepDrillFromSprint}
      />

      <DrillLabTab
        isActive={subTab === 'focused'}
        activeLesson={activeLesson}
        lessons={lessons}
        completedLessons={completedLessons}
        errorCountsByLesson={errorCountsByLesson}
        allQuestions={allQuestions}
        stats={stats}
        drillConfig={drillConfig}
        isTutorLoading={isTutorLoading}
        tutorLoadingMode={tutorLoadingMode}
        liveStreamBody={liveStreamBody}
        tutorStatusText={tutorStatusText}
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
  );
});

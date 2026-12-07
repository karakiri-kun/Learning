import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Code2, Crosshair, Database, Flame, Timer } from 'lucide-react';
import { SKILL_FOCUS_META } from '../data/masteryBank';
import { getMicroSkillsForLesson } from '../data/microSkillGraph';
import { getUnifiedBankSummaryByCourse, type ActiveBankCourseId } from '../data/unifiedProblemBankDb';
import { getCourseDisplayLessonNumber, selectCourseScopedMasteryTotals } from '../hooks/progress/courseLessonScope';
import { computeSkillMasteryScore, NON_AUTO_SKILL_KEYS } from '../utils/masteryEngine';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { useCourseHubState } from '../context/courseHubContext';
import { useMasteryPaneState, useProblemBankCloudState } from '../context/WorkbenchContext';
import { CodeCourseBankTab } from './bank/CodeCourseBankTab';
import { DrillLabTab } from './mastery/DrillLabTab';
import { MasteryPrescriptionCard } from './mastery/MasteryPrescriptionCard';
import { PredictTab } from './mastery/PredictTab';
import { SkillBreakdownPanel } from './mastery/SkillBreakdownPanel';
import { SprintTab } from './mastery/SprintTab';
import { TrainingCampView } from './mastery/TrainingCampView';
import type { DrillConfig, DrillSkillFocus } from '../types/workbench';

const MASTERY_TABS = ['predict', 'focused', 'camp', 'sprint', 'bank'] as const;
export type MasteryTab = (typeof MASTERY_TABS)[number];

export const MasteryView = memo(function MasteryView() {
  const { activeCourseId, activeCourse } = useCourseHubState();
  const { customProblems } = useProblemBankCloudState();
  const {
    activeLesson, lessons, masteryStats: stats, aiPredictQuestions,
    drillConfig, onDrillConfigChange, onRunDrill, navigationRequest, gateSnapshot,
  } = useMasteryPaneState();
  const [subTab, setSubTab] = useState<MasteryTab>('predict');
  const [reviewMissedToken, setReviewMissedToken] = useState<number>(0);
  const [targetPredictQuestion, setTargetPredictQuestion] = useState<{
    questionId: string; lessonId: number; seq: number;
  } | null>(null);
  const [showSkillBreakdown, setShowSkillBreakdown] = useState<boolean>(false);

  const handleOpenPredictQuestion = useCallback((questionId: string, lessonId: number) => {
    setTargetPredictQuestion({ questionId, lessonId, seq: Date.now() });
    setSubTab('predict');
  }, []);

  const lastNavSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!navigationRequest || navigationRequest.seq === lastNavSeqRef.current) return;
    lastNavSeqRef.current = navigationRequest.seq;
    if (navigationRequest.subTab === 'drills') {
      setSubTab('focused');
      if (navigationRequest.lessonIds || navigationRequest.skillFocus || navigationRequest.microSkillId) {
        onDrillConfigChange({
          ...drillConfig,
          lessonIds:
            navigationRequest.lessonIds && navigationRequest.lessonIds.length > 0
              ? navigationRequest.lessonIds
              : drillConfig.lessonIds,
          skillFocus: navigationRequest.skillFocus ?? drillConfig.skillFocus,
          microSkillId: navigationRequest.microSkillId ?? drillConfig.microSkillId,
        });
      }
    } else if (navigationRequest.subTab === 'sprint') {
      setSubTab('sprint');
    } else {
      setSubTab('predict');
    }
  }, [navigationRequest, drillConfig, onDrillConfigChange]);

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

  const courseSkillKeys = useMemo(() => {
    const lessonIdSet = new Set(lessons.map((l) => l.id));
    const relevant = new Set(lessons.map((l) => l.primarySkill));
    return NON_AUTO_SKILL_KEYS.filter(
      (skill) =>
        relevant.has(skill) || SKILL_FOCUS_META[skill].lessons.some((lid) => lessonIdSet.has(lid))
    );
  }, [lessons]);

  const scopedTotals = useMemo(
    () => selectCourseScopedMasteryTotals({ activeCourseId, lessons, stats, aiPredictQuestions, gateSnapshot }),
    [activeCourseId, aiPredictQuestions, gateSnapshot, lessons, stats]
  );

  const overallAccuracyPct =
    scopedTotals.answered > 0 ? Math.round((scopedTotals.correct / scopedTotals.answered) * 100) : null;
  const solvedDrillsCount = scopedTotals.solvedDrillsCount;

  const skillBreakdown = useMemo(() => {
    return courseSkillKeys
      .map((skill) => {
        const entry = stats.bySkill[skill];
        if (!entry || entry.answered <= 0) return null;
        return { skill, meta: SKILL_FOCUS_META[skill], score: computeSkillMasteryScore(entry) };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.score.effectivePct - b.score.effectivePct);
  }, [courseSkillKeys, stats.bySkill]);

  const handleProveSkillInDrill = useCallback(
    (skill: Exclude<DrillSkillFocus, 'auto'>, microSkillId?: string) => {
      const meta = SKILL_FOCUS_META[skill];
      const unlockedSet = new Set(gateSnapshot.unlockedLessonIds);
      const unlockedSkillLessons = meta.lessons.filter((id) => unlockedSet.has(id));
      const nextConfig: DrillConfig = {
        lessonIds: microSkillId
          ? [activeLesson.id]
          : unlockedSkillLessons.length > 0
            ? unlockedSkillLessons.slice(0, 2)
            : [activeLesson.id],
        difficulty: 'standard',
        skillFocus: skill,
        microSkillId,
        targetMisconception: `Master ${meta.label} with compiler-verified Rust writing`,
      };
      onDrillConfigChange(nextConfig);
      setSubTab('focused');
      onRunDrill('scratch-challenge', nextConfig);
    },
    [activeLesson.id, gateSnapshot.unlockedLessonIds, onDrillConfigChange, onRunDrill]
  );

  const activeGate = gateSnapshot.byLessonId[activeLesson.id] ?? null;
  const activeSkillMeta = SKILL_FOCUS_META[activeLesson.primarySkill];
  const activeSkillPct = activeGate
    ? activeGate.primarySkillPct
    : computeSkillMasteryScore(stats.bySkill[activeLesson.primarySkill]).effectivePct;
  const needsPredictFirst = Boolean(
    activeGate && activeGate.passedPredictCount < activeGate.requiredPredictCount
  );
  const lessonKcs = useMemo(() => getMicroSkillsForLesson(activeLesson.id), [activeLesson.id]);

  const bankCourseId: Extract<ActiveBankCourseId, 'rust' | 'ieee754'> =
    activeCourseId === 'ieee754' ? 'ieee754' : 'rust';
  const displayLessonNumber = getCourseDisplayLessonNumber(activeLesson.id, activeCourseId);
  const bankSummary = useMemo(
    () => getUnifiedBankSummaryByCourse(customProblems)[bankCourseId],
    [bankCourseId, customProblems]
  );

  const stepsDoneCount = activeGate?.verifiedTaskCount ?? 0;
  const stepsReqCount = activeGate?.totalTaskCount ?? 3;
  const predictDoneCount = Math.min(
    activeGate?.passedPredictCount ?? 0,
    activeGate?.requiredPredictCount ?? 2
  );
  const predictReqCount = activeGate?.requiredPredictCount ?? 2;
  const drillDoneCount = Math.min(
    activeGate?.lessonDrillCount ?? 0,
    activeGate?.requiredLessonDrillCount ?? 1
  );
  const drillReqCount = activeGate?.requiredLessonDrillCount ?? 1;

  const handleLaunchSynthesisDrillFromCard = useCallback(() => {
    const firstCourseLessonId = lessons[0]?.id ?? 1;
    const cumulativeIds = lessons
      .map((l) => l.id)
      .filter((id) => id >= firstCourseLessonId && id <= activeLesson.id);
    const nextConfig: DrillConfig = {
      lessonIds: cumulativeIds.length >= 2 ? cumulativeIds : [firstCourseLessonId, activeLesson.id],
      difficulty: 'edge-case',
      skillFocus: 'auto',
      targetMisconception: `Synthesize Lessons 1–${displayLessonNumber} concepts together under rustc`,
    };
    onDrillConfigChange(nextConfig);
    setSubTab('focused');
    onRunDrill('scratch-challenge', nextConfig);
  }, [activeLesson.id, displayLessonNumber, lessons, onDrillConfigChange, onRunDrill]);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <h1 className="text-base font-semibold text-[var(--text-primary)] tracking-tight leading-snug">
            Lesson {displayLessonNumber} Mastery
          </h1>
          <button
            type="button"
            data-testid="mastery-bank-count-btn"
            onClick={() => setSubTab('bank')}
            className="min-h-8 text-xs font-mono text-[var(--text-muted)] hover:text-white tabular-nums transition-colors"
          >
            {bankSummary.totalCount} {activeCourse.shortTitle} bank items
          </button>
        </div>

        <MasteryPrescriptionCard
          activeCourseId={activeCourseId}
          displayLessonNumber={displayLessonNumber}
          skillLabel={activeSkillMeta.label}
          activeSkillPct={activeSkillPct}
          primarySkill={activeLesson.primarySkill}
          activeGate={activeGate}
          stepsDoneCount={stepsDoneCount}
          stepsReqCount={stepsReqCount}
          predictDoneCount={predictDoneCount}
          predictReqCount={predictReqCount}
          drillDoneCount={drillDoneCount}
          drillReqCount={drillReqCount}
          needsPredictFirst={needsPredictFirst}
          lessonKcs={lessonKcs}
          onStartPredict={() => setSubTab('predict')}
          onProveSkillInDrill={handleProveSkillInDrill}
          onOpenSynthSprint={() => setSubTab('sprint')}
          onLaunchSynthDrill={handleLaunchSynthesisDrillFromCard}
        />

        {/* Crisp 5-Mode Switcher */}
        <div
          role="tablist"
          aria-label="Mastery modes"
          onKeyDown={(e) => handleTablistKeyDown(e, MASTERY_TABS, subTab, setSubTab)}
          className="grid grid-cols-3 @[480px]:grid-cols-5 gap-1 bg-[var(--surface-editor)] p-1 rounded-md border border-[var(--border-strong)] w-full"
        >
          {(
            [
              { id: 'predict', Icon: Crosshair, label: `Predict (${predictDoneCount}/${predictReqCount})` },
              { id: 'focused', Icon: Code2, label: `Drills (${drillDoneCount}/${drillReqCount})` },
              { id: 'camp', Icon: Flame, label: 'Camp' },
              { id: 'sprint', Icon: Timer, label: 'Sprint' },
              { id: 'bank', Icon: Database, label: 'Bank' },
            ] as const
          ).map(({ id, Icon, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              data-testid={`mastery-tab-${id}`}
              aria-selected={subTab === id}
              tabIndex={subTab === id ? 0 : -1}
              onClick={() => setSubTab(id)}
              className={`min-h-8 px-2 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                subTab === id ? 'bg-[var(--surface-interactive)] text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Quiet Stats Strip */}
        <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
          <span>
            Accuracy:{' '}
            <span className="text-[var(--text-primary)]">
              {overallAccuracyPct !== null
                ? `${overallAccuracyPct}% (${scopedTotals.correct}/${scopedTotals.answered})`
                : '—'}
            </span>
          </span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>
            Best sprint:{' '}
            <span className="text-[var(--text-primary)]">
              {scopedTotals.bestSprintPct !== null ? `${scopedTotals.bestSprintPct}%` : '—'}
            </span>
          </span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>
            Missed queue:{' '}
            <span className={scopedTotals.missedCount > 0 ? 'text-amber-300' : 'text-emerald-400'}>
              {scopedTotals.missedCount}
            </span>
          </span>
          {solvedDrillsCount > 0 && (
            <>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>Drills solved: <span className="text-emerald-400">{solvedDrillsCount}</span></span>
            </>
          )}
          {skillBreakdown.length > 0 && (
            <>
              <span aria-hidden="true" className="text-white/25">·</span>
              <button
                type="button"
                aria-expanded={showSkillBreakdown}
                onClick={() => setShowSkillBreakdown((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-white transition-colors rounded-[3px]"
              >
                {showSkillBreakdown ? (
                  <ChevronDown className="w-3 h-3" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3 h-3" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                )}
                <span>Skill Scores ({skillBreakdown.length}/{courseSkillKeys.length})</span>
              </button>
            </>
          )}
        </div>

        {showSkillBreakdown && skillBreakdown.length > 0 && (
          <SkillBreakdownPanel
            items={skillBreakdown}
            onProveSkillInDrill={handleProveSkillInDrill}
          />
        )}
      </div>

      {subTab === 'camp' && <TrainingCampView />}

      {subTab === 'bank' && (
        <CodeCourseBankTab
          courseId={bankCourseId}
          courseTitle={activeCourse.shortTitle}
          onSwitchSubTab={setSubTab}
          onOpenPredictQuestion={handleOpenPredictQuestion}
        />
      )}

      {subTab === 'predict' && (
        <PredictTab
          isActive={true}
          reviewMissedToken={reviewMissedToken}
          targetQuestion={targetPredictQuestion}
        />
      )}

      {subTab === 'sprint' && (
        <SprintTab
          isActive={true}
          onReviewMissed={handleReviewMissedFromSprint}
          onLaunchDeepDrill={handleLaunchDeepDrillFromSprint}
        />
      )}

      {subTab === 'focused' && <DrillLabTab isActive={true} />}
    </div>
  );
});

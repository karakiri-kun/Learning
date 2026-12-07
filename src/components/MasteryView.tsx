import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Code2, Crosshair, Database, Flame, ShieldCheck, Timer } from 'lucide-react';
import { SKILL_FOCUS_META } from '../data/masteryBank';
import { getMicroSkillsForLesson } from '../data/microSkillGraph';
import {
  getUnifiedBankSummaryByCourse,
  type ActiveBankCourseId,
} from '../data/unifiedProblemBankDb';
import {
  formatCourseDisplayKcCode,
  getCourseDisplayLessonNumber,
} from '../hooks/progress/courseLessonScope';
import { computeSkillMasteryScore, NON_AUTO_SKILL_KEYS } from '../utils/masteryEngine';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { useCourseHubState } from '../context/courseHubContext';
import {
  useMasteryPaneState,
  useProblemBankCloudState,
} from '../context/WorkbenchContext';
import { CodeCourseBankTab } from './bank/CodeCourseBankTab';
import { DrillLabTab } from './mastery/DrillLabTab';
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
    activeLesson,
    masteryStats: stats,
    drillConfig,
    onDrillConfigChange,
    onRunDrill,
    navigationRequest,
    gateSnapshot,
  } = useMasteryPaneState();
  const [subTab, setSubTab] = useState<MasteryTab>('predict');
  const [reviewMissedToken, setReviewMissedToken] = useState<number>(0);
  const [targetPredictQuestion, setTargetPredictQuestion] = useState<{
    questionId: string;
    lessonId: number;
    seq: number;
  } | null>(null);
  const [showSkillBreakdown, setShowSkillBreakdown] = useState<boolean>(false);
  const [showLessonSubSkills, setShowLessonSubSkills] = useState<boolean>(false);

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

  const overallAccuracyPct =
    stats.totalAnswered > 0 ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100) : null;
  const solvedDrillsCount = (stats.solvedDrillIds ?? []).length;

  const skillBreakdown = useMemo(() => {
    return NON_AUTO_SKILL_KEYS.map((skill) => {
      const entry = stats.bySkill[skill];
      if (!entry || entry.answered <= 0) return null;
      return { skill, meta: SKILL_FOCUS_META[skill], score: computeSkillMasteryScore(entry) };
    })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.score.effectivePct - b.score.effectivePct);
  }, [stats.bySkill]);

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
  const primaryKc = lessonKcs[0];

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

        {/* Streamlined Lesson Gate Card */}
        <div
          data-testid="mastery-guide-prescription"
          className="p-3 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 min-w-0">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              <span className="truncate">{activeSkillMeta.label}</span>
              <span className="text-[var(--text-muted)] font-mono font-normal tabular-nums shrink-0">
                · {activeSkillPct}%
              </span>
            </div>
            <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] flex items-center gap-1.5">
              <span className={stepsDoneCount >= stepsReqCount ? 'text-emerald-400' : ''}>
                Steps {stepsDoneCount}/{stepsReqCount}
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className={predictDoneCount >= predictReqCount ? 'text-emerald-400' : 'text-[var(--text-primary)]'}>
                Predict {predictDoneCount}/{predictReqCount}
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className={drillDoneCount >= drillReqCount ? 'text-emerald-400' : 'text-[var(--text-primary)]'}>
                Drill {drillDoneCount}/{drillReqCount}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                data-testid="mastery-prescribed-predict-btn"
                onClick={() => setSubTab('predict')}
                style={needsPredictFirst ? { backgroundColor: 'var(--course-accent)', borderColor: 'var(--course-accent)' } : undefined}
                className={`min-h-8 px-3 py-1.5 text-xs font-semibold rounded-[4px] border transition-all whitespace-nowrap ${
                  needsPredictFirst
                    ? 'tactile-primary text-white hover:brightness-110'
                    : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] text-[var(--text-secondary)] border-[var(--border-strong)]'
                }`}
              >
                Start Predict
              </button>
              <button
                type="button"
                data-testid="mastery-prescribed-drill-btn"
                onClick={() => handleProveSkillInDrill(activeLesson.primarySkill, primaryKc?.id)}
                style={!needsPredictFirst ? { backgroundColor: 'var(--course-accent)', borderColor: 'var(--course-accent)' } : undefined}
                className={`min-h-8 px-3 py-1.5 text-xs font-semibold rounded-[4px] border transition-all whitespace-nowrap ${
                  !needsPredictFirst
                    ? 'tactile-primary text-white hover:brightness-110'
                    : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] text-[var(--text-secondary)] border-[var(--border-strong)]'
                }`}
              >
                Start Drill
              </button>
            </div>

            <button
              type="button"
              aria-expanded={showLessonSubSkills}
              onClick={() => setShowLessonSubSkills((v) => !v)}
              className="min-h-8 text-xs text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              {showLessonSubSkills ? (
                <ChevronDown className="w-3 h-3" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              ) : (
                <ChevronRight className="w-3 h-3" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              )}
              <span>Sub-skills ({lessonKcs.length})</span>
            </button>
          </div>

          {showLessonSubSkills && (
            <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--border-subtle)]">
              {lessonKcs.map((kc) => {
                const verified = activeGate?.verifiedMicroSkillIds?.includes(kc.id);
                const kcLabel = formatCourseDisplayKcCode(kc.code, activeCourseId);
                return (
                  <button
                    key={kc.id}
                    type="button"
                    data-testid={`mastery-kc-chip-${kc.id}`}
                    onClick={() => handleProveSkillInDrill(kc.parentSkill, kc.id)}
                    className={`min-h-8 px-2.5 py-1 text-xs font-mono rounded-[4px] border inline-flex items-center gap-1 transition-colors ${
                      verified
                        ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                        : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] text-[var(--text-secondary)] hover:text-white border-[var(--border-strong)]'
                    }`}
                  >
                    {verified && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" aria-hidden="true" />}
                    <span style={{ color: 'var(--course-accent)' }}>{kcLabel}</span> · {kc.shortLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>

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
              {overallAccuracyPct !== null ? `${overallAccuracyPct}% (${stats.totalCorrect}/${stats.totalAnswered})` : '—'}
            </span>
          </span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>
            Best sprint: <span className="text-[var(--text-primary)]">{stats.bestSprintPct !== null ? `${stats.bestSprintPct}%` : '—'}</span>
          </span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>
            Missed queue:{' '}
            <span className={stats.missedQuestionIds.length > 0 ? 'text-amber-300' : 'text-emerald-400'}>
              {stats.missedQuestionIds.length}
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
                <span>Skill Scores ({skillBreakdown.length}/{NON_AUTO_SKILL_KEYS.length})</span>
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

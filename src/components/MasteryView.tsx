import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Code2, Crosshair, Flame, ShieldCheck, Timer } from 'lucide-react';
import { SKILL_FOCUS_META } from '../data/masteryBank';
import { getMicroSkillsForLesson } from '../data/microSkillGraph';
import { PROBLEM_BANK_RECORDS } from '../data/problemBankDb';
import { computeSkillMasteryScore, NON_AUTO_SKILL_KEYS } from '../utils/masteryEngine';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { useMasteryPaneState } from '../context/WorkbenchContext';
import { DrillLabTab } from './mastery/DrillLabTab';
import { PredictTab } from './mastery/PredictTab';
import { SprintTab } from './mastery/SprintTab';
import { TrainingCampView } from './mastery/TrainingCampView';
import type { DrillConfig, DrillSkillFocus } from '../types/workbench';

const MASTERY_TABS = ['predict', 'focused', 'camp', 'sprint'] as const;
export type MasteryTab = (typeof MASTERY_TABS)[number];

export const MasteryView = memo(function MasteryView() {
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
  const [showSkillBreakdown, setShowSkillBreakdown] = useState<boolean>(false);
  const [showLessonSubSkills, setShowLessonSubSkills] = useState<boolean>(false);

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
          <h1 className="text-base font-semibold text-[#F5F7FA] tracking-tight leading-snug">
            Lesson {activeLesson.id} Mastery
          </h1>
          <span className="text-[11px] font-mono text-[#8B92A0] tabular-nums">
            {PROBLEM_BANK_RECORDS.length} verified problems
          </span>
        </div>

        {/* Streamlined Lesson Gate Card */}
        <div
          data-testid="mastery-guide-prescription"
          className="p-3 rounded-md bg-[#161922] border border-[#2A2F3C] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 min-w-0">
              <ShieldCheck className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span className="truncate">{activeSkillMeta.label}</span>
              <span className="text-[#8B92A0] font-mono font-normal tabular-nums shrink-0">
                · {activeSkillPct}%
              </span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#9BA3B0] flex items-center gap-1.5">
              <span className={stepsDoneCount >= stepsReqCount ? 'text-emerald-400' : ''}>
                Steps {stepsDoneCount}/{stepsReqCount}
              </span>
              <span aria-hidden="true" className="text-[#4B5263]">·</span>
              <span className={predictDoneCount >= predictReqCount ? 'text-emerald-400' : 'text-[#ECEEF2]'}>
                Predict {predictDoneCount}/{predictReqCount}
              </span>
              <span aria-hidden="true" className="text-[#4B5263]">·</span>
              <span className={drillDoneCount >= drillReqCount ? 'text-emerald-400' : 'text-[#ECEEF2]'}>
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
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                  needsPredictFirst
                    ? 'bg-[#E05A2B] hover:bg-[#EB6A3D] text-white border-[#E05A2B]'
                    : 'bg-[#1D2028] hover:bg-[#262A35] text-[#CBD1DC] border-[#2E3340]'
                }`}
              >
                Start Predict
              </button>
              <button
                type="button"
                data-testid="mastery-prescribed-drill-btn"
                onClick={() => handleProveSkillInDrill(activeLesson.primarySkill, primaryKc?.id)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                  !needsPredictFirst
                    ? 'bg-[#E05A2B] hover:bg-[#EB6A3D] text-white border-[#E05A2B]'
                    : 'bg-[#1D2028] hover:bg-[#262A35] text-[#CBD1DC] border-[#2E3340]'
                }`}
              >
                Start Drill
              </button>
            </div>

            <button
              type="button"
              aria-expanded={showLessonSubSkills}
              onClick={() => setShowLessonSubSkills((v) => !v)}
              className="text-[11px] text-[#9BA3B0] hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              {showLessonSubSkills ? (
                <ChevronDown className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
              )}
              <span>Sub-skills ({lessonKcs.length})</span>
            </button>
          </div>

          {showLessonSubSkills && (
            <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[#232732]">
              {lessonKcs.map((kc) => {
                const verified = activeGate?.verifiedMicroSkillIds?.includes(kc.id);
                return (
                  <button
                    key={kc.id}
                    type="button"
                    data-testid={`mastery-kc-chip-${kc.id}`}
                    onClick={() => handleProveSkillInDrill(kc.parentSkill, kc.id)}
                    className={`px-2 py-0.5 text-[10.5px] font-mono rounded-[4px] border inline-flex items-center gap-1 transition-colors ${
                      verified
                        ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                        : 'bg-[#1D2028] hover:bg-[#282D3A] text-[#CBD1DC] hover:text-white border-[#2C313E]'
                    }`}
                  >
                    {verified && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" aria-hidden="true" />}
                    <span className="text-[#F38C63]">{kc.code}</span> · {kc.shortLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Crisp 4-Mode Switcher */}
        <div
          role="tablist"
          aria-label="Mastery modes"
          onKeyDown={(e) => handleTablistKeyDown(e, MASTERY_TABS, subTab, setSubTab)}
          className="grid grid-cols-2 @[460px]:grid-cols-4 gap-1 bg-[#111214] p-1 rounded-md border border-[#24272E] w-full"
        >
          {(
            [
              { id: 'predict', Icon: Crosshair, label: `Predict (${predictDoneCount}/${predictReqCount})` },
              { id: 'focused', Icon: Code2, label: `Drills (${drillDoneCount}/${drillReqCount})` },
              { id: 'camp', Icon: Flame, label: 'Training Camp' },
              { id: 'sprint', Icon: Timer, label: 'Sprint' },
            ] as const
          ).map(({ id, Icon, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              tabIndex={subTab === id ? 0 : -1}
              onClick={() => setSubTab(id)}
              className={`px-2 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                subTab === id ? 'bg-[#262932] text-white' : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0 text-[#E05A2B]" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Quiet Stats Strip */}
        <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] flex items-center gap-1.5 flex-wrap">
          <span>
            Accuracy:{' '}
            <span className="text-[#ECEEF2]">
              {overallAccuracyPct !== null ? `${overallAccuracyPct}% (${stats.totalCorrect}/${stats.totalAnswered})` : '—'}
            </span>
          </span>
          <span aria-hidden="true" className="text-[#525866]">·</span>
          <span>
            Best sprint: <span className="text-[#ECEEF2]">{stats.bestSprintPct !== null ? `${stats.bestSprintPct}%` : '—'}</span>
          </span>
          <span aria-hidden="true" className="text-[#525866]">·</span>
          <span>
            Missed queue:{' '}
            <span className={stats.missedQuestionIds.length > 0 ? 'text-amber-300' : 'text-emerald-400'}>
              {stats.missedQuestionIds.length}
            </span>
          </span>
          {solvedDrillsCount > 0 && (
            <>
              <span aria-hidden="true" className="text-[#525866]">·</span>
              <span>Drills solved: <span className="text-emerald-400">{solvedDrillsCount}</span></span>
            </>
          )}
          {skillBreakdown.length > 0 && (
            <>
              <span aria-hidden="true" className="text-[#525866]">·</span>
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
                <span>Skill Scores ({skillBreakdown.length}/{NON_AUTO_SKILL_KEYS.length})</span>
              </button>
            </>
          )}
        </div>

        {showSkillBreakdown && skillBreakdown.length > 0 && (
          <div
            aria-label="Skill Mastery Breakdown"
            className="p-3 rounded-md bg-[#16181D] border border-[#262A34] space-y-2"
          >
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
                  ? 'Spaced review due'
                  : score.cappedByMcOnly
                    ? 'Pass 1 coding drill to reach >85%'
                    : score.cappedByLowBreadth
                      ? `Pass ${3 - score.distinctItemsPassed} more distinct check${3 - score.distinctItemsPassed === 1 ? '' : 's'}`
                      : `${score.distinctItemsPassed} verified checks`;

                return (
                  <div
                    key={skill}
                    className="p-2.5 rounded bg-[#111214] border border-[#232730] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#ECEEF2] truncate">{meta.shortLabel}</span>
                      <span className="font-mono text-[11px] tabular-nums text-[#F5F7FA] shrink-0">
                        {score.effectivePct}%
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[#222630] overflow-hidden">
                      <div className={`h-full transition-all ${barColor}`} style={{ width: `${score.effectivePct}%` }} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#8B92A0]">
                      <span className="truncate">{statusNote}</span>
                      {score.cappedByMcOnly && (
                        <button
                          type="button"
                          onClick={() => handleProveSkillInDrill(skill)}
                          className="text-[#F38C63] hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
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
      </div>

      <div hidden={subTab !== 'camp'}>
        <TrainingCampView />
      </div>

      <div hidden={subTab === 'camp'} className="space-y-4">
        <PredictTab isActive={subTab === 'predict'} reviewMissedToken={reviewMissedToken} />
        <SprintTab
          isActive={subTab === 'sprint'}
          onReviewMissed={handleReviewMissedFromSprint}
          onLaunchDeepDrill={handleLaunchDeepDrillFromSprint}
        />
        <DrillLabTab isActive={subTab === 'focused'} />
      </div>
    </div>
  );
});

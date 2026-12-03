import { memo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { getMicroSkillsForLesson } from '../../data/microSkillGraph';
import type {
  LessonMasteryGateStatus,
  LessonSpec,
  MasteryGateCriterion,
  MiniTask,
} from '../../types/workbench';

interface LessonMasteryGateCardProps {
  lesson: LessonSpec;
  gateStatus: LessonMasteryGateStatus;
  nextLessonLabel: string | null;
  onLoadTaskClick: (task: MiniTask) => void;
  onStartLessonMasteryPredict: (lessonId: number, microSkillId?: string) => void;
  onStartLessonMasteryDrill: (lessonId: number, microSkillId?: string) => void;
  onStartSynthesisSprint: (upToLessonId: number) => void;
  onStartSynthesisDrill: (upToLessonId: number) => void;
  onReviewMissedQueue: () => void;
  onNextLesson: () => void;
}

interface StageSectionProps {
  stepTag: string;
  title: string;
  passed: boolean;
  criteria: MasteryGateCriterion[];
  onTriggerCriterion: (criterion: MasteryGateCriterion) => void;
}

const StageSection = memo(function StageSection({
  stepTag,
  title,
  passed,
  criteria,
  onTriggerCriterion,
}: StageSectionProps) {
  return (
    <div className="px-3.5 py-3 border-t border-[#24272E] space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[10.5px] font-mono text-[#8B92A0] shrink-0">{stepTag}</span>
          <span className="text-xs font-semibold text-[#ECEEF2] truncate">{title}</span>
        </div>
        <span
          className={`text-[10.5px] font-mono font-semibold shrink-0 flex items-center gap-1 ${
            passed ? 'text-emerald-400' : 'text-amber-300'
          }`}
        >
          {passed ? (
            <>
              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Passed</span>
            </>
          ) : (
            <span>Required</span>
          )}
        </span>
      </div>

      <ul className="space-y-1.5">
        {criteria.map((criterion) => (
          <li
            key={criterion.id}
            data-testid={`gate-criterion-${criterion.id}`}
            data-passed={criterion.passed ? 'true' : 'false'}
            className={`px-2.5 py-2 rounded-[4px] border flex items-start justify-between gap-2.5 ${
              criterion.passed
                ? 'bg-emerald-500/[0.04] border-emerald-500/25'
                : 'bg-[#13151A] border-[#252933]'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {criterion.passed ? (
                <CheckCircle2
                  className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="w-3.5 h-3.5 text-[#525866] mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <div
                  className={`text-xs font-medium leading-snug ${
                    criterion.passed ? 'text-[#D6DCE6]' : 'text-[#F3F4F6]'
                  }`}
                >
                  {criterion.label}
                </div>
                {!criterion.passed && (
                  <p className="text-[11px] leading-snug text-[#9CA3AF] mt-0.5">
                    {criterion.detail}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-[11px] font-mono tabular-nums whitespace-nowrap ${
                  criterion.passed ? 'text-emerald-400' : 'text-[#9CA3AF]'
                }`}
              >
                {criterion.currentText}
              </span>
              {!criterion.passed && criterion.actionKind && criterion.actionLabel && (
                <button
                  type="button"
                  onClick={() => onTriggerCriterion(criterion)}
                  className="tactile-surface px-2 py-1 text-[11px] font-semibold rounded-[4px] bg-[#242832] hover:bg-[#E05A2B] text-[#F3F4F6] hover:text-white border border-[#343A48] hover:border-[#E05A2B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  {criterion.actionLabel}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
});

export const LessonMasteryGateCard = memo(function LessonMasteryGateCard({
  lesson,
  gateStatus,
  nextLessonLabel,
  onLoadTaskClick,
  onStartLessonMasteryPredict,
  onStartLessonMasteryDrill,
  onStartSynthesisSprint,
  onStartSynthesisDrill,
  onReviewMissedQueue,
  onNextLesson,
}: LessonMasteryGateCardProps) {
  const allCriteria = [
    ...gateStatus.guidedCriteria,
    ...gateStatus.lessonMasteryCriteria,
    ...gateStatus.synthesisCriteria,
  ];
  const passedCount = allCriteria.filter((c) => c.passed).length;
  const totalCount = allCriteria.length;
  const remainingCount = totalCount - passedCount;
  const progressPct = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
  const microSkills = getMicroSkillsForLesson(lesson.id);

  const handleTriggerCriterion = (criterion: MasteryGateCriterion) => {
    switch (criterion.actionKind) {
      case 'load-task': {
        const task = criterion.taskId
          ? lesson.miniTasks.find((t) => t.id === criterion.taskId)
          : lesson.miniTasks[0];
        if (task) onLoadTaskClick(task);
        break;
      }
      case 'lesson-predict':
        onStartLessonMasteryPredict(lesson.id, criterion.microSkillId);
        break;
      case 'lesson-drill':
        onStartLessonMasteryDrill(lesson.id, criterion.microSkillId);
        break;
      case 'synthesis-sprint':
        onStartSynthesisSprint(lesson.id);
        break;
      case 'synthesis-drill':
        onStartSynthesisDrill(lesson.id);
        break;
      case 'review-missed':
        onReviewMissedQueue();
        break;
      default:
        break;
    }
  };

  return (
    <section
      data-testid="lesson-mastery-gate"
      data-gate-passed={gateStatus.gatePassed ? 'true' : 'false'}
      aria-labelledby="mastery-gate-heading"
      className={`rounded-md border overflow-hidden ${
        gateStatus.gatePassed
          ? 'bg-[#151D1A] border-emerald-500/45'
          : 'bg-[#181B22] border-[#2C313E]'
      }`}
    >
      {/* Header */}
      <div className="px-3.5 py-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div
              className={`flex items-center gap-1.5 text-[11px] font-mono font-semibold ${
                gateStatus.gatePassed ? 'text-emerald-400' : 'text-[#F38C63]'
              }`}
            >
              {gateStatus.gatePassed ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {gateStatus.gatePassed
                  ? `Lesson ${lesson.id} Mastery Gate Verified`
                  : nextLessonLabel
                    ? `Mastery Gate · Required to Unlock Lesson ${lesson.id + 1}`
                    : `Capstone Mastery Gate · Complete Course`}
              </span>
            </div>
            <h2
              id="mastery-gate-heading"
              className="text-xs text-[#B4BAC6] mt-0.5 leading-snug"
            >
              {gateStatus.gatePassed
                ? nextLessonLabel
                  ? `You proved deep understanding of Lesson ${lesson.id}${gateStatus.requiresSynthesis ? ` and Combined Lessons 1–${lesson.id}` : ''}. Lesson ${lesson.id + 1} is now unlocked.${gateStatus.primarySkillStale ? ' (Spaced-retention refresh recommended.)' : ''}`
                  : 'Every Lesson 1–14 deep mastery and cumulative synthesis check is verified.'
                : gateStatus.requiresSynthesis
                  ? `Prove Lesson ${lesson.id} mastery AND combined Lessons 1–${lesson.id} synthesis checkpoint to unlock Lesson ${lesson.id + 1}.`
                  : `Prove deep understanding of Lesson ${lesson.id} with rustc and Predict checks before unlocking Lesson ${lesson.id + 1}.`}
            </h2>
          </div>

          <span className="text-[11px] font-mono tabular-nums text-[#9CA3AF] whitespace-nowrap shrink-0">
            {passedCount}/{totalCount} checks
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Lesson ${lesson.id} Mastery Gate progress`}
          className="h-1.5 w-full rounded-full bg-[#111214] border border-[#24272E] overflow-hidden"
        >
          <div
            className={`h-full transition-all duration-300 ${
              gateStatus.gatePassed ? 'bg-emerald-500' : 'bg-[#E05A2B]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Atomic Sub-Lesson Knowledge Components (KC k.1, KC k.2, KC k.3) */}
      {microSkills.length > 0 && (
        <div
          data-testid="lesson-atomic-micro-skills"
          className="px-3.5 py-2.5 border-t border-[#24272E] bg-[#14171D] space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#9CA3AF]">
            <span>Atomic Micro-Skills (3 sub-lesson Knowledge Components)</span>
            <span>42-Node Knowledge Graph</span>
          </div>
          <ul className="space-y-1">
            {microSkills.map((kc) => {
              const verifiedSet = new Set(gateStatus.verifiedMicroSkillIds ?? []);
              const stageBSet = new Set(gateStatus.stageBVerifiedMicroSkillIds ?? []);
              const fullyVerified = verifiedSet.has(kc.id);
              const stageBVerified = stageBSet.has(kc.id);
              const isNextTarget = gateStatus.nextTargetMicroSkillId === kc.id && !fullyVerified;
              return (
                <li
                  key={kc.id}
                  data-testid={`micro-skill-row-${kc.id}`}
                  data-verified={fullyVerified ? 'true' : 'false'}
                  className={`px-2.5 py-1.5 rounded-[4px] bg-[#181B22] border flex items-center justify-between gap-2 ${
                    fullyVerified
                      ? 'border-emerald-500/30'
                      : isNextTarget
                        ? 'border-[#E05A2B]/50'
                        : 'border-[#252933]'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    {fullyVerified ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          stageBVerified || gateStatus.guidedTasksPassed
                            ? 'text-[#F38C63]'
                            : 'text-[#525866]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-medium text-[#ECEEF2] truncate">
                        <span className="font-mono text-[#F38C63]">{kc.code}</span> · {kc.shortLabel}
                      </div>
                      <div className="text-[10.5px] font-mono text-[#8B92A0] truncate">
                        {kc.specRef} · {kc.failureSignature}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`drill-micro-skill-${kc.id}`}
                    onClick={() => onStartLessonMasteryDrill(lesson.id, kc.id)}
                    className="tactile-surface px-2 py-0.5 text-[10.5px] font-mono font-semibold rounded-[4px] bg-[#222630] hover:bg-[#E05A2B] text-[#E5E7EB] hover:text-white border border-[#323846] hover:border-[#E05A2B] transition-colors shrink-0"
                  >
                    Drill {kc.code}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Stage 1: Guided rustc Steps */}
      <StageSection
        stepTag="Stage 1"
        title="Guided rustc Verification"
        passed={gateStatus.guidedTasksPassed}
        criteria={gateStatus.guidedCriteria}
        onTriggerCriterion={handleTriggerCriterion}
      />

      {/* Stage 2: Lesson K Deep Mastery */}
      <StageSection
        stepTag="Stage 2"
        title={`Lesson ${lesson.id} Deep Mastery`}
        passed={gateStatus.lessonMasteryPassed}
        criteria={gateStatus.lessonMasteryCriteria}
        onTriggerCriterion={handleTriggerCriterion}
      />

      {/* Stage 3: Cumulative Synthesis Gate (Lessons 1..K for K >= 2) */}
      {gateStatus.requiresSynthesis && (
        <StageSection
          stepTag="Stage 3"
          title={`Combined Lessons 1–${lesson.id} Synthesis`}
          passed={gateStatus.synthesisPassed}
          criteria={gateStatus.synthesisCriteria}
          onTriggerCriterion={handleTriggerCriterion}
        />
      )}

      {/* Footer Unlock / Next Lesson Action */}
      {nextLessonLabel && (
        <div className="px-3.5 py-3 border-t border-[#24272E] bg-[#14161B]">
          {gateStatus.gatePassed ? (
            <button
              type="button"
              data-testid="next-lesson-cta"
              onClick={onNextLesson}
              className="w-full px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
            >
              <span>Continue to {nextLessonLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled
              data-testid="next-lesson-locked-cta"
              aria-label={`Locked: ${nextLessonLabel}. Complete ${remainingCount} remaining mastery gate checks first.`}
              className="w-full px-3.5 py-2 text-xs font-medium text-[#8B92A0] bg-[#1A1D24] border border-[#282C36] rounded-[4px] flex items-center justify-between gap-2 cursor-not-allowed opacity-85"
            >
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <Lock className="w-3.5 h-3.5 text-amber-400/90 shrink-0" aria-hidden="true" />
                <span className="truncate">Locked · {nextLessonLabel}</span>
              </span>
              <span className="font-mono tabular-nums text-[11px] text-amber-300/90 whitespace-nowrap shrink-0">
                {remainingCount} {remainingCount === 1 ? 'check' : 'checks'} left
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
});
